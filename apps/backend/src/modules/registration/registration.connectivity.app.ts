import {
  CommercialModel,
  PlatformConfigurationStatus,
  PlatformContract,
  PlatformIdentifier,
  PlatformRegistrationConnectivityStatus,
  RefreshPlatformRegistrationConnectivityStatusAllTenantsInput,
  RefreshPlatformRegistrationConnectivityStatusInput,
  RefreshPlatformRegistrationConnectivityStatusSingleTenantInput,
  TenantDetails,
  TenantStatus,
} from '../../__generated__/resolvers-types';
import portalConfig from '../../config';
import PlatformConfiguration from '../../model/kanel/public/PlatformConfiguration';
import { logApp } from '../../utils/app-logger.util';
import {
  BadRequestErrorCode,
  ErrorCode,
  UnauthenticatedErrorCode,
} from '../../utils/error/error.code';
import { RequiredPlatformVersions } from '../../utils/required-platform-version';
import { isUuid } from '../../utils/uuid.util';
import { doesVersionSatisfy, isValidVersion } from '../../utils/versioning';
import { NewsFeedApp } from '../news-feed/news-feed.app';
import {
  authenticatePlatform,
  buildPlatformAuthenticationError,
  handlePlatformAuthentication,
  hasPlatformAssertion,
  isPlatformAuthenticationError,
  logPlatformAuthenticationRefusal,
  PlatformAuthenticationMethod,
} from '../security-management/token/platform-authentication.util';
import { HeadersOf } from '../security-management/token/platform-token.util';
import {
  PlatformConfigurationDomain,
  PlatformUrlSchema,
} from './platform-configuration/platform-configuration.domain';
import { RegistrationDomain } from './registration.domain';
import { RegistrationHelper } from './registration.helper';

const HOUR_IN_MS = 60 * 60 * 1000;

type ServiceInstanceId = PlatformConfiguration['service_instance_id'];

interface ConnectivityStatus {
  status: PlatformRegistrationConnectivityStatus;
  // Null when no registration matches the platform id and token.
  commercialModel: CommercialModel | null;
}

interface RefreshOutcome extends ConnectivityStatus {
  // Service instance of the registration the platform id and token matched, whatever its status; null when none
  // matches.
  serviceInstanceId: ServiceInstanceId | null;
  // True when the platform id and token matched an active registration: an unregistered one authenticates nothing.
  isTokenValid: boolean;
}

interface RefreshResult extends ConnectivityStatus {
  // Organization the platform is registered in; null when no registration matches the platform id and token.
  organizationName: string | null;
}

// What vouches for the registration a refresh speaks for: the token of the input, looked up as a platform always did,
// or a signed call, whose registration is already known.
type RefreshCredential =
  | { method: PlatformAuthenticationMethod.TOKEN; token: string | undefined }
  | {
      method: PlatformAuthenticationMethod.ASSERTION;
      platformConfiguration: PlatformConfiguration;
    };

// A signed refresh speaks only for the registration whose key signed it.
export interface SignedRefresh {
  platformConfiguration: PlatformConfiguration;
}

const refuseAssertion = (): never => {
  throw buildPlatformAuthenticationError(
    UnauthenticatedErrorCode.PlatformAssertionInvalid
  );
};

// A request with an assertion is judged on it alone: a refused one is thrown with its own code, never retried as a
// token. Undefined when the request carries no assertion: the input token then vouches for the call, as it always did.
// A signed call speaks for the tenant whose key signed it, so that tenant must be one the call names: the key of one
// tenant never refreshes another, nor a call that leaves it out. The version is checked before the assertion, whose
// identifier is consumed once: a call refused for its version can be sent again with the same assertion.
const authenticateSignedRefresh = async (
  req: HeadersOf,
  {
    platformId,
    platformVersion,
    tenantIds,
  }: { platformId: string; platformVersion: string; tenantIds?: string[] }
): Promise<SignedRefresh | undefined> => {
  if (!hasPlatformAssertion(req)) {
    return undefined;
  }
  if (!isValidVersion(platformVersion)) {
    throw new Error(ErrorCode.InvalidPlatformVersion);
  }
  const signed = await verifySignedRefresh(req, platformId);
  const signerTenantId = signed.platformConfiguration.tenant_id;
  if (
    tenantIds !== undefined &&
    (signerTenantId === null || !tenantIds.includes(signerTenantId))
  ) {
    refuseAssertion();
  }
  return signed;
};

const verifySignedRefresh = async (
  req: HeadersOf,
  platformId: string
): Promise<SignedRefresh> => {
  const authentication = await authenticatePlatform(req, {
    input: { platformId },
    credential: 'registration',
    // An unregistered platform still learns its status, as it does with its token.
    acceptInactiveRegistration: true,
  });
  // The request carries an assertion and no token is passed, so authentication can only be refused or succeed by the
  // assertion: the other outcomes are refused all the same, in case that ever changes.
  return handlePlatformAuthentication<SignedRefresh>(authentication, {
    missing: refuseAssertion,
    rejected: refuseAssertion,
    refused: ({ code }) => {
      throw buildPlatformAuthenticationError(code);
    },
    authenticated: (authenticated) =>
      authenticated.method === PlatformAuthenticationMethod.ASSERTION
        ? {
            platformConfiguration:
              authenticated.match.registration.platformConfiguration,
          }
        : refuseAssertion(),
  });
};

// The registration the platform id and token of the input name, whatever its status, looked up as it always was. A
// token that matches nothing while the registration of the tenant it names (the whole instance without a tenant)
// enrolled a key is a token that key replaced: it is refused with its own code, so the platform knows to sign. A token
// of a tenant still on its token answers not found, as before, even when another tenant of the instance enrolled a key.
// Known and accepted: a caller who knows a platform and tenant id learns whether that tenant enrolled a key, as on
// every platform call that takes a token. The ids are UUIDs it cannot enumerate.
const loadRegistrationByToken = async ({
  platform_id,
  token,
  tenant_id,
}: {
  platform_id: string;
  token: string | undefined;
  tenant_id?: string;
}): Promise<PlatformConfiguration | undefined> => {
  if (!token) {
    return undefined;
  }
  const platformConfiguration =
    await PlatformConfigurationDomain.loadConfigurationByPlatformAndToken({
      platform_id,
      token,
      tenant_id,
    });
  if (platformConfiguration) {
    return platformConfiguration;
  }
  if (
    await PlatformConfigurationDomain.hasActiveEnrolledKeyForTenant(
      platform_id,
      tenant_id ?? null
    )
  ) {
    const code = UnauthenticatedErrorCode.PlatformTokenRefused;
    logPlatformAuthenticationRefusal({
      method: PlatformAuthenticationMethod.TOKEN,
      platformId: platform_id,
      code,
    });
    throw buildPlatformAuthenticationError(code);
  }
  return undefined;
};

const signedCredential = (signed: SignedRefresh): RefreshCredential => ({
  method: PlatformAuthenticationMethod.ASSERTION,
  platformConfiguration: signed.platformConfiguration,
});

const tokenCredential = (
  token: string | null | undefined
): RefreshCredential => ({
  method: PlatformAuthenticationMethod.TOKEN,
  token: token ?? undefined,
});

// A signed call names its registration by the signature, an unsigned one by the token of its input.
const toRefreshCredential = (
  signed: SignedRefresh | undefined,
  token: string | null | undefined
): RefreshCredential =>
  signed ? signedCredential(signed) : tokenCredential(token);

// A signed refresh speaks only for the tenant whose key signed it: any other tenant is still named by its own token.
const toTenantRefreshCredential = (
  signed: SignedRefresh | undefined,
  tenant: TenantDetails
): RefreshCredential =>
  signed && signed.platformConfiguration.tenant_id === tenant.tenantId
    ? signedCredential(signed)
    : tokenCredential(tenant.token);

const isValidPlatformUrl = (url: string): boolean =>
  PlatformUrlSchema.safeParse(url).success;

// One query for every service instance, whatever their number. The platform is already refreshed when it runs: a
// failed lookup leaves the organization names empty rather than failing the refresh.
const loadOwnerOrganizationNames = async (
  platformId: string,
  serviceInstanceIds: ServiceInstanceId[]
): Promise<Map<ServiceInstanceId, string>> => {
  if (serviceInstanceIds.length === 0) {
    return new Map();
  }
  try {
    const ownerOrganizations =
      await RegistrationDomain.loadPlatformOwnerOrganizationsByServiceInstanceIds(
        serviceInstanceIds
      );
    return new Map(
      ownerOrganizations.map((organization) => [
        organization.service_instance_id,
        organization.name,
      ])
    );
  } catch (error) {
    logApp.error('Failed to load the organizations of the refreshed platform', {
      platformId,
      error,
    });
    return new Map();
  }
};

const findOrganizationName = (
  organizationNames: Map<ServiceInstanceId, string>,
  serviceInstanceId: ServiceInstanceId | null
): string | null =>
  serviceInstanceId ? (organizationNames.get(serviceInstanceId) ?? null) : null;

const withOwnerOrganizationName = async (
  platformId: string,
  { status, commercialModel, serviceInstanceId }: RefreshOutcome
): Promise<RefreshResult> => {
  const organizationNames = await loadOwnerOrganizationNames(
    platformId,
    serviceInstanceId ? [serviceInstanceId] : []
  );
  return {
    status,
    commercialModel,
    organizationName: findOrganizationName(
      organizationNames,
      serviceInstanceId
    ),
  };
};

// Only a legacy OpenAEV registration, made before tenants were required, can move to a tenant. The platform type
// comes from the stored registration, never from the request.
const handleTenantUpgrade = async ({
  platform_id,
  token,
  tenant_id,
  tenant_name,
}: {
  platform_id: string;
  token: string;
  tenant_id: string;
  tenant_name: string;
}): Promise<PlatformConfiguration | null> => {
  if (!isUuid(tenant_id)) {
    return null;
  }

  const resolvedConfigWithoutTenant =
    await PlatformConfigurationDomain.loadResolvedConfigurationByPlatformAndToken(
      {
        platform_id,
        token,
        withoutTenantId: true,
      }
    );

  if (
    resolvedConfigWithoutTenant?.platformIdentifier ===
      PlatformIdentifier.Openaev &&
    !RegistrationHelper.isTenantIdRequired(
      PlatformIdentifier.Openaev,
      resolvedConfigWithoutTenant.platformConfiguration.platform_version
    )
  ) {
    const { platformConfiguration } = resolvedConfigWithoutTenant;
    await PlatformConfigurationDomain.updateConfiguration(
      platformConfiguration.service_instance_id,
      { tenant_id, tenant_name }
    );
    return { ...platformConfiguration, tenant_id, tenant_name };
  }

  return null;
};

const resolveStatusWhenNoConfiguration = ({
  platform_identifier,
  platform_version,
}: {
  platform_identifier?: PlatformIdentifier;
  platform_version: string;
}): { status: PlatformRegistrationConnectivityStatus } => {
  if (!platform_identifier) {
    return { status: PlatformRegistrationConnectivityStatus.Inactive };
  }

  const requiredVersionForNotFoundStatus =
    RequiredPlatformVersions.RefreshConnectivityStatusSendsNotFound[
      platform_identifier
    ];

  if (!requiredVersionForNotFoundStatus) {
    return { status: PlatformRegistrationConnectivityStatus.Inactive };
  }

  const shouldSendNotFoundStatus = doesVersionSatisfy({
    givenVersion: platform_version,
    requiredVersion: requiredVersionForNotFoundStatus,
  });

  return {
    status: shouldSendNotFoundStatus
      ? PlatformRegistrationConnectivityStatus.NotFound
      : PlatformRegistrationConnectivityStatus.Inactive,
  };
};

const saveConfig = async ({
  platformConfiguration,
  platform_version,
  platform_url,
  tenant_name,
  platform_contract,
  platform_identifier,
}: {
  platformConfiguration: PlatformConfiguration;
  platform_version: string;
  platform_url?: string;
  tenant_name?: string;
  platform_contract?: PlatformContract;
  platform_identifier?: PlatformIdentifier;
}): Promise<void> => {
  const acceptedUrl =
    platform_url && isValidPlatformUrl(platform_url) ? platform_url : undefined;
  if (platform_url && !acceptedUrl) {
    logApp.warn(
      'Ignored an invalid platform URL sent by a connectivity refresh',
      {
        service_instance_id: platformConfiguration.service_instance_id,
      }
    );
  }

  const shouldUpdateContract =
    RegistrationHelper.shouldUpdateContractFromRefresh(
      platformConfiguration.platform_contract,
      platform_contract
    );
  const hasConfigChanged =
    platformConfiguration.platform_version !== platform_version ||
    (acceptedUrl && platformConfiguration.platform_url !== acceptedUrl) ||
    (tenant_name && platformConfiguration.tenant_name !== tenant_name) ||
    shouldUpdateContract;

  if (hasConfigChanged) {
    await PlatformConfigurationDomain.updateConfiguration(
      platformConfiguration.service_instance_id,
      {
        last_connectivity_check: new Date(),
        platform_version,
        ...(acceptedUrl ? { platform_url: acceptedUrl } : {}),
        ...(tenant_name ? { tenant_name } : {}),
        ...(shouldUpdateContract ? { platform_contract } : {}),
      }
    );
    if (shouldUpdateContract) {
      logApp.info('Platform contract updated from its connectivity refresh', {
        service_instance_id: platformConfiguration.service_instance_id,
        platform_id: platformConfiguration.platform_id,
        tenant_id: platformConfiguration.tenant_id,
        previous_contract: platformConfiguration.platform_contract,
        platform_contract,
      });
    }
    if (
      platformConfiguration.status === PlatformConfigurationStatus.Active &&
      platformConfiguration.platform_version !== platform_version
    ) {
      // Fire and forget: it never throws and must not delay the refresh
      void NewsFeedApp.backfillBlogpostsOnVersionChange({
        serviceInstanceId: platformConfiguration.service_instance_id,
        platformId: platformConfiguration.platform_id,
        platformIdentifier: platform_identifier,
        previousVersion: platformConfiguration.platform_version,
        newVersion: platform_version,
      });
    }
    return;
  }
  await PlatformConfigurationDomain.updateConfiguration(
    platformConfiguration.service_instance_id,
    {
      last_connectivity_check: new Date(),
    }
  );
};

const loadRefreshedRegistration = async ({
  credential,
  platform_id,
  tenant_id,
  tenant_name,
}: {
  credential: RefreshCredential;
  platform_id: string;
  tenant_id?: string;
  tenant_name?: string;
}): Promise<PlatformConfiguration | null> => {
  if (credential.method === PlatformAuthenticationMethod.ASSERTION) {
    return credential.platformConfiguration;
  }
  const { token } = credential;
  const platformConfiguration = await loadRegistrationByToken({
    platform_id,
    token,
    tenant_id,
  });
  if (platformConfiguration) {
    return platformConfiguration;
  }
  // The legacy tenant upgrade stays on the token: a platform that signs already names its tenant.
  if (token && tenant_id && tenant_name) {
    return handleTenantUpgrade({ platform_id, token, tenant_id, tenant_name });
  }
  return null;
};

const refreshConnectivityStatus = async ({
  platform_id,
  credential,
  platform_version,
  url,
  tenant_id,
  tenant_name,
  platform_identifier,
  platform_contract,
}: {
  platform_id: string;
  credential: RefreshCredential;
  platform_version: string;
  url?: string;
  tenant_id?: string;
  tenant_name?: string;
  platform_identifier?: PlatformIdentifier;
  platform_contract?: PlatformContract;
}): Promise<RefreshOutcome> => {
  if (!isValidVersion(platform_version)) {
    throw new Error(ErrorCode.InvalidPlatformVersion);
  }

  if (
    !tenant_id &&
    platform_identifier &&
    RegistrationHelper.isTenantIdRequired(platform_identifier, platform_version)
  ) {
    throw new Error(BadRequestErrorCode.TenantIdMandatory);
  }

  const platformConfiguration = await loadRefreshedRegistration({
    credential,
    platform_id,
    tenant_id,
    tenant_name,
  });

  if (!platformConfiguration) {
    return {
      ...resolveStatusWhenNoConfiguration({
        platform_identifier,
        platform_version,
      }),
      commercialModel: null,
      serviceInstanceId: null,
      isTokenValid: false,
    };
  }

  // An unregistered (inactive) registration only learns its status: what the platform sends no longer changes it, and
  // its token no longer vouches for the platform. It is loaded without activeOnly to answer inactive, not not-found.
  if (platformConfiguration.status !== PlatformConfigurationStatus.Active) {
    await PlatformConfigurationDomain.updateConfiguration(
      platformConfiguration.service_instance_id,
      { last_connectivity_check: new Date() }
    );
    return {
      status: PlatformRegistrationConnectivityStatus.Inactive,
      commercialModel: platformConfiguration.commercial_model,
      serviceInstanceId: platformConfiguration.service_instance_id,
      isTokenValid: false,
    };
  }

  await saveConfig({
    platformConfiguration,
    platform_version,
    platform_url: url,
    tenant_name,
    platform_contract,
    platform_identifier,
  });

  return {
    status: PlatformRegistrationConnectivityStatus.Active,
    commercialModel: platformConfiguration.commercial_model,
    serviceInstanceId: platformConfiguration.service_instance_id,
    isTokenValid: true,
  };
};

// A tenant token refused because its tenant enrolled a key fails the whole call with its code, as a single-tenant
// refresh does: answered as one more inactive tenant, it would never tell the platform to sign.
const throwRefusedTenantToken = (
  results: PromiseSettledResult<RefreshOutcome>[]
): void => {
  const refused = results.find(
    (result): result is PromiseRejectedResult =>
      result.status === 'rejected' &&
      isPlatformAuthenticationError(result.reason)
  );
  if (refused) {
    throw refused.reason;
  }
};

const buildTenantStatuses = async (
  input: RefreshPlatformRegistrationConnectivityStatusAllTenantsInput,
  results: PromiseSettledResult<RefreshOutcome>[]
): Promise<TenantStatus[]> => {
  const organizationNames = await loadOwnerOrganizationNames(
    input.platformId,
    results.flatMap((result) =>
      result.status === 'fulfilled' && result.value.serviceInstanceId
        ? [result.value.serviceInstanceId]
        : []
    )
  );
  return results.map((result, index) => {
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const tenant = input.tenants[index]!;
    if (result.status === 'fulfilled') {
      return {
        tenantId: tenant.tenantId,
        status: result.value.status,
        commercialModel: result.value.commercialModel,
        organizationName: findOrganizationName(
          organizationNames,
          result.value.serviceInstanceId
        ),
      };
    }
    logApp.error(
      `Failed to refresh connectivity status for tenant ${tenant.tenantId}`,
      { error: result.reason }
    );
    return {
      tenantId: tenant.tenantId,
      status: PlatformRegistrationConnectivityStatus.Inactive,
      commercialModel: null,
      organizationName: null,
    };
  });
};

export const RegistrationConnectivityApp = {
  authenticateSignedRefresh,

  refreshPlatformRegistrationConnectivityStatus: async (
    input: RefreshPlatformRegistrationConnectivityStatusInput,
    signed?: SignedRefresh
  ): Promise<RefreshResult> =>
    withOwnerOrganizationName(
      input.platformId,
      await refreshConnectivityStatus({
        platform_identifier: input.platformIdentifier ?? undefined,
        platform_version: input.platformVersion,
        platform_id: input.platformId,
        credential: toRefreshCredential(signed, input.token),
        platform_contract: input.platformContract ?? undefined,
      })
    ),

  refreshPlatformRegistrationConnectivityStatusSingleTenant: async (
    input: RefreshPlatformRegistrationConnectivityStatusSingleTenantInput,
    signed?: SignedRefresh
  ): Promise<RefreshResult> =>
    withOwnerOrganizationName(
      input.platformId,
      await refreshConnectivityStatus({
        platform_identifier: input.platformIdentifier,
        platform_version: input.platformVersion,
        platform_id: input.platformId,
        credential: toRefreshCredential(signed, input.token),
        url: input.url,
        tenant_id: input.tenantId,
        tenant_name: input.tenantName,
        platform_contract: input.platformContract ?? undefined,
      })
    ),

  refreshPlatformRegistrationConnectivityStatusAllTenants: async (
    input: RefreshPlatformRegistrationConnectivityStatusAllTenantsInput,
    signed?: SignedRefresh
  ): Promise<{ statuses: TenantStatus[] }> => {
    const results = await Promise.allSettled(
      input.tenants.map((tenant) =>
        refreshConnectivityStatus({
          platform_identifier: input.platformIdentifier,
          platform_version: input.platformVersion,
          platform_id: input.platformId,
          credential: toTenantRefreshCredential(signed, tenant),
          url: tenant.url,
          tenant_id: tenant.tenantId,
          tenant_name: tenant.tenantName,
          platform_contract: input.platformContract ?? undefined,
        })
      )
    );
    throwRefusedTenantToken(results);
    const statuses = await buildTenantStatuses(input, results);

    // A signed call speaks for its own tenant only: it never unregisters another one.
    if (signed) {
      return { statuses };
    }

    // A tenant token speaks only for its tenant: deactivating the tenants a call omits needs every submitted token to
    // match a registration, and only reaches tenants their own instance has stopped refreshing. The platform keeps
    // sending the token of a tenant unregistered on the Hub, so an unregistered tenant does not block the cleanup,
    // but at least one token must be of an active registration: an unregistered one alone vouches for nothing.
    const fulfilledOutcomes = results.flatMap((result) =>
      result.status === 'fulfilled' ? [result.value] : []
    );
    const canDeactivateOmittedTenants =
      fulfilledOutcomes.length === results.length &&
      fulfilledOutcomes.every(
        (outcome) => outcome.serviceInstanceId !== null
      ) &&
      fulfilledOutcomes.some((outcome) => outcome.isTokenValid);
    if (!canDeactivateOmittedTenants) {
      if (results.length > 0) {
        logApp.warn(
          'Skipped the deactivation of omitted tenants: a submitted tenant token matches no registration, or none is active',
          { platformId: input.platformId }
        );
      }
      return { statuses };
    }

    const knownTenantIds = input.tenants.map((t) => t.tenantId);
    const silentSince = new Date(
      Date.now() -
        portalConfig.registration.omitted_tenant_silence_hours * HOUR_IN_MS
    );
    const staleConfigurations =
      await PlatformConfigurationDomain.loadActiveConfigurationsByPlatformExcludingTenants(
        input.platformId,
        knownTenantIds,
        silentSince
      );

    await Promise.all(
      staleConfigurations.map((config) =>
        PlatformConfigurationDomain.updateConfiguration(
          config.service_instance_id,
          { status: PlatformConfigurationStatus.Inactive }
        ).catch((error) => {
          logApp.error(
            `Failed to deactivate stale configuration for service instance ${config.service_instance_id}`,
            { error }
          );
        })
      )
    );

    return { statuses };
  },
};
