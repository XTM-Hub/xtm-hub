import { FieldDefinitionNode, Kind } from 'graphql';
import { describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../../tests/helper/test.helper';
import { TEST_ORGANIZATIONS } from '../../../../tests/tests.const';
import { OrganizationCapability } from '../../../__generated__/resolvers-types';
import createSchema from '../../../server/graphql-schema';
import { UserDomain } from './user-domain/user.domain';
import { UserOrganizationDomain } from './user-organization/user-organization.domain';
import {
  canReadGuardedUserFields,
  MANAGE_ORGANIZATION_USERS_CAPABILITIES,
} from './user.security';

// The fields of a type of the schema. Read by shape: the schema may be built with another copy of the graphql module,
// which an instanceof check would refuse
type TypeWithFields = {
  getFields: () => Record<string, { astNode?: FieldDefinitionNode | null }>;
};

// The orgaCapa of the @auth directive on a field of User, as written in user.graphql
const orgaCapaOf = (type: TypeWithFields, fieldName: string) => {
  const field = type.getFields()[fieldName];
  const auth = field?.astNode?.directives?.find(
    ({ name }) => name.value === 'auth'
  );
  const orgaCapa = auth?.arguments?.find(
    ({ name }) => name.value === 'orgaCapa'
  )?.value;
  if (orgaCapa?.kind !== Kind.LIST) {
    return undefined;
  }
  return orgaCapa.values.map((value) =>
    value.kind === Kind.ENUM ? value.value : value.kind
  );
};

describe('guarded User fields capabilities', () => {
  const userType = createSchema().getType('User');

  it.each(['disabled', 'last_login', 'status', 'invitation_date'])(
    'should equal the orgaCapa of User.%s when the schema is built',
    (fieldName) => {
      // Given
      if (!userType || !('getFields' in userType)) {
        throw new Error('User must be a type with fields in the schema');
      }

      // When
      const orgaCapa = orgaCapaOf(userType, fieldName);

      // Then
      expect(orgaCapa).toEqual(MANAGE_ORGANIZATION_USERS_CAPABILITIES);
    }
  );
});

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
