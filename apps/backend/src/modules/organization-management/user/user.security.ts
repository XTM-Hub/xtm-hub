import DataLoader from 'dataloader';
import {
  MutationTransferPersonalSpaceArgs,
  OrganizationCapability,
} from '../../../__generated__/resolvers-types';
import { OrganizationId } from '../../../model/kanel/public/Organization';
import { UserId } from '../../../model/kanel/public/User';
import { UserLoadUserBy } from '../../../model/user';
import { RoleType } from '../../../security/directive-graphql/directive.model';
import { hasCapability } from '../../../security/directive-graphql/validator/auth.validator';
import { allOf } from '../../../security/guarded/guards/combinators';
import {
  orgGuard,
  selectedOrganization,
} from '../../../security/guarded/guards/organization.guard';
import type { AsyncSource, Source } from '../../../security/guarded/sources';
import { fromRecord } from '../../../security/guarded/sources';
import { AuthHelper } from '../../security-management/capability/auth.helper';
import { UserOrganizationDomain } from './user-organization/user-organization.domain';
import { UserTransferRequestDomain } from './user-transferRequest/user-transfer-request.domain';

type OrganizationSource<Args> =
  Source<Args, OrganizationId> | AsyncSource<Args, OrganizationId>;

const MANAGE_ORGANIZATION_USERS_CAPABILITIES = [
  OrganizationCapability.AdministrateOrganization,
  OrganizationCapability.ManageAccess,
];

// Administrate or manage the access of the selected organization and, when one is named, of that one too
export const manageOrganizationUsers = <Args>(
  named?: OrganizationSource<Args>
) => {
  const manage = (organization: OrganizationSource<Args>) =>
    orgGuard<Args>({
      organization,
      capabilities: MANAGE_ORGANIZATION_USERS_CAPABILITIES,
    });
  return named
    ? allOf<Args>(manage(selectedOrganization), manage(named))
    : manage(selectedOrganization);
};

// Batches the memberships of a list in one query. No cache: a subscription caller outlives a membership
const membershipLoaders = new WeakMap<
  UserLoadUserBy,
  DataLoader<UserId, boolean>
>();

const membershipLoaderOf = (caller: UserLoadUserBy) => {
  let loader = membershipLoaders.get(caller);
  if (!loader) {
    loader = new DataLoader<UserId, boolean>(
      async (userIds) => {
        const members = new Set(
          await UserOrganizationDomain.loadMemberUserIds(
            caller.selected_organization_id,
            userIds
          )
        );
        return userIds.map((userId) => members.has(userId));
      },
      { cache: false }
    );
    membershipLoaders.set(caller, loader);
  }
  return loader;
};

// The capabilities must already be loaded on the caller
export const canReadGuardedUserFields = async (
  caller: UserLoadUserBy,
  userId: UserId
): Promise<boolean> => {
  if (AuthHelper.userHasBypassCapability(caller)) {
    return true;
  }
  const managesUsers = hasCapability(caller, {
    [RoleType.PORTAL]: [],
    [RoleType.ORGA]: MANAGE_ORGANIZATION_USERS_CAPABILITIES,
  });
  return managesUsers && membershipLoaderOf(caller).load(userId);
};

export const recipientOfTransferRequest = fromRecord(
  ({ requestId }: MutationTransferPersonalSpaceArgs) =>
    UserTransferRequestDomain.loadUserTransferById(requestId)
).pick(({ to_user_id }) => to_user_id);
