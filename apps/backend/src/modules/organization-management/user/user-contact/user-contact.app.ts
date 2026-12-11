import {
  DeploymentRequestDeploymentType,
  PlatformIdentifier,
} from '../../../../__generated__/resolvers-types';
import { requestContext } from '../../../../context/request.context';
import { DeploymentRequestId } from '../../../../model/kanel/public/DeploymentRequest';
import { ServiceInstanceId } from '../../../../model/kanel/public/ServiceInstance';
import { UserLoadUserBy } from '../../../../model/user';
import { PlatformCredentialMatch } from '../../../../security/platform-credential';
import {
  hubspotReachOutSalesHook,
  type ReachOutSalesPayload,
} from '../../../../thirdparty/hubspot/hubspot';
import { ErrorCode } from '../../../../utils/error/error.code';
import { contactSalesRateLimiter } from '../../../../utils/rate-limit.util';
import {
  DeploymentRequestDomain,
  FullyQualifiedDeploymentRequest,
} from '../../../deployment/deployment.domain';
import { FullPlatformConfiguration } from '../../../registration/platform-configuration/platform-configuration.domain';
import { OrganizationDomain } from '../../organization/organization.domain';
import { UserDomain } from '../user-domain/user.domain';

const DEFAULT_MESSAGE = 'Please contact me about the OpenCTI free trial';

const buildTrialContact = (
  deploymentRequest: FullyQualifiedDeploymentRequest,
  message: string
): ReachOutSalesPayload => ({
  email: deploymentRequest.requester_email,
  firstname: deploymentRequest.requester_first_name,
  lastname: deploymentRequest.requester_last_name,
  company: deploymentRequest.organization_name,
  message: `${deploymentRequest.platform_identifier}: Message sent for free trial: ${deploymentRequest.hub_status.toLowerCase()} ${deploymentRequest.type}.\n\n${message}`,
});

const isRequestedByUserOrganization = (
  user: UserLoadUserBy,
  deploymentRequest: FullyQualifiedDeploymentRequest
) =>
  user.organizations.some(
    (organization) =>
      organization.id === deploymentRequest.organization_requester_id
  );

/**
 * Resolves the contact of a signed-in Hub user: the requester of the trial they name, or the user themselves, with
 * the products of their latest bundle in the message when they ask about a bundle.
 * A trial from another organization is refused like a missing one, so its existence is not disclosed.
 */
const loadHubUserContact = async ({
  message,
  platformId,
  platformIdentifier,
  platformToken,
  deploymentRequestType,
}: {
  message: string;
  platformId?: string;
  platformIdentifier: PlatformIdentifier;
  platformToken?: string;
  deploymentRequestType?: DeploymentRequestDeploymentType;
}): Promise<ReachOutSalesPayload> => {
  const user = requestContext.requireUser();

  if (platformId) {
    const deploymentRequest =
      await DeploymentRequestDomain.loadFullDeploymentRequest({
        platform_id: platformId,
      });
    if (
      !deploymentRequest ||
      deploymentRequest.type !== DeploymentRequestDeploymentType.Trial ||
      !isRequestedByUserOrganization(user, deploymentRequest)
    ) {
      throw new Error(ErrorCode.DeploymentRequestNotFound);
    }
    return buildTrialContact(deploymentRequest, message);
  }

  if (platformToken) {
    const deploymentRequest =
      await DeploymentRequestDomain.loadTrialDeploymentRequestByPlatformToken(
        platformToken
      );
    if (
      !deploymentRequest ||
      !isRequestedByUserOrganization(user, deploymentRequest)
    ) {
      throw new Error(ErrorCode.InvalidPlatformToken);
    }
    return buildTrialContact(deploymentRequest, message);
  }

  // Without a platform, the contact is the sender, never another member of their organizations.
  const sender = {
    email: user.email,
    firstname: user.first_name,
    lastname: user.last_name,
    company:
      user.organizations.find((org) => org.id === user.selected_organization_id)
        ?.name || '',
  };

  if (deploymentRequestType === DeploymentRequestDeploymentType.Bundle) {
    const bundle =
      await DeploymentRequestDomain.loadLatestDeploymentRequestForUser(
        user.id,
        { type: DeploymentRequestDeploymentType.Bundle }
      );
    if (bundle) {
      const children = await DeploymentRequestDomain.loadChildrenByParentIds([
        bundle.id,
      ]);
      const products = children
        .map((child) => child.platform_identifier)
        .filter((identifier): identifier is PlatformIdentifier =>
          Boolean(identifier)
        );
      return {
        ...sender,
        message: `${products.join(', ')}: Message sent for free trial: ${bundle.hub_status.toLowerCase()} ${bundle.type}.\n\n${message}`,
      };
    }
  }

  return { ...sender, message: `${platformIdentifier}: ${message}` };
};

// The user who registered the platform, in the organization subscribed to it. Undefined when that user is gone.
const loadRegistrationContact = async (
  { platformConfiguration, platformIdentifier }: FullPlatformConfiguration,
  message: string
): Promise<ReachOutSalesPayload | undefined> => {
  const [registerer, organization] = await Promise.all([
    UserDomain.loadUserBy({
      'User.id': platformConfiguration.registerer_id,
    }),
    OrganizationDomain.loadOrganizationSubscribedToServiceInstance(
      platformConfiguration.service_instance_id
    ),
  ]);
  if (!registerer) {
    return undefined;
  }
  return {
    email: registerer.email,
    firstname: registerer.first_name,
    lastname: registerer.last_name,
    company: organization?.name ?? '',
    message: `${platformIdentifier}: ${message}`,
  };
};

const loadTrialContact = async (
  conditions:
    { id: DeploymentRequestId } | { service_instance_id: ServiceInstanceId },
  message: string
): Promise<ReachOutSalesPayload | undefined> => {
  const trialRequest = await DeploymentRequestDomain.loadFullDeploymentRequest({
    ...conditions,
    type: DeploymentRequestDeploymentType.Trial,
  });
  return trialRequest ? buildTrialContact(trialRequest, message) : undefined;
};

/**
 * Resolves the contact of an authenticated platform calling without a Hub session: the requester of its trial
 * deployment, or the user who registered it. A platform that registered itself from a trial is still a trial for sales,
 * so its trial contact wins over its registration's. Throws when the platform is not a trial nor a registration with a
 * contact, so the caller gets a real error.
 */
const loadPlatformContact = async (
  match: PlatformCredentialMatch,
  message: string
): Promise<ReachOutSalesPayload> => {
  const contact =
    match.credential === 'registration'
      ? ((await loadTrialContact(
          {
            service_instance_id:
              match.registration.platformConfiguration.service_instance_id,
          },
          message
        )) ?? (await loadRegistrationContact(match.registration, message)))
      : await loadTrialContact({ id: match.deploymentRequest.id }, message);
  if (!contact) {
    throw new Error(ErrorCode.InvalidPlatformToken);
  }
  return contact;
};

// Keyed on what the authentication established: the registered platform, or the trial's deployment request. Never on
// a platform id the caller sent, which a trial not bound to a platform could change on each call.
const rateLimitKeyOf = (match: PlatformCredentialMatch): string =>
  match.credential === 'registration'
    ? `platform:${match.platformId}`
    : `trial:${match.deploymentRequest.id}`;

export const UserContactApp = {
  /**
   * Sends the message of a signed-in Hub user to sales. Throws when the trial it names can't be resolved; the
   * delivery itself is best effort.
   */
  contactSales: async ({
    message = DEFAULT_MESSAGE,
    platformIdentifier = PlatformIdentifier.Opencti,
    ...input
  }: {
    message?: string;
    platformId?: string;
    platformIdentifier?: PlatformIdentifier;
    platformToken?: string;
    deploymentRequestType?: DeploymentRequestDeploymentType;
  }) => {
    const contact = await loadHubUserContact({
      message,
      platformIdentifier,
      ...input,
    });
    await contactSalesRateLimiter.consumeOrThrow(
      `user:${requestContext.requireUser().id}`
    );
    await hubspotReachOutSalesHook(contact);
  },

  /**
   * Sends the message of a platform to sales: one authenticated by its assertion, or one calling with its own id and
   * token. Throws when the registration has no registerer left, or when the id and token match no trial or
   * registration; the delivery itself is best effort.
   */
  contactSalesFromPlatform: async ({
    message = DEFAULT_MESSAGE,
    match,
  }: {
    message?: string;
    match: PlatformCredentialMatch;
  }) => {
    const contact = await loadPlatformContact(match, message);
    await contactSalesRateLimiter.consumeOrThrow(rateLimitKeyOf(match));
    await hubspotReachOutSalesHook(contact);
  },
};
