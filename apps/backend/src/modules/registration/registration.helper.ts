import {
  PlatformContract,
  PlatformIdentifier,
} from '../../__generated__/resolvers-types';
import PlatformConfiguration from '../../model/kanel/public/PlatformConfiguration';
import { RequiredPlatformVersions } from '../../utils/required-platform-version';
import { doesVersionSatisfy, isValidVersion } from '../../utils/versioning';

// OpenAEV gives its registration from before tenants to this tenant when it upgrades: Tenant.DEFAULT_TENANT_UUID and the
// V4_99__Add_tenant_xtmhub_registration migration in OpenAEV.
export const OPENAEV_DEFAULT_TENANT_ID = '2cffad3a-0001-4078-b0e2-ef74274022c3';

// Whether a self-reported platform version is at or above a required one. A null requirement is never met (the
// feature is off for that product), and a missing or invalid version never meets one.
const meetsRequiredVersion = (
  requiredVersion: string | null,
  version?: string | null
): boolean =>
  !!requiredVersion &&
  !!version &&
  isValidVersion(version) &&
  doesVersionSatisfy({ givenVersion: version, requiredVersion });

export const RegistrationHelper = {
  // The trial contract belongs to the hub trial deployments: a connectivity refresh only moves a platform between CE and EE.
  shouldUpdateContractFromRefresh: (
    storedContract: PlatformContract,
    refreshedContract?: PlatformContract | null
  ): refreshedContract is PlatformContract =>
    !!refreshedContract &&
    refreshedContract !== storedContract &&
    storedContract !== PlatformContract.Trial &&
    refreshedContract !== PlatformContract.Trial,

  // Returns true when the product registers per tenant from some version on (OpenAEV). OpenCTI never does.
  usesTenants: (identifier: PlatformIdentifier): boolean =>
    !!RequiredPlatformVersions.TenantIdRequired[identifier],

  // Returns true for the only tenant that takes over the tenant-less registration of its platform: the OpenAEV default one.
  inheritsLegacyRegistration: (tenantId?: string | null): boolean =>
    tenantId === OPENAEV_DEFAULT_TENANT_ID,

  // Returns true when the platform version meets or exceeds the configured threshold for tenantId.
  // A null threshold means tenantId is never required for that identifier.
  // A missing or invalid version is treated as legacy (no tenantId required).
  isTenantIdRequired: (
    identifier: PlatformIdentifier,
    version?: string | null
  ): boolean =>
    meetsRequiredVersion(
      RequiredPlatformVersions.TenantIdRequired[identifier],
      version
    ),

  // The check for features that need a platform's identity: the registration enrolled a key, and the version it
  // reports is at or above the first one of its product that signs. The version is reported by the platform itself,
  // so this says what the platform supports, it does not prove who the platform is. A missing or invalid version, or
  // a product with no signing version yet, is not verified. While a product's KeyPairAuthentication is null, false
  // only means that no release of the product signs yet: it says nothing about whether this platform has migrated.
  isVerifiedRegistration: (
    identifier: PlatformIdentifier,
    {
      public_key_id,
      platform_version,
    }: Pick<PlatformConfiguration, 'public_key_id' | 'platform_version'>
  ): boolean =>
    !!public_key_id &&
    meetsRequiredVersion(
      RequiredPlatformVersions.KeyPairAuthentication[identifier],
      platform_version
    ),
};
