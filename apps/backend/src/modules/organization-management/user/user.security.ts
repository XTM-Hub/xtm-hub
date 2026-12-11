import {
  MutationTransferPersonalSpaceArgs,
  OrganizationCapability,
} from '../../../__generated__/resolvers-types';
import { OrganizationId } from '../../../model/kanel/public/Organization';
import { allOf } from '../../../security/guarded/guards/combinators';
import {
  orgGuard,
  selectedOrganization,
} from '../../../security/guarded/guards/organization.guard';
import type { AsyncSource, Source } from '../../../security/guarded/sources';
import { fromRecord } from '../../../security/guarded/sources';
import { UserTransferRequestDomain } from './user-transferRequest/user-transfer-request.domain';

type OrganizationSource<Args> =
  Source<Args, OrganizationId> | AsyncSource<Args, OrganizationId>;

// Administrate or manage the access of the selected organization and, when one is named, of that one too
export const manageOrganizationUsers = <Args>(
  named?: OrganizationSource<Args>
) => {
  const manage = (organization: OrganizationSource<Args>) =>
    orgGuard<Args>({
      organization,
      capabilities: [
        OrganizationCapability.AdministrateOrganization,
        OrganizationCapability.ManageAccess,
      ],
    });
  return named
    ? allOf<Args>(manage(selectedOrganization), manage(named))
    : manage(selectedOrganization);
};

export const recipientOfTransferRequest = fromRecord(
  ({ requestId }: MutationTransferPersonalSpaceArgs) =>
    UserTransferRequestDomain.loadUserTransferById(requestId)
).pick(({ to_user_id }) => to_user_id);
