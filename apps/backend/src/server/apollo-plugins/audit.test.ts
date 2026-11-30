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
import { AppLogsCategory, logApp } from '../../utils/app-logger.util';
import { ForbiddenErrorCode } from '../../utils/error/error.code';
import { ForbiddenAccess } from '../../utils/error/error.util';
import { AUDITED_MUTATIONS, auditPlugin } from './audit';
import { Context } from './log';

const ACTOR = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'actor@example.test',
  selected_organization_id: '22222222-2222-4222-8222-222222222222',
};
const SECRET_PASSWORD = 'S3cret-Passw0rd';
const SECRET_TOKEN = 'xhp_secret_token_value';
const TOKEN_ID = '33333333-3333-4333-8333-333333333333';

const schema = makeExecutableSchema({
  typeDefs: `
    input AddUserInput { email: String!, password: String }
    input CreateTokenInput { name: String!, organization_id: String!, scope: String! }
    type User { id: String! email: String! }
    type ApiToken { id: String! }
    type CreatedToken { token: String! api_token: ApiToken! }
    type Query { ping: Boolean }
    type Mutation {
      addUser(input: AddUserInput!): User!
      createApiToken(input: CreateTokenInput!): CreatedToken!
      revokeApiToken(id: String!): ApiToken!
      refreshUserPlatformToken: CreatedToken!
      logout: Boolean
    }`,
  resolvers: {
    Mutation: {
      addUser: (_: unknown, args: { input: { email: string } }) => {
        if (args.input.email.endsWith('@forbidden.test')) {
          throw ForbiddenAccess(
            ForbiddenErrorCode.EmailOutsideOrganizationError
          );
        }
        return { id: 'new-user-id', email: args.input.email };
      },
      createApiToken: () => ({
        token: SECRET_TOKEN,
        api_token: { id: TOKEN_ID },
      }),
      revokeApiToken: () => {
        throw ForbiddenAccess(ForbiddenErrorCode.ForbiddenAccess);
      },
      refreshUserPlatformToken: () => ({
        token: SECRET_TOKEN,
        api_token: { id: TOKEN_ID },
      }),
      logout: () => true,
    },
  },
});

describe('auditPlugin', () => {
  const server = new ApolloServer<Context>({ schema, plugins: [auditPlugin] });
  const infoSpy = vi.spyOn(logApp, 'info');
  const warnSpy = vi.spyOn(logApp, 'warn');

  beforeAll(async () => {
    await server.start();
  });
  afterEach(() => {
    infoSpy.mockClear();
    warnSpy.mockClear();
  });
  afterAll(async () => {
    await server.stop();
  });

  const run = (query: string, variables?: Record<string, unknown>) =>
    server.executeOperation(
      { query, variables },
      { contextValue: { user: ACTOR } as unknown as Context }
    );

  const auditLines = () =>
    [...infoSpy.mock.calls, ...warnSpy.mock.calls].filter(
      ([, , category]) => category === AppLogsCategory.AUDIT
    );

  it('should log one success line with the actor and the target when addUser succeeds', async () => {
    // Given / When
    await run(
      `mutation ($input: AddUserInput!) { addUser(input: $input) { id } }`,
      { input: { email: 'new@example.test', password: SECRET_PASSWORD } }
    );

    // Then
    expect(auditLines()).toHaveLength(1);
    expect(infoSpy).toHaveBeenCalledWith(
      'Audit: addUser',
      expect.objectContaining({
        audit_action: 'addUser',
        audit_result: 'success',
        actor_email: ACTOR.email,
        user: ACTOR,
        target_user_email: 'new@example.test',
        target_user_id: 'new-user-id',
      }),
      AppLogsCategory.AUDIT
    );
  });

  it('should log a failure line with the error code when the resolver refuses the call', async () => {
    // Given / When
    await run(
      `mutation { addUser(input: { email: "x@forbidden.test" }) { id } }`
    );

    // Then
    expect(auditLines()).toHaveLength(1);
    expect(warnSpy).toHaveBeenCalledWith(
      'Audit: addUser',
      expect.objectContaining({
        audit_result: 'failure',
        error_code: ForbiddenErrorCode.EmailOutsideOrganizationError,
        target_user_email: 'x@forbidden.test',
      }),
      AppLogsCategory.AUDIT
    );
  });

  it('should log a failure line when the variables are refused before any resolver runs', async () => {
    // Given / When
    await run(
      `mutation ($input: AddUserInput!) { addUser(input: $input) { id } }`,
      { input: { password: SECRET_PASSWORD } }
    );

    // Then
    expect(auditLines()).toHaveLength(1);
    expect(warnSpy).toHaveBeenCalledWith(
      'Audit: addUser',
      expect.objectContaining({ audit_result: 'failure' }),
      AppLogsCategory.AUDIT
    );
  });

  it('should audit a mutation hidden behind a fragment and an alias', async () => {
    // Given / When
    await run(
      `mutation { ...F } fragment F on Mutation { first: addUser(input: { email: "a@example.test" }) { id } }`
    );

    // Then
    expect(auditLines()).toHaveLength(1);
    expect(infoSpy).toHaveBeenCalledWith(
      'Audit: addUser',
      expect.objectContaining({ target_user_email: 'a@example.test' }),
      AppLogsCategory.AUDIT
    );
  });

  it('should log the id of the created API token and never the token itself', async () => {
    // Given / When
    await run(
      `mutation { createApiToken(input: { name: "ci", organization_id: "org-1", scope: "read" }) { token api_token { id } } }`
    );

    // Then
    expect(infoSpy).toHaveBeenCalledWith(
      'Audit: createApiToken',
      expect.objectContaining({
        audit_result: 'success',
        target_api_token_id: TOKEN_ID,
        target_organization_id: 'org-1',
        target_api_token_name: 'ci',
        target_api_token_scope: 'read',
      }),
      AppLogsCategory.AUDIT
    );
  });

  it('should log a failure for revokeApiToken when it is refused', async () => {
    // Given / When
    await run(`mutation { revokeApiToken(id: "tok-1") { id } }`);

    // Then
    expect(warnSpy).toHaveBeenCalledWith(
      'Audit: revokeApiToken',
      expect.objectContaining({
        audit_result: 'failure',
        error_code: ForbiddenErrorCode.ForbiddenAccess,
        target_api_token_id: 'tok-1',
      }),
      AppLogsCategory.AUDIT
    );
  });

  it('should log refreshUserPlatformToken without any target', async () => {
    // Given / When
    await run(`mutation { refreshUserPlatformToken { token } }`);

    // Then
    expect(infoSpy).toHaveBeenCalledWith(
      'Audit: refreshUserPlatformToken',
      expect.objectContaining({ audit_result: 'success' }),
      AppLogsCategory.AUDIT
    );
  });

  it('should never write a secret of the request or of the answer in an audit line', async () => {
    // Given / When
    await run(
      `mutation ($input: AddUserInput!) { addUser(input: $input) { id } }`,
      { input: { email: 'new@example.test', password: SECRET_PASSWORD } }
    );
    await run(
      `mutation { createApiToken(input: { name: "ci", organization_id: "org-1", scope: "read" }) { token } }`
    );
    await run(`mutation { refreshUserPlatformToken { token } }`);

    // Then
    const written = JSON.stringify(auditLines());
    expect(written).not.toContain(SECRET_PASSWORD);
    expect(written).not.toContain(SECRET_TOKEN);
  });

  it.each([
    { name: 'a mutation that is not audited', query: 'mutation { logout }' },
    { name: 'a query', query: '{ ping }' },
  ])('should log nothing for $name', async ({ query }) => {
    // Given / When
    await run(query);

    // Then
    expect(auditLines()).toHaveLength(0);
  });

  it('should bound the length of a target value sent by the client', async () => {
    // Given / When
    await run(`mutation ($id: String!) { revokeApiToken(id: $id) { id } }`, {
      id: 'x'.repeat(5000),
    });

    // Then
    const [, meta] = warnSpy.mock.calls[0];
    expect((meta as Record<string, string>).target_api_token_id).toHaveLength(
      200
    );
  });

  it('should audit every sensitive mutation the ticket names', () => {
    expect(Object.keys(AUDITED_MUTATIONS)).toEqual(
      expect.arrayContaining([
        'addUser',
        'registerPlatform',
        'refreshUserPlatformToken',
        'createApiToken',
        'revokeApiToken',
      ])
    );
  });
});
