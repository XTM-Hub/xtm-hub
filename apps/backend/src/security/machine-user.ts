import { v4 as uuidv4 } from 'uuid';
import {
  OrganizationCapability,
  PortalCapability,
} from '../__generated__/resolvers-types';
import { CapabilityPortalId } from '../model/kanel/public/CapabilityPortal';
import Organization from '../model/kanel/public/Organization';
import { UserLoadUserBy } from '../model/user';
import {
  PLATFORM_USER_EMAIL,
  PLATFORM_USER_UUID,
  SYSTEM_USER_CONTEXT,
} from '../portal.const';

export const buildScopedSystemUser = (
  requiredCapabilities: PortalCapability[] = []
): UserLoadUserBy => {
  const scopedPortalCapabilities = requiredCapabilities.map((name) => ({
    // Not a database row: the scoped capability gets a synthetic id
    id: `system-token-${name}` as CapabilityPortalId,
    name,
  }));

  return {
    ...SYSTEM_USER_CONTEXT.user,
    capabilities: scopedPortalCapabilities,
    selected_org_capabilities: [],
    organization_capabilities: [],
  };
};

// What a platform that registered holds in its organization, unless the operation lets it do less
export const PLATFORM_REGISTRATION_CAPABILITIES: readonly OrganizationCapability[] =
  [OrganizationCapability.ManagePlatformRegistration];

export const NO_ORGANIZATION_CAPABILITIES: readonly OrganizationCapability[] =
  [];

// The platform of the organization. What it may do there is what its principal holds, so the caller names it
export const buildPlatformUser = (
  organization: Organization,
  capabilities: readonly OrganizationCapability[]
): UserLoadUserBy => {
  const organizationCapabilities = [...capabilities];
  return {
    id: PLATFORM_USER_UUID,
    email: PLATFORM_USER_EMAIL,
    salt: '',
    password: '',
    first_name: null,
    last_name: null,
    selected_organization_id: organization.id,
    picture: null,
    disabled: false,
    last_login: null,
    country: null,
    platform_token: null,
    picture_minio: null,
    selected_language: 'en',
    status: null,
    invitation_date: null,
    has_replied_satisfaction: null,
    idp_subject: null,
    organizations: [organization],
    capabilities: [],
    roles_portal: [],
    organization_capabilities: [
      {
        id: uuidv4(),
        organization,
        capabilities: organizationCapabilities,
      },
    ],
    selected_org_capabilities: organizationCapabilities,
  };
};
