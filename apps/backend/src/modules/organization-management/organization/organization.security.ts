import {
  OrganizationCapability,
  PortalCapability,
} from '../../../__generated__/resolvers-types';
import { OrganizationId } from '../../../model/kanel/public/Organization';
import { UserLoadUserBy } from '../../../model/user';
import { AuthHelper } from '../../security-management/capability/auth.helper';

export const isUserRestrictedToOwnOrganizationMembers = (
  user: UserLoadUserBy
): boolean =>
  !AuthHelper.userHasPortalCapability(user, [
    PortalCapability.ReadOrganizationMembers,
  ]);

// The capabilities that read the account status of a member, ADMINISTRATE_ORGANIZATION and BYPASS implied
// (AuthHelper.isUserAllowed). MANAGE_PLATFORM_REGISTRATION: the trial user picker warns when an expired member is added.
// The frontend asks for the status with the same ones (organization-member-picker.utils.ts): change them together
const MEMBER_STATUS_CAPABILITIES = [
  OrganizationCapability.ManageAccess,
  OrganizationCapability.ManagePlatformRegistration,
];

// Whether the caller may read the account status of the members of the organization, checked on that organization
// rather than the selected one; an API token reaches its own organization only
export const canReadMemberStatus = async (
  user: UserLoadUserBy,
  organizationId: OrganizationId
): Promise<boolean> => {
  for (const requiredCapability of MEMBER_STATUS_CAPABILITIES) {
    const { isAllowed } = await AuthHelper.isUserAllowedOnOrganization(user, {
      organizationId,
      requiredCapability,
    });
    if (isAllowed) {
      return true;
    }
  }
  return false;
};
