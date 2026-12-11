import { PortalUser } from '@/components/me/portal-user.utils';
import {
  retryUnlessUnauthenticated,
  throwOnFirstLoadError,
} from '@/lib/query-client';

// The most members a page of organizationMembers answers: the API brings a
// larger page size down to it
export const ORGANIZATION_MEMBERS_MAX_PAGE_SIZE = 100;

// The answer of organizationMembers for a personal space. A platform
// administrator reaches one through the subscription or the trial of a
// personal space that is not theirs, which canListOrganizationMembers cannot
// tell apart. Copied from apps/backend/src, since the frontend image is built
// from apps/frontend alone
const ORGANIZATION_NOT_FOUND_ERROR = 'ORGANIZATION_NOT_FOUND';

// Whether a user picker can list the members of the organization.
// organizationMembers refuses a personal space, whose only member is its
// owner: a picker there offers no one instead of failing.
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

// Asking again cannot give a personal space a member list, it only delays the
// empty picker
export const retryUnlessOrganizationNotFound = (
  failureCount: number,
  error: unknown
): boolean =>
  !isOrganizationNotFoundError(error) &&
  retryUnlessUnauthenticated(failureCount, error);

// A picker whose organization has no member list offers no one; any other
// failed first load still reaches the error page
export const throwOnFirstLoadErrorUnlessOrganizationNotFound = (
  error: unknown,
  query: { state: { data: unknown } }
): boolean =>
  !isOrganizationNotFoundError(error) && throwOnFirstLoadError(error, query);
