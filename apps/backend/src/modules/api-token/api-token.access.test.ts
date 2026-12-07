import { ApolloServerErrorCode } from '@apollo/server/errors';
import { toGlobalId } from 'graphql-relay/node/node.js';
import { v4 as uuidv4 } from 'uuid';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import { ACCESS_MATRIX, TEST_ORGANIZATIONS } from '../../../tests/tests.const';
import {
  ApiTokenScope,
  OrganizationCapability,
} from '../../__generated__/resolvers-types';
import { ApiTokenId } from '../../model/kanel/public/ApiToken';
import {
  BadRequestErrorCode,
  ForbiddenErrorCode,
  NotFoundErrorCode,
  UnauthenticatedErrorCode,
} from '../../utils/error/error.code';
import { ErrorType } from '../../utils/error/error.type';
import { ApiTokenApp } from './api-token.app';
import { ApiTokenDomain, ApiTokenWithNames } from './api-token.domain';

const FILIGRAN = TEST_ORGANIZATIONS.FILIGRAN;
const SECOND = TEST_ORGANIZATIONS.SECOND_ORGANIZATION;

const FILIGRAN_MEMBER = ACCESS_MATRIX.USERS.FILIGRAN_MEMBER.ID;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('apiTokens query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query { apiTokens { name } }`,
    guarded: () => vi.spyOn(ApiTokenApp, 'listOwn').mockResolvedValue([]),
    expected: TestHelper.expectedAccess.LOGGED_IN,
    prepare: () =>
      Promise.resolve({
        variables: {},
        expectedData: { apiTokens: [] },
        cleanup: () => Promise.resolve(),
      }),
  });
});

describe('organizationApiTokens query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query { organizationApiTokens { name } }`,
    guarded: () =>
      vi.spyOn(ApiTokenApp, 'listOrganization').mockResolvedValue([]),
    capabilities: {
      organization: [OrganizationCapability.AdministrateOrganization],
    },
    // secondOrgaAdmin is allowed because it acts on its own organization: the data is mocked, so the matrix says
    // nothing about which tokens it gets. A token keeps the organization capabilities of its user for the admin scope
    // only
    expected: {
      anonymous: UnauthenticatedErrorCode.Unauthenticated,
      filigranMember: ForbiddenErrorCode.MissingCapabilityOnOrganization,
      secondOrgaAdmin: 'allowed',
      'secondOrgaAdmin.token': 'allowed',
      platformAdmin: 'allowed',
      system: UnauthenticatedErrorCode.Unauthenticated,
      platform: UnauthenticatedErrorCode.Unauthenticated,
      'platform.assertion': UnauthenticatedErrorCode.Unauthenticated,
      'platform.refusedAssertion': UnauthenticatedErrorCode.Unauthenticated,
      otherPortalCapabilitiesHolder:
        ForbiddenErrorCode.MissingCapabilityOnOrganization,
      otherOrganizationCapabilitiesHolder:
        ForbiddenErrorCode.MissingCapabilityOnOrganization,
      'holds:organization:ADMINISTRATE_ORGANIZATION': 'allowed',
      'holds:organization:ADMINISTRATE_ORGANIZATION.token': 'allowed',
    },
    prepare: () =>
      Promise.resolve({
        variables: {},
        expectedData: { organizationApiTokens: [] },
        cleanup: () => Promise.resolve(),
      }),
  });
});

describe('currentApiToken query', () => {
  // Not a matrix: the function behind it is only called for a token, a session answers null
  const operation = `query { currentApiToken { id scope organization_id } }`;
  const executeAs = TestHelper.useGraphqlAs();
  const executeAsToken = TestHelper.useGraphqlAsToken();

  it('should refuse an anonymous visitor with UNAUTHENTICATED', async () => {
    // When
    const { errors } = await executeAs('anonymous', operation, {});

    // Then
    expect(errors).toMatchObject([
      {
        message: UnauthenticatedErrorCode.Unauthenticated,
        extensions: { code: ErrorType.Unauthenticated },
      },
    ]);
  });

  it('should answer null to a session', async () => {
    // When
    const { data, errors } = await executeAs('filigranMember', operation, {});

    // Then
    expect(errors).toBeUndefined();
    expect(data).toEqual({ currentApiToken: null });
  });

  it.each([
    {
      scope: ApiTokenScope.Read,
      userId: SECOND.USERS.ADMIN_ORGA.ID,
      organizationId: SECOND.ID,
    },
    {
      scope: ApiTokenScope.ReadWrite,
      userId: FILIGRAN_MEMBER,
      organizationId: FILIGRAN.ID,
    },
    {
      scope: ApiTokenScope.Admin,
      userId: SECOND.USERS.ADMIN_ORGA.ID,
      organizationId: SECOND.ID,
    },
  ])(
    'should answer a $scope token its own token',
    async ({ scope, userId, organizationId }) => {
      // Given
      const sent = await TestHelper.apiToken.send({
        userId,
        organizationId,
        scope,
      });

      try {
        // When
        const { data, errors } = await executeAsToken(sent, operation, {});

        // Then
        expect(errors).toBeUndefined();
        expect(data).toEqual({
          currentApiToken: {
            id: sent.tokenId,
            scope,
            organization_id: organizationId,
          },
        });
      } finally {
        await sent.cleanup();
      }
    }
  );
});

describe('createApiToken mutation', () => {
  const created: { token: string; api_token: ApiTokenWithNames } = {
    token: 'xhp_created-secret',
    api_token: {
      id: 'f7a1c0de-0000-4000-8000-000000000002' as ApiTokenId,
      user_id: FILIGRAN_MEMBER,
      organization_id: FILIGRAN.ID,
      name: 'Copilot',
      token_prefix: 'xhp_created',
      token_hash: 'never exposed',
      scope: ApiTokenScope.ReadWrite,
      expires_at: new Date('2027-01-01T00:00:00Z'),
      last_used_at: null,
      created_at: new Date('2026-11-18T00:00:00Z'),
      revoked_at: null,
      organization_name: FILIGRAN.NAME,
      user_email: ACCESS_MATRIX.USERS.FILIGRAN_MEMBER.EMAIL,
    },
  };

  const CREATE_OPERATION = `mutation ($input: CreateApiTokenInput!) {
    createApiToken(input: $input) { token api_token { name organization_id } }
  }`;
  const createVariables = () => ({
    input: {
      name: 'Copilot',
      scope: ApiTokenScope.ReadWrite,
      organization_id: FILIGRAN.ID,
      expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });
  const createdData = {
    createApiToken: {
      token: created.token,
      api_token: { name: 'Copilot', organization_id: FILIGRAN.ID },
    },
  };

  // The organization of the request is the one named, not the selected one. A BYPASS caller who is no member of it
  // passes no better than anyone else. A token never creates a token, scope aside
  TestHelper.expectAccessMatrix({
    operation: CREATE_OPERATION,
    guarded: () => vi.spyOn(ApiTokenApp, 'create').mockResolvedValue(created),
    expected: {
      anonymous: UnauthenticatedErrorCode.Unauthenticated,
      filigranMember: 'allowed',
      'filigranMember.token': ForbiddenErrorCode.NotAllowedWithApiToken,
      secondOrgaAdmin: NotFoundErrorCode.NotFound,
      'secondOrgaAdmin.token': ForbiddenErrorCode.NotAllowedWithApiToken,
      platformAdmin: NotFoundErrorCode.NotFound,
      system: UnauthenticatedErrorCode.Unauthenticated,
      platform: UnauthenticatedErrorCode.Unauthenticated,
      'platform.assertion': UnauthenticatedErrorCode.Unauthenticated,
      'platform.refusedAssertion': UnauthenticatedErrorCode.Unauthenticated,
      otherPortalCapabilitiesHolder: 'allowed',
      otherOrganizationCapabilitiesHolder: 'allowed',
    },
    prepare: () =>
      Promise.resolve({
        variables: createVariables(),
        expectedData: createdData,
        cleanup: () => Promise.resolve(),
      }),
  });

  describe('when the organization named is not the selected one', () => {
    const executeAsUser = TestHelper.useGraphqlAsUser();

    it('should allow a member of both organizations to create a token for Filigran while SECOND ORGA is selected', async () => {
      // Given a member of Filigran and SECOND ORGA whose selected organization is SECOND ORGA
      const { user } = await TestHelper.user.insertInOrganization(SECOND.ID, {
        selected_organization_id: SECOND.ID,
      });
      await TestHelper.user_Organization.create({
        user_id: user.id,
        organization_id: FILIGRAN.ID,
      });
      const create = vi.spyOn(ApiTokenApp, 'create').mockResolvedValue(created);

      try {
        // When
        const { data, errors } = await executeAsUser(
          user.id,
          CREATE_OPERATION,
          createVariables()
        );

        // Then
        expect(errors).toBeUndefined();
        expect(data).toMatchObject(createdData);
        expect(create).toHaveBeenCalledTimes(1);
      } finally {
        await TestHelper.user_Organization.delete({ user_id: user.id });
        await TestHelper.user.delete({ id: user.id });
      }
    });
  });
});

const REVOKE_OPERATION = `mutation ($id: ApiTokenId!) { revokeApiToken(id: $id) { id } }`;

describe('revokeApiToken mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: REVOKE_OPERATION,
    guarded: () => vi.spyOn(ApiTokenApp, 'revoke'),
    capabilities: {
      organization: [OrganizationCapability.AdministrateOrganization],
    },
    // A token of Filigran owned by filigranMember: its owner is allowed, so is an administrator of Filigran, and
    // otherFiligranMember, a member with the same rights who is not the owner, is refused
    expected: {
      anonymous: UnauthenticatedErrorCode.Unauthenticated,
      filigranMember: 'allowed',
      otherFiligranMember: ForbiddenErrorCode.MissingCapabilityOnOrganization,
      secondOrgaAdmin: NotFoundErrorCode.NotFound,
      'secondOrgaAdmin.token': NotFoundErrorCode.NotFound,
      platformAdmin: NotFoundErrorCode.NotFound,
      system: UnauthenticatedErrorCode.Unauthenticated,
      platform: UnauthenticatedErrorCode.Unauthenticated,
      'platform.assertion': UnauthenticatedErrorCode.Unauthenticated,
      'platform.refusedAssertion': UnauthenticatedErrorCode.Unauthenticated,
      otherPortalCapabilitiesHolder:
        ForbiddenErrorCode.MissingCapabilityOnOrganization,
      otherOrganizationCapabilitiesHolder:
        ForbiddenErrorCode.MissingCapabilityOnOrganization,
      'holds:organization:ADMINISTRATE_ORGANIZATION': 'allowed',
      'holds:organization:ADMINISTRATE_ORGANIZATION.token': 'allowed',
    },
    prepare: async ({ filigranMember }) => {
      const { apiToken, cleanup } = await TestHelper.apiToken.create({
        userId: filigranMember,
        organizationId: FILIGRAN.ID,
      });
      return {
        variables: { id: apiToken.id },
        expectedData: {
          revokeApiToken: { id: toGlobalId('ApiToken', apiToken.id) },
        },
        cleanup,
      };
    },
  });

  describe('refusals that leave the token active', () => {
    const operation = REVOKE_OPERATION;
    const executeAs = TestHelper.useGraphqlAs();

    const expectNotFound = (errors: unknown) =>
      expect(errors).toMatchObject([
        {
          message: NotFoundErrorCode.NotFound,
          extensions: { code: ErrorType.NotFound },
        },
      ]);

    const expectActive = async (id: ApiTokenId) =>
      expect(await ApiTokenDomain.loadById(id)).toMatchObject({
        id,
        revoked_at: null,
      });

    it('should answer NOT_FOUND for an unknown token', async () => {
      // Given
      const revoke = vi.spyOn(ApiTokenApp, 'revoke');

      // When
      const { errors } = await executeAs('filigranMember', operation, {
        id: uuidv4(),
      });

      // Then
      expectNotFound(errors);
      expect(revoke).not.toHaveBeenCalled();
    });

    it('should answer a bad request, without a database error, for an id that is not a uuid', async () => {
      // Given
      const revoke = vi.spyOn(ApiTokenApp, 'revoke');
      const loadById = vi.spyOn(ApiTokenDomain, 'loadById');

      // When
      const { errors } = await executeAs('secondOrgaAdmin', operation, {
        id: 'not-a-uuid',
      });

      // Then the id scalar refuses it before any resolver or query runs
      expect(errors).toMatchObject([
        {
          message: expect.stringContaining(
            BadRequestErrorCode.InvalidIdentifier
          ),
          extensions: { code: ApolloServerErrorCode.BAD_USER_INPUT },
        },
      ]);
      expect(loadById).not.toHaveBeenCalled();
      expect(revoke).not.toHaveBeenCalled();
    });

    it('should answer NOT_FOUND to the owner who does not belong to the organization of the token', async () => {
      // Given secondOrgaAdmin, who owns a token of Filigran, which it does not belong to
      const { apiToken, cleanup } = await TestHelper.apiToken.create({
        userId: SECOND.USERS.ADMIN_ORGA.ID,
        organizationId: FILIGRAN.ID,
      });

      try {
        // When
        const { errors } = await executeAs('secondOrgaAdmin', operation, {
          id: apiToken.id,
        });

        // Then
        expectNotFound(errors);
        await expectActive(apiToken.id);
      } finally {
        await cleanup();
      }
    });

    it('should answer NOT_FOUND to a token of an organization revoking the token its user owns in another organization', async () => {
      // Given the token of secondOrgaAdmin for SECOND ORGA, and the token of the same user for their personal space
      const { apiToken, cleanup } = await TestHelper.apiToken.create({
        userId: SECOND.USERS.ADMIN_ORGA.ID,
        organizationId: SECOND.USERS.ADMIN_ORGA.PERSONAL_SPACE_ID,
      });

      try {
        // When
        const { errors } = await executeAs('secondOrgaAdmin.token', operation, {
          id: apiToken.id,
        });

        // Then
        expectNotFound(errors);
        await expectActive(apiToken.id);
      } finally {
        await cleanup();
      }
    });
  });

  describe('when called with a read API token', () => {
    const executeAsToken = TestHelper.useGraphqlAsToken();

    it('should be refused with READ_ONLY_API_TOKEN, before the guard and the resolver run', async () => {
      // Given
      const sent = await TestHelper.apiToken.send({
        userId: FILIGRAN_MEMBER,
        organizationId: FILIGRAN.ID,
        scope: ApiTokenScope.Read,
      });
      const revoke = vi.spyOn(ApiTokenApp, 'revoke');

      try {
        // When
        const { errors } = await executeAsToken(sent, REVOKE_OPERATION, {
          id: uuidv4(),
        });

        // Then
        expect(errors).toMatchObject([
          {
            message: ForbiddenErrorCode.ReadOnlyApiToken,
            extensions: { code: ErrorType.ForbiddenAccess },
          },
        ]);
        expect(revoke).not.toHaveBeenCalled();
      } finally {
        await sent.cleanup();
      }
    });
  });
});
