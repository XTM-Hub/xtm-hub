import { ApolloServer } from '@apollo/server';
import { makeExecutableSchema } from '@graphql-tools/schema';
import type { Request } from 'express';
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
} from '../../utils/rate-limit.util';
import { Context } from './log';
import { validationErrorThrottlePlugin } from './validation-error-throttle';

const PUBLIC_IP = '203.0.113.7';
const PRIVATE_IP = '10.0.3.12';

const schema = makeExecutableSchema({
  typeDefs: `type Query { ping(id: Int): Boolean }`,
  resolvers: { Query: { ping: () => true } },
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
});
