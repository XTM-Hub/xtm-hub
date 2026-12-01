import {
  AdminAddUserInput,
  AdminEditUserInput,
  EditUserCapabilitiesInput,
  Filter,
  OrganizationCapability,
} from '../../../../__generated__/resolvers-types';
import portalConfig from '../../../../config';
import { withTransaction } from '../../../../context/database.context';
import { requestContext } from '../../../../context/request.context';
import { OrganizationId } from '../../../../model/kanel/public/Organization';
import User, { UserId } from '../../../../model/kanel/public/User';
import { UserLoadUserBy } from '../../../../model/user';
import { PROTECTED_USER_UUIDS } from '../../../../portal.const';
import { dispatch } from '../../../../pub';
import { isUserAdminPlatform } from '../../../../security/access';
import { securityGuard } from '../../../../security/guard';
import {
  destroyUserSessions,
  updateUserSession,
} from '../../../../session-store-manager';
import { auth0Client } from '../../../../thirdparty/auth0/client';
import { logApp } from '../../../../utils/app-logger.util';
import { toError } from '../../../../utils/error/error-guard.util';
import { ErrorCode } from '../../../../utils/error/error.code';
import { ForbiddenAccess } from '../../../../utils/error/error.util';
import { hashPassword } from '../../../../utils/hash-password.util';
import { stripNulls } from '../../../../utils/typescript';
import { isValidEmail } from '../../../../utils/verify-email.util';
import { DocumentDomain } from '../../../document/domain/document.domain';
import { EpicDomain } from '../../../xtm-platform-roadmap/epic.domain';
import { OrganizationDomain } from '../../organization/organization.domain';
import { UserDomain } from '../user-domain/user.domain';
import { UserOrganizationApp } from '../user-organization/user-organization.app';
import { UserOrganizationDomain } from '../user-organization/user-organization.domain';
import { UserOrganizationPendingDomain } from '../user-pending/user-organization-pending.domain';
import { UserProvisioningApp } from '../user-provisioning/user-provisioning.app';
import { UserHelper } from '../user.helper';
import { UserAdminGuard } from './user.admin.guard';

// PostgreSQL error code for foreign_key_violation
// (see https://www.postgresql.org/docs/current/errcodes-appendix.html).
const FOREIGN_KEY_VIOLATION_CODE = '23503';

const isForeignKeyViolation = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  (error as { code?: string }).code === FOREIGN_KEY_VIOLATION_CODE;

// Setting a password by hand is a convenience for development and feature environments, the only ones with local
// sign-in: staging and production accounts sign in through the identity provider. Allowed in development only, so an
// unknown environment (a missing or misspelled NODE_ENV) refuses it too.
const PASSWORD_SETTABLE_ENVIRONMENT = 'development';

const assertCanSetUserPassword = (contextUser: UserLoadUserBy) => {
  if (
    !isUserAdminPlatform(contextUser) ||
    portalConfig.environment !== PASSWORD_SETTABLE_ENVIRONMENT
  ) {
    throw ForbiddenAccess(ErrorCode.SetUserPasswordNotAllowed);
  }
};

export const UserAdminApp = {
  addUser: async (input: AdminAddUserInput): Promise<UserLoadUserBy> => {
    const contextUser = requestContext.requireUser();
    // In most of the case there will be only one organization in the list, but in case where the scenario is an admin pltfm it can be multiple or none
    const chosenOrganizationId: OrganizationId | undefined = input
      .organization_capabilities?.[0]
      ? input.organization_capabilities?.[0].organization_id
      : undefined;

    await securityGuard.assertEmailMatchesOrganization(
      contextUser,
      input.email,
      chosenOrganizationId
    );

    return UserProvisioningApp.provisionUserForOrganizations({
      userData: {
        email: input.email,
        password: input.password,
        first_name: input.first_name,
        last_name: input.last_name,
        selected_organization_id: chosenOrganizationId,
      },
      orgCapabilities: input.organization_capabilities ?? [],
      mode: 'replace',
    });
  },
  editUser: async ({
    userId,
    input,
  }: {
    userId: UserId;
    input: AdminEditUserInput;
  }) => {
    const contextUser = requestContext.requireUser();
    const { organization_capabilities, password, ...userInput } = input;
    if (password) {
      assertCanSetUserPassword(contextUser);
    }
    if (!isUserAdminPlatform(contextUser)) {
      await securityGuard.assertUserCapabilities(
        [
          OrganizationCapability.AdministrateOrganization,
          OrganizationCapability.ManageAccess,
        ],
        contextUser.selected_organization_id
      );
      const targetUser = await UserDomain.loadUserBy({ 'User.id': userId });
      if (!targetUser) {
        throw new Error(ErrorCode.UserNotFound);
      }
      await securityGuard.assertUserIsInOrganization(
        targetUser,
        contextUser.selected_organization_id
      );

      const unauthorizedOrg = (input.organization_capabilities ?? []).find(
        (orgCapa) =>
          orgCapa.organization_id !== contextUser.selected_organization_id
      );
      if (unauthorizedOrg) {
        throw ForbiddenAccess(ErrorCode.MissingCapabilityOnOrganization);
      }
    }
    // Setting an e-mail or attaching the user to an organization needs a valid address, for the stored one too
    if (userInput.email || organization_capabilities?.length) {
      const effectiveEmail =
        userInput.email ??
        (await UserDomain.loadSimpleUserBy({ id: userId }))?.email;
      if (effectiveEmail !== undefined && !isValidEmail(effectiveEmail)) {
        throw new Error(ErrorCode.InvalidEmail);
      }
    }
    const mappedCapabilities = (organization_capabilities ?? []).map(
      (orgCapability) => ({
        organizationId: orgCapability.organization_id,
        capabilities: orgCapability.capabilities,
      })
    );
    if (!input.disabled) {
      await UserHelper.preventAdministratorRemovalOfAllOrganizations(
        userId,
        mappedCapabilities
      );
    }
    const passwordFields = password ? hashPassword(password) : undefined;
    const updatedUser = await UserDomain.updateUser(userId, {
      ...stripNulls(userInput),
      ...(passwordFields && {
        salt: passwordFields.salt,
        password: passwordFields.hash,
      }),
    });
    if (passwordFields) {
      logApp.info('User password set by a platform administrator', {
        userId,
        administratorId: contextUser.id,
      });
    }
    if (updatedUser) {
      try {
        await auth0Client.updateUser({
          ...stripNulls(userInput),
          email: updatedUser.email,
        });
      } catch (err) {
        logApp.error(toError(err));
      }
    }
    await UserOrganizationDomain.updateMultipleUserOrgWithCapabilities(
      userId,
      organization_capabilities
    );
    const user = await UserDomain.loadUserDetails({
      'User.id': userId,
    });
    await Promise.all(
      (organization_capabilities ?? []).map((orgCapa) =>
        UserHelper.removePendingAndDispatch(user, orgCapa.organization_id)
      )
    );
    updateUserSession(user);

    const userMapped = UserHelper.mapUserToGraphqlUser(user);

    await dispatch('User', 'edit', user);
    await dispatch('MeUser', 'edit', userMapped, 'User');

    if (updatedUser && input.disabled) {
      await dispatch('User', 'delete', updatedUser);
      await dispatch('MeUser', 'delete', updatedUser, 'User');
    }

    return user;
  },

  editUserCapabilities: async ({
    userId,
    input,
  }: {
    userId: UserId;
    input: EditUserCapabilitiesInput;
  }) => {
    const organizationId =
      requestContext.requireUser().selected_organization_id;
    await securityGuard.assertUserCapabilities(
      [
        OrganizationCapability.AdministrateOrganization,
        OrganizationCapability.ManageAccess,
      ],
      organizationId
    );

    const [userOrganization] =
      await UserOrganizationDomain.loadUserOrganization({
        user_id: userId,
        organization_id: organizationId,
      });

    if (userOrganization) {
      await UserHelper.preventAdministratorRemovalOfOneOrganization(
        userId,
        organizationId,
        input.capabilities
      );
      return UserHelper.updateUserOrgCapabilitiesAndDispatch({
        user_id: userId,
        organization_id: organizationId,
        orgCapabilities: input.capabilities,
      });
    }

    await UserOrganizationApp.assertOrganizationIsNotPersonalSpace(
      organizationId,
      ErrorCode.CantAddUserToPersonalSpace
    );

    // No lock on purpose: accepting a request that another administrator declines at the same time is unlikely to happen and acceptable
    const [pendingUser] =
      await UserOrganizationPendingDomain.loadUserOrganizationPending({
        user_id: userId,
        organization_id: organizationId,
      });
    if (!pendingUser) {
      throw new Error(ErrorCode.PendingUserNotFound);
    }

    return UserHelper.acceptPendingUserWithCapabilities({
      user_id: userId,
      organization_id: organizationId,
      orgCapabilities: input.capabilities,
    });
  },

  bulkAcceptPendingUserInOrganization: async (
    organizationId: OrganizationId,
    ids: UserId[],
    searchTerm: string | undefined,
    filters: Filter[],
    excludedIds: UserId[]
  ) => {
    await securityGuard.assertUserCapabilities(
      [
        OrganizationCapability.AdministrateOrganization,
        OrganizationCapability.ManageAccess,
      ],
      organizationId
    );

    const userIds =
      await UserOrganizationPendingDomain.bulkLoadUserIdsFromOrganizationPending(
        organizationId,
        ids,
        searchTerm,
        filters,
        excludedIds
      );

    await Promise.all(
      userIds.map(async (userId: UserId) => {
        try {
          await UserHelper.acceptPendingUserWithCapabilities({
            user_id: userId,
            organization_id: organizationId,
            orgCapabilities: [],
          });
        } catch (error) {
          logApp.error('Error while accepting user in organization', {
            error,
            userId,
            organizationId,
          });
        }
      })
    );
  },

  bulkRemovePendingUserFromOrganization: async (
    organizationId: OrganizationId,
    ids: UserId[],
    searchTerm: string | undefined,
    filters: Filter[],
    excludedIds: UserId[]
  ) => {
    await securityGuard.assertUserCapabilities(
      [
        OrganizationCapability.AdministrateOrganization,
        OrganizationCapability.ManageAccess,
      ],
      organizationId
    );

    await UserOrganizationPendingDomain.bulkRemoveUserFromOrganizationPending(
      organizationId,
      ids,
      searchTerm,
      filters,
      excludedIds
    );
    await dispatch('UserPending', 'invalidate', {
      id: organizationId,
    });
  },

  deleteUser: async (userId: UserId): Promise<User> => {
    const contextUser = requestContext.requireUser();
    if (contextUser.id === userId) {
      throw new Error(ErrorCode.CantDeleteYourself);
    }

    if (PROTECTED_USER_UUIDS.includes(userId)) {
      throw new Error(ErrorCode.CantDeleteBuiltinUser);
    }

    const [user] = await UserDomain.loadUser({ id: userId });
    if (!user) {
      throw new Error(ErrorCode.UserNotFound);
    }

    const personalSpaceId = userId as unknown as OrganizationId;

    await UserAdminGuard.assertUserHasNoTransferRequest(userId);
    await UserAdminGuard.assertUserHasNoDeploymentRequest(userId);
    await UserAdminGuard.assertUserHasNoCancellationRecord(userId);
    await UserAdminGuard.assertUserHasNoPlatformRegistration(userId);
    await UserAdminGuard.assertUserIsNotLastOrganizationMember(userId);
    await UserAdminGuard.assertUserIsNotLastOrganizationAdministrator(userId);
    await UserAdminGuard.assertPersonalSpaceHasNoPendingUsers(personalSpaceId);

    const { deletedUser, deletedPersonalSpace } = await withTransaction(
      async () => {
        // Re-validate the invariants above under row locks, immediately
        // before the destructive operations: another request may have
        // changed the relevant organizations' membership between the
        // checks above and now.
        await UserAdminGuard.relockAndRevalidateDeletionInvariants(
          userId,
          personalSpaceId
        );

        await DocumentDomain.reassignUserDocumentsToSystemUser(userId);
        await EpicDomain.reassignUserEpicsToSystemUser(userId);

        // The User row must be removed first: User.selected_organization_id
        // references Organization.id without a cascade.
        const removedUser = await UserDomain.deleteUserBy({ id: userId });
        if (!removedUser) {
          throw new Error(ErrorCode.UserNotFound);
        }

        const removedPersonalSpace =
          await OrganizationDomain.deleteOrganizationBy({
            id: personalSpaceId,
          });

        return {
          deletedUser: removedUser,
          deletedPersonalSpace: removedPersonalSpace,
        };
      }
    ).catch((error: unknown) => {
      if (isForeignKeyViolation(error)) {
        logApp.warn('User deletion blocked by a foreign key constraint', {
          userId,
          error,
        });
        throw new Error(ErrorCode.DeleteUserBlockedByLinkedData);
      }
      throw error;
    });

    await destroyUserSessions(userId);
    await UserHelper.deleteUserPicture(user.picture_minio);

    // The user and its personal space are already deleted at this point:
    // a dispatch failure (e.g. a downstream subscriber error) must not be
    // reported as a failed deletion.
    try {
      await dispatch('User', 'delete', deletedUser);
      await dispatch('MeUser', 'delete', deletedUser, 'User');
      if (deletedPersonalSpace) {
        await dispatch('Organization', 'delete', deletedPersonalSpace);
      }
    } catch (error) {
      logApp.error('Error dispatching user deletion events', {
        userId,
        error,
      });
    }

    logApp.info('User deleted', {
      userId,
      deletedPersonalSpaceId: deletedPersonalSpace?.id ?? null,
    });

    return deletedUser;
  },
};
