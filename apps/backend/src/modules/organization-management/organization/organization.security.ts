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

// ADMINISTRATE_ORGANIZATION and BYPASS are implied.
// Keep in line with the capabilities the client requires before asking for a member's status
const MEMBER_STATUS_CAPABILITIES = [
  OrganizationCapability.ManageAccess,
  OrganizationCapability.ManagePlatformRegistration,
];

// Checked on the listed organization, not the selected one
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
