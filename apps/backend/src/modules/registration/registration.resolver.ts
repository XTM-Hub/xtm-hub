import { fromGlobalId } from 'graphql-relay/node/node.js';
import {
  AutoRegisterPlatformInput,
  MutationResolvers,
  QueryResolvers,
  Resolvers,
} from '../../__generated__/resolvers-types';
import { ServiceInstanceId } from '../../model/kanel/public/ServiceInstance';
import { PortalContext } from '../../model/portal-context';
import { Guarded, Public } from '../../security/guarded/guarded.decorator';
import { bypassOnlyGuard } from '../../security/guarded/guards/portal.guard';
import { getErrorMessage } from '../../utils/error/error-guard.util';
import {
  BadRequestErrorCode,
  ErrorCode,
  UnknownErrorCode,
} from '../../utils/error/error.code';
import { mapToGraphQLError } from '../../utils/error/error.mapping';
import { BadRequestError } from '../../utils/error/error.util';
import { assertUuid } from '../../utils/uuid.util';
import { DeploymentRequestDomain } from '../deployment/deployment.domain';
import { ServiceGroupApp } from '../deployment/group/service-group.app';
import {
  hasPlatformAssertion,
  isPlatformAuthenticationError,
} from '../security-management/token/platform-authentication.util';
import {
  PLATFORM_ASSERTION_HEADER,
  PLATFORM_ID_HEADER,
  PLATFORM_TOKEN_HEADER,
} from '../security-management/token/platform-headers.const';
import {
  extractPlatformToken,
  readHeaderValue,
} from '../security-management/token/platform-token.util';
import { ServiceInstanceDomain } from '../service/instance/service-instance.domain';
import { RegistrationApp } from './registration.app';
import { RegistrationConnectivityApp } from './registration.connectivity.app';
import { RegistrationEnrollKeyApp } from './registration.enroll-key.app';

class RegistrationAdminQueries {
  @Guarded(bypassOnlyGuard())
  static readonly adminRegisteredPlatforms: NonNullable<
    QueryResolvers['adminRegisteredPlatforms']
  > = async (_, args) => {
    try {
      return await RegistrationApp.loadAdminRegisteredPlatforms(args);
    } catch (error) {
      throw mapToGraphQLError(error, UnknownErrorCode.UnknownError);
    }
  };
}

class RegistrationAdminMutations {
  @Guarded(bypassOnlyGuard())
  static readonly adminUnregisterPlatform: NonNullable<
    MutationResolvers['adminUnregisterPlatform']
  > = async (_, { serviceInstanceId }) => {
    try {
      await RegistrationApp.adminUnregisterPlatform(serviceInstanceId);
      return { success: true };
    } catch (error) {
      throw mapToGraphQLError(
        error,
        UnknownErrorCode.UnregisterPlatformUnknownError
      );
    }
  };
}

class RegistrationPlatformMutations {
  // Public: the platform signs the call, checked here so a refused signature never reaches the refresh, or names each
  // registration with its token, which the app looks up. A call that matches no registration learns only that it is
  // not registered.
  @Public()
  static readonly refreshPlatformRegistrationConnectivityStatus: NonNullable<
    MutationResolvers['refreshPlatformRegistrationConnectivityStatus']
  > = async (_, { input }, context: PortalContext) =>
    RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatus(
      input,
      await RegistrationConnectivityApp.authenticateSignedRefresh(context.req, {
        platformId: input.platformId,
        platformVersion: input.platformVersion,
      })
    );

  @Public()
  static readonly refreshPlatformRegistrationConnectivityStatusSingleTenant: NonNullable<
    MutationResolvers['refreshPlatformRegistrationConnectivityStatusSingleTenant']
  > = async (_, { input }, context: PortalContext) =>
    RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusSingleTenant(
      input,
      await RegistrationConnectivityApp.authenticateSignedRefresh(context.req, {
        platformId: input.platformId,
        platformVersion: input.platformVersion,
        tenantIds: [input.tenantId],
      })
    );

  @Public()
  static readonly refreshPlatformRegistrationConnectivityStatusAllTenants: NonNullable<
    MutationResolvers['refreshPlatformRegistrationConnectivityStatusAllTenants']
  > = async (_, { input }, context: PortalContext) =>
    RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusAllTenants(
      input,
      await RegistrationConnectivityApp.authenticateSignedRefresh(context.req, {
        platformId: input.platformId,
        platformVersion: input.platformVersion,
        tenantIds: input.tenants.map((tenant) => tenant.tenantId),
      })
    );

  // Public: the platform authenticates with the token of each registration and proves it holds the key it enrolls,
  // which the app checks. The token and the assertion are read together on purpose, so authenticatePlatform (one or
  // the other) does not apply.
  @Public()
  static readonly enrollPlatformKey: NonNullable<
    MutationResolvers['enrollPlatformKey']
  > = async (_, { input }, context: PortalContext) => {
    try {
      return await RegistrationEnrollKeyApp.enrollPlatformKey({
        input,
        credentials: {
          platformId: readHeaderValue(context.req, PLATFORM_ID_HEADER),
          token: readHeaderValue(context.req, PLATFORM_TOKEN_HEADER),
          assertion: readHeaderValue(context.req, PLATFORM_ASSERTION_HEADER),
        },
      });
    } catch (error) {
      // A refused proof keeps its own code (PLATFORM_ASSERTION_INVALID): mapping it would leave only UNAUTHENTICATED.
      if (isPlatformAuthenticationError(error)) {
        throw error;
      }
      throw mapToGraphQLError(error, UnknownErrorCode.UnknownError);
    }
  };
}

const resolvers: Resolvers = {
  RegisteredPlatform: {
    subscription: ({ id }, _, context) =>
      ServiceInstanceDomain.loadSubscriptionByServiceInstanceAndOrganization(
        context.user.selected_organization_id,
        id as ServiceInstanceId
      ),
    myGroups: ({ id }, _, context) =>
      ServiceGroupApp.loadGroupsByServiceInstanceAndUser(
        id as ServiceInstanceId,
        context.user.id
      ),
    deployment_request: ({ id }, _, __) =>
      DeploymentRequestDomain.loadFullDeploymentRequest({
        service_instance_id: id as ServiceInstanceId,
      }),
    organization: ({ id }, _, context) =>
      context.dataLoaders.registration.ownerOrganizationByServiceInstanceLoader.load(
        id as ServiceInstanceId
      ),
  },
  Query: {
    ...RegistrationAdminQueries,
    isPlatformRegistered: async (_, { input }) => {
      try {
        return await RegistrationApp.isPlatformRegistered(input);
      } catch (error) {
        throw mapToGraphQLError(
          error,
          UnknownErrorCode.IsPlatformRegisteredUnknownError
        );
      }
    },
    canUnregisterPlatform: async (_, { input }) => {
      try {
        assertUuid(input.platformId);
        const response = await RegistrationApp.canUnregisterPlatform(input);

        return {
          ...response,
          isPlatformRegistered: true,
          organizationId: response.organizationId ?? undefined,
        };
      } catch (error) {
        if (getErrorMessage(error) === ErrorCode.PlatformNotRegistered) {
          return {
            isPlatformRegistered: false,
          };
        }

        throw mapToGraphQLError(
          error,
          UnknownErrorCode.CanUnregisterPlatformUnknownError
        );
      }
    },
    registeredPlatform: async (_, { input }) =>
      RegistrationApp.loadRegisteredPlatform(input.service_instance_id),
    registeredPlatformByPlatformId: async (_, { input }) =>
      RegistrationApp.loadRegisteredPlatformByPlatformId(input),
    registeredPlatforms: async (_, { input }) =>
      RegistrationApp.loadRegisteredPlatforms(input),
    /**
     * @deprecated Use `refreshPlatformRegistrationConnectivityStatus` instead.
     * This function is no longer used in the OpenCTI platform due to refactoring and the addition of a version value in the new endpoint.
     */
    openCTIPlatformRegistrationStatus: async (_, { input }) =>
      RegistrationApp.loadPlatformRegistrationStatus(input),
    platformAssociatedOrganization: async (_, { platformId, tenantId }) => {
      try {
        return await RegistrationApp.loadPlatformAssociatedOrganization(
          platformId,
          tenantId
        );
      } catch (error) {
        throw mapToGraphQLError(error);
      }
    },
  },
  Mutation: {
    ...RegistrationAdminMutations,
    ...RegistrationPlatformMutations,
    registerPlatform: async (_, { input }) => {
      try {
        const { id: decodedId, type: decodedType } = fromGlobalId(
          input.organizationId
        );

        const ALLOWED_TYPES = [
          'Organization',
          'IsPlatformRegisteredOrganization',
        ];

        const organizationId = ALLOWED_TYPES.includes(decodedType)
          ? decodedId
          : input.organizationId;

        const payload = {
          ...input,
          // type may not be an OrganizationId, but can be a IsPlatformRegisteredOrganization
          organizationId: assertUuid(organizationId),
        };
        return await RegistrationApp.registerPlatform(payload);
      } catch (error) {
        throw mapToGraphQLError(
          error,
          UnknownErrorCode.RegisterPlatformUnknownError
        );
      }
    },
    unregisterPlatform: async (_, { input }) => {
      try {
        await RegistrationApp.unregisterPlatform(input);
        return { success: true };
      } catch (error) {
        throw mapToGraphQLError(
          error,
          UnknownErrorCode.UnregisterPlatformUnknownError
        );
      }
    },
    refreshUserPlatformToken: async (_, __, context) => {
      try {
        return await RegistrationApp.refreshUserPlatformToken(context.user.id);
      } catch (error) {
        throw mapToGraphQLError(
          error,
          UnknownErrorCode.RefreshUserPlatformTokenUnknownError
        );
      }
    },
    autoRegisterPlatform: async (
      _,
      { platform, input },
      context: PortalContext
    ) => {
      // TODO: Simplify code and remove deprecated input and tests once all trials use the new input type.
      const resolvedInput: AutoRegisterPlatformInput | null =
        input ?? (platform ? { platform } : null);
      if (!resolvedInput) {
        throw BadRequestError(
          BadRequestErrorCode.MissingAutoRegisterPlatformArgument
        );
      }
      const token = extractPlatformToken(context.req);
      // The registration reads its own token below: an assertion the directive accepted could pair with the token of
      // another trial. A trial registers with its deployment token, sending its public key in the input if it has one.
      if (!token || hasPlatformAssertion(context.req)) {
        throw BadRequestError(UnknownErrorCode.UnknownError);
      }
      try {
        await RegistrationApp.autoRegisterPlatform(token, resolvedInput);
        return { success: true };
      } catch (error) {
        throw mapToGraphQLError(
          error,
          UnknownErrorCode.RegisterPlatformUnknownError
        );
      }
    },
  },
};

export default resolvers;
