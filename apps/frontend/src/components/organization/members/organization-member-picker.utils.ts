import type { Portal } from '@/components/me/AppPortalContext';
import { PortalUser } from '@/components/me/portal-user.utils';
import {
  retryUnlessUnauthenticated,
  throwOnFirstLoadError,
} from '@/lib/query-client';
import { OrganizationCapability, PortalCapability } from '@graphql/generated';

// The API brings a larger page size down to this one
export const ORGANIZATION_MEMBERS_MAX_PAGE_SIZE = 100;

const ORGANIZATION_NOT_FOUND_ERROR = 'ORGANIZATION_NOT_FOUND';

// Keep in line with the capabilities the API requires to read a member's status
const MEMBER_STATUS_CAPABILITIES = [
  OrganizationCapability.AdministrateOrganization,
  OrganizationCapability.ManageAccess,
  OrganizationCapability.ManagePlatformRegistration,
];

export const canReadMemberStatus = ({
  hasCapability,
  hasOrganizationCapability,
}: Pick<Portal, 'hasCapability' | 'hasOrganizationCapability'>): boolean =>
  !!hasCapability?.(PortalCapability.Bypass) ||
  MEMBER_STATUS_CAPABILITIES.some(
    (capability) => !!hasOrganizationCapability?.(capability)
  );

export const canListOrganizationMembers = (
  me: Pick<PortalUser, 'organizations'> | null | undefined,
  organizationId: string | null | undefined
): organizationId is string =>
  !!organizationId &&
  !(me?.organizations ?? []).some(
    ({ id, personal_space }) => id === organizationId && personal_space
  );

export const isOrganizationNotFoundError = (error: unknown): boolean =>
  error instanceof Error && error.message === ORGANIZATION_NOT_FOUND_ERROR;

export const retryUnlessOrganizationNotFound = (
  failureCount: number,
  error: unknown
): boolean =>
  !isOrganizationNotFoundError(error) &&
  retryUnlessUnauthenticated(failureCount, error);

export const throwOnFirstLoadErrorUnlessOrganizationNotFound = (
  error: unknown,
  query: { state: { data: unknown } }
): boolean =>
  !isOrganizationNotFoundError(error) && throwOnFirstLoadError(error, query);
