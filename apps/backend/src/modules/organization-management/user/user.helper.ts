import {
  Capability,
  User as GraphqlUser,
  OrganizationCapability,
  RolePortal,
  UserAccountStatus,
} from '../../../__generated__/resolvers-types';
import { withTransaction } from '../../../context/database.context';
import { OrganizationId } from '../../../model/kanel/public/Organization';
import User, { UserId, UserMutator } from '../../../model/kanel/public/User';
import {
  UserLoadUserBy,
  UserWithOrganizationsAndRole,
} from '../../../model/user';
import { dispatch } from '../../../pub';
import {
  destroyUserSessions,
  updateUserSession,
} from '../../../session-store-manager';
import { MinIOClient } from '../../../thirdparty/minio/client';
import { logApp } from '../../../utils/app-logger.util';
import { getErrorMessage } from '../../../utils/error/error-guard.util';
import { ErrorCode, NotFoundErrorCode } from '../../../utils/error/error.code';
import { NotFoundError } from '../../../utils/error/error.util';
import { OrganizationDomain } from '../organization/organization.domain';
import { UserDomain } from './user-domain/user.domain';
import { UserOrganizationDomain } from './user-organization/user-organization.domain';

const countOrganizationAdministrators = async (
  organizationId: OrganizationId
): Promise<number> => {
  return UserOrganizationDomain.countOrganizationAdministrators(organizationId);
};

export const isUserLastOrganizationAdministrator = async (
  userId: UserId,
  organizationId: OrganizationId
) => {
  const { capabilities } = await UserDomain.loadUserCapabilitiesByOrganization(
    userId,
    organizationId
  );
  if (!UserHelper.hasAdministrateOrganizationCapability(capabilities)) {
    return false;
  }

  const administratorsCount =
    await countOrganizationAdministrators(organizationId);

  if (administratorsCount === 0) {
    logApp.error(
      `Zero administrators found in the organization ${organizationId}`
    );
  }

  return administratorsCount <= 1;
};

/**
 * Rewrite the user's active sessions from a fresh loadUserBy, the shape the
 * @auth directive expects (loadUserDetails lacks selected_org_capabilities and
 * capabilities). A disabled user loses its sessions.
 * Call it after the outermost transaction commits: it must not publish
 * uncommitted capabilities, nor hold a transaction connection while the
 * session store takes another one from the pool.
 */
const refreshUserSessions = async (userId: UserId): Promise<void> => {
  let user: UserLoadUserBy | undefined;
  try {
    user = await UserDomain.loadUserBy({ 'User.id': userId });
  } catch (error) {
    if (getErrorMessage(error) === ErrorCode.UserDisabled) {
      await destroyUserSessions(userId);
      return;
    }
    throw error;
  }
  if (user) {
    await updateUserSession(user);
  }
};

const updateUserCapabilities = async ({
  user_id,
  organization_id,
  orgCapabilities,
}: {
  user_id: UserId;
  organization_id: OrganizationId;
  orgCapabilities?: string[] | null;
}) => {
  const user = await withTransaction(async () => {
    await UserOrganizationDomain.updateUserOrgCapabilities({
      user_id,
      organization_id,
      orgCapabilities,
    });

    return UserDomain.loadUserDetails({
      'User.id': user_id,
    });
  });
  const userMapped = UserHelper.mapUserToGraphqlUser(user);
  return { user, userMapped };
};

export const UserHelper = {
  refreshUserSessions,

  mapUserToGraphqlUser: (
    user: User | UserLoadUserBy | UserWithOrganizationsAndRole
  ): GraphqlUser => {
    return {
      ...user,
      selected_organization_id: user.selected_organization_id,
      capabilities:
        'capabilities' in user ? (user.capabilities as Capability[]) : null,
      roles_portal:
        'roles_portal' in user ? (user.roles_portal as RolePortal[]) : null,
    };
  },

  deleteUserPicture: async (pictureMinio: string | null) => {
    if (!pictureMinio) {
      return;
    }
    try {
      await MinIOClient.deleteFile(pictureMinio);
    } catch (error) {
      logApp.error('Error deleting user picture from MinIO', { error });
    }
  },

  removeUser: async (field: UserMutator) => {
    const deletedUser = await UserDomain.deleteUserBy(field);

    if (!deletedUser) {
      throw NotFoundError(NotFoundErrorCode.UserNotFound);
    }

    // Organization personalSpace of the user should have the same id
    await OrganizationDomain.deleteOrganizationBy({
      id: deletedUser.id as unknown as OrganizationId,
    });

    return deletedUser;
  },

  hasAdministrateOrganizationCapability: (
    capabilities?: string[] | null
  ): boolean => {
    return (capabilities ?? []).includes(
      OrganizationCapability.AdministrateOrganization
    );
  },

  hasAuth0Account: ({ status }: Pick<User, 'status'>): boolean =>
    status !== UserAccountStatus.Waiting &&
    status !== UserAccountStatus.Expired,

  hasValidatedAccount: ({ status }: Pick<User, 'status'>): boolean =>
    status === null,

  preventAdministratorRemovalOfOneOrganization: async (
    userId: UserId,
    organizationId: OrganizationId,
    capabilities?: string[] | null
  ) => {
    const isRemovingAdministratorCapability =
      !UserHelper.hasAdministrateOrganizationCapability(capabilities);

    if (!isRemovingAdministratorCapability) {
      return;
    }

    const isLastWithCapability = await isUserLastOrganizationAdministrator(
      userId,
      organizationId
    );

    if (isLastWithCapability) {
      throw new Error(ErrorCode.CantRemoveLastAdministrator);
    }
  },

  preventAdministratorRemovalOfAllOrganizations: async (
    userId: UserId,
    newOrganizationCapabilities: {
      organizationId: OrganizationId;
      capabilities?: string[] | null;
    }[]
  ) => {
    const userOrganizations =
      await OrganizationDomain.loadNonPersonalSpaceOrganizationIdsByUser(
        userId
      );

    for (const organization of userOrganizations) {
      const organizationCapabilities = (newOrganizationCapabilities ?? []).find(
        (newCapabilities) => newCapabilities.organizationId === organization.id
      );

      await UserHelper.preventAdministratorRemovalOfOneOrganization(
        userId,
        organization.id,
        organizationCapabilities?.capabilities
      );
    }
  },

  removePending: async (
    user: User | UserLoadUserBy | UserWithOrganizationsAndRole,
    organization_id: OrganizationId
  ): Promise<boolean> => {
    const deleted = await UserOrganizationDomain.removeUserFromPendingList({
      user_id: user.id,
      organization_id,
    });
    return deleted.length > 0;
  },

  dispatchPendingDeleted: async (
    user: User | UserLoadUserBy | UserWithOrganizationsAndRole,
    organization_id: OrganizationId
  ) => {
    const userPendingPayload: GraphqlUser = {
      ...UserHelper.mapUserToGraphqlUser(user),
      pending_organization_id: organization_id,
    };
    await dispatch('UserPending', 'delete', userPendingPayload, 'User');
  },

  dispatchPendingDeletedForOrganizations: async (
    user: User | UserLoadUserBy | UserWithOrganizationsAndRole,
    organizationIds: OrganizationId[]
  ) => {
    await Promise.all(
      organizationIds.map((organizationId) =>
        UserHelper.dispatchPendingDeleted(user, organizationId)
      )
    );
  },

  removePendingAndDispatch: async (
    user: User | UserLoadUserBy | UserWithOrganizationsAndRole,
    organization_id: OrganizationId
  ) => {
    if (await UserHelper.removePending(user, organization_id)) {
      await UserHelper.dispatchPendingDeleted(user, organization_id);
    }
  },

  /**
   * Database part of a pending user acceptance, with no side effect: it may
   * run inside a caller's transaction. Once that transaction commits, pass the
   * result to publishAcceptedUser.
   */
  acceptPendingUserInDatabase: ({
    user_id,
    organization_id,
    orgCapabilities,
  }: {
    user_id: UserId;
    organization_id: OrganizationId;
    orgCapabilities?: string[] | null;
  }) =>
    withTransaction(async () => {
      await UserOrganizationDomain.createUserOrganizationRelationAndRemovePending(
        {
          user_id,
          organizations_id: [organization_id],
        }
      );

      return updateUserCapabilities({
        user_id,
        organization_id,
        orgCapabilities,
      });
    }),

  /**
   * Refresh the sessions before the events: the MeUser event makes the
   * client query with its new capabilities, which @auth reads from the session.
   * Call it after the acceptance commits.
   */
  publishAcceptedUser: async ({
    user,
    userMapped,
    organization_id,
  }: {
    user: UserWithOrganizationsAndRole;
    userMapped: GraphqlUser;
    organization_id: OrganizationId;
  }) => {
    await refreshUserSessions(user.id);

    await dispatch('User', 'edit', user);
    await dispatch('MeUser', 'edit', userMapped, 'User');
    const userPendingPayload: GraphqlUser = {
      ...userMapped,
      pending_organization_id: organization_id,
    };

    await dispatch('UserPending', 'delete', userPendingPayload, 'User');
    await dispatch('User', 'add', user);
  },

  /**
   * Accept and publish in one go. Not for a caller inside a transaction: it
   * would publish before that transaction commits.
   */
  acceptPendingUserWithCapabilities: async (input: {
    user_id: UserId;
    organization_id: OrganizationId;
    orgCapabilities?: string[] | null;
  }) => {
    const accepted = await UserHelper.acceptPendingUserInDatabase(input);
    await UserHelper.publishAcceptedUser({
      ...accepted,
      organization_id: input.organization_id,
    });
    return accepted.user;
  },

  updateUserOrgCapabilitiesAndDispatch: async ({
    user_id,
    organization_id,
    orgCapabilities,
  }: {
    user_id: UserId;
    organization_id: OrganizationId;
    orgCapabilities?: string[] | null;
  }) => {
    const { user, userMapped } = await updateUserCapabilities({
      user_id,
      organization_id,
      orgCapabilities,
    });
    await refreshUserSessions(user_id);

    await dispatch('User', 'edit', user);
    await dispatch('MeUser', 'edit', userMapped, 'User');

    return user;
  },

  updateAndDispatchUser: async (userId: UserId) => {
    // Same shape as the login snapshot (loadUserDetails lacks the selected
    // organization capabilities, which the @auth directive reads from the session)
    const user = await UserDomain.loadUserBy({ 'User.id': userId });
    if (!user) {
      throw NotFoundError(NotFoundErrorCode.UserNotFound);
    }
    await updateUserSession(user);
    const mappedUser = UserHelper.mapUserToGraphqlUser(user);
    await dispatch('User', 'edit', mappedUser);
    return mappedUser;
  },
};
