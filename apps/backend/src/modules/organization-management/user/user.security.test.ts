import { describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../../tests/helper/test.helper';
import { TEST_ORGANIZATIONS } from '../../../../tests/tests.const';
import { OrganizationCapability } from '../../../__generated__/resolvers-types';
import { UserDomain } from './user-domain/user.domain';
import { UserOrganizationDomain } from './user-organization/user-organization.domain';
import { canReadGuardedUserFields } from './user.security';

describe('canReadGuardedUserFields on a list of users', () => {
  it('should allow only the members of the selected organization in one query when they are read together', async () => {
    // Given an administrator of Filigran, a member of Filigran and a member of SECOND ORGA only
    const { FILIGRAN, SECOND_ORGANIZATION } = TEST_ORGANIZATIONS;
    const reader = await TestHelper.user.insertInOrganization(FILIGRAN.ID, {
      selected_organization_id: FILIGRAN.ID,
    });
    await TestHelper.user_OrganizationCapability.create({
      user_organization_id: reader.userOrganization.id,
      name: OrganizationCapability.AdministrateOrganization,
    });
    const member = await TestHelper.user.insertInOrganization(FILIGRAN.ID);
    const nonMember = await TestHelper.user.insertInOrganization(
      SECOND_ORGANIZATION.ID
    );

    try {
      const caller = await UserDomain.loadUserBy({
        'User.id': reader.user.id,
      });
      const loadMemberUserIds = vi.spyOn(
        UserOrganizationDomain,
        'loadMemberUserIds'
      );

      // When
      const outcomes = await Promise.all(
        [member, nonMember].map(({ user }) =>
          canReadGuardedUserFields(caller, user.id)
        )
      );

      // Then
      expect(outcomes).toEqual([true, false]);
      expect(loadMemberUserIds).toHaveBeenCalledTimes(1);
    } finally {
      vi.restoreAllMocks();
      await TestHelper.user_OrganizationCapability.delete({
        user_organization_id: reader.userOrganization.id,
      });
      for (const { user } of [reader, member, nonMember]) {
        await TestHelper.user_Organization.delete({ user_id: user.id });
        await TestHelper.user.delete({ id: user.id });
      }
    }
  });
});
