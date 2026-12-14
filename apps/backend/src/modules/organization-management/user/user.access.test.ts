import { toGlobalId } from 'graphql-relay';
import { v4 as uuidv4 } from 'uuid';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../../tests/helper/test.helper';
import {
  ACCESS_MATRIX,
  contextSimpleUserFiligran2,
  GRAPHQL_RESOLVE_INFO,
  TEST_ORGANIZATIONS,
} from '../../../../tests/tests.const';
import {
  FilterKey,
  User as GraphqlUser,
  OrderingMode,
  OrganizationCapability,
  UserOrdering,
} from '../../../__generated__/resolvers-types';
import { UserTransferRequestId } from '../../../model/kanel/public/UserTransferRequest';
import { UserLoadUserBy } from '../../../model/user';
import {
  ForbiddenErrorCode,
  NotFoundErrorCode,
  UnauthenticatedErrorCode,
} from '../../../utils/error/error.code';
import { ErrorType } from '../../../utils/error/error.type';
import { OrganizationHelper } from '../organization/organization.helper';
import { UserAdminApp } from './user-admin/user.admin.app';
import { UserContactApp } from './user-contact/user-contact.app';
import { UserDomain } from './user-domain/user.domain';
import { UserOrganizationApp } from './user-organization/user-organization.app';
import { UserOrganizationPendingDomain } from './user-pending/user-organization-pending.domain';
import { userProfileApp } from './user-profile/user.profile.app';
import { UserTransferRequestDomain } from './user-transferRequest/user-transfer-request.domain';
import { UserAuthApp } from './user.auth.app';
import userResolver from './user.resolver';

const FILIGRAN = TEST_ORGANIZATIONS.FILIGRAN;
const SECOND = TEST_ORGANIZATIONS.SECOND_ORGANIZATION;

const FILIGRAN_MEMBER_EMAIL = ACCESS_MATRIX.USERS.FILIGRAN_MEMBER.EMAIL;

type Expected = Parameters<typeof TestHelper.expectAccessMatrix>[0]['expected'];

const NOT_ALLOWED_WITH_TOKEN = ForbiddenErrorCode.NotAllowedWithApiToken;
const MISSING_CAPABILITY = ForbiddenErrorCode.MissingCapabilityOnOrganization;
const UNAUTHENTICATED = UnauthenticatedErrorCode.Unauthenticated;

// Administrate the organization or manage its access: the holders of one capability each, every other grantable one
// being held by otherOrganizationCapabilitiesHolder
const MANAGE_USERS_CAPABILITIES = {
  organization: [
    OrganizationCapability.AdministrateOrganization,
    OrganizationCapability.ManageAccess,
  ],
};

// A guard on the selected organization: secondOrgaAdmin acts in SECOND ORGA, and platformAdmin is BYPASS. Their data is
// what tells them apart from the members of Filigran. A token keeps the organization capabilities of its user
const MANAGE_SELECTED_ORGANIZATION_USERS = {
  anonymous: UNAUTHENTICATED,
  filigranMember: MISSING_CAPABILITY,
  secondOrgaAdmin: 'allowed',
  'secondOrgaAdmin.token': 'allowed',
  platformAdmin: 'allowed',
  ...TestHelper.expectedAccess.MACHINES_REFUSED,
  otherPortalCapabilitiesHolder: MISSING_CAPABILITY,
  otherOrganizationCapabilitiesHolder: MISSING_CAPABILITY,
  'holds:organization:ADMINISTRATE_ORGANIZATION': 'allowed',
  'holds:organization:ADMINISTRATE_ORGANIZATION.token': 'allowed',
  'holds:organization:MANAGE_ACCESS': 'allowed',
  'holds:organization:MANAGE_ACCESS.token': 'allowed',
} as const satisfies Expected;

// The operation names Filigran as well as selecting an organization, and both must be managed: secondOrgaAdmin
// manages the one it selects, not the one named
const MANAGE_NAMED_ORGANIZATION_USERS = {
  ...MANAGE_SELECTED_ORGANIZATION_USERS,
  secondOrgaAdmin: NotFoundErrorCode.NotFound,
  'secondOrgaAdmin.token': NotFoundErrorCode.NotFound,
} as const satisfies Expected;

// Whoever may manage the users of Filigran still finds nothing of a user that does not wait to join it. platformAdmin
// is BYPASS: an admin is not bound to an organization, so the user only has to be pending somewhere
const MANAGE_NAMED_ORGANIZATION_USERS_NOT_PENDING = {
  ...MANAGE_NAMED_ORGANIZATION_USERS,
  'holds:organization:ADMINISTRATE_ORGANIZATION': NotFoundErrorCode.NotFound,
  'holds:organization:ADMINISTRATE_ORGANIZATION.token':
    NotFoundErrorCode.NotFound,
  'holds:organization:MANAGE_ACCESS': NotFoundErrorCode.NotFound,
  'holds:organization:MANAGE_ACCESS.token': NotFoundErrorCode.NotFound,
} as const satisfies Expected;

// What the session alone may run: no API token, whatever its user holds
const SESSION_ONLY = {
  ...TestHelper.expectedAccess.LOGGED_IN,
  'filigranMember.token': NOT_ALLOWED_WITH_TOKEN,
  'secondOrgaAdmin.token': NOT_ALLOWED_WITH_TOKEN,
} as const satisfies Expected;

// A member of Filigran, whatever its capabilities, named by the operation. secondOrgaAdmin and platformAdmin are
// members of none, platformAdmin being BYPASS too, which the guard ignores
const MEMBER_OF_FILIGRAN = {
  ...TestHelper.expectedAccess.LOGGED_IN,
  secondOrgaAdmin: NotFoundErrorCode.NotFound,
  'secondOrgaAdmin.token': NotFoundErrorCode.NotFound,
  platformAdmin: NotFoundErrorCode.NotFound,
} as const satisfies Expected;

const TARGET_USER: UserLoadUserBy = {
  ...contextSimpleUserFiligran2.user,
  id: FILIGRAN.USERS.SIMPLE.ID,
  email: 'target@filigran.io',
};

// The target waits to join Filigran, or another organization: the guard of a pending user answers for the organization
// the operation names
const PENDING_IN_FILIGRAN_TARGET = {
  user_id: TARGET_USER.id,
  organization_id: FILIGRAN.ID,
};
const PENDING_ELSEWHERE_TARGET = {
  user_id: TARGET_USER.id,
  organization_id: SECOND.ID,
};

// What the profile operations answer, in the shape of the GraphQL type
const TARGET_GRAPHQL_USER: GraphqlUser = {
  id: TARGET_USER.id,
  email: TARGET_USER.email,
};

// The personal space of a user is the organization that has the id of the user
const SIMPLE2_PERSONAL_SPACE_ID = OrganizationHelper.personalSpaceIdOf(
  contextSimpleUserFiligran2.user
);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('me query', () => {
  // Public, and answers what the session holds: not a matrix, since an allowed call is not told apart by a spy
  const executeAs = TestHelper.useGraphqlAs();
  const operation = `query { me { email } }`;

  it('should answer null to an anonymous visitor', async () => {
    // When
    const { data, errors } = await executeAs('anonymous', operation, {});

    // Then
    expect(errors).toBeUndefined();
    expect(data).toEqual({ me: null });
  });

  it('should answer the user to a session', async () => {
    // When
    const { data, errors } = await executeAs('filigranMember', operation, {});

    // Then
    expect(errors).toBeUndefined();
    expect(data).toEqual({ me: { email: FILIGRAN_MEMBER_EMAIL } });
  });
});

describe('login mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation { login(email: "login@filigran.io", password: "secret") { email } }`,
    guarded: () =>
      vi.spyOn(UserAuthApp, 'login').mockResolvedValue(TARGET_USER),
    expected: TestHelper.expectedAccess.PUBLIC,
    prepare: () =>
      Promise.resolve({
        variables: {},
        expectedData: { login: { email: TARGET_USER.email } },
        cleanup: () => Promise.resolve(),
      }),
  });
});

describe('users query', () => {
  // The user directory, for those who manage the users of the selected organization. The query asks for the members of
  // Filigran, one of which matches the search: secondOrgaAdmin manages SECOND ORGA and is answered none, platformAdmin
  // has the platform administrator role, which reads every organization
  const MEMBER_OF_FILIGRAN_ONLY = {
    users: { edges: [{ node: { email: FILIGRAN_MEMBER_EMAIL } }] },
  };
  const NONE = { users: { edges: [] } };

  TestHelper.expectAccessMatrix({
    operation: `query ($searchTerm: String, $first: Int!, $orderBy: UserOrdering!, $orderMode: OrderingMode!, $filters: [Filter!]) {
      users(first: $first, orderBy: $orderBy, orderMode: $orderMode, searchTerm: $searchTerm, filters: $filters) {
        edges { node { email } }
      }
    }`,
    guarded: () => vi.spyOn(UserDomain, 'loadUserConnection'),
    capabilities: MANAGE_USERS_CAPABILITIES,
    expected: MANAGE_SELECTED_ORGANIZATION_USERS,
    prepare: () =>
      Promise.resolve({
        variables: {
          searchTerm: FILIGRAN_MEMBER_EMAIL,
          first: 100,
          orderBy: UserOrdering.Email,
          orderMode: OrderingMode.Asc,
          filters: [
            {
              key: FilterKey.OrganizationId,
              value: [toGlobalId('Organization', FILIGRAN.ID)],
            },
          ],
        },
        expectedData: MEMBER_OF_FILIGRAN_ONLY,
        expectedDataByPersona: {
          secondOrgaAdmin: NONE,
          'secondOrgaAdmin.token': NONE,
        },
        cleanup: () => Promise.resolve(),
      }),
  });
});

describe('usersWithCapabilitiesInOrganization query', () => {
  // Membership of the organization named, whatever the capabilities and the selected organization: a platform
  // administrator who is not a member gets no exception
  TestHelper.expectAccessMatrix({
    operation: `query ($input: UsersWithCapabilitiesInOrganizationInput!) {
      usersWithCapabilitiesInOrganization(input: $input) { email }
    }`,
    guarded: () =>
      vi
        .spyOn(
          UserOrganizationApp,
          'loadOrganizationMemberContactsByCapabilities'
        )
        .mockResolvedValue([TARGET_USER]),
    expected: MEMBER_OF_FILIGRAN,
    prepare: () =>
      Promise.resolve({
        variables: { input: { organizationId: FILIGRAN.ID, capabilities: [] } },
        expectedData: {
          usersWithCapabilitiesInOrganization: [{ email: TARGET_USER.email }],
        },
        cleanup: () => Promise.resolve(),
      }),
  });
});

describe('pendingUsers query', () => {
  // The pending users of the selected organization, from the real domain: one user is pending in Filigran. Whoever
  // manages Filigran is answered it, secondOrgaAdmin may ask and is answered none
  const PENDING_IN_FILIGRAN = {
    user_id: SECOND.USERS.SIMPLE.ID,
    organization_id: FILIGRAN.ID,
  };
  const NONE = { pendingUsers: { edges: [] } };

  TestHelper.expectAccessMatrix({
    operation: `query { pendingUsers(first: 100, orderBy: email, orderMode: asc) { edges { node { email } } } }`,
    guarded: () => vi.spyOn(UserOrganizationPendingDomain, 'loadPendingUsers'),
    capabilities: MANAGE_USERS_CAPABILITIES,
    expected: MANAGE_SELECTED_ORGANIZATION_USERS,
    prepare: async () => {
      await TestHelper.user_OrganizationPending.create(PENDING_IN_FILIGRAN);
      return {
        variables: {},
        expectedData: {
          pendingUsers: {
            edges: [{ node: { email: SECOND.USERS.SIMPLE.EMAIL } }],
          },
        },
        expectedDataByPersona: {
          secondOrgaAdmin: NONE,
          'secondOrgaAdmin.token': NONE,
          platformAdmin: NONE,
        },
        cleanup: () =>
          TestHelper.user_OrganizationPending.delete(PENDING_IN_FILIGRAN),
      };
    },
  });
});

describe('addUser mutation', () => {
  // Its password creates a login that outlives a token: no token may run it
  TestHelper.expectAccessMatrix({
    operation: `mutation ($input: AddUserInput!) { addUser(input: $input) { email } }`,
    guarded: () =>
      vi
        .spyOn(UserOrganizationApp, 'addUserToOrganization')
        .mockResolvedValue(TARGET_USER),
    capabilities: MANAGE_USERS_CAPABILITIES,
    expected: {
      ...MANAGE_SELECTED_ORGANIZATION_USERS,
      'secondOrgaAdmin.token': NOT_ALLOWED_WITH_TOKEN,
      'holds:organization:ADMINISTRATE_ORGANIZATION.token':
        NOT_ALLOWED_WITH_TOKEN,
      'holds:organization:MANAGE_ACCESS.token': NOT_ALLOWED_WITH_TOKEN,
    },
    prepare: () =>
      Promise.resolve({
        variables: { input: { email: TARGET_USER.email, capabilities: [] } },
        expectedData: { addUser: { email: TARGET_USER.email } },
        cleanup: () => Promise.resolve(),
      }),
  });
});

describe('adminAddUser mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($input: AdminAddUserInput!) { adminAddUser(input: $input) { email } }`,
    guarded: () =>
      vi.spyOn(UserAdminApp, 'addUser').mockResolvedValue(TARGET_USER),
    expected: TestHelper.expectedAccess.PLATFORM_ADMIN_ONLY,
    prepare: () =>
      Promise.resolve({
        variables: { input: { email: TARGET_USER.email } },
        expectedData: { adminAddUser: { email: TARGET_USER.email } },
        cleanup: () => Promise.resolve(),
      }),
  });
});

describe('adminEditUser mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($id: ID!, $input: AdminEditUserInput!) { adminEditUser(id: $id, input: $input) { email } }`,
    guarded: () =>
      vi.spyOn(UserAdminApp, 'editUser').mockResolvedValue(TARGET_USER),
    expected: TestHelper.expectedAccess.PLATFORM_ADMIN_ONLY,
    prepare: () =>
      Promise.resolve({
        variables: { id: TARGET_USER.id, input: { first_name: 'Updated' } },
        expectedData: { adminEditUser: { email: TARGET_USER.email } },
        cleanup: () => Promise.resolve(),
      }),
  });
});

describe('deleteUser mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($id: ID!) { deleteUser(id: $id) { email } }`,
    guarded: () =>
      vi.spyOn(UserAdminApp, 'deleteUser').mockResolvedValue(TARGET_USER),
    expected: TestHelper.expectedAccess.PLATFORM_ADMIN_ONLY,
    prepare: () =>
      Promise.resolve({
        variables: { id: TARGET_USER.id },
        expectedData: { deleteUser: { email: TARGET_USER.email } },
        cleanup: () => Promise.resolve(),
      }),
  });
});

describe('editUserCapabilities mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($id: ID!, $input: EditUserCapabilitiesInput!) { editUserCapabilities(id: $id, input: $input) { email } }`,
    guarded: () =>
      vi
        .spyOn(UserAdminApp, 'editUserCapabilities')
        .mockResolvedValue(TARGET_USER),
    capabilities: MANAGE_USERS_CAPABILITIES,
    expected: MANAGE_SELECTED_ORGANIZATION_USERS,
    prepare: () =>
      Promise.resolve({
        variables: { id: TARGET_USER.id, input: { capabilities: [] } },
        expectedData: { editUserCapabilities: { email: TARGET_USER.email } },
        cleanup: () => Promise.resolve(),
      }),
  });
});

describe('bulkRemovePendingUserFromOrganization mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($input: BulkPendingUserFromOrganizationInput!) { bulkRemovePendingUserFromOrganization(input: $input) { success } }`,
    guarded: () =>
      vi
        .spyOn(UserAdminApp, 'bulkRemovePendingUserFromOrganization')
        .mockResolvedValue(undefined),
    capabilities: MANAGE_USERS_CAPABILITIES,
    expected: MANAGE_SELECTED_ORGANIZATION_USERS,
    prepare: () =>
      Promise.resolve({
        variables: { input: { ids: [TARGET_USER.id] } },
        expectedData: {
          bulkRemovePendingUserFromOrganization: { success: true },
        },
        cleanup: () => Promise.resolve(),
      }),
  });
});

describe('bulkAcceptPendingUserInOrganization mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($input: BulkPendingUserFromOrganizationInput!) { bulkAcceptPendingUserInOrganization(input: $input) { success } }`,
    guarded: () =>
      vi
        .spyOn(UserAdminApp, 'bulkAcceptPendingUserInOrganization')
        .mockResolvedValue(undefined),
    capabilities: MANAGE_USERS_CAPABILITIES,
    expected: MANAGE_SELECTED_ORGANIZATION_USERS,
    prepare: () =>
      Promise.resolve({
        variables: { input: { ids: [TARGET_USER.id] } },
        expectedData: {
          bulkAcceptPendingUserInOrganization: { success: true },
        },
        cleanup: () => Promise.resolve(),
      }),
  });
});

describe('acceptPendingUserInOrganization mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($user_id: UserId!, $organization_id: OrganizationId!) {
      acceptPendingUserInOrganization(user_id: $user_id, organization_id: $organization_id) { email }
    }`,
    guarded: () =>
      vi
        .spyOn(UserOrganizationApp, 'acceptPendingUserInOrganization')
        .mockResolvedValue(TARGET_USER),
    capabilities: MANAGE_USERS_CAPABILITIES,
    expected: MANAGE_NAMED_ORGANIZATION_USERS,
    prepare: async () => {
      await TestHelper.user_OrganizationPending.create(
        PENDING_IN_FILIGRAN_TARGET
      );
      return {
        variables: { user_id: TARGET_USER.id, organization_id: FILIGRAN.ID },
        expectedData: {
          acceptPendingUserInOrganization: { email: TARGET_USER.email },
        },
        cleanup: () =>
          TestHelper.user_OrganizationPending.delete(
            PENDING_IN_FILIGRAN_TARGET
          ),
      };
    },
  });
});

describe('acceptPendingUserInOrganization mutation for a user pending in another organization', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($user_id: UserId!, $organization_id: OrganizationId!) {
      acceptPendingUserInOrganization(user_id: $user_id, organization_id: $organization_id) { email }
    }`,
    guarded: () =>
      vi
        .spyOn(UserOrganizationApp, 'acceptPendingUserInOrganization')
        .mockResolvedValue(TARGET_USER),
    capabilities: MANAGE_USERS_CAPABILITIES,
    expected: MANAGE_NAMED_ORGANIZATION_USERS_NOT_PENDING,
    prepare: async () => {
      await TestHelper.user_OrganizationPending.create(
        PENDING_ELSEWHERE_TARGET
      );
      return {
        variables: {
          user_id: TARGET_USER.id,
          organization_id: FILIGRAN.ID,
        },
        expectedData: {
          acceptPendingUserInOrganization: { email: TARGET_USER.email },
        },
        cleanup: () =>
          TestHelper.user_OrganizationPending.delete(PENDING_ELSEWHERE_TARGET),
      };
    },
  });
});

describe('removePendingUserFromOrganization mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($user_id: UserId!, $organization_id: OrganizationId!) {
      removePendingUserFromOrganization(user_id: $user_id, organization_id: $organization_id) { email }
    }`,
    guarded: () =>
      vi
        .spyOn(UserOrganizationApp, 'removePendingUserFromOrganization')
        .mockResolvedValue(TARGET_USER),
    capabilities: MANAGE_USERS_CAPABILITIES,
    expected: MANAGE_NAMED_ORGANIZATION_USERS,
    prepare: async () => {
      await TestHelper.user_OrganizationPending.create(
        PENDING_IN_FILIGRAN_TARGET
      );
      return {
        variables: { user_id: TARGET_USER.id, organization_id: FILIGRAN.ID },
        expectedData: {
          removePendingUserFromOrganization: { email: TARGET_USER.email },
        },
        cleanup: () =>
          TestHelper.user_OrganizationPending.delete(
            PENDING_IN_FILIGRAN_TARGET
          ),
      };
    },
  });
});

describe('removePendingUserFromOrganization mutation for a user pending in another organization', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($user_id: UserId!, $organization_id: OrganizationId!) {
      removePendingUserFromOrganization(user_id: $user_id, organization_id: $organization_id) { email }
    }`,
    guarded: () =>
      vi
        .spyOn(UserOrganizationApp, 'removePendingUserFromOrganization')
        .mockResolvedValue(TARGET_USER),
    capabilities: MANAGE_USERS_CAPABILITIES,
    expected: MANAGE_NAMED_ORGANIZATION_USERS_NOT_PENDING,
    prepare: async () => {
      await TestHelper.user_OrganizationPending.create(
        PENDING_ELSEWHERE_TARGET
      );
      return {
        variables: {
          user_id: TARGET_USER.id,
          organization_id: FILIGRAN.ID,
        },
        expectedData: {
          removePendingUserFromOrganization: { email: TARGET_USER.email },
        },
        cleanup: () =>
          TestHelper.user_OrganizationPending.delete(PENDING_ELSEWHERE_TARGET),
      };
    },
  });
});

describe('removeUserFromOrganization mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($user_id: UserId!, $organization_id: OrganizationId!) {
      removeUserFromOrganization(user_id: $user_id, organization_id: $organization_id) { email }
    }`,
    guarded: () =>
      vi
        .spyOn(UserOrganizationApp, 'removeUserFromOrganization')
        .mockResolvedValue(TARGET_USER),
    capabilities: MANAGE_USERS_CAPABILITIES,
    expected: MANAGE_NAMED_ORGANIZATION_USERS,
    prepare: () =>
      Promise.resolve({
        variables: { user_id: TARGET_USER.id, organization_id: FILIGRAN.ID },
        expectedData: {
          removeUserFromOrganization: { email: TARGET_USER.email },
        },
        cleanup: () => Promise.resolve(),
      }),
  });
});

describe('changeSelectedOrganization mutation', () => {
  // Membership of the organization named, and the session alone: no token may change it
  TestHelper.expectAccessMatrix({
    operation: `mutation ($organization_id: OrganizationId!) { changeSelectedOrganization(organization_id: $organization_id) { email } }`,
    guarded: () =>
      vi
        .spyOn(UserOrganizationApp, 'changeSelectedOrganization')
        .mockResolvedValue(contextSimpleUserFiligran2.user),
    expected: {
      ...MEMBER_OF_FILIGRAN,
      'filigranMember.token': NOT_ALLOWED_WITH_TOKEN,
      'secondOrgaAdmin.token': NOT_ALLOWED_WITH_TOKEN,
    },
    prepare: () =>
      Promise.resolve({
        variables: { organization_id: FILIGRAN.ID },
        expectedData: {
          changeSelectedOrganization: {
            email: contextSimpleUserFiligran2.user.email,
          },
        },
        cleanup: () => Promise.resolve(),
      }),
  });

  // What the matrix cannot see: the session is where the choice is kept
  it('should keep the selected organization in the session', async () => {
    // Given
    const switchedUser = {
      ...contextSimpleUserFiligran2.user,
      selected_organization_id: SIMPLE2_PERSONAL_SPACE_ID,
    };
    vi.spyOn(
      UserOrganizationApp,
      'changeSelectedOrganization'
    ).mockResolvedValue(switchedUser);
    const session = { save: vi.fn(), user: undefined as unknown };

    // When
    await userResolver.Mutation!.changeSelectedOrganization!(
      {},
      { organization_id: SIMPLE2_PERSONAL_SPACE_ID },
      {
        ...contextSimpleUserFiligran2,
        req: { headers: {}, session },
      } as unknown as typeof contextSimpleUserFiligran2,
      GRAPHQL_RESOLVE_INFO
    );

    // Then
    expect(session.user).toBe(switchedUser);
    expect(session.save).toHaveBeenCalledTimes(1);
  });
});

describe('editMeUser mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($input: EditMeUserInput!) { editMeUser(input: $input) { email } }`,
    guarded: () =>
      vi
        .spyOn(userProfileApp, 'editMeUser')
        .mockResolvedValue(TARGET_GRAPHQL_USER),
    expected: SESSION_ONLY,
    prepare: () =>
      Promise.resolve({
        variables: { input: { first_name: 'Updated' } },
        expectedData: { editMeUser: { email: TARGET_USER.email } },
        cleanup: () => Promise.resolve(),
      }),
  });
});

describe('uploadUserPicture mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($document: Upload!) { uploadUserPicture(document: $document) { email } }`,
    guarded: () =>
      vi
        .spyOn(userProfileApp, 'uploadUserPicture')
        .mockResolvedValue(TARGET_GRAPHQL_USER),
    expected: SESSION_ONLY,
    prepare: async () => {
      // The scalar only takes the Upload that the multipart middleware builds
      const { default: Upload } = await import('graphql-upload/Upload.mjs');
      const document = new Upload();
      document.resolve({
        filename: 'picture.png',
        mimetype: 'image/png',
        encoding: '7bit',
        createReadStream: () => {
          throw new Error('The picture is not read');
        },
      });
      return {
        variables: { document },
        expectedData: { uploadUserPicture: { email: TARGET_USER.email } },
        cleanup: () => Promise.resolve(),
      };
    },
  });
});

describe('resetPassword mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation { resetPassword { success } }`,
    guarded: () =>
      vi.spyOn(UserDomain, 'resetPassword').mockResolvedValue(undefined),
    expected: SESSION_ONLY,
    prepare: () =>
      Promise.resolve({
        variables: {},
        expectedData: { resetPassword: { success: true } },
        cleanup: () => Promise.resolve(),
      }),
  });
});

describe('requestTransferPersonalSpace mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($new_email: String!) { requestTransferPersonalSpace(new_email: $new_email) { success } }`,
    guarded: () =>
      vi
        .spyOn(userProfileApp, 'requestTransferPersonalSpace')
        .mockResolvedValue(undefined),
    expected: SESSION_ONLY,
    prepare: () =>
      Promise.resolve({
        variables: { new_email: 'new-space@filigran.io' },
        expectedData: { requestTransferPersonalSpace: { success: true } },
        cleanup: () => Promise.resolve(),
      }),
  });
});

describe('logout mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation { logout }`,
    guarded: () =>
      vi.spyOn(UserAuthApp, 'logout').mockResolvedValue('logged-out'),
    expected: SESSION_ONLY,
    prepare: () =>
      Promise.resolve({
        variables: {},
        expectedData: { logout: 'logged-out' },
        cleanup: () => Promise.resolve(),
      }),
  });
});

describe('transferPersonalSpace mutation', () => {
  const operation = `mutation ($requestId: ID!) { transferPersonalSpace(requestId: $requestId) { success } }`;

  // The recipient of the request is filigranMember: no other caller, a platform administrator included, nor another
  // member with the same rights
  TestHelper.expectAccessMatrix({
    operation,
    guarded: () =>
      vi.spyOn(userProfileApp, 'transferPersonalSpace').mockResolvedValue(),
    expected: {
      ...SESSION_ONLY,
      secondOrgaAdmin: NotFoundErrorCode.NotFound,
      platformAdmin: NotFoundErrorCode.NotFound,
      otherPortalCapabilitiesHolder: NotFoundErrorCode.NotFound,
      otherOrganizationCapabilitiesHolder: NotFoundErrorCode.NotFound,
      otherFiligranMember: NotFoundErrorCode.NotFound,
    },
    prepare: async ({ filigranMember, secondOrgaAdmin }) => {
      const [request] = await UserTransferRequestDomain.insertNewUserTransfer({
        from_user_id: secondOrgaAdmin,
        to_user_id: filigranMember,
      });
      return {
        variables: { requestId: request!.id },
        expectedData: { transferPersonalSpace: { success: true } },
        cleanup: async () => {
          await UserTransferRequestDomain.deleteUserTransferRequest({
            id: request!.id,
          });
        },
      };
    },
  });

  describe('a request that cannot be used', () => {
    const executeAs = TestHelper.useGraphqlAs();

    it.each([
      { description: 'unknown', requestId: uuidv4() },
      { description: 'malformed', requestId: 'not-a-uuid' },
    ])(
      'should answer NOT_FOUND without a database error when the request id is $description',
      async ({ requestId }) => {
        // Given
        const transfer = vi.spyOn(userProfileApp, 'transferPersonalSpace');

        // When
        const { errors } = await executeAs('filigranMember', operation, {
          requestId: requestId as UserTransferRequestId,
        });

        // Then
        expect(errors).toMatchObject([
          {
            message: NotFoundErrorCode.NotFound,
            extensions: { code: ErrorType.NotFound },
          },
        ]);
        expect(transfer).not.toHaveBeenCalled();
      }
    );
  });
});

describe('contactUs mutation', () => {
  // The Hub and the platforms call it: a session or a platform with its id and token. Both flows end in a message to
  // sales, which one spy counts
  TestHelper.expectAccessMatrix({
    operation: `mutation ($message: String) { contactUs(message: $message) { success } }`,
    guarded: () => {
      const sent = vi.fn().mockResolvedValue(undefined);
      vi.spyOn(UserContactApp, 'contactSales').mockImplementation(sent);
      vi.spyOn(UserContactApp, 'contactSalesFromPlatform').mockImplementation(
        sent
      );
      return sent;
    },
    expected: {
      anonymous: ForbiddenErrorCode.InvalidPlatformToken,
      filigranMember: 'allowed',
      'filigranMember.token': 'allowed',
      secondOrgaAdmin: 'allowed',
      'secondOrgaAdmin.token': 'allowed',
      platformAdmin: 'allowed',
      system: ForbiddenErrorCode.InvalidPlatformToken,
      platform: 'allowed',
      'platform.assertion': 'allowed',
      'platform.refusedAssertion':
        UnauthenticatedErrorCode.PlatformAssertionInvalid,
      otherPortalCapabilitiesHolder: 'allowed',
      otherOrganizationCapabilitiesHolder: 'allowed',
    },
    prepare: () =>
      Promise.resolve({
        variables: { message: 'Please call me' },
        expectedData: { contactUs: { success: true } },
        cleanup: () => Promise.resolve(),
      }),
  });
});
