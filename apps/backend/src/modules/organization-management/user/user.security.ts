import { OrganizationCapability } from '../../../__generated__/resolvers-types';
import { UserLoadUserBy } from '../../../model/user';
import { RoleType } from '../../../security/directive-graphql/directive.model';
import { hasCapability } from '../../../security/directive-graphql/validator/auth.validator';

// Keep in step with the @auth(orgaCapa: [...]) of disabled, last_login, status and invitation_date in user.graphql
// (checked by user.security.test.ts): the same capabilities guard country
export const GUARDED_USER_FIELDS_CAPABILITIES = [
  OrganizationCapability.AdministrateOrganization,
  OrganizationCapability.ManageAccess,
];

// Whether the caller may read the guarded User fields of any user of its selected organization: BYPASS, or one of
// the capabilities on the selected organization. The capabilities must already be loaded on the caller
export const canReadGuardedUserFields = (caller: UserLoadUserBy): boolean =>
  hasCapability(caller, {
    [RoleType.PORTAL]: [],
    [RoleType.ORGA]: GUARDED_USER_FIELDS_CAPABILITIES,
  });
