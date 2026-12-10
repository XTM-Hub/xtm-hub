import { ApolloServer } from '@apollo/server';
import { makeExecutableSchema } from '@graphql-tools/schema';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { database, paginate } from '../../knexfile';
import { contextSimpleUserFiligran2 } from '../../tests/tests.const';
import { ApiTokenScope, FilterKey } from '../__generated__/resolvers-types';
import {
  type ApiTokenAuthentication,
  getApiTokenAuthentication,
} from '../modules/api-token/api-token.auth';
import {
  BadRequestErrorCode,
  ErrorCode,
  ForbiddenErrorCode,
  UnknownErrorCode,
} from '../utils/error/error.code';
import { ErrorType } from '../utils/error/error.type';
import { ForbiddenAccess } from '../utils/error/error.util';
import { Context } from './apollo-plugins/log';
import { createApolloServer } from './apollo-server';
import createSchema from './graphql-schema';

vi.mock('../modules/api-token/api-token.auth', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('../modules/api-token/api-token.auth')
  >()),
  getApiTokenAuthentication: vi.fn(),
}));

const VALID_UUID = '1b4e28ba-2fa1-41d2-883f-0016d3cca427';
const DID_YOU_MEAN = 'Did you mean';
const AUTO_REGISTER_PLATFORM_INPUT = `{
  platform: { id: "p1", url: "https://platform.test", title: "Platform", contract: EE }
}`;
const VALID_VARIABLES_INPUT = {
  platform: {
    id: 'p1',
    url: 'https://platform.test',
    title: 'Platform',
    contract: 'EE',
  },
};

const MUTATION_WITH_INPUT_VARIABLE = `
  mutation ($input: AutoRegisterPlatformInput) {
    autoRegisterPlatform(input: $input) { success }
  }
`;

const SCHEMA_PROBES = [
  {
    name: 'unknown field',
    query: 'mutation { autoRegisterPlatfrm }',
    variables: undefined,
    code: 'GRAPHQL_VALIDATION_FAILED',
  },
  {
    name: 'unknown argument',
    query: `mutation { autoRegisterPlatform(inptu: ${AUTO_REGISTER_PLATFORM_INPUT}) { success } }`,
    variables: undefined,
    code: 'GRAPHQL_VALIDATION_FAILED',
  },
  {
    name: 'unknown enum value in the document',
    query: `mutation { autoRegisterPlatform(input: {
      platform: { id: "p1", url: "https://platform.test", title: "Platform", contract: EEE }
    }) { success } }`,
    variables: undefined,
    code: 'GRAPHQL_VALIDATION_FAILED',
  },
  {
    name: 'unknown enum value in the variables',
    query: MUTATION_WITH_INPUT_VARIABLE,
    variables: {
      input: {
        platform: { ...VALID_VARIABLES_INPUT.platform, contract: 'EEE' },
      },
    },
    code: 'BAD_USER_INPUT',
  },
  {
    name: 'unknown field in a variable input object',
    query: MUTATION_WITH_INPUT_VARIABLE,
    variables: { input: { ...VALID_VARIABLES_INPUT, existing_users_cnt: 1 } },
    code: 'BAD_USER_INPUT',
  },
];

const INTROSPECTION_QUERY = '{ __schema { queryType { name } } }';
const TYPE_PROBE_QUERY = '{ __type(name: "User") { name fields { name } } }';
// A page of 500 documents, each asked for with 300 fields
const COST_BOMB_QUERY = `{ documents(first: 500, orderBy: created_at, orderMode: desc, serviceInstanceId: "${VALID_UUID}") {
  edges { node { ${'id '.repeat(300)} } }
} }`;

const DATABASE_ERROR_MESSAGE = 'invalid input syntax for type uuid: "x"';
const CUSTOM_APOLLO_ERROR_MESSAGE = 'Invalid platform token provided';

const FAILING_SCHEMA = makeExecutableSchema({
  typeDefs: `type Query {
    databaseError: Boolean
    errorCode: Boolean
    unknownErrorCode: Boolean
    customApolloError: Boolean
    unknownColumn: Boolean
    refusedFilterKey: Boolean
    refusedOrderBy: Boolean
    invalidUuidInDatabase: Boolean
  }`,
  resolvers: {
    Query: {
      databaseError: () => {
        throw new Error(DATABASE_ERROR_MESSAGE);
      },
      errorCode: () => {
        throw new Error(ErrorCode.InvalidPlatformToken);
      },
      unknownErrorCode: () => {
        throw new Error(UnknownErrorCode.EditOrganizationError);
      },
      customApolloError: () => {
        throw ForbiddenAccess(CUSTOM_APOLLO_ERROR_MESSAGE);
      },
      // A real PostgreSQL error: the column does not exist
      unknownColumn: async () => {
        await database('Subscription').whereIn('organization_name', ['x']);
      },
      refusedFilterKey: () =>
        paginate('Subscription', {
          first: 10,
          filters: [{ key: 'organization_name' as FilterKey, value: ['x'] }],
        }),
      refusedOrderBy: () =>
        paginate('Document', { first: 10, orderBy: 'download_number' }),
      invalidUuidInDatabase: () => {
        throw Object.assign(new Error(DATABASE_ERROR_MESSAGE), {
          code: '22P02',
        });
      },
    },
  },
});

const execute = async (
  server: ApolloServer<Context>,
  query: string,
  variables?: Record<string, unknown>
) => {
  const response = await server.executeOperation({ query, variables });
  if (response.body.kind !== 'single') {
    throw new Error('Expected a single GraphQL response');
  }
  return response.body.singleResult;
};

describe('createApolloServer', () => {
  const schema = createSchema();

  describe('when the schema details are hidden', () => {
    const server = createApolloServer({ schema, exposeSchemaDetails: false });

    beforeAll(async () => {
      await server.start();
    });

    afterAll(async () => {
      await server.stop();
    });

    it.each(SCHEMA_PROBES)(
      'should not suggest schema names when the request has an $name',
      async ({ query, variables, code }) => {
        // Given a probe that makes graphql-js suggest a schema name

        // When
        const result = await execute(server, query, variables);

        // Then
        expect(result.errors?.[0].extensions?.code).toBe(code);
        expect(JSON.stringify(result)).not.toContain(DID_YOU_MEAN);
      }
    );

    it('should keep the rest of the error message when the hint is removed', async () => {
      // Given
      const query = 'mutation { autoRegisterPlatfrm }';

      // When
      const result = await execute(server, query);

      // Then
      expect(result.errors?.[0]).toMatchObject({
        message: 'Cannot query field "autoRegisterPlatfrm" on type "Mutation".',
      });
    });

    it('should refuse an introspection query', async () => {
      // Given / When
      const result = await execute(server, INTROSPECTION_QUERY);

      // Then
      expect(result.data).toBeUndefined();
      expect(result.errors?.[0].message).toContain('introspection');
    });

    it('should refuse a __type probe, which would reveal one type at a time', async () => {
      // Given / When
      const result = await execute(server, TYPE_PROBE_QUERY);

      // Then
      expect(result.data).toBeUndefined();
      expect(result.errors?.[0].message).toContain('introspection');
      expect(JSON.stringify(result)).not.toContain('email');
    });

    it('should refuse an operation above the cost limit before running it', async () => {
      // Given / When
      const result = await execute(server, COST_BOMB_QUERY);

      // Then
      expect(result.data).toBeUndefined();
      expect(result.errors?.[0].extensions?.code).toBe(
        'GRAPHQL_VALIDATION_FAILED'
      );
      expect(result.errors?.[0].message).toMatch(
        /^Query cost \d+ exceeds the limit of \d+$/
      );
    });
    it('should scrub a message echoing a large literal in linear time', async () => {
      // Given a literal made of repeated hint openers, which makes a backtracking regex quadratic
      const hugeLiteral = 'Did you mean '.repeat(25_000);
      const query = `mutation { autoRegisterPlatform(input: {
        platform: { id: "p1", url: "https://platform.test", title: "Platform", contract: EE },
        existing_users_count: "${hugeLiteral}"
      }) { success } }`;

      // When
      const start = performance.now();
      const result = await execute(server, query);
      const elapsedMs = performance.now() - start;

      // Then
      expect(result.errors?.[0].message).toContain(
        'Int cannot represent non-integer value'
      );
      expect(elapsedMs).toBeLessThan(1000);
    });
  });

  describe('when an identifier is not a UUID', () => {
    const server = createApolloServer({ schema, exposeSchemaDetails: false });
    const DOCUMENTS_QUERY = `query ($serviceInstanceId: ServiceInstanceId!) {
      documents(first: 5, orderBy: created_at, orderMode: desc, serviceInstanceId: $serviceInstanceId) { totalCount }
    }`;

    beforeAll(async () => {
      await server.start();
    });

    afterAll(async () => {
      await server.stop();
    });

    it.each`
      name                                   | serviceInstanceId
      ${'a type-prefixed identifier'}        | ${`ServiceInstance:${VALID_UUID}`}
      ${'a free text'}                       | ${"x'; select 1 --"}
      ${'a Relay global ID of another type'} | ${'T3JnYW5pemF0aW9uOjFiNGUyOGJhLTJmYTEtNDFkMi04ODNmLTAwMTZkM2NjYTQyNw=='}
    `(
      'should refuse $name in the variables before any resolver runs',
      async ({ serviceInstanceId }) => {
        // Given / When
        const result = await execute(server, DOCUMENTS_QUERY, {
          serviceInstanceId,
        });

        // Then
        expect(result.data).toBeUndefined();
        expect(result.errors).toHaveLength(1);
        expect(result.errors?.[0].extensions?.code).toBe('BAD_USER_INPUT');
        expect(JSON.stringify(result)).not.toMatch(
          /postgres|invalid input syntax/i
        );
      }
    );

    it('should refuse a malformed identifier written in the document', async () => {
      // Given
      const query = `mutation { incrementShareNumberDocument(documentId: "Document:${VALID_UUID}") { id } }`;

      // When
      const result = await execute(server, query);

      // Then
      expect(result.data).toBeUndefined();
      expect(result.errors?.[0].message).toContain(
        BadRequestErrorCode.InvalidIdentifier
      );
    });
  });

  describe('when the schema details are exposed', () => {
    const server = createApolloServer({ schema, exposeSchemaDetails: true });

    beforeAll(async () => {
      await server.start();
    });

    afterAll(async () => {
      await server.stop();
    });

    it.each(SCHEMA_PROBES)(
      'should suggest schema names when the request has an $name',
      async ({ query, variables, code }) => {
        // Given a probe that makes graphql-js suggest a schema name

        // When
        const result = await execute(server, query, variables);

        // Then
        expect(result.errors?.[0].extensions?.code).toBe(code);
        expect(JSON.stringify(result)).toContain(DID_YOU_MEAN);
      }
    );

    it('should answer an introspection query', async () => {
      // Given / When
      const result = await execute(server, INTROSPECTION_QUERY);

      // Then
      expect(result.errors).toBeUndefined();
      expect(result.data).toMatchObject({
        __schema: { queryType: { name: 'Query' } },
      });
    });

    it('should answer a __type probe', async () => {
      // Given / When
      const result = await execute(server, TYPE_PROBE_QUERY);

      // Then
      expect(result.errors).toBeUndefined();
      expect(result.data).toMatchObject({ __type: { name: 'User' } });
    });

    it('should return a stack trace when a request fails', async () => {
      // Given / When
      const result = await execute(server, 'mutation { autoRegisterPlatfrm }');

      // Then
      expect(result.errors?.[0].extensions).toHaveProperty('stacktrace');
    });
  });

  describe('when a resolver fails', () => {
    const hiddenServer = createApolloServer({
      schema: FAILING_SCHEMA,
      exposeSchemaDetails: false,
    });
    const exposedServer = createApolloServer({
      schema: FAILING_SCHEMA,
      exposeSchemaDetails: true,
    });

    beforeAll(async () => {
      await Promise.all([hiddenServer.start(), exposedServer.start()]);
    });

    afterAll(async () => {
      await Promise.all([hiddenServer.stop(), exposedServer.stop()]);
    });

    it.each([
      { exposure: 'hidden', server: hiddenServer },
      { exposure: 'exposed', server: exposedServer },
    ])(
      'should hide an unexpected error from the client when the schema details are $exposure',
      async ({ server }) => {
        // Given / When
        const result = await execute(server, '{ databaseError }');

        // Then
        expect(result.errors).toEqual([
          {
            message: UnknownErrorCode.UnknownError,
            locations: [{ line: 1, column: 3 }],
            path: ['databaseError'],
            extensions: { code: UnknownErrorCode.UnknownError },
          },
        ]);
      }
    );

    it.each([
      { exposure: 'hidden', server: hiddenServer },
      { exposure: 'exposed', server: exposedServer },
    ])(
      'should send no PostgreSQL message to the client when a query uses an unknown column and the schema details are $exposure',
      async ({ server }) => {
        // Given / When
        const result = await execute(server, '{ unknownColumn }');

        // Then
        expect(result.errors).toEqual([
          {
            message: UnknownErrorCode.UnknownError,
            locations: [{ line: 1, column: 3 }],
            path: ['unknownColumn'],
            extensions: { code: UnknownErrorCode.UnknownError },
          },
        ]);
      }
    );

    it.each([
      { exposure: 'hidden', server: hiddenServer },
      { exposure: 'exposed', server: exposedServer },
    ])(
      'should answer a bad request, without the database message, when PostgreSQL refuses a value of the client and the schema details are $exposure',
      async ({ server }) => {
        // Given / When
        const result = await execute(server, '{ invalidUuidInDatabase }');

        // Then
        expect(result.errors).toEqual([
          {
            message: BadRequestErrorCode.InvalidInput,
            locations: [{ line: 1, column: 3 }],
            path: ['invalidUuidInDatabase'],
            extensions: { code: 'BAD_REQUEST' },
          },
        ]);
      }
    );

    it.each([
      { exposure: 'hidden', server: hiddenServer },
      { exposure: 'exposed', server: exposedServer },
    ])(
      'should answer a filter key outside the allow-list with a bad request and nothing of the database when the schema details are $exposure',
      async ({ server }) => {
        // Given / When
        const result = await execute(server, '{ refusedFilterKey }');

        // Then
        expect(result.errors).toHaveLength(1);
        expect(result.errors?.[0]).toMatchObject({
          message: BadRequestErrorCode.InvalidFilterKey,
          path: ['refusedFilterKey'],
          extensions: { code: ErrorType.BadRequest },
        });
        expect(result.errors?.[0]?.message).not.toMatch(
          /organization_name|does not exist|column/i
        );
      }
    );

    it.each([
      { exposure: 'hidden', server: hiddenServer },
      { exposure: 'exposed', server: exposedServer },
    ])(
      'should answer an orderBy outside the allow-list with a bad request and nothing of the database when the schema details are $exposure',
      async ({ server }) => {
        // Given / When
        const result = await execute(server, '{ refusedOrderBy }');

        // Then
        expect(result.errors).toHaveLength(1);
        expect(result.errors?.[0]).toMatchObject({
          message: BadRequestErrorCode.InvalidOrderBy,
          path: ['refusedOrderBy'],
          extensions: { code: ErrorType.BadRequest },
        });
        expect(result.errors?.[0]?.message).not.toMatch(
          /download_number|does not exist|column/i
        );
      }
    );

    it.each([
      {
        name: 'an error code',
        field: 'errorCode',
        message: ErrorCode.InvalidPlatformToken,
      },
      {
        name: 'an unknown error code',
        field: 'unknownErrorCode',
        message: UnknownErrorCode.EditOrganizationError,
      },
      {
        name: 'an apollo-errors error',
        field: 'customApolloError',
        message: CUSTOM_APOLLO_ERROR_MESSAGE,
      },
    ])(
      'should send its message to the client when a resolver throws $name',
      async ({ field, message }) => {
        // Given / When
        const result = await execute(hiddenServer, `{ ${field} }`);

        // Then
        expect(result.errors?.[0]).toMatchObject({ message });
      }
    );
  });

  describe('when an API token is refused before any resolver', () => {
    const server = createApolloServer({ schema, exposeSchemaDetails: false });

    beforeAll(async () => {
      await server.start();
    });

    afterEach(() => {
      vi.mocked(getApiTokenAuthentication).mockReset();
    });

    afterAll(async () => {
      await server.stop();
    });

    it.each([
      {
        scope: ApiTokenScope.Admin,
        query: 'mutation { refreshUserPlatformToken { token } }',
        code: ForbiddenErrorCode.NotAllowedWithApiToken,
      },
      {
        scope: ApiTokenScope.Read,
        query:
          'mutation { revokeApiToken(id: "f7a1c0de-0000-4000-8000-000000000001") { id } }',
        code: ForbiddenErrorCode.ReadOnlyApiToken,
      },
    ])(
      'should answer $code to a $scope token, not an unknown error',
      async ({ scope, query, code }) => {
        // Given
        vi.mocked(getApiTokenAuthentication).mockReturnValue({
          token: { scope },
          user: contextSimpleUserFiligran2.user,
        } as ApiTokenAuthentication);

        // When
        const result = await execute(server, query);

        // Then
        expect(result.errors).toHaveLength(1);
        expect(result.errors?.[0]).toMatchObject({
          message: code,
          extensions: { code: ForbiddenErrorCode.ForbiddenAccess },
        });
        expect(result.errors?.[0].path).toBeUndefined();
      }
    );
  });
});
