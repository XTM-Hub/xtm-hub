import { ApolloServer } from '@apollo/server';
import { mergeTypeDefs } from '@graphql-tools/merge';
import { makeExecutableSchema } from '@graphql-tools/schema';
import { glob } from 'glob';
import { buildASTSchema } from 'graphql';
import fs from 'node:fs';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from 'vitest';
import { AppLogsCategory, logApp } from '../../utils/app-logger.util';
import { ForbiddenErrorCode } from '../../utils/error/error.code';
import { ForbiddenAccess } from '../../utils/error/error.util';
import { AUDITED_MUTATIONS, auditErrorCode, auditPlugin } from './audit';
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
  // Created before each test: the setup of the suite restores every spy after each test
  let infoSpy: MockInstance<typeof logApp.info>;
  let warnSpy: MockInstance<typeof logApp.warn>;

  beforeAll(async () => {
    await server.start();
  });
  beforeEach(() => {
    infoSpy = vi.spyOn(logApp, 'info');
    warnSpy = vi.spyOn(logApp, 'warn');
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

  it.each([
    ['skip', 'true', 0],
    ['skip', 'false', 1],
    ['include', 'false', 0],
    ['include', 'true', 1],
  ])(
    'should write %s lines for a mutation under @%s(if: %s)',
    async (directive, condition, lines) => {
      // Given / When
      await run(
        `mutation { addUser(input: { email: "a@example.test" }) @${directive}(if: ${condition}) { id } }`
      );

      // Then
      expect(auditLines()).toHaveLength(lines);
    }
  );

  it('should write no line for a mutation skipped by a variable, or in a skipped fragment', async () => {
    // Given / When
    await run(
      `mutation ($skip: Boolean!) { addUser(input: { email: "a@example.test" }) @skip(if: $skip) { id } }`,
      { skip: true }
    );
    await run(
      `mutation { ...F @skip(if: true) } fragment F on Mutation { addUser(input: { email: "a@example.test" }) { id } }`
    );

    // Then
    expect(auditLines()).toHaveLength(0);
  });

  it('should write one line for a field repeated under the same response key', async () => {
    // Given the same root field written many times, which GraphQL merges into one execution
    const repeated = Array.from(
      { length: 400 },
      () => `addUser(input: { email: "a@example.test" }) { id }`
    ).join(' ');

    // When
    await run(`mutation { ${repeated} }`);

    // Then
    expect(auditLines()).toHaveLength(1);
  });

  it('should write one line per alias of the same field', async () => {
    // Given
    const query = `mutation {
      first: addUser(input: { email: "a@example.test" }) { id }
      second: addUser(input: { email: "b@example.test" }) { id }
    }`;

    // When
    await run(query);

    // Then
    expect(auditLines()).toHaveLength(2);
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

  it('should log the code of a validation error, not the message that repeats the value', async () => {
    // Given a variable of the wrong shape, whose message repeats what the client sent
    const variables = {
      input: { email: 'a@example.test', password: [SECRET_PASSWORD] },
    };

    // When
    await run(
      `mutation ($input: AddUserInput!) { addUser(input: $input) { id } }`,
      variables
    );

    // Then
    const [, meta] = warnSpy.mock.calls[0];
    expect(meta).toMatchObject({ error_code: 'BAD_USER_INPUT' });
    expect(JSON.stringify(warnSpy.mock.calls)).not.toContain(SECRET_PASSWORD);
  });

  it('should log the code of the API when a resolver fails with one', async () => {
    // Given / When
    await run(
      `mutation { addUser(input: { email: "x@forbidden.test" }) { id } }`
    );

    // Then
    expect(warnSpy.mock.calls[0][1]).toMatchObject({
      error_code: ForbiddenErrorCode.EmailOutsideOrganizationError,
    });
  });
});

describe('auditErrorCode', () => {
  it.each([
    [
      'a code of the API',
      {
        message: ForbiddenErrorCode.ForbiddenAccess,
        extensions: { code: 'X' },
      },
      ForbiddenErrorCode.ForbiddenAccess,
    ],
    [
      'a message that is not a code, with the code of the error',
      {
        message: `Variable "$input" got invalid value "${SECRET_PASSWORD}"`,
        extensions: { code: 'BAD_USER_INPUT' },
      },
      'BAD_USER_INPUT',
    ],
    [
      'a message that is not a code, with no code',
      { message: SECRET_PASSWORD },
      'UNKNOWN_ERROR',
    ],
  ])('should answer %s', (_description, error, expected) => {
    // Given
    // error comes from the dataset

    // When
    const code = auditErrorCode(error);

    // Then
    expect(code).toBe(expected);
  });
});

describe('the audited mutations', () => {
  const USER_ID = '11111111-1111-4111-8111-111111111111';
  const ORGANIZATION_ID = '22222222-2222-4222-8222-222222222222';

  it.each([
    [
      'login',
      { email: 'a@example.test', password: SECRET_PASSWORD },
      { id: USER_ID },
      { user_email: 'a@example.test', user_id: USER_ID },
    ],
    [
      'login',
      { email: SECRET_PASSWORD, password: SECRET_PASSWORD },
      undefined,
      {},
    ],
    [
      'editUserCapabilities',
      { id: USER_ID, input: { capabilities: ['BYPASS', 'MANAGE_USERS'] } },
      undefined,
      { user_id: USER_ID, capabilities: 'BYPASS,MANAGE_USERS' },
    ],
    [
      'registerPlatform',
      {
        input: {
          platform: {
            id: 'p-1',
            url: 'https://user:secret-pass@platform.example.test:8443/path?token=abc',
          },
          identifier: 'openCTI',
        },
      },
      undefined,
      {
        platform_id: 'p-1',
        platform_url: 'https://platform.example.test:8443',
        platform_identifier: 'openCTI',
      },
    ],
    ['resetPassword', {}, undefined, {}],
    [
      'changeSelectedOrganization',
      { organization_id: ORGANIZATION_ID },
      undefined,
      { organization_id: ORGANIZATION_ID },
    ],
    [
      'deleteOrganization',
      { id: ORGANIZATION_ID },
      undefined,
      { organization_id: ORGANIZATION_ID },
    ],
    [
      'removeUserFromOrganization',
      { user_id: USER_ID, organization_id: ORGANIZATION_ID },
      undefined,
      { user_id: USER_ID, organization_id: ORGANIZATION_ID },
    ],
    [
      'bulkRemovePendingUserFromOrganization',
      { input: { ids: ['a', 'b'], excludedIds: ['c'], searchTerm: 'secret' } },
      undefined,
      { user_count: '2', excluded_count: '1' },
    ],
    [
      'addRolePortal',
      { input: { name: 'Auditor', capabilities: ['BYPASS', 'MANAGE_USERS'] } },
      undefined,
      { role_name: 'Auditor', capabilities: 'BYPASS,MANAGE_USERS' },
    ],
    [
      'addUserService',
      {
        service_instance_id: 'si-1',
        input: {
          email: ['a@example.test', 'b@example.test'],
          subscription_id: 'sub-1',
          capabilities: ['ACCESS'],
        },
      },
      undefined,
      {
        service_instance_id: 'si-1',
        subscription_id: 'sub-1',
        user_count: '2',
        capabilities: 'ACCESS',
      },
    ],
    [
      'removeUsersFromBundleGroups',
      { serviceInstanceId: 'si-1', userIds: ['a', 'b', 'c'] },
      undefined,
      { service_instance_id: 'si-1', user_count: '3' },
    ],
    [
      'deleteSubscriptions',
      { subscription_ids: ['a', 'b'] },
      undefined,
      { subscription_count: '2' },
    ],
  ] as const)(
    'should pick only the identifiers of %s',
    (action, args, data, expected) => {
      // Given
      const config = AUDITED_MUTATIONS[action];

      // When
      const target = config?.target(args, data);

      // Then
      expect(target).toEqual(expected);
      expect(JSON.stringify(target)).not.toContain(SECRET_PASSWORD);
      expect(JSON.stringify(target)).not.toContain('secret');
    }
  );

  it('should audit the user, organization, access, platform and API token mutations', () => {
    expect(Object.keys(AUDITED_MUTATIONS)).toEqual(
      expect.arrayContaining([
        'addUser',
        'deleteUser',
        'login',
        'resetPassword',
        'deleteOrganization',
        'removeUserFromOrganization',
        'removePendingUserFromOrganization',
        'bulkRemovePendingUserFromOrganization',
        'changeSelectedOrganization',
        'removeUsersFromBundleGroups',
        'registerPlatform',
        'refreshUserPlatformToken',
        'createApiToken',
        'revokeApiToken',
      ])
    );
  });

  // The mutations that leave no audit line: they change content or product data, or run for the platform itself, and
  // none changes who can sign in, what an account may do, or a credential. A new mutation is in neither list until
  // someone decides which side it is on
  const NOT_AUDITED_MUTATIONS = [
    // Content and product data
    'saveContentTranslationDraft',
    'publishContentTranslationDrafts',
    'discardContentTranslationDrafts',
    'createCompetitor',
    'updateCompetitor',
    'deleteCompetitor',
    'giveDeploymentFeedback',
    'createDeploymentRequest',
    'updateDeploymentRequest',
    'reorderDeploymentRequestInQueue',
    'cancelDeploymentRequest',
    'adminCancelDeploymentRequest',
    'updateDeploymentQuotaCapacity',
    'updateServiceGroups',
    'createDocument',
    'updateDocument',
    'deleteDocument',
    'incrementShareNumberDocument',
    'voteForFeature',
    'createVotingRound',
    'updateVotingRound',
    'setVotingRoundStatus',
    'deleteVotingRound',
    'createVotableFeature',
    'updateVotableFeature',
    'deleteVotableFeature',
    'newProductVersion',
    'consumeProvisionedNewsFeedItems',
    'deleteNewsFeedItem',
    'editSeoServiceInstance',
    'addServicePicture',
    'updatePlatformServiceMetadata',
    'ingestManifestFragments',
    'generateManifest',
    'addSolutionCategory',
    'editSolutionCategory',
    'deleteSolutionCategory',
    'addUseCase',
    'editUseCase',
    'deleteUseCase',
    'createEpic',
    'updateEpic',
    'deleteEpic',
    // The caller's own profile, and what the frontend or the platforms report
    'editMeUser',
    'uploadUserPicture',
    'logout',
    'contactUs',
    'frontendErrorLog',
    'sendTelemetryEvent',
    'refreshPlatformRegistrationConnectivityStatus',
    'refreshPlatformRegistrationConnectivityStatusSingleTenant',
    'refreshPlatformRegistrationConnectivityStatusAllTenants',
    'autoRegisterPlatform',
    'upsertSaasManagerInstances',
    'purgeSaasManagerInstances',
  ];

  it('should classify every mutation of the schema as audited or as not audited', async () => {
    // Given
    const typeDefs = (await glob('src/**/*.graphql'))
      .sort()
      .map((file) => fs.readFileSync(file, 'utf-8'));
    const mutations = Object.keys(
      buildASTSchema(mergeTypeDefs(typeDefs) as never)
        .getMutationType()
        ?.getFields() ?? {}
    );

    // When
    const unclassified = mutations.filter(
      (name) =>
        !Object.hasOwn(AUDITED_MUTATIONS, name) &&
        !NOT_AUDITED_MUTATIONS.includes(name)
    );
    const unknown = [
      ...Object.keys(AUDITED_MUTATIONS),
      ...NOT_AUDITED_MUTATIONS,
    ].filter((name) => !mutations.includes(name));
    const both = NOT_AUDITED_MUTATIONS.filter((name) =>
      Object.hasOwn(AUDITED_MUTATIONS, name)
    );

    // Then
    expect({ unclassified, unknown, both }).toEqual({
      unclassified: [],
      unknown: [],
      both: [],
    });
  });
});
