import { toGlobalId } from 'graphql-relay/node/node.js';
import { v4 as uuidv4 } from 'uuid';
import { afterEach, describe, expect, it, MockInstance, vi } from 'vitest';
import { TestHelper } from '../../../../tests/helper/test.helper';
import { TEST_ORGANIZATIONS } from '../../../../tests/tests.const';
import {
  ApiTokenScope,
  OrganizationCapability,
  ServiceRestriction,
} from '../../../__generated__/resolvers-types';
import { OrganizationId } from '../../../model/kanel/public/Organization';
import { UserId } from '../../../model/kanel/public/User';
import { ROLE_ADMIN } from '../../../portal.const';
import { ForbiddenErrorCode } from '../../../utils/error/error.code';
import { ErrorType } from '../../../utils/error/error.type';
import { OrganizationHelper } from '../organization/organization.helper';
import { UserDomain } from './user-domain/user.domain';

// Issue #4558: the users query, the user directory, is restricted to organization administrators: ADMINISTRATE_ORGANIZATION
// or MANAGE_ACCESS on the selected organization, or BYPASS. Without the platform administrator role, it answers the
// users of the selected organization only.
//
// Who may call it is the access matrix of user.access.test.ts. This file covers what the matrix cannot carry: the rows
// each caller gets, the callers whose capabilities no persona holds (a service manager, MANAGE_ACCESS on another
// organization only), and the API token of a user whose session selects another organization than the token.
const FILIGRAN_ID = TEST_ORGANIZATIONS.FILIGRAN.ID;
const SECOND_ID = TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID;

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
  loadSpy: MockInstance,
  refusal: { message: string; code: ErrorType }
) => {
  expect(data).toBeNull();
  expect(errors).toMatchObject([
    { message: refusal.message, extensions: { code: refusal.code } },
  ]);
  expect(loadSpy).not.toHaveBeenCalled();
};

// The denial of the guard: its code is the message
const MISSING_CAPABILITY = {
  message: ForbiddenErrorCode.MissingCapabilityOnOrganization,
  code: ErrorType.ForbiddenAccess,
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

// A caller whose session selects its own personal space, which it administrates, as on sign-up
const insertPersonalSpaceOwner = async () => {
  const id = uuidv4() as UserId;
  const email = `users-query-personal-${uuidv4()}@users-query-test.io`;
  const personalSpace = await TestHelper.organization.create({
    id: OrganizationHelper.personalSpaceIdOf({ id }),
    name: email,
    personal_space: true,
  });
  cleanups.push(async () => {
    await TestHelper.organization.delete({ id: personalSpace.id });
  });
  const user = await TestHelper.user.insert({
    id,
    email,
    selected_organization_id: personalSpace.id,
  });
  cleanups.push(async () => {
    await TestHelper.user.delete({ id: user.id });
  });
  const userOrganization = await TestHelper.user_Organization.create({
    user_id: user.id,
    organization_id: personalSpace.id,
  });
  await TestHelper.user_OrganizationCapability.create({
    user_organization_id: userOrganization!.id,
    name: OrganizationCapability.AdministrateOrganization,
  });
  cleanups.push(async () => {
    await TestHelper.user_OrganizationCapability.delete({
      user_organization_id: userOrganization!.id,
    });
    await TestHelper.user_Organization.delete({ id: userOrganization!.id });
  });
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

describe('users query - users of the selected organization only', () => {
  const executeAs = TestHelper.useGraphqlAs();

  it.each([
    {
      persona: 'secondOrgaAdmin',
      label: 'the users of SECOND ORGA and none of Filigran',
      organizationIds: [SECOND_ID],
    },
    {
      persona: 'secondOrgaAdmin.token',
      label: 'the users of SECOND ORGA and none of Filigran',
      organizationIds: [SECOND_ID],
    },
    {
      persona: 'platformAdmin',
      label: 'the users of both organizations',
      organizationIds: [FILIGRAN_ID, SECOND_ID],
    },
  ] as const)(
    'should answer $label when the caller is $persona',
    async ({ persona, organizationIds }) => {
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
      expect(idsOf(data).sort()).toEqual(
        organizationIds.map((organizationId) => idOf[organizationId]).sort()
      );
    }
  );
});

describe('users query - callers no persona stands for', () => {
  const executeAsServiceHolder = TestHelper.useGraphqlAs({
    capabilities: { service: [ServiceRestriction.ManageAccess] },
  });
  const executeAsUser = TestHelper.useGraphqlAsUser();

  it('should refuse with MISSING_CAPABILITY_ON_ORGANIZATION and load no user when the caller manages the access of a service only', async () => {
    // Given a service of Filigran the persona manages, without any organization capability
    const scene = await TestHelper.userServiceScene.create();
    cleanups.push(scene.cleanup);
    const loadSpy = vi.spyOn(UserDomain, 'loadUserConnection');

    // When
    const response = await executeAsServiceHolder(
      'holds:service:MANAGE_ACCESS',
      USERS_QUERY,
      {},
      { serviceInstanceId: scene.serviceInstance.id }
    );

    // Then
    expectRefused(response, loadSpy, MISSING_CAPABILITY);
  });

  it('should refuse with MISSING_CAPABILITY_ON_ORGANIZATION and load no user when the caller holds MANAGE_ACCESS on another organization than the selected one only', async () => {
    // Given a session that selects SECOND ORGA, a plain member there, holding MANAGE_ACCESS on Filigran
    const caller = await insertCaller([
      { organizationId: SECOND_ID, capabilities: [] },
      {
        organizationId: FILIGRAN_ID,
        capabilities: [OrganizationCapability.ManageAccess],
      },
    ]);
    const loadSpy = vi.spyOn(UserDomain, 'loadUserConnection');

    // When
    const response = await executeAsUser(caller.id, USERS_QUERY, {});

    // Then
    expectRefused(response, loadSpy, MISSING_CAPABILITY);
  });
});

// A personal space is administrated by its owner: the guard lets the owner in, and the only user of the space is the
// owner
describe('users query - personal space selected', () => {
  const executeAsUser = TestHelper.useGraphqlAsUser();

  it('should answer the caller only when its session selects its own personal space', async () => {
    // Given a caller whose session selects its personal space
    const caller = await insertPersonalSpaceOwner();

    // When
    const { data, errors } = await executeAsUser(caller.id, USERS_QUERY, {});

    // Then
    expect(errors).toBeUndefined();
    expect(idsOf(data)).toEqual([toGlobalId('User', caller.id)]);
  });
});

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

  it('should refuse with MISSING_CAPABILITY_ON_ORGANIZATION and load no user when the user of the token holds MANAGE_ACCESS on another organization only', async () => {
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
    expectRefused(response, loadSpy, MISSING_CAPABILITY);
  });
});
