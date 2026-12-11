import { FieldDefinitionNode, Kind } from 'graphql';
import { describe, expect, it } from 'vitest';
import createSchema from '../../../server/graphql-schema';
import { MANAGE_ORGANIZATION_USERS_CAPABILITIES } from './user.security';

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
