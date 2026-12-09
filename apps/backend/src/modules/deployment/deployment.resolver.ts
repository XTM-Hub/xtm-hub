import {
  DeploymentRequestConnection,
  MutationCancelDeploymentRequestArgs,
  MutationResolvers,
  PortalCapability,
  QueryPlatformTrialStatusArgs,
  QueryResolvers,
  Resolvers,
} from '../../__generated__/resolvers-types';
import { DeploymentRequestId } from '../../model/kanel/public/DeploymentRequest';
import { Guarded } from '../../security/guarded/guarded.decorator';
import { systemCallerGuard } from '../../security/guarded/guards/caller.guard';
import { anyOf } from '../../security/guarded/guards/combinators';
import {
  orgGuard,
  selectedOrganization,
} from '../../security/guarded/guards/organization.guard';
import {
  loggedInGuard,
  portalCapabilityGuard,
} from '../../security/guarded/guards/portal.guard';
import { belongTo } from '../../security/guarded/ownership';
import { fromArg } from '../../security/guarded/sources';
import { UnknownErrorCode } from '../../utils/error/error.code';
import { mapToGraphQLError } from '../../utils/error/error.mapping';
import { createRelayIdScalar } from '../../utils/scalar.util';
import { DeploymentApp } from './deployment.app';
import { PLATFORM_REGISTRATION_CAPABILITIES } from './deployment.const';
import { DeploymentRequestDomain } from './deployment.domain';

class DeploymentQueries {
  @Guarded(systemCallerGuard([PortalCapability.ManageDeployment]))
  static readonly deploymentRequests: NonNullable<
    QueryResolvers['deploymentRequests']
  > = async (_, args) => {
    try {
      return await DeploymentApp.loadPlatformDeploymentRequests(args);
    } catch (error) {
      throw mapToGraphQLError(
        error,
        UnknownErrorCode.DeploymentRequestUnknownError
      );
    }
  };

  // Portal capability, or capability on the selected organization
  @Guarded(
    anyOf(
      portalCapabilityGuard([PortalCapability.ReadTrials]),
      orgGuard({
        organization: selectedOrganization,
        capabilities: PLATFORM_REGISTRATION_CAPABILITIES,
      })
    )
  )
  static readonly deploymentRequestsAvailable: NonNullable<
    QueryResolvers['deploymentRequestsAvailable']
  > = async () => {
    try {
      return await DeploymentApp.loadAvailableDeploymentRequests();
    } catch (error) {
      throw mapToGraphQLError(
        error,
        UnknownErrorCode.DeploymentRequestUnknownError
      );
    }
  };

  @Guarded(portalCapabilityGuard([PortalCapability.ReadTrials]))
  static readonly deploymentRequestsList: NonNullable<
    QueryResolvers['deploymentRequestsList']
  > = async (_, args) => {
    try {
      return await DeploymentRequestDomain.loadDeploymentRequests<DeploymentRequestConnection>(
        args
      );
    } catch (error) {
      throw mapToGraphQLError(
        error,
        UnknownErrorCode.DeploymentRequestUnknownError
      );
    }
  };

  // Membership only, a platform admin who is not a member included: the status is the one of the caller's organization
  @Guarded(
    orgGuard<QueryPlatformTrialStatusArgs>({
      organization: fromArg('organizationId'),
      capabilities: [],
      bypass: false,
    })
  )
  static readonly platformTrialStatus: NonNullable<
    QueryResolvers['platformTrialStatus']
  > = async (_, { organizationId }) => {
    try {
      return await DeploymentApp.loadPlatformTrialStatus(organizationId);
    } catch (error) {
      throw mapToGraphQLError(
        error,
        UnknownErrorCode.DeploymentRequestUnknownError
      );
    }
  };

  // The query only reads the requests of the selected organization of the caller
  @Guarded(loggedInGuard())
  static readonly xtmPlatformBundle: NonNullable<
    QueryResolvers['xtmPlatformBundle']
  > = async () => {
    try {
      return await DeploymentApp.loadXtmPlatformBundle();
    } catch (error) {
      throw mapToGraphQLError(
        error,
        UnknownErrorCode.DeploymentRequestUnknownError
      );
    }
  };

  // The query only reads the requests of the selected organization of the caller
  @Guarded(loggedInGuard())
  static readonly xtmonePlatformIntegrationStatus: NonNullable<
    QueryResolvers['xtmonePlatformIntegrationStatus']
  > = async (_, { serviceInstanceId }) => {
    try {
      return await DeploymentApp.loadXtmonePlatformIntegrationStatus(
        serviceInstanceId
      );
    } catch (error) {
      throw mapToGraphQLError(
        error,
        UnknownErrorCode.DeploymentRequestUnknownError
      );
    }
  };
}

class DeploymentMutations {
  @Guarded(
    orgGuard({
      organization: selectedOrganization,
      capabilities: PLATFORM_REGISTRATION_CAPABILITIES,
    })
  )
  static readonly createDeploymentRequest: NonNullable<
    MutationResolvers['createDeploymentRequest']
  > = async (_, { input }) => {
    try {
      return await DeploymentApp.createDeploymentRequest(input);
    } catch (error) {
      throw mapToGraphQLError(
        error,
        UnknownErrorCode.CreateDeploymentRequestError
      );
    }
  };

  @Guarded(systemCallerGuard([PortalCapability.ManageDeployment]))
  static readonly updateDeploymentRequest: NonNullable<
    MutationResolvers['updateDeploymentRequest']
  > = async (_, { input }) => {
    try {
      return await DeploymentApp.updateDeploymentRequest(input);
    } catch (error) {
      throw mapToGraphQLError(
        error,
        UnknownErrorCode.DeploymentRequestUnknownError
      );
    }
  };

  // A member of the organization of the request: a platform admin cancels through adminCancelDeploymentRequest
  @Guarded(
    orgGuard<MutationCancelDeploymentRequestArgs>({
      organization: selectedOrganization,
      capabilities: PLATFORM_REGISTRATION_CAPABILITIES,
      bypass: false,
    }).targets(
      belongTo('DeploymentRequest', ({ deploymentRequestId }) => [
        deploymentRequestId,
      ])
    )
  )
  static readonly cancelDeploymentRequest: NonNullable<
    MutationResolvers['cancelDeploymentRequest']
  > = async (_, { deploymentRequestId, cancellationReason }) => {
    try {
      return await DeploymentApp.cancelDeploymentRequest(
        deploymentRequestId,
        false,
        cancellationReason ?? undefined
      );
    } catch (error) {
      throw mapToGraphQLError(
        error,
        UnknownErrorCode.DeploymentRequestUnknownError
      );
    }
  };

  @Guarded(portalCapabilityGuard([PortalCapability.ModifyTrials]))
  static readonly adminCancelDeploymentRequest: NonNullable<
    MutationResolvers['adminCancelDeploymentRequest']
  > = async (_, { deploymentRequestId }) => {
    try {
      return await DeploymentApp.cancelDeploymentRequest(
        deploymentRequestId,
        true
      );
    } catch (error) {
      throw mapToGraphQLError(
        error,
        UnknownErrorCode.DeploymentRequestUnknownError
      );
    }
  };

  @Guarded(portalCapabilityGuard([PortalCapability.ModifyTrials]))
  static readonly reorderDeploymentRequestInQueue: NonNullable<
    MutationResolvers['reorderDeploymentRequestInQueue']
  > = async (_, { input }) => {
    try {
      return await DeploymentApp.reorderDeploymentRequestInQueue(input);
    } catch (error) {
      throw mapToGraphQLError(error);
    }
  };

  @Guarded(portalCapabilityGuard([PortalCapability.ModifyTrialsQuota]))
  static readonly updateDeploymentQuotaCapacity: NonNullable<
    MutationResolvers['updateDeploymentQuotaCapacity']
  > = async (_, { input }) => {
    try {
      return await DeploymentApp.updateDeploymentQuotaCapacity(input);
    } catch (error) {
      throw mapToGraphQLError(error);
    }
  };
}

const resolvers: Resolvers = {
  DeploymentRequestId:
    createRelayIdScalar<DeploymentRequestId>('DeploymentRequest'),
  DeploymentRequest: {
    children: ({ id }, _, context) =>
      context.dataLoaders.deploymentRequest.childrenByParentLoader.load(
        id as DeploymentRequestId
      ),
    registered_platform: ({ service_instance_id }, _, context) =>
      context.dataLoaders.registration.registeredPlatformByServiceInstanceLoader.load(
        service_instance_id
      ),
    service_instance: async ({ service_instance_id }, _, context) => {
      const serviceInstance =
        await context.dataLoaders.serviceInstance.serviceInstanceByIdLoader.load(
          service_instance_id
        );
      return serviceInstance ?? null;
    },
  },
  Query: { ...DeploymentQueries },
  Mutation: { ...DeploymentMutations },
};

export default resolvers;
