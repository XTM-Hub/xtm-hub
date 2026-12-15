import {
  ProductReleaseManageCapability,
  ProductReleaseProduct,
} from '../../../../modules/product-release/product-release.const';
import { XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID } from '../../../../portal.const';
import { NotFoundErrorCode } from '../../../../utils/error/error.code';
import { deny, forCaller, TargetedGuard } from '../../guard.types';
import { AsyncSource } from '../../sources';
import { serviceGuard } from '../service.guard';

export const productReleaseSectionWriterGuard = <Args>({
  product,
}: {
  product: AsyncSource<Args, ProductReleaseProduct | undefined>;
}): TargetedGuard<Args> =>
  forCaller<'user', Args>('user', async (user, args) => {
    const sectionProduct = await product(user, args);
    if (!sectionProduct) {
      return deny(NotFoundErrorCode.NotFound);
    }
    return serviceGuard<Args>({
      serviceInstance: () => XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID,
      capabilities: [ProductReleaseManageCapability[sectionProduct]],
    }).check(user, args);
  });
