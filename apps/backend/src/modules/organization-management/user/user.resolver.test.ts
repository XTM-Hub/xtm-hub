import { MockInstance } from '@vitest/spy';
import { GraphQLResolveInfo } from 'graphql';
import { toGlobalId } from 'graphql-relay/node/node.js';
import { v4 as uuidv4 } from 'uuid';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { TestHelper } from '../../../../tests/helper/test.helper';
import { SubscriptionSpy } from '../../../../tests/test-utils';
import {
  contextAdminSecondOrga,
  // eslint-disable-next-line no-restricted-imports
  contextBypassUser,
  contextSimpleUserFiligran2,
  contextSimpleUserSecondOrga,
  GRAPHQL_RESOLVE_INFO,
  requestContextAdminSecondOrga,
  // eslint-disable-next-line no-restricted-imports
  requestContextAdminUser,
  requestContextSimpleUserSecondOrga,
  TEST_ORGANIZATIONS,
} from '../../../../tests/tests.const';
import {
  AddUserInput,
  ApiTokenScope,
  FilterKey,
  OrderingMode,
  Organization,
  OrganizationCapability,
  PortalCapability,
  User,
  UserOrdering,
} from '../../../__generated__/resolvers-types';
import { requestContext } from '../../../context/request.context';
import OrganizationRow, {
  OrganizationId,
} from '../../../model/kanel/public/Organization';
import { RolePortalId } from '../../../model/kanel/public/RolePortal';
import { UserId } from '../../../model/kanel/public/User';
import { PortalContext } from '../../../model/portal-context';
import { UserLoadUserBy } from '../../../model/user';
import {
  CAPABILITY_BYPASS,
  PLATFORM_IDP_GROUP,
  ROLE_ADMIN,
} from '../../../portal.const';
import { auth0ClientMock } from '../../../thirdparty/auth0/mock';
import {
  BadRequestErrorCode,
  ErrorCode,
  NotFoundErrorCode,
} from '../../../utils/error/error.code';
import { ErrorType } from '../../../utils/error/error.type';
import { loginFromProvider } from '../../security-management/authentication/auth-user';
import { UserAdminApp } from './user-admin/user.admin.app';
import { UserDomain } from './user-domain/user.domain';
import { UserOrganizationApp } from './user-organization/user-organization.app';
import { UserOrganizationDomain } from './user-organization/user-organization.domain';
import { UserOrganizationPendingDomain } from './user-pending/user-organization-pending.domain';
import { UserProvisioningDomain } from './user-provisioning/user-provisioning.domain';
import { UserHelper } from './user.helper';
import usersResolver from './user.resolver';

describe('user query resolver', () => {
  describe('listPendingUser', () => {
    it('should list pending users from any organization for bypass', async () => {
      const testContext = {
        ...contextBypassUser,
        user: {
          ...contextBypassUser.user,
          selected_organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        },
      };
      requestContext.set({
        user: testContext.user,
      });
      const email = `testPending${uuidv4()}@second-orga.com`;
      const pendingUser = await loginFromProvider({
        idp_subject: `auth0|${uuidv4()}`,
        email: email,
        first_name: 'test',
        last_name: 'pending',
        roles: [],
        groups: [],
      });

      const options = {
        first: 50,
        orderMode: OrderingMode.Asc,
        orderBy: UserOrdering.FirstName,
        filters: [],
      };

      const response = await usersResolver.Query!.pendingUsers!(
        {},
        options,
        testContext,
        GRAPHQL_RESOLVE_INFO
      );
      expect(response.totalCount).toBe('1');
      expect(response.edges[0]!.node.id).toBe(pendingUser.id);

      requestContext.set(requestContextAdminUser);
      await UserHelper.removeUser({ email: pendingUser.email });
    });
    it('should list pending users from the orga if orga filter exists', async () => {
      const testContext = {
        ...contextAdminSecondOrga,
        user: {
          ...contextAdminSecondOrga.user,
          selected_organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        },
      };
      const pendingUserSecondOrga = await loginFromProvider({
        idp_subject: `auth0|${uuidv4()}`,
        email: `testPending${uuidv4()}@second-orga.com`,
        first_name: 'secondOrga',
        last_name: 'pending',
        roles: [],
        groups: [],
      });
      const pendingUserFiligran = await loginFromProvider({
        idp_subject: `auth0|${uuidv4()}`,
        email: `testPending${uuidv4()}@filigran.io`,
        first_name: 'filigran',
        last_name: 'pending',
        roles: [],
        groups: [PLATFORM_IDP_GROUP],
      });

      const options = {
        first: 50,
        orderMode: OrderingMode.Asc,
        orderBy: UserOrdering.FirstName,
        filters: [
          {
            key: FilterKey.OrganizationId,
            value: [
              toGlobalId(
                'Organization',
                TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
              ),
            ],
          },
        ],
      };
      requestContext.set({
        user: testContext.user,
      });
      const response = await usersResolver.Query!.pendingUsers!(
        {},
        options,
        testContext,
        GRAPHQL_RESOLVE_INFO
      );

      expect(response.totalCount).toBe('1');
      expect(response.edges[0]!.node.id).toBe(pendingUserSecondOrga.id);

      requestContext.set(requestContextAdminUser);
      await UserHelper.removeUser({ email: pendingUserSecondOrga.email });
      await UserHelper.removeUser({ email: pendingUserFiligran.email });
    });
    it('should list pending users in the user orga even if no filter is specified', async () => {
      const testContext = {
        ...contextAdminSecondOrga,
        user: {
          ...contextAdminSecondOrga.user,
          selected_organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        },
      };
      const pendingUserSecondOrga = await loginFromProvider({
        idp_subject: `auth0|${uuidv4()}`,
        email: `testPending${uuidv4()}@second-orga.com`,
        first_name: 'secondOrga',
        last_name: 'pending',
        roles: [],
        groups: [],
      });
      const pendingUserFiligran = await loginFromProvider({
        idp_subject: `auth0|${uuidv4()}`,
        email: `testPending${uuidv4()}@filigran.io`,
        first_name: 'filigran',
        last_name: 'pending',
        roles: [],
        groups: [PLATFORM_IDP_GROUP],
      });

      const options = {
        first: 50,
        orderMode: OrderingMode.Asc,
        orderBy: UserOrdering.FirstName,
        filters: [],
      };

      requestContext.set({
        user: testContext.user,
      });
      const response = await usersResolver.Query!.pendingUsers!(
        {},
        options,
        testContext,
        GRAPHQL_RESOLVE_INFO
      );

      expect(response.totalCount).toBe('1');
      expect(response.edges[0]!.node.id).toBe(pendingUserSecondOrga.id);

      requestContext.set(requestContextAdminUser);
      await UserHelper.removeUser({ email: pendingUserSecondOrga.email });
      await UserHelper.removeUser({ email: pendingUserFiligran.email });
    });
  });
});

describe('user mutation resolver', () => {
  it('should be login', async () => {
    // When
    // @ts-ignore
    const response = await usersResolver.Mutation.login(
      undefined,
      {
        email: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.EMAIL,
        password: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.PASSWORD,
      },
      {
        req: TestHelper.session.buildRequest(),
        res: {
          cookie: vi.fn(),
        },
      }
    );
    // Then
    expect(response).toBeTruthy();
  });

  describe('adminAddUser', () => {
    it('should not create an existing user', async () => {
      // Given
      try {
        // @ts-ignore
        await usersResolver.Mutation.adminAddUser(
          undefined,
          {
            input: {
              email: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.EMAIL,
              password: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.PASSWORD,
            } as AddUserInput,
          },
          contextBypassUser
        );
      } catch (error) {
        // Should throw an error and catch it.
        // As we do not use a running server we need to catch the error
        // otherwise it would be send in the graphql response as an error.
        expect(error).toBeTruthy();
      }
    });
    it('should not partially create a user if an error occurs', async () => {
      // Given
      const testEmail = 'testRollback@company.com';
      try {
        vi.spyOn(
          UserOrganizationDomain,
          'assignUserOrgCapabilities'
        ).mockImplementation(() => {
          throw new Error('Test error');
        });
        const testEmail = 'testRollback@company.com';
        // When
        // @ts-ignore
        await usersResolver.Mutation.adminAddUser(
          undefined,
          {
            input: {
              email: testEmail,
              password: 'fake password',
            } as AddUserInput,
          },
          contextBypassUser
        );
      } catch (error) {
        // Then
        // Should throw an error and catch it.
        // As we do not use a running server we need to catch the error
        // otherwise it would be send in the graphql response as an error.
        expect(error).toBeTruthy();
      }
      const user = await UserDomain.loadUserBy({ 'User.email': testEmail });
      expect(user).toBeUndefined();
    });

    it('should should send a add event in sse', async () => {
      // Given
      const filigranSpy = new SubscriptionSpy();
      const secondOrgaSpy = new SubscriptionSpy();
      requestContext.set(requestContextAdminUser);
      // @ts-ignore
      await filigranSpy.spy(
        usersResolver.Subscription!.User,
        {
          organizationId: toGlobalId(
            'Organization',
            TEST_ORGANIZATIONS.FILIGRAN.ID
          ),
        },
        contextBypassUser,
        ['add']
      );

      requestContext.set(requestContextAdminSecondOrga);
      await secondOrgaSpy.spy(
        usersResolver.Subscription!.User,
        {
          organizationId: toGlobalId(
            'Organization',
            TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
          ),
        },
        contextAdminSecondOrga,
        ['add']
      );

      const email = 'sseEventAddUser@filigran.io';
      // When
      requestContext.set(requestContextAdminUser);

      // @ts-ignore
      await usersResolver.Mutation.adminAddUser(
        undefined,
        {
          input: {
            email: email,
            password: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.PASSWORD,
            organization_capabilities: [
              {
                organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
                capabilities: [],
              },
            ],
          } as AddUserInput,
        },
        contextBypassUser
      );

      // Then
      const events = await filigranSpy.waitForEvents(1);

      expect(events).toHaveLength(1);
      expect(events[0].User.add.email).toBe(email);
      await secondOrgaSpy.expectNoEvents();

      await filigranSpy.cleanup();
      await secondOrgaSpy.cleanup();
    });

    describe('create user with personal space', async () => {
      let user: UserLoadUserBy;
      let organizations: Organization[];
      beforeAll(async () => {
        const testMail = `testAddUser${uuidv4()}@test.fr`;
        // @ts-ignore
        const response = await usersResolver.Mutation.adminAddUser(
          undefined,
          {
            input: {
              email: testMail,
              password: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.PASSWORD,
            } as AddUserInput,
          },
          contextBypassUser
        );
        expect(response).toBeTruthy();

        user = (await UserDomain.loadUserBy({
          'User.id': response!.id as UserId,
        }))!;
        // @ts-ignore
        organizations = await usersResolver.User!.organizations!(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          user as any,
          {},
          contextBypassUser,
          GRAPHQL_RESOLVE_INFO
        );
      });
      it('should have only one organization Personal space', async () => {
        expect(organizations).toHaveLength(1);
      });

      it('should User.Id is equal to Organization.Id', async () => {
        expect(user.id).toEqual(organizations[0]!.id);
      });
    });

    describe('as Admin - should create user with personal space and add to internal organization', async () => {
      let response: { id: string } | undefined;
      let organizations: Organization[];
      let user: UserLoadUserBy;
      beforeAll(async () => {
        requestContext.set(requestContextAdminUser);

        const testMail = `testAddUser${uuidv4()}@${TEST_ORGANIZATIONS.FILIGRAN.DOMAINS.FIRST}.fr`;
        // @ts-ignore
        response = await usersResolver.Mutation.adminAddUser(
          undefined,
          {
            input: {
              email: testMail,
              password: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.PASSWORD,
              organization_capabilities: [
                {
                  organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
                  capabilities: [],
                },
              ],
            } as AddUserInput,
          },
          contextBypassUser
        );
        expect(response).toBeTruthy();
        user = (await UserDomain.loadUserBy({
          'User.id': response!.id as UserId,
        }))!;
        // @ts-ignore
        organizations = await usersResolver.User!.organizations!(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          user as any,
          {},
          contextBypassUser,
          GRAPHQL_RESOLVE_INFO
        );
      });

      afterAll(async () => {
        if (response)
          await UserDomain.deleteUserBy({ id: response.id as UserId });
      });

      it('should have Personal space and Internal as organization', async () => {
        expect(
          organizations.some((org) => org.id === TEST_ORGANIZATIONS.FILIGRAN.ID)
        ).toBeTruthy();
        expect(
          organizations.some((org) => org.id.toString() === user.id.toString())
        ).toBeTruthy();

        expect(organizations).toHaveLength(2);
      });
    });
    it('as Admin Organization - should not able to create user with different email domain', async () => {
      const testMail = `testAddUser${uuidv4()}@test.fr`;
      requestContext.set(requestContextAdminSecondOrga);

      // @ts-ignore
      const call = usersResolver.Mutation.addUser(
        undefined,
        { input: { email: testMail } as AddUserInput },
        contextAdminSecondOrga
      );

      await expect(call).rejects.toThrow(
        ErrorCode.EmailOutsideOrganizationError
      );
      expect(
        await UserDomain.loadUserBy({ 'User.email': testMail })
      ).toBeFalsy();
    });
    describe('as Admin Organization - should create user with personal space and add to ORGANIZATIONS_TEST.SECOND_ORGANIZATION.NAME organization', async () => {
      let user: UserLoadUserBy;
      let organizations: Organization[];
      let response: { id: string } | undefined;
      beforeAll(async () => {
        const testMail = `testAddUser${uuidv4()}@second-orga.com`;
        requestContext.set(requestContextAdminSecondOrga);
        // @ts-ignore
        response = await usersResolver.Mutation.addUser(
          undefined,
          {
            input: {
              email: testMail,
              password: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.PASSWORD,
            } as AddUserInput,
          },
          contextAdminSecondOrga
        );
        user = (await UserDomain.loadUserBy({
          'User.id': response!.id as UserId,
        }))!;

        requestContext.set(requestContextAdminUser);
        // @ts-ignore
        organizations = await usersResolver.User!.organizations!(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          user as any,
          {},
          contextAdminSecondOrga,
          GRAPHQL_RESOLVE_INFO
        );

        expect(response).toBeTruthy();
      });

      afterAll(async () => {
        await UserDomain.deleteUserBy({ id: response!.id as UserId });
      });

      it('should have Personal space and ORGANIZATIONS_TEST.SECOND_ORGANIZATION.NAME as organization', async () => {
        expect(
          organizations.some(
            (org) => org.id === TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
          )
        ).toBeTruthy();
        expect(
          organizations.some((org) => org.id.toString() === user.id.toString())
        ).toBeTruthy();

        expect(organizations).toHaveLength(2);
      });
    });
  });

  describe('adminEditUser', () => {
    it('should delegate to UserAdminApp.editUser and return the result', async () => {
      const mockUser = {
        id: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE.ID,
        email: 'user@test.com',
      };
      vi.spyOn(UserAdminApp, 'editUser').mockResolvedValue(mockUser as never);

      // @ts-expect-error adminEditUser is not considered as callable
      const result = await usersResolver.Mutation!.adminEditUser!(
        undefined,
        { id: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE.ID, input: {} },
        contextBypassUser
      );

      expect(UserAdminApp.editUser).toHaveBeenCalledWith({
        userId: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE.ID,
        input: {},
      });
      expect(result).toEqual(mockUser);
    });
  });

  describe('deleteUser', () => {
    it('should delegate to UserAdminApp.deleteUser and map the deleted user', async () => {
      const deletedUser = {
        id: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE.ID,
        email: 'deleted-user@test.io',
        selected_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
      } as UserLoadUserBy;
      const deleteUserSpy = vi
        .spyOn(UserAdminApp, 'deleteUser')
        .mockResolvedValue(deletedUser as never);

      // @ts-expect-error deleteUser is not considered as callable
      const result = await usersResolver.Mutation!.deleteUser!(
        undefined,
        { id: deletedUser.id },
        contextBypassUser,
        GRAPHQL_RESOLVE_INFO
      );

      expect(deleteUserSpy).toHaveBeenCalledWith(deletedUser.id);
      expect(result).toMatchObject({
        id: deletedUser.id,
        email: deletedUser.email,
      });

      deleteUserSpy.mockRestore();
    });

    it('should propagate a mapped graphql error when deletion fails', async () => {
      const deleteUserSpy = vi
        .spyOn(UserAdminApp, 'deleteUser')
        .mockRejectedValue(new Error('boom'));

      // @ts-expect-error deleteUser is not considered as callable
      const call = usersResolver.Mutation!.deleteUser!(
        undefined,
        { id: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE.ID },
        contextBypassUser,
        GRAPHQL_RESOLVE_INFO
      );

      await expect(call).rejects.toBeInstanceOf(Error);

      deleteUserSpy.mockRestore();
    });
  });

  describe('editUserCapabilities', () => {
    let secondOrgaUser: UserLoadUserBy;

    beforeAll(async () => {
      secondOrgaUser = (await UserDomain.loadUserBy({
        email: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.ADMIN_ORGA.EMAIL,
      }))!;
    });

    afterEach(async () => {
      requestContext.set(requestContextAdminUser);
      await usersResolver.Mutation!.adminEditUser!(
        {},
        {
          id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.ADMIN_ORGA.ID,
          input: {
            first_name: secondOrgaUser.first_name,
            organization_capabilities:
              secondOrgaUser.organization_capabilities!.map(
                (organizationCapabilities) => ({
                  organization_id: organizationCapabilities.organization.id,
                  capabilities: organizationCapabilities.capabilities,
                })
              ),
          },
        },
        contextBypassUser,
        GRAPHQL_RESOLVE_INFO
      );
    });

    it('should prevent deletion of the last organization administrator', async () => {
      const testContext = {
        ...contextBypassUser,
        user: {
          ...contextBypassUser.user,
          selected_organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        },
      };
      requestContext.set({
        user: testContext.user,
      });
      const call = usersResolver.Mutation!.editUserCapabilities!(
        {},
        {
          id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.ADMIN_ORGA.ID,
          input: { capabilities: [] },
        },
        testContext,
        GRAPHQL_RESOLVE_INFO
      );

      await expect(call).rejects.toThrow('CANT_REMOVE_LAST_ADMINISTRATOR');
    });

    it('should edit capabilities', async () => {
      expect(secondOrgaUser.selected_org_capabilities).not.toContain(
        'MANAGE_PLATFORM_REGISTRATION'
      );

      const testContext = {
        ...contextAdminSecondOrga,
        user: {
          ...contextAdminSecondOrga.user,
          selected_organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        },
      };
      requestContext.set({
        user: testContext.user,
      });
      await usersResolver.Mutation!.editUserCapabilities!(
        {},
        {
          id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.ADMIN_ORGA.ID,
          input: {
            capabilities: [
              'MANAGE_PLATFORM_REGISTRATION',
              'ADMINISTRATE_ORGANIZATION',
            ],
          },
        },
        testContext,
        GRAPHQL_RESOLVE_INFO
      );
      secondOrgaUser = (await UserDomain.loadUserBy({
        email: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.ADMIN_ORGA.EMAIL,
      }))!;
      expect(secondOrgaUser.selected_org_capabilities).toContain(
        'MANAGE_PLATFORM_REGISTRATION'
      );
      // Put back the original capabilities
      await usersResolver.Mutation!.editUserCapabilities!(
        {},
        {
          id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.ADMIN_ORGA.ID,
          input: {
            capabilities: ['ADMINISTRATE_ORGANIZATION'],
          },
        },
        testContext,
        GRAPHQL_RESOLVE_INFO
      );
    });
    it('should accept a pending user to the organization', async () => {
      const testContext = {
        ...contextAdminSecondOrga,
        user: {
          ...contextAdminSecondOrga.user,
          selected_organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        },
      };
      requestContext.set({
        user: testContext.user,
      });
      const pendingUser = await loginFromProvider({
        idp_subject: `auth0|${uuidv4()}`,
        email: `testPending${uuidv4()}@second-orga.com`,
        first_name: 'test',
        last_name: 'pending',
        roles: [],
        groups: [],
      });

      await usersResolver.Mutation!.editUserCapabilities!(
        {},
        {
          id: pendingUser.id,
          input: {
            capabilities: [
              'MANAGE_PLATFORM_REGISTRATION',
              'ADMINISTRATE_ORGANIZATION',
            ],
          },
        },
        testContext,
        GRAPHQL_RESOLVE_INFO
      );
      const updatedUser = (await UserDomain.loadUserBy({
        email: pendingUser.email,
      }))!;

      expect(updatedUser.selected_org_capabilities).toContain(
        'ADMINISTRATE_ORGANIZATION'
      );
      const usersPendingOrg =
        await UserOrganizationPendingDomain.loadUserOrganizationPending({
          user_id: updatedUser.id,
        });
      expect(usersPendingOrg).toHaveLength(0);

      await UserHelper.removeUser({ email: pendingUser.email });
    });
  });
  describe('editUserCapabilities with an identifier that is not a uuid', () => {
    it.each([
      ['free text', 'not-a-uuid'],
      ['a Type:uuid identifier', `User:${uuidv4()}`],
    ])(
      'should answer a bad request for %s, before any update',
      async (_description, id) => {
        // Given
        const editUserCapabilities = vi.spyOn(
          UserAdminApp,
          'editUserCapabilities'
        );

        // When
        const call = usersResolver.Mutation!.editUserCapabilities!(
          {},
          { id, input: { capabilities: [] } },
          contextAdminSecondOrga,
          GRAPHQL_RESOLVE_INFO
        );

        // Then
        await expect(call).rejects.toMatchObject({
          message: BadRequestErrorCode.InvalidIdentifier,
          extensions: { code: ErrorType.BadRequest },
        });
        expect(editUserCapabilities).not.toHaveBeenCalled();
      }
    );
  });

  describe('editMeUser', () => {
    let simpleUserSecondOrga: UserLoadUserBy;
    let auth0Spy: MockInstance;
    beforeAll(async () => {
      simpleUserSecondOrga = (await UserDomain.loadUserBy({
        email: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.SIMPLE.EMAIL,
      }))!;
      requestContext.set(requestContextSimpleUserSecondOrga);

      auth0Spy = vi.spyOn(auth0ClientMock, 'updateUser');
    });

    afterAll(async () => {
      // @ts-expect-error editMeUser is not considered as callable
      await usersResolver.Mutation.editMeUser(
        undefined,
        {
          input: {
            first_name: simpleUserSecondOrga.first_name,
            last_name: simpleUserSecondOrga.last_name,
            country: simpleUserSecondOrga.country,
            picture: simpleUserSecondOrga.picture,
          },
        },
        contextSimpleUserSecondOrga
      );

      auth0Spy.mockReset();
    });

    it('should edit user profile information on auth0 and locally', async () => {
      const newFirstName = 'Roger';
      const newLastName = 'Testeur';
      const newCountry = 'France';
      const newPicture =
        'https://www.labrouettemaraichere.com/cdn/shop/products/29109696c-www.fullstackgardener.com_720x.jpg';

      // @ts-expect-error editMeUser is not considered as callable
      const response = await usersResolver.Mutation.editMeUser(
        undefined,
        {
          input: {
            first_name: newFirstName,
            last_name: newLastName,
            country: newCountry,
            picture: newPicture,
          },
        },
        contextSimpleUserSecondOrga
      );

      // assert response
      expect(response).toMatchObject({
        first_name: newFirstName,
        last_name: newLastName,
        country: newCountry,
        picture: newPicture,
      });

      // assert database
      const [dbUser] = await UserDomain.loadUser({
        email: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.SIMPLE.EMAIL,
      });
      expect(dbUser).toMatchObject({
        first_name: newFirstName,
        last_name: newLastName,
        country: newCountry,
        picture: newPicture,
      });

      // assert auth0 call
      expect(auth0Spy).toBeCalledWith({
        email: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.SIMPLE.EMAIL,
        first_name: newFirstName,
        last_name: newLastName,
        country: newCountry,
        picture: newPicture,
      });
    });
  });

  describe('resetPassword', () => {
    let auth0Spy: MockInstance;
    beforeAll(() => {
      auth0Spy = vi.spyOn(auth0ClientMock, 'resetPassword');
    });

    afterAll(() => {
      auth0Spy.mockReset();
    });

    it('should call auth0 to reset password', async () => {
      // When
      // @ts-expect-error resetPassword is not considered as callable
      const response = await usersResolver.Mutation.resetPassword(
        undefined,
        {},
        contextSimpleUserFiligran2
      );

      // Then
      expect(response).toBeTruthy();
      expect(response.success).toBeTruthy();
      expect(auth0Spy).toBeCalledWith(
        TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.EMAIL
      );
    });
  });

  describe('acceptPendingUserInOrganization', () => {
    // The guard of the operation refuses a user that does not wait to join the organization
    const PENDING = {
      user_id: contextSimpleUserSecondOrga.user.id,
      organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
    };

    beforeEach(async () => {
      await TestHelper.user_OrganizationPending.create(PENDING);
    });

    afterEach(async () => {
      await TestHelper.user_OrganizationPending.delete(PENDING);
    });

    it('should delegate to UserOrganizationApp.acceptPendingUserInOrganization and return mapped user', async () => {
      const acceptedUser = contextSimpleUserSecondOrga.user;
      const acceptPendingUserInOrganizationSpy = vi
        .spyOn(UserOrganizationApp, 'acceptPendingUserInOrganization')
        .mockResolvedValue(acceptedUser);

      const result = await usersResolver.Mutation!
        .acceptPendingUserInOrganization!(
        {},
        {
          user_id: acceptedUser.id,
          organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        },
        contextAdminSecondOrga,
        GRAPHQL_RESOLVE_INFO
      );

      expect(acceptPendingUserInOrganizationSpy).toHaveBeenCalledWith({
        userId: acceptedUser.id,
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
      });
      expect(result).toMatchObject({
        id: acceptedUser.id,
        email: acceptedUser.email,
      });

      acceptPendingUserInOrganizationSpy.mockRestore();
    });

    it('should return null when app returns null', async () => {
      const acceptPendingUserInOrganizationSpy = vi
        .spyOn(UserOrganizationApp, 'acceptPendingUserInOrganization')
        .mockResolvedValue(null);

      const result = await usersResolver.Mutation!
        .acceptPendingUserInOrganization!(
        {},
        {
          user_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.SIMPLE.ID,
          organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        },
        contextAdminSecondOrga,
        GRAPHQL_RESOLVE_INFO
      );

      expect(acceptPendingUserInOrganizationSpy).toHaveBeenCalledWith({
        userId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.SIMPLE.ID,
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
      });
      expect(result).toBeNull();

      acceptPendingUserInOrganizationSpy.mockRestore();
    });

    it('should map errors when accepting a pending user fails', async () => {
      const acceptPendingUserInOrganizationSpy = vi
        .spyOn(UserOrganizationApp, 'acceptPendingUserInOrganization')
        .mockRejectedValue(new Error('accept pending user failed'));

      const testContext = {
        ...contextAdminSecondOrga,
        user: {
          ...contextAdminSecondOrga.user,
          selected_organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        },
      };

      await expect(
        usersResolver.Mutation!.acceptPendingUserInOrganization!(
          {},
          {
            user_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.SIMPLE.ID,
            organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          },
          testContext,
          GRAPHQL_RESOLVE_INFO
        )
      ).rejects.toBeTruthy();

      acceptPendingUserInOrganizationSpy.mockRestore();
    });
  });

  describe('removePendingUserFromOrganization', () => {
    it('should remove a pending user from organization', async () => {
      // Given
      const testContext = {
        ...contextAdminSecondOrga,
        user: {
          ...contextAdminSecondOrga.user,
          selected_organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        },
      };
      requestContext.set({
        user: testContext.user,
      });
      const email = `testPending${uuidv4()}@second-orga.com`;
      const pendingUser = await loginFromProvider({
        idp_subject: `auth0|${uuidv4()}`,
        email: email,
        first_name: 'testToRemove',
        last_name: 'pending',
        roles: [],
        groups: [],
      });

      const organizationId = TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID;
      // When
      await usersResolver.Mutation!.removePendingUserFromOrganization!(
        {},
        {
          user_id: pendingUser.id,
          organization_id: organizationId,
        },
        testContext,
        GRAPHQL_RESOLVE_INFO
      );

      const usersPendingOrg =
        await UserOrganizationPendingDomain.loadUserOrganizationPending({
          user_id: pendingUser.id,
        });

      // Then
      expect(usersPendingOrg).toHaveLength(0);
      await UserHelper.removeUser({ email: pendingUser.email });
    });

    it('should refuse a user that waits to join another organization and leave it pending', async () => {
      // Given
      const pendingElsewhere = {
        user_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.SIMPLE.ID,
        organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
      };
      await TestHelper.user_OrganizationPending.create(pendingElsewhere);

      // When
      const call = usersResolver.Mutation!.removePendingUserFromOrganization!(
        {},
        {
          user_id: pendingElsewhere.user_id,
          organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        },
        contextAdminSecondOrga,
        GRAPHQL_RESOLVE_INFO
      );

      // Then
      await expect(call).rejects.toMatchObject({
        message: NotFoundErrorCode.NotFound,
      });
      expect(
        await TestHelper.user_OrganizationPending.loadAll(pendingElsewhere)
      ).toHaveLength(1);
      await TestHelper.user_OrganizationPending.delete(pendingElsewhere);
    });

    it('should dispatch event when pending user is removed from organization', async () => {
      const testContext = {
        ...contextAdminSecondOrga,
        user: {
          ...contextAdminSecondOrga.user,
          selected_organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        },
      };
      requestContext.set({
        user: testContext.user,
      });
      const email = `testPending${uuidv4()}@second-orga.com`;
      const pendingUser = await loginFromProvider({
        idp_subject: `auth0|${uuidv4()}`,
        email: email,
        first_name: 'testToRemove',
        last_name: 'pending',
        roles: [],
        groups: [],
      });
      const organizationId = TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID;
      const subscriptionSpy = new SubscriptionSpy();
      await subscriptionSpy.spy(
        usersResolver.Subscription?.UserPending,
        {
          organizationId: toGlobalId('Organization', organizationId),
        },
        contextAdminSecondOrga,
        ['delete']
      );

      await usersResolver.Mutation!.removePendingUserFromOrganization!(
        {},
        {
          user_id: pendingUser.id,
          organization_id: organizationId,
        },
        testContext,
        GRAPHQL_RESOLVE_INFO
      );

      const events = await subscriptionSpy.waitForEvents(1);
      expect(events).toHaveLength(1);
      expect(events[0].UserPending.delete.email).toBe(email);

      await UserHelper.removeUser({ email: pendingUser.email });
      await subscriptionSpy.cleanup();
    });
  });
  describe('bulkRemovePendingUserFromOrganization', () => {
    it('should remove pending users from organization', async () => {
      const email = `testPending${uuidv4()}@second-orga.com`;
      const pendingUser = await loginFromProvider({
        idp_subject: `auth0|${uuidv4()}`,
        email: email,
        first_name: 'testToRemove',
        last_name: 'pending',
        roles: [],
        groups: [],
      });

      const testContext = {
        ...contextAdminSecondOrga,
        user: {
          ...contextAdminSecondOrga.user,
          selected_organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        },
      };
      requestContext.set({
        user: testContext.user,
      });

      await usersResolver.Mutation?.bulkRemovePendingUserFromOrganization!(
        {},
        {
          input: {
            ids: [],
            searchTerm: undefined,
            filters: [],
            excludedIds: [],
          },
        },
        testContext,
        {} as GraphQLResolveInfo
      );

      const usersPendingOrg =
        await UserOrganizationPendingDomain.loadUserOrganizationPending({
          user_id: pendingUser.id,
        });

      expect(usersPendingOrg).toHaveLength(0);
      await UserHelper.removeUser({ email: pendingUser.email });
    });

    it('should dispatch event when pending users are removed from organization', async () => {
      const email = `testPending${uuidv4()}@second-orga.com`;
      const pendingUser = await loginFromProvider({
        idp_subject: `auth0|${uuidv4()}`,
        email: email,
        first_name: 'testToRemove',
        last_name: 'pending',
        roles: [],
        groups: [],
      });

      const testContext = {
        ...contextAdminSecondOrga,
        user: {
          ...contextAdminSecondOrga.user,
          selected_organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        },
      };
      requestContext.set({
        user: testContext.user,
      });

      const organizationId = toGlobalId(
        'Organization',
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
      );
      const subscriptionSpy = new SubscriptionSpy();
      await subscriptionSpy.spy(
        usersResolver.Subscription?.UserPending,
        {
          organizationId: organizationId,
        },
        contextAdminSecondOrga,
        ['invalidate']
      );

      await usersResolver.Mutation?.bulkRemovePendingUserFromOrganization!(
        {},
        {
          input: {
            ids: [],
            searchTerm: undefined,
            filters: [],
            excludedIds: [],
          },
        },
        testContext,
        {} as GraphQLResolveInfo
      );

      const events = await subscriptionSpy.waitForEvents(1);
      expect(events).toHaveLength(1);
      expect(events[0].UserPending.invalidate.id).toBe(
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
      );

      await UserHelper.removeUser({ email: pendingUser.email });
      await subscriptionSpy.cleanup();
    });
  });

  describe('changeSelectedOrganization', () => {
    it('should update portalContext.user and session.user after switching organization', async () => {
      // Given
      const mockSessionSave = vi.fn();
      const mockPortalContext = {
        user: { ...contextSimpleUserSecondOrga.user },
        req: {
          session: {
            user: { ...contextSimpleUserSecondOrga.user },
            save: mockSessionSave,
          },
        },
        res: {},
      } as unknown as PortalContext;
      requestContext.set(requestContextSimpleUserSecondOrga);
      const targetOrgId =
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.SIMPLE.PERSONAL_SPACE_ID;

      // When
      // @ts-ignore
      const response = await usersResolver.Mutation.changeSelectedOrganization(
        {},
        { organization_id: targetOrgId },
        mockPortalContext,
        {} as GraphQLResolveInfo
      );

      // Then
      expect(response).toBeTruthy();
      expect(mockPortalContext.user.selected_organization_id).toBe(targetOrgId);
      expect(mockPortalContext.req.session.user.selected_organization_id).toBe(
        targetOrgId
      );
      expect(mockSessionSave).toHaveBeenCalledOnce();
    });
  });
});

describe('user subscription resolver', () => {
  let organizationIds: OrganizationId[] = [];
  let createdUserIds: UserId[] = [];
  let spies: SubscriptionSpy[] = [];

  const createOrganization = async () => {
    const { id } = await TestHelper.organization.create();
    organizationIds.push(id);
    return id;
  };

  const createUser = async () => {
    const user = await UserProvisioningDomain.createUser(
      { email: `subscription-${uuidv4()}@subscription-test.io` },
      { sendWelcomeEmail: false }
    );
    createdUserIds.push(user.id);
    return user.id;
  };

  const createMember = async (
    organizationId: OrganizationId,
    capabilities: OrganizationCapability[]
  ) => {
    const userId = await createUser();
    const userOrganization = await TestHelper.user_Organization.create({
      user_id: userId,
      organization_id: organizationId,
    });
    await Promise.all(
      capabilities.map((name) =>
        TestHelper.user_OrganizationCapability.create({
          user_organization_id: userOrganization!.id,
          name,
        })
      )
    );
    await TestHelper.user.update(
      { id: userId },
      { selected_organization_id: organizationId }
    );
    return userId;
  };

  const subscribeAs = async (
    userId: UserId,
    subscription: 'User' | 'AdminUser' | 'UserPending' | 'MeUser',
    args: { organizationId?: OrganizationId },
    fields: string[]
  ) => {
    const user = (await UserDomain.loadUserBy({ 'User.id': userId }))!;
    requestContext.set({ user });
    const spy = new SubscriptionSpy();
    spies.push(spy);
    await spy.spy(
      usersResolver.Subscription![subscription],
      args.organizationId
        ? { organizationId: toGlobalId('Organization', args.organizationId) }
        : {},
      { user },
      fields
    );
    return spy;
  };

  beforeEach(() => {
    organizationIds = [];
    createdUserIds = [];
    spies = [];
  });

  afterEach(async () => {
    await Promise.all(spies.map((spy) => spy.cleanup()));
    await Promise.all(
      createdUserIds.map((id) => UserHelper.removeUser({ id }))
    );
    await Promise.all(
      organizationIds.map((id) => TestHelper.organization.delete({ id }))
    );
  });

  it.each(['User', 'UserPending'] as const)(
    'should reject the %s subscription when a user with their personal space selected targets another organization',
    async (subscription) => {
      // Given
      const organizationId = await createOrganization();
      const userId = await createUser();

      // When
      const call = subscribeAs(userId, subscription, { organizationId }, [
        'delete',
      ]);

      // Then
      await expect(call).rejects.toThrow(ErrorCode.UserIsNotInOrganization);
    }
  );

  it.each(['User', 'UserPending'] as const)(
    'should reject the %s subscription when the caller is a member without capability on the organization',
    async (subscription) => {
      // Given
      const organizationId = await createOrganization();
      const userId = await createMember(organizationId, []);

      // When
      const call = subscribeAs(userId, subscription, { organizationId }, [
        'delete',
      ]);

      // Then
      await expect(call).rejects.toThrow(
        ErrorCode.MissingCapabilityOnOrganization
      );
    }
  );

  it('should reject the AdminUser subscription when the caller is not a BYPASS user', async () => {
    // Given
    const organizationId = await createOrganization();
    const userId = await createMember(organizationId, [
      OrganizationCapability.AdministrateOrganization,
    ]);

    // When
    const call = subscribeAs(userId, 'AdminUser', {}, ['edit']);

    // Then
    await expect(call).rejects.toThrow(
      ErrorCode.MissingCapabilityOnOrganization
    );
  });

  it.each([
    OrganizationCapability.ManageAccess,
    OrganizationCapability.AdministrateOrganization,
  ])(
    'should send a User event only to the subscriber of its organization when the subscribers have %s',
    async (capability) => {
      // Given
      const organizationId = await createOrganization();
      const otherOrganizationId = await createOrganization();
      const adminId = await createMember(organizationId, [capability]);
      const otherAdminId = await createMember(otherOrganizationId, [
        capability,
      ]);
      const memberId = await createMember(organizationId, []);
      const otherMemberId = await createMember(otherOrganizationId, []);
      const spy = await subscribeAs(adminId, 'User', { organizationId }, [
        'edit',
      ]);
      const otherSpy = await subscribeAs(
        otherAdminId,
        'User',
        { organizationId: otherOrganizationId },
        ['edit']
      );

      // When
      await UserHelper.updateAndDispatchUser(memberId);
      await UserHelper.updateAndDispatchUser(otherMemberId);

      // Then
      expect(await spy.waitForEvents(1)).toMatchObject([
        { User: { edit: { id: memberId } } },
      ]);
      expect(await otherSpy.waitForEvents(1)).toMatchObject([
        { User: { edit: { id: otherMemberId } } },
      ]);
    }
  );

  it('should send a UserPending event only to the subscriber of its organization', async () => {
    // Given
    const organizationId = await createOrganization();
    const otherOrganizationId = await createOrganization();
    const adminId = await createMember(organizationId, [
      OrganizationCapability.ManageAccess,
    ]);
    const otherAdminId = await createMember(otherOrganizationId, [
      OrganizationCapability.ManageAccess,
    ]);
    const pendingUserId = await createUser();
    const pendingUser = (await UserDomain.loadUserBy({
      'User.id': pendingUserId,
    }))!;
    const spy = await subscribeAs(adminId, 'UserPending', { organizationId }, [
      'delete',
    ]);
    const otherSpy = await subscribeAs(
      otherAdminId,
      'UserPending',
      { organizationId: otherOrganizationId },
      ['delete']
    );

    // When
    await UserHelper.dispatchPendingDeleted(pendingUser, organizationId);
    await UserHelper.dispatchPendingDeleted(pendingUser, otherOrganizationId);

    // Then
    expect(await spy.waitForEvents(1)).toMatchObject([
      { UserPending: { delete: { pending_organization_id: organizationId } } },
    ]);
    expect(await otherSpy.waitForEvents(1)).toMatchObject([
      {
        UserPending: {
          delete: { pending_organization_id: otherOrganizationId },
        },
      },
    ]);
  });

  it('should send a UserPending event to a BYPASS user when they are not a member of its organization', async () => {
    // Given
    const organizationId = await createOrganization();
    const pendingUserId = await createUser();
    const pendingUser = (await UserDomain.loadUserBy({
      'User.id': pendingUserId,
    }))!;
    const spy = await subscribeAs(
      TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID,
      'UserPending',
      { organizationId },
      ['delete']
    );

    // When
    await UserHelper.dispatchPendingDeleted(pendingUser, organizationId);

    // Then
    expect(await spy.waitForEvents(1)).toMatchObject([
      {
        UserPending: {
          delete: {
            id: pendingUserId,
            pending_organization_id: organizationId,
          },
        },
      },
    ]);
  });

  it('should send a User event to a BYPASS user on the AdminUser subscription when they are not a member of its organization', async () => {
    // Given
    const organizationId = await createOrganization();
    const memberId = await createMember(organizationId, []);
    const spy = await subscribeAs(
      TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID,
      'AdminUser',
      {},
      ['edit']
    );

    // When
    await UserHelper.updateAndDispatchUser(memberId);

    // Then
    expect(await spy.waitForEvents(1)).toMatchObject([
      { edit: { id: memberId } },
    ]);
  });

  it('should reject the MeUser subscription when the caller is not authenticated', async () => {
    // Given
    const spy = new SubscriptionSpy();
    spies.push(spy);

    // When
    const call = spy.spy(usersResolver.Subscription!.MeUser, {}, {}, ['edit']);

    // Then
    await expect(call).rejects.toThrow(
      'Not authorized: You are not authenticated'
    );
  });

  it('should send a MeUser event only to the subscriber it concerns', async () => {
    // Given
    const organizationId = await createOrganization();
    const memberId = await createMember(organizationId, []);
    const otherMemberId = await createMember(organizationId, []);
    const spy = await subscribeAs(memberId, 'MeUser', {}, ['edit']);
    const otherSpy = await subscribeAs(otherMemberId, 'MeUser', {}, ['edit']);
    const adminId = await createMember(organizationId, [
      OrganizationCapability.AdministrateOrganization,
    ]);
    requestContext.set({
      user: (await UserDomain.loadUserBy({ 'User.id': adminId }))!,
    });

    // When
    await UserHelper.updateUserOrgCapabilitiesAndDispatch({
      user_id: memberId,
      organization_id: organizationId,
      orgCapabilities: [],
    });

    // Then
    expect(await spy.waitForEvents(1)).toMatchObject([
      { MeUser: { edit: { id: memberId } } },
    ]);
    await otherSpy.expectNoEvents();
  });
});

describe('user fields of the caller of a request', () => {
  // A user in two organizations, with the platform administrator role and a role carrying a portal capability
  let tokenOrganization: OrganizationRow;
  let otherOrganization: OrganizationRow;
  let userId: UserId;
  let rolePortalId: RolePortalId;

  const actAsSession = async () => {
    requestContext.set({
      user: (await UserDomain.loadUserBy({ 'User.id': userId }))!,
    });
  };

  const loadMe = async () => {
    const context = {
      ...contextSimpleUserFiligran2,
      user: requestContext.requireUser(),
    };
    const me = (await usersResolver.Query!.me!(
      {},
      {},
      context,
      GRAPHQL_RESOLVE_INFO
    ))!;
    const [organizations, capabilities, rolesPortal] = await Promise.all([
      usersResolver.User!.organizations!(me, {}, context, GRAPHQL_RESOLVE_INFO),
      usersResolver.User!.capabilities!(me, {}, context, GRAPHQL_RESOLVE_INFO),
      usersResolver.User!.roles_portal!(me, {}, context, GRAPHQL_RESOLVE_INFO),
    ]);
    return { organizations, capabilities, rolesPortal };
  };

  beforeEach(async () => {
    tokenOrganization = await TestHelper.organization.create();
    otherOrganization = await TestHelper.organization.create();
    const { user } = await TestHelper.user.insertInOrganization(
      tokenOrganization.id,
      {
        email: `caller-fields-${uuidv4()}@caller-fields-test.io`,
        selected_organization_id: tokenOrganization.id,
      }
    );
    userId = user.id;
    await TestHelper.user_Organization.create({
      user_id: userId,
      organization_id: otherOrganization.id,
    });
    const rolePortal = await TestHelper.rolePortal.create({});
    rolePortalId = rolePortal!.id;
    await TestHelper.rolePortal_CapabilityPortal.create({
      role_portal_id: rolePortalId,
      capability_portal_id: CAPABILITY_BYPASS.id,
    });
    await TestHelper.user_RolePortal.create({
      user_id: userId,
      role_portal_id: rolePortalId,
    });
    await TestHelper.user_RolePortal.create({
      user_id: userId,
      role_portal_id: ROLE_ADMIN.id,
    });
  });

  afterEach(async () => {
    await TestHelper.user_RolePortal.delete({ user_id: userId });
    await TestHelper.rolePortal_CapabilityPortal.delete({
      role_portal_id: rolePortalId,
    });
    await TestHelper.rolePortal.delete({ id: rolePortalId });
    await TestHelper.user.delete({ id: userId });
    await TestHelper.organization.delete({ id: tokenOrganization.id });
    await TestHelper.organization.delete({ id: otherOrganization.id });
  });

  it('should list every organization, portal capability and role of the user for a session', async () => {
    // Given
    await actAsSession();

    // When
    const { organizations, capabilities, rolesPortal } = await loadMe();

    // Then
    expect(organizations).toHaveLength(2);
    expect(organizations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: tokenOrganization.id,
          name: tokenOrganization.name,
        }),
        expect.objectContaining({
          id: otherOrganization.id,
          name: otherOrganization.name,
        }),
      ])
    );
    expect(capabilities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: CAPABILITY_BYPASS.id,
          name: PortalCapability.Bypass,
        }),
      ])
    );
    expect(rolesPortal).toHaveLength(2);
    expect(rolesPortal).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: rolePortalId }),
        expect.objectContaining({ id: ROLE_ADMIN.id, name: ROLE_ADMIN.name }),
      ])
    );
  });

  it.each([ApiTokenScope.Read, ApiTokenScope.ReadWrite])(
    'should list only the token organization, no portal capability and no administrator role for a %s token',
    async (scope) => {
      // Given
      await TestHelper.apiToken.actAs(userId, tokenOrganization.id, scope);

      // When
      const { organizations, capabilities, rolesPortal } = await loadMe();

      // Then
      expect(organizations).toMatchObject([
        { id: tokenOrganization.id, name: tokenOrganization.name },
      ]);
      expect(capabilities).toEqual([]);
      expect(rolesPortal).toMatchObject([{ id: rolePortalId }]);
    }
  );

  it('should list only the token organization, without BYPASS nor the administrator role, for an admin token', async () => {
    // Given
    await TestHelper.apiToken.actAs(
      userId,
      tokenOrganization.id,
      ApiTokenScope.Admin
    );

    // When
    const { organizations, capabilities, rolesPortal } = await loadMe();

    // Then
    expect(organizations).toMatchObject([
      { id: tokenOrganization.id, name: tokenOrganization.name },
    ]);
    expect(capabilities).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: PortalCapability.Bypass }),
      ])
    );
    expect(rolesPortal).toMatchObject([{ id: rolePortalId }]);
  });

  it("should list every organization, portal capability and role of another user for a token, which narrows its own user's only", async () => {
    // Given
    const { user: tokenUser, userOrganization } =
      await TestHelper.user.insertInOrganization(tokenOrganization.id, {
        email: `caller-fields-token-user-${uuidv4()}@caller-fields-test.io`,
        selected_organization_id: tokenOrganization.id,
      });
    // These fields of another user are for an organization administrator only (xtm-hub-private#168)
    await TestHelper.user_OrganizationCapability.create({
      user_organization_id: userOrganization.id,
      name: OrganizationCapability.ManageAccess,
    });
    await TestHelper.apiToken.actAs(
      tokenUser.id,
      tokenOrganization.id,
      ApiTokenScope.Admin
    );
    const context = {
      ...contextSimpleUserFiligran2,
      user: requestContext.requireUser(),
    };
    const otherUser = { id: userId } as Parameters<
      NonNullable<NonNullable<typeof usersResolver.User>['organizations']>
    >[0];

    try {
      // When
      const [organizations, capabilities, rolesPortal] = await Promise.all([
        usersResolver.User!.organizations!(
          otherUser,
          {},
          context,
          GRAPHQL_RESOLVE_INFO
        ),
        usersResolver.User!.capabilities!(
          otherUser,
          {},
          context,
          GRAPHQL_RESOLVE_INFO
        ),
        usersResolver.User!.roles_portal!(
          otherUser,
          {},
          context,
          GRAPHQL_RESOLVE_INFO
        ),
      ]);

      // Then
      expect(organizations).toHaveLength(2);
      expect(capabilities).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ id: CAPABILITY_BYPASS.id }),
        ])
      );
      expect(rolesPortal).toHaveLength(2);
    } finally {
      await TestHelper.user_OrganizationCapability.delete({
        user_organization_id: userOrganization.id,
      });
      await TestHelper.user_Organization.delete({ user_id: tokenUser.id });
      await TestHelper.user.delete({ id: tokenUser.id });
    }
  });
});

describe('user country field resolver', () => {
  // country has no @auth directive, so createSecureFieldResolver never lazy-loads caller.capabilities for it:
  // the resolver must load it itself, the same way, before it can check the capabilities
  const countryResolver = usersResolver.User?.country;
  if (typeof countryResolver !== 'function') {
    throw new Error('User.country must be a resolver function');
  }
  const resolveCountry = (
    source: Pick<User, 'id' | 'country'>,
    context: PortalContext
  ) =>
    countryResolver(
      // The parent type is the whole User the query loads (email is required): the resolver reads id and country
      // only, so the fixture holds those two and is widened here, once
      source as Parameters<typeof countryResolver>[0],
      {},
      context,
      GRAPHQL_RESOLVE_INFO
    );
  const COLLEAGUE: Pick<User, 'id' | 'country'> = {
    id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.SIMPLE.ID,
    country: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.SIMPLE.COUNTRY,
  };

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    { label: 'there is no caller', context: { user: undefined } },
    {
      label: 'the caller is disabled',
      context: {
        user: {
          id: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID,
          disabled: true,
          capabilities: [CAPABILITY_BYPASS],
        },
      },
    },
  ])(
    'should throw UNAUTHENTICATED without loading any capability when $label',
    async ({ context }) => {
      // Given
      const getCapabilitiesSpy = vi.spyOn(UserDomain, 'getCapabilities');

      // When
      const call = resolveCountry(
        COLLEAGUE,
        context as unknown as PortalContext
      );

      // Then
      await expect(call).rejects.toMatchObject({
        message: 'Not authorized: You are not authenticated',
        extensions: { code: ErrorType.Unauthenticated },
      });
      expect(getCapabilitiesSpy).not.toHaveBeenCalled();
    }
  );

  it('should answer the country without loading any capability when the caller reads their own', async () => {
    // Given
    const getCapabilitiesSpy = vi.spyOn(UserDomain, 'getCapabilities');
    const context = {
      user: { id: COLLEAGUE.id, capabilities: undefined },
    } as unknown as PortalContext;

    // When
    const result = await resolveCountry(COLLEAGUE, context);

    // Then
    expect(result).toBe(COLLEAGUE.country);
    expect(getCapabilitiesSpy).not.toHaveBeenCalled();
  });

  it('should load the capabilities of the caller and answer the country when they grant access', async () => {
    // Given
    const getCapabilitiesSpy = vi
      .spyOn(UserDomain, 'getCapabilities')
      .mockResolvedValue([CAPABILITY_BYPASS]);
    const callerId = TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID;
    const context = {
      user: { id: callerId, capabilities: undefined },
    } as unknown as PortalContext;

    // When
    const result = await resolveCountry(COLLEAGUE, context);

    // Then
    expect(result).toBe(COLLEAGUE.country);
    expect(getCapabilitiesSpy).toHaveBeenCalledTimes(1);
    expect(getCapabilitiesSpy).toHaveBeenCalledWith(callerId);
  });

  it('should throw ForbiddenAccess when the loaded capabilities do not grant access', async () => {
    // Given
    const getCapabilitiesSpy = vi
      .spyOn(UserDomain, 'getCapabilities')
      .mockResolvedValue([]);
    const context = {
      user: {
        id: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.ID,
        capabilities: undefined,
        selected_org_capabilities: [],
      },
    } as unknown as PortalContext;

    // When
    const call = resolveCountry(COLLEAGUE, context);

    // Then
    await expect(call).rejects.toMatchObject({
      extensions: { code: ErrorType.ForbiddenAccess },
    });
    expect(getCapabilitiesSpy).toHaveBeenCalledTimes(1);
  });
});
