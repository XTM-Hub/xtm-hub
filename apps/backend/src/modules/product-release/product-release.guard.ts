import { ServiceRestriction } from '../../__generated__/resolvers-types';
import { XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID } from '../../portal.const';
import { serviceGuard } from '../../security/guarded/guards/service.guard';

export const releasesGuard = <Args>(
  capabilities: readonly [ServiceRestriction, ...ServiceRestriction[]]
) =>
  serviceGuard<Args>({
    serviceInstance: () => XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID,
    capabilities,
  });
