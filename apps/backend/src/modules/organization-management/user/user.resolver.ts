import {
  MutationAcceptPendingUserInOrganizationArgs,
  MutationChangeSelectedOrganizationArgs,
  MutationRemovePendingUserFromOrganizationArgs,
  MutationRemoveUserFromOrganizationArgs,
  MutationResolvers,
  MutationTransferPersonalSpaceArgs,
  OrganizationCapability,
  QueryResolvers,
  QueryUsersWithCapabilitiesInOrganizationArgs,
  Resolvers,
  User,
  UserPendingSubscription,
  UserSubscription,
} from '../../../__generated__/resolvers-types';
import { OrganizationId } from '../../../model/kanel/public/Organization';
import { UserId } from '../../../model/kanel/public/User';
import { dispatch, listen } from '../../../pub';
import { logApp } from '../../../utils/app-logger.util';
import { getErrorMessage } from '../../../utils/error/error-guard.util';

import { requestContext } from '../../../context/request.context';
import { UserTransferRequestId } from '../../../model/kanel/public/UserTransferRequest';
import { PortalContext } from '../../../model/portal-context';
import { ROLE_REQUIREMENTS_NOT_MET_MESSAGE } from '../../../security/directive-graphql/directive.model';
import { isAuthenticated } from '../../../security/directive-graphql/validator/auth.validator';
import { securityGuard } from '../../../security/guard';
import { Guarded, Public } from '../../../security/guarded/guarded.decorator';
import {
  callerIsGuard,
  sessionCallerGuard,
} from '../../../security/guarded/guards/caller.guard';
import { allOf } from '../../../security/guarded/guards/combinators';
import { sessionOrPlatformCallerGuard } from '../../../security/guarded/guards/custom/session-or-platform.guard';
import { orgGuard } from '../../../security/guarded/guards/organization.guard';
import { bypassOnlyGuard } from '../../../security/guarded/guards/portal.guard';
import { belongTo } from '../../../security/guarded/ownership';
import { fromArg } from '../../../security/guarded/sources';
import { ErrorCode, UnknownErrorCode } from '../../../utils/error/error.code';
import { mapToGraphQLError } from '../../../utils/error/error.mapping';
import {
  ForbiddenAccess,
  UnauthenticatedAccess,
} from '../../../utils/error/error.util';
import { createRelayIdScalar } from '../../../utils/scalar.util';
import { extractId } from '../../../utils/utils';
import { assertUuid } from '../../../utils/uuid.util';
import { AuthHelper } from '../../security-management/capability/auth.helper';
import { isPlatformAuthenticationError } from '../../security-management/token/platform-authentication.util';
import { extractPlatformToken } from '../../security-management/token/platform-token.util';
import { UserAdminApp } from './user-admin/user.admin.app';
import { UserContactApp } from './user-contact/user-contact.app';
import { UserDomain } from './user-domain/user.domain';
import { UserOrganizationApp } from './user-organization/user-organization.app';
import { UserOrganizationPendingDomain } from './user-pending/user-organization-pending.domain';
import { userProfileApp } from './user-profile/user.profile.app';
import { UserAuthApp } from './user.auth.app';
import { UserHelper } from './user.helper';
import {
  canReadGuardedUserFields,
  manageOrganizationUsers,
  recipientOfTransferRequest,
} from './user.security';

// A guarded User field: read by a caller canReadGuardedUserFields allows and, when `self` is set, by the user themselves
// whatever their capabilities. The authentication check, the lazy load of the capabilities and the refusal messages are
// those of the @auth directive (createSecureFieldResolver in directive.resolver.ts), so every refused field reads the
// same
const guardedUserField =
  <Value>(read: (user: User) => Value, { self }: { self: boolean }) =>
  async (
    user: User,
    _args: unknown,
    context: PortalContext
  ): Promise<Awaited<Value>> => {
    const caller = context.user;
    if (!caller || !isAuthenticated(caller)) {
      throw UnauthenticatedAccess('Not authorized: You are not authenticated');
    }
    if (self && user.id === caller.id) {
      return await read(user);
    }
    if (!caller.capabilities) {
      caller.capabilities = await UserDomain.getCapabilities(caller.id);
    }
    if (await canReadGuardedUserFields(caller, user.id as UserId)) {
      return await read(user);
    }
    throw ForbiddenAccess(ROLE_REQUIREMENTS_NOT_MET_MESSAGE);
  };

const assertCanListenOrganizationUsers = (organizationId: string) =>
  securityGuard.assertUserIsAllowedOnOrganization(
    requestContext.requireUser(),
    {
      organizationId: extractId<OrganizationId>(organizationId),
      requiredCapability: OrganizationCapability.ManageAccess,
    }
  );

class UserQueries {
  @Public()
  static readonly me: NonNullable<QueryResolvers['me']> = async (
    _,
    __,
    context
  ) => {
    // User is not logged in
    if (!context.user) {
      return null;
    }
    return UserHelper.mapUserToGraphqlUser(context.user);
  };

  // Membership only, even for a platform administrator who is not a member
  @Guarded(
    orgGuard<QueryUsersWithCapabilitiesInOrganizationArgs>({
      organization: (_, { input }) => input.organizationId,
      capabilities: [],
      bypass: false,
    })
  )
  static readonly usersWithCapabilitiesInOrganization: NonNullable<
    QueryResolvers['usersWithCapabilitiesInOrganization']
  > = async (_, { input }) =>
    UserOrganizationApp.loadOrganizationMemberContactsByCapabilities({
      organizationId: input.organizationId,
      capabilities: input.capabilities,
    });

  // The user directory: the users of the selected organization, of every organization for the platform administrator
  // role (UserDomain.loadUserConnection)
  @Guarded(manageOrganizationUsers())
  static readonly users: NonNullable<QueryResolvers['users']> = async (
    _,
    { first, after, orderMode, orderBy, searchTerm, filters }
  ) =>
    UserDomain.loadUserConnection({
      first,
      after,
      orderMode,
      orderBy,
      filters,
      searchTerm,
    });

  @Guarded(manageOrganizationUsers())
  static readonly pendingUsers: NonNullable<QueryResolvers['pendingUsers']> =
    async (_, { first, after, orderMode, orderBy, searchTerm, filters }) =>
      UserOrganizationPendingDomain.loadPendingUsers({
        first,
        after,
        orderMode,
        orderBy,
        filters,
        searchTerm,
      });
}

class UserMutations {
  // Management
  // Its password creates a local login that outlives a token
  @Guarded(allOf(sessionCallerGuard(), manageOrganizationUsers()))
  static readonly addUser: NonNullable<MutationResolvers['addUser']> = async (
    _,
    { input }
  ) => {
    try {
      const user = await UserOrganizationApp.addUserToOrganization(input);

      return UserHelper.mapUserToGraphqlUser(user);
    } catch (error) {
      throw mapToGraphQLError(error, UnknownErrorCode.AddingUserError);
    }
  };

  // Admin
  @Guarded(bypassOnlyGuard())
  static readonly adminAddUser: NonNullable<MutationResolvers['adminAddUser']> =
    async (_, { input }) => {
      try {
        const user = await UserAdminApp.addUser(input);
        return UserHelper.mapUserToGraphqlUser(user);
      } catch (error) {
        if (getErrorMessage(error).includes(ErrorCode.UserDisabled)) {
          logApp.warn('You cannot add a user who is disabled in the plaform');
          throw ForbiddenAccess(ErrorCode.CantAddDisabledUser);
        }

        throw mapToGraphQLError(error, UnknownErrorCode.AddingUserError);
      }
    };

  @Guarded(manageOrganizationUsers())
  static readonly editUserCapabilities: NonNullable<
    MutationResolvers['editUserCapabilities']
  > = async (_, { id, input }) => {
    try {
      return await UserAdminApp.editUserCapabilities({
        userId: assertUuid<UserId>(id),
        input,
      });
    } catch (error) {
      throw mapToGraphQLError(error, UnknownErrorCode.EditUserError);
    }
  };

  @Guarded(bypassOnlyGuard())
  static readonly adminEditUser: NonNullable<
    MutationResolvers['adminEditUser']
  > = async (_, { id, input }) => {
    try {
      return await UserAdminApp.editUser({
        userId: id as UserId,
        input,
      });
    } catch (error) {
      throw mapToGraphQLError(error, UnknownErrorCode.EditUserError);
    }
  };

  @Guarded(bypassOnlyGuard())
  static readonly deleteUser: NonNullable<MutationResolvers['deleteUser']> =
    async (_, { id }) => {
      try {
        const deletedUser = await UserAdminApp.deleteUser(id as UserId);
        return UserHelper.mapUserToGraphqlUser(deletedUser);
      } catch (error) {
        throw mapToGraphQLError(error, UnknownErrorCode.DeleteUserError);
      }
    };

  @Guarded(sessionCallerGuard())
  static readonly editMeUser: NonNullable<MutationResolvers['editMeUser']> =
    async (_, { input }, context) => {
      try {
        return await userProfileApp.editMeUser(context.user, input);
      } catch (error) {
        throw mapToGraphQLError(error, UnknownErrorCode.EditMeUserError);
      }
    };

  @Guarded(sessionCallerGuard())
  static readonly uploadUserPicture: NonNullable<
    MutationResolvers['uploadUserPicture']
  > = async (_, { document }, context) => {
    try {
      return await userProfileApp.uploadUserPicture(context.user, document);
    } catch (error) {
      throw mapToGraphQLError(error, UnknownErrorCode.UploadUserPictureError);
    }
  };

  @Guarded(sessionCallerGuard())
  static readonly resetPassword: NonNullable<
    MutationResolvers['resetPassword']
  > = async () => {
    await UserDomain.resetPassword();
    return { success: true };
  };

  @Guarded(sessionCallerGuard())
  static readonly requestTransferPersonalSpace: NonNullable<
    MutationResolvers['requestTransferPersonalSpace']
  > = async (_, { new_email }, context) => {
    try {
      await userProfileApp.requestTransferPersonalSpace(
        context.user,
        new_email
      );

      return { success: true };
    } catch (error) {
      throw mapToGraphQLError(error, UnknownErrorCode.TransferMeError);
    }
  };

  // Only the recipient of the request: BYPASS does not pass
  @Guarded(
    allOf(
      sessionCallerGuard(),
      callerIsGuard<MutationTransferPersonalSpaceArgs>({
        user: recipientOfTransferRequest,
      })
    )
  )
  static readonly transferPersonalSpace: NonNullable<
    MutationResolvers['transferPersonalSpace']
  > = async (_, { requestId }) => {
    try {
      await userProfileApp.transferPersonalSpace(
        requestId as UserTransferRequestId
      );

      return { success: true };
    } catch (error) {
      throw mapToGraphQLError(error, UnknownErrorCode.TransferMeError);
    }
  };

  // Membership only, even for a platform administrator who is not a member
  @Guarded(
    allOf(
      sessionCallerGuard(),
      orgGuard<MutationChangeSelectedOrganizationArgs>({
        organization: fromArg('organization_id'),
        capabilities: [],
        bypass: false,
      })
    )
  )
  static readonly changeSelectedOrganization: NonNullable<
    MutationResolvers['changeSelectedOrganization']
  > = async (_, { organization_id }, portalContext) => {
    try {
      const user =
        await UserOrganizationApp.changeSelectedOrganization(organization_id);

      portalContext.req.session.user = user;
      portalContext.req.session.save();
      portalContext.user = user;

      return UserHelper.mapUserToGraphqlUser(user);
    } catch (error) {
      throw mapToGraphQLError(error);
    }
  };

  @Guarded(
    manageOrganizationUsers<MutationRemoveUserFromOrganizationArgs>(
      fromArg('organization_id')
    )
  )
  static readonly removeUserFromOrganization: NonNullable<
    MutationResolvers['removeUserFromOrganization']
  > = async (_, { user_id, organization_id }) => {
    try {
      const user = await UserOrganizationApp.removeUserFromOrganization({
        userId: user_id,
        organizationId: organization_id,
      });
      return UserHelper.mapUserToGraphqlUser(user);
    } catch (error) {
      throw mapToGraphQLError(error, UnknownErrorCode.RemoveUserFromOrgaError);
    }
  };

  // The ids are scoped to the pending users of the selected organization by the query itself
  @Guarded(manageOrganizationUsers())
  static readonly bulkRemovePendingUserFromOrganization: NonNullable<
    MutationResolvers['bulkRemovePendingUserFromOrganization']
  > = async (_, { input }, context: PortalContext) => {
    try {
      const { ids, searchTerm, filters, excludedIds } = input;
      await UserAdminApp.bulkRemovePendingUserFromOrganization(
        context.user.selected_organization_id,
        ids ?? [],
        searchTerm ?? undefined,
        filters ?? [],
        excludedIds ?? []
      );

      return { success: true };
    } catch (error) {
      throw mapToGraphQLError(
        error,
        UnknownErrorCode.RemoveUserFromPendingOrgaError
      );
    }
  };

  @Guarded(manageOrganizationUsers())
  static readonly bulkAcceptPendingUserInOrganization: NonNullable<
    MutationResolvers['bulkAcceptPendingUserInOrganization']
  > = async (_, { input }, context: PortalContext) => {
    try {
      const { ids, searchTerm, filters, excludedIds } = input;

      await UserAdminApp.bulkAcceptPendingUserInOrganization(
        context.user.selected_organization_id,
        ids ?? [],
        searchTerm ?? undefined,
        filters ?? [],
        excludedIds ?? []
      );
      return { success: true };
    } catch (error) {
      throw mapToGraphQLError(
        error,
        UnknownErrorCode.AcceptUserInPendingOrgaError
      );
    }
  };

  @Guarded(
    manageOrganizationUsers<MutationAcceptPendingUserInOrganizationArgs>(
      fromArg('organization_id')
    ).targets(belongTo('User_Organization_Pending', ({ user_id }) => [user_id]))
  )
  static readonly acceptPendingUserInOrganization: NonNullable<
    MutationResolvers['acceptPendingUserInOrganization']
  > = async (_, { user_id, organization_id }) => {
    try {
      const user = await UserOrganizationApp.acceptPendingUserInOrganization({
        userId: user_id,
        organizationId: organization_id,
      });

      if (!user) {
        return null;
      }

      return UserHelper.mapUserToGraphqlUser(user);
    } catch (error) {
      throw mapToGraphQLError(
        error,
        UnknownErrorCode.AcceptUserInPendingOrgaError
      );
    }
  };

  @Guarded(
    manageOrganizationUsers<MutationRemovePendingUserFromOrganizationArgs>(
      fromArg('organization_id')
    ).targets(belongTo('User_Organization_Pending', ({ user_id }) => [user_id]))
  )
  static readonly removePendingUserFromOrganization: NonNullable<
    MutationResolvers['removePendingUserFromOrganization']
  > = async (_, { user_id, organization_id }) => {
    try {
      const user = await UserOrganizationApp.removePendingUserFromOrganization({
        userId: user_id,
        organizationId: organization_id,
      });

      const graphQLUser = UserHelper.mapUserToGraphqlUser(user);
      await dispatch(
        'UserPending',
        'delete',
        {
          ...graphQLUser,
          pending_organization_id: organization_id,
        } as User,
        'User'
      );

      return graphQLUser;
    } catch (error) {
      throw mapToGraphQLError(
        error,
        UnknownErrorCode.RemoveUserFromPendingOrgaError
      );
    }
  };

  @Public()
  static readonly login: NonNullable<MutationResolvers['login']> = async (
    _,
    args,
    { req, res }
  ) => {
    try {
      const loggedUser = await UserAuthApp.login(req, res, args);
      if (loggedUser) {
        return UserHelper.mapUserToGraphqlUser(loggedUser);
      }

      return undefined;
    } catch (error) {
      if (getErrorMessage(error).includes(ErrorCode.UserDisabled)) {
        throw ForbiddenAccess(ErrorCode.YouCanNotLogin);
      }

      throw mapToGraphQLError(error);
    }
  };

  @Guarded(sessionCallerGuard())
  static readonly logout: NonNullable<MutationResolvers['logout']> = async (
    _,
    __,
    { user, req, res }
  ) => UserAuthApp.logout(user, req, res);

  // The guard lets in a session or a platform with its id and token, which the resolver tells apart by platformCaller
  @Guarded(sessionOrPlatformCallerGuard())
  static readonly contactUs: NonNullable<MutationResolvers['contactUs']> =
    async (
      _,
      { message, platformIdentifier, platformId, deploymentRequestType },
      portalContext
    ) => {
      try {
        const { platformCaller } = portalContext;
        if (platformCaller) {
          await UserContactApp.contactSalesFromPlatform({
            message: message ?? undefined,
            match: platformCaller,
          });
          return { success: true };
        }

        await UserContactApp.contactSales({
          message: message ?? undefined,
          platformToken: extractPlatformToken(portalContext.req) ?? undefined,
          platformId: platformId ?? undefined,
          platformIdentifier: platformIdentifier ?? undefined,
          deploymentRequestType: deploymentRequestType ?? undefined,
        });
        return { success: true };
      } catch (error) {
        // Its own code tells the platform to reconnect: mapping it would leave only UNAUTHENTICATED.
        if (isPlatformAuthenticationError(error)) {
          throw error;
        }
        throw mapToGraphQLError(error, UnknownErrorCode.HubspotError);
      }
    };
}

const resolvers: Resolvers = {
  UserId: createRelayIdScalar<UserId>('User'),
  User: {
    // For the caller of a request authenticated by an API token, the readers keep only what the token reaches
    organizations: guardedUserField(
      ({ id }) => UserDomain.getOrganizations(id),
      { self: true }
    ),
    capabilities: guardedUserField(({ id }) => UserDomain.getCapabilities(id), {
      self: true,
    }),
    roles_portal: guardedUserField(({ id }) => UserDomain.getRolesPortal(id), {
      self: true,
    }),
    organization_capabilities: guardedUserField(
      ({ organization_capabilities }) => organization_capabilities,
      { self: true }
    ),
    selected_org_capabilities: guardedUserField(
      ({ selected_org_capabilities }) => selected_org_capabilities,
      { self: true }
    ),
    country: guardedUserField(({ country }) => country, { self: true }),
    // Their @auth directive refuses a caller without capability, the user themselves included: what is left to check
    // here is that the user belongs to the organization of the caller
    disabled: guardedUserField(({ disabled }) => disabled, { self: false }),
    last_login: guardedUserField(({ last_login }) => last_login, {
      self: false,
    }),
    status: guardedUserField(({ status }) => status, { self: false }),
    invitation_date: guardedUserField(
      ({ invitation_date }) => invitation_date,
      { self: false }
    ),
  },
  Query: { ...UserQueries },
  Mutation: { ...UserMutations },
  Subscription: {
    User: {
      subscribe: async (_, args, context, info) => {
        await assertCanListenOrganizationUsers(args.organizationId);
        return listen(context, ['User'], info, (payload: unknown) => {
          const typedPayload = payload as UserSubscription;
          if (typedPayload.merge) {
            return true;
          }
          const user =
            typedPayload.add ?? typedPayload.delete ?? typedPayload.edit;
          return (
            user?.organizations
              ?.map((org) => org.id)
              ?.includes(extractId(args.organizationId)) ?? false
          );
        });
      },
    },
    AdminUser: {
      subscribe: (_, __, context, info) => {
        if (!AuthHelper.userHasBypassCapability(requestContext.requireUser())) {
          throw new Error(ErrorCode.MissingCapabilityOnOrganization);
        }
        return listen(context, ['User'], info);
      },
      resolve: (payload: { User: UserSubscription }) => payload.User,
    },
    MeUser: {
      subscribe: (_, __, context, info) => {
        // @auth only wraps resolve, which runs after the SSE filter
        if (!context.user) {
          throw UnauthenticatedAccess(
            'Not authorized: You are not authenticated'
          );
        }
        return listen(context, ['MeUser'], info);
      },
    },
    UserPending: {
      subscribe: async (_, args, context, info) => {
        await assertCanListenOrganizationUsers(args.organizationId);
        return listen(context, ['UserPending'], info, (payload: unknown) => {
          const typedPayload = payload as UserPendingSubscription;
          const organizationId = typedPayload.delete
            ? typedPayload.delete.pending_organization_id
            : typedPayload.invalidate?.id;
          return organizationId === extractId(args.organizationId);
        });
      },
    },
  },
};

export default resolvers;
