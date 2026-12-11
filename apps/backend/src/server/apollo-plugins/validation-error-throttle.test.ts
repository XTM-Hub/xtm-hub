import { ApolloServer } from '@apollo/server';
import { makeExecutableSchema } from '@graphql-tools/schema';
import type { Request, Response } from 'express';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { logApp } from '../../utils/app-logger.util';
import {
  GRAPHQL_VALIDATION_ERROR_LIMIT,
  graphqlValidationErrorThrottle,
  graphqlValidationErrorThrottleMiddleware,
} from '../../utils/rate-limit.util';
import { Context } from './log';
import { validationErrorThrottlePlugin } from './validation-error-throttle';

const PUBLIC_IP = '203.0.113.7';
const PRIVATE_IP = '10.0.3.12';

const schema = makeExecutableSchema({
  typeDefs: `type Query { ping(id: Int): Boolean, other: Boolean, broken: Boolean }`,
  resolvers: {
    Query: {
      ping: () => true,
      other: () => true,
      broken: () => {
        throw new Error('INVALID_INPUT');
      },
    },
  },
});

describe('validationErrorThrottlePlugin', () => {
  const server = new ApolloServer<Context>({
    schema,
    plugins: [validationErrorThrottlePlugin],
  });

  beforeAll(async () => {
    await server.start();
    vi.spyOn(logApp, 'warn').mockImplementation(() => undefined);
  });

  afterEach(async () => {
    await graphqlValidationErrorThrottle.reset();
  });

  afterAll(async () => {
    await server.stop();
  });

  const run = (query: string, ip: string) =>
    server.executeOperation(
      { query },
      {
        contextValue: {
          req: { ip, session: {} } as unknown as Request,
        } as Context,
      }
    );

  const retryAfter = (ip: string) =>
    graphqlValidationErrorThrottle.retryAfterSeconds(`ip:${ip}`);

  it('should refuse a client that sent the limit of malformed operations in a minute', async () => {
    // Given
    for (let i = 0; i < GRAPHQL_VALIDATION_ERROR_LIMIT; i++) {
      await run('{ unknownField }', PUBLIC_IP);
    }

    // When
    const seconds = await retryAfter(PUBLIC_IP);

    // Then
    expect(seconds).toBeGreaterThan(0);
  });

  it('should not refuse a client one malformed operation short of the limit', async () => {
    // Given
    for (let i = 0; i < GRAPHQL_VALIDATION_ERROR_LIMIT - 1; i++) {
      await run('{ unknownField }', PUBLIC_IP);
    }

    // When
    const seconds = await retryAfter(PUBLIC_IP);

    // Then
    expect(seconds).toBe(0);
  });

  it('should count a variable of the wrong type, which is refused before any resolver', async () => {
    // Given
    for (let i = 0; i < GRAPHQL_VALIDATION_ERROR_LIMIT; i++) {
      await run('{ ping(id: "not-a-number") }', PUBLIC_IP);
    }

    // When
    const seconds = await retryAfter(PUBLIC_IP);

    // Then
    expect(seconds).toBeGreaterThan(0);
  });

  it('should count nothing for valid operations', async () => {
    // Given
    for (let i = 0; i < GRAPHQL_VALIDATION_ERROR_LIMIT * 2; i++) {
      await run('{ ping }', PUBLIC_IP);
    }

    // When
    const seconds = await retryAfter(PUBLIC_IP);

    // Then
    expect(seconds).toBe(0);
  });

  it('should count nothing for the frontend server on a private address', async () => {
    // Given
    for (let i = 0; i < GRAPHQL_VALIDATION_ERROR_LIMIT * 2; i++) {
      await run('{ unknownField }', PRIVATE_IP);
    }

    // When
    const seconds = await retryAfter(PRIVATE_IP);

    // Then
    expect(seconds).toBe(0);
  });

  describe('for a client at the limit', () => {
    // The request of the client, marked as the middleware does before Apollo runs
    const runAtLimit = async (query: string) => {
      const req = { ip: PUBLIC_IP, session: {} } as unknown as Request;
      for (let i = 0; i < GRAPHQL_VALIDATION_ERROR_LIMIT; i++) {
        await run('{ unknownField }', PUBLIC_IP);
      }
      await graphqlValidationErrorThrottleMiddleware(
        req,
        {} as Response,
        () => undefined
      );
      return server.executeOperation(
        { query },
        { contextValue: { req } as Context }
      );
    };

    it('should refuse an operation that fails validation with a 429, a Retry-After and nothing of the schema', async () => {
      // Given / When
      const { http, body } = await runAtLimit('{ unknownField }');

      // Then
      expect(http.status).toBe(429);
      expect(Number(http.headers.get('retry-after'))).toBeGreaterThan(0);
      expect(body).toEqual({
        kind: 'single',
        singleResult: {
          errors: [
            {
              message: 'TOO_MANY_REQUESTS',
              extensions: { code: 'TOO_MANY_REQUESTS' },
            },
          ],
        },
      });
    });

    it('should refuse an operation whose variable is refused before any resolver', async () => {
      // Given / When
      const { http } = await runAtLimit('{ ping(id: "not-a-number") }');

      // Then
      expect(http.status).toBe(429);
    });

    it('should serve a valid operation', async () => {
      // Given / When
      const { http, body } = await runAtLimit('{ ping }');

      // Then
      expect(http.status).toBeUndefined();
      expect(body).toMatchObject({
        singleResult: { data: { ping: true } },
      });
    });

    it('should keep the answer of an operation that ran, even when part of it failed', async () => {
      // Given / When
      const { http, body } = await runAtLimit('{ ping broken }');

      // Then
      expect(http.status).toBeUndefined();
      expect(body).toMatchObject({
        singleResult: {
          data: { ping: true, broken: null },
          errors: [{ message: 'INVALID_INPUT' }],
        },
      });
    });
  });
});
