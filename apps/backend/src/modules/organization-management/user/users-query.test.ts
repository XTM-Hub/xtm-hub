import { toGlobalId } from 'graphql-relay/node/node.js';
import { v4 as uuidv4 } from 'uuid';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../../tests/helper/test.helper';
import { TEST_ORGANIZATIONS } from '../../../../tests/tests.const';
import {
  ApiTokenScope,
  OrganizationCapability,
} from '../../../__generated__/resolvers-types';
import { OrganizationId } from '../../../model/kanel/public/Organization';
import { UserId } from '../../../model/kanel/public/User';
import { ROLE_ADMIN } from '../../../portal.const';
import { ROLE_REQUIREMENTS_NOT_MET_MESSAGE } from '../../../security/directive-graphql/directive.model';
import { ErrorType } from '../../../utils/error/error.type';
import { UserDomain } from './user-domain/user.domain';

// Issue #4558: the users query, the user directory, is restricted to organization administrators: ADMINISTRATE_ORGANIZATION
// or MANAGE_ACCESS on the selected organization, or BYPASS. Without the platform administrator role, it answers the
// users of the selected organization only.
//
// Not the access matrix: users keeps its @auth directive, whose refusals carry a sentence as their message
// (ROLE_REQUIREMENTS_NOT_MET_MESSAGE, or the one of an unauthenticated caller) where the matrix expects the denial
// code. The table below calls it, with useGraphqlAs, as every persona the matrix builds for these capabilities, and
// asserts the refusal of the directive and that no user is loaded. It moves to the matrix with the query, when the
// query moves to @Guarded.
const FILIGRAN_ID = TEST_ORGANIZATIONS.FILIGRAN.ID;
const SECOND_ID = TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID;

// The message of the @auth directive for a caller with no session, or a disabled one (directive.resolver.ts)
const NOT_AUTHENTICATED_MESSAGE = 'Not authorized: You are not authenticated';

const CAPABILITIES = {
  organization: [
    OrganizationCapability.AdministrateOrganization,
    OrganizationCapability.ManageAccess,
  ],
};

const USERS_QUERY = `query ($searchTerm: String) {
  users(first: 10, orderBy: email, orderMode: asc, searchTerm: $searchTerm) {
    edges { node { id } }
  }
}`;

type UsersData = { users: { edges: { node: { id: string } }[] } };
type FormattedErrors = readonly {
  message: string;
  extensions?: { code?: unknown };
}[];
type Response = { data?: unknown; errors?: FormattedErrors };

type Cleanup = () => Promise<void>;
const cleanups: Cleanup[] = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) {
    await cleanup();
  }
  vi.restoreAllMocks();
});

const idsOf = (data: unknown) =>
  (data as UsersData).users.edges.map(({ node }) => node.id);

const expectRefused = (
  { data, errors }: Response,
  loadSpy: ReturnType<typeof vi.spyOn>,
  refusal: { message: string; code: ErrorType }
) => {
  expect(data).toBeNull();
  expect(errors).toMatchObject([
    { message: refusal.message, extensions: { code: refusal.code } },
  ]);
  expect(loadSpy).not.toHaveBeenCalled();
};

const FORBIDDEN = {
  message: ROLE_REQUIREMENTS_NOT_MET_MESSAGE,
  code: ErrorType.ForbiddenAccess,
};
const UNAUTHENTICATED = {
  message: NOT_AUTHENTICATED_MESSAGE,
  code: ErrorType.Unauthenticated,
};

// Members of their own, sharing an email prefix the search narrows the page to: no seeded user is changed, and the
// page does not depend on how many users the organizations have
const insertMembers = async (organizationIds: OrganizationId[]) => {
  const searchTerm = `users-query-${uuidv4()}`;
  const idOf: Partial<Record<OrganizationId, string>> = {};
  for (const organizationId of organizationIds) {
    const { user } = await TestHelper.user.insertInOrganization(
      organizationId,
      { email: `${searchTerm}-${organizationId}@users-query-test.io` }
    );
    idOf[organizationId] = toGlobalId('User', user.id);
    cleanups.push(async () => {
      await TestHelper.user_Organization.delete({ user_id: user.id });
      await TestHelper.user.delete({ id: user.id });
    });
  }
  return { searchTerm, idOf };
};

describe('users query - access per persona', () => {
  const executeAs = TestHelper.useGraphqlAs({ capabilities: CAPABILITIES });

  it.each([
    'holds:organization:ADMINISTRATE_ORGANIZATION',
    'holds:organization:ADMINISTRATE_ORGANIZATION.token',
    'holds:organization:MANAGE_ACCESS',
    'holds:organization:MANAGE_ACCESS.token',
    'secondOrgaAdmin',
    'secondOrgaAdmin.token',
    'platformAdmin',
  ] as const)(
    'should answer the users and load them once when the caller is %s',
    async (persona) => {
      // Given
      const loadSpy = vi.spyOn(UserDomain, 'loadUserConnection');

      // When
      const { data, errors } = await executeAs(persona, USERS_QUERY, {});

      // Then
      expect(errors).toBeUndefined();
      expect(idsOf(data).length).toBeGreaterThan(0);
      expect(loadSpy).toHaveBeenCalledTimes(1);
    }
  );

  it.each([
    'filigranMember',
    'filigranMember.token',
    'otherOrganizationCapabilitiesHolder',
    'otherPortalCapabilitiesHolder',
  ] as const)(
    'should refuse with FORBIDDEN_ACCESS and load no user when the caller is %s',
    async (persona) => {
      // Given
      const loadSpy = vi.spyOn(UserDomain, 'loadUserConnection');

      // When
      const response = await executeAs(persona, USERS_QUERY, {});

      // Then
      expectRefused(response, loadSpy, FORBIDDEN);
    }
  );

  it.each([
    'anonymous',
    'system',
    'platform',
    'platform.assertion',
    'platform.refusedAssertion',
  ] as const)(
    'should refuse with UNAUTHENTICATED and load no user when the caller is %s',
    async (persona) => {
      // Given
      const loadSpy = vi.spyOn(UserDomain, 'loadUserConnection');

      // When
      const response = await executeAs(persona, USERS_QUERY, {});

      // Then
      expectRefused(response, loadSpy, UNAUTHENTICATED);
    }
  );
});

describe('users query - users of the selected organization only', () => {
  const executeAs = TestHelper.useGraphqlAs();

  it.each(['secondOrgaAdmin', 'secondOrgaAdmin.token'] as const)(
    'should answer the users of SECOND ORGA and none of Filigran when the caller is %s',
    async (persona) => {
      // Given a user of each organization, both matching the search
      const { searchTerm, idOf } = await insertMembers([
        FILIGRAN_ID,
        SECOND_ID,
      ]);

      // When
      const { data, errors } = await executeAs(persona, USERS_QUERY, {
        searchTerm,
      });

      // Then
      expect(errors).toBeUndefined();
      expect(idsOf(data)).toEqual([idOf[SECOND_ID]]);
    }
  );
});

// A caller this file owns, member of each organization with the capabilities given there
const insertCaller = async (
  memberships: {
    organizationId: OrganizationId;
    capabilities: OrganizationCapability[];
  }[]
) => {
  const user = await TestHelper.user.insert({
    email: `users-query-caller-${uuidv4()}@users-query-test.io`,
    selected_organization_id: SECOND_ID,
  });
  cleanups.push(async () => {
    await TestHelper.user.delete({ id: user.id });
  });
  for (const { organizationId, capabilities } of memberships) {
    const userOrganization = await TestHelper.user_Organization.create({
      user_id: user.id,
      organization_id: organizationId,
    });
    for (const name of capabilities) {
      await TestHelper.user_OrganizationCapability.create({
        user_organization_id: userOrganization!.id,
        name,
      });
    }
    cleanups.push(async () => {
      await TestHelper.user_OrganizationCapability.delete({
        user_organization_id: userOrganization!.id,
      });
      await TestHelper.user_Organization.delete({ id: userOrganization!.id });
    });
  }
  return user;
};

const grantPlatformAdministratorRole = async (userId: UserId) => {
  await TestHelper.user_RolePortal.create({
    user_id: userId,
    role_portal_id: ROLE_ADMIN.id,
  });
  cleanups.push(async () => {
    await TestHelper.user_RolePortal.delete({ user_id: userId });
  });
};

const sendAdminTokenOfFiligran = async (userId: UserId) => {
  const sent = await TestHelper.apiToken.send({
    userId,
    organizationId: FILIGRAN_ID,
    scope: ApiTokenScope.Admin,
  });
  cleanups.push(sent.cleanup);
  return sent;
};

// Each caller selects SECOND ORGA in its session: only the token, bound to Filigran, picks the organization
describe('users query - API token of an administrator', () => {
  const executeAsToken = TestHelper.useGraphqlAsToken();

  it('should answer the users of the organization of the token only when its user holds MANAGE_ACCESS on both organizations', async () => {
    // Given a user of each organization, and an admin token of Filigran
    const { searchTerm, idOf } = await insertMembers([FILIGRAN_ID, SECOND_ID]);
    const caller = await insertCaller([
      {
        organizationId: FILIGRAN_ID,
        capabilities: [OrganizationCapability.ManageAccess],
      },
      {
        organizationId: SECOND_ID,
        capabilities: [OrganizationCapability.ManageAccess],
      },
    ]);
    const sent = await sendAdminTokenOfFiligran(caller.id);

    // When
    const { data, errors } = await executeAsToken(sent, USERS_QUERY, {
      searchTerm,
    });

    // Then
    expect(errors).toBeUndefined();
    expect(idsOf(data)).toEqual([idOf[FILIGRAN_ID]]);
  });

  it('should answer the users of the organization of the token only when its user has the platform administrator role', async () => {
    // Given a user of each organization, and an admin token of Filigran of a platform administrator who administrates
    // Filigran: the token carries neither BYPASS nor the role
    const { searchTerm, idOf } = await insertMembers([FILIGRAN_ID, SECOND_ID]);
    const caller = await insertCaller([
      {
        organizationId: FILIGRAN_ID,
        capabilities: [OrganizationCapability.AdministrateOrganization],
      },
    ]);
    await grantPlatformAdministratorRole(caller.id);
    const sent = await sendAdminTokenOfFiligran(caller.id);

    // When
    const { data, errors } = await executeAsToken(sent, USERS_QUERY, {
      searchTerm,
    });

    // Then
    expect(errors).toBeUndefined();
    expect(idsOf(data)).toEqual([idOf[FILIGRAN_ID]]);
  });

  it('should refuse with FORBIDDEN_ACCESS and load no user when the user of the token holds MANAGE_ACCESS on another organization only', async () => {
    // Given an admin token of Filigran, whose user is a plain member of Filigran and holds MANAGE_ACCESS on SECOND ORGA
    const caller = await insertCaller([
      { organizationId: FILIGRAN_ID, capabilities: [] },
      {
        organizationId: SECOND_ID,
        capabilities: [OrganizationCapability.ManageAccess],
      },
    ]);
    const sent = await sendAdminTokenOfFiligran(caller.id);
    const loadSpy = vi.spyOn(UserDomain, 'loadUserConnection');

    // When
    const response = await executeAsToken(sent, USERS_QUERY, {});

    // Then
    expectRefused(response, loadSpy, FORBIDDEN);
  });
});
