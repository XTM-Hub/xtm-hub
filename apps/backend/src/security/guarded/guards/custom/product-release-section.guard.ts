import { ServiceInstanceId } from '../../../../model/kanel/public/ServiceInstance';
import {
  ProductReleaseManageCapability,
  ProductReleaseProduct,
} from '../../../../modules/product-release/product-release.const';
import { NotFoundErrorCode } from '../../../../utils/error/error.code';
import { deny, forCaller, TargetedGuard } from '../../guard.types';
import { AsyncSource, Source } from '../../sources';
import { serviceGuard } from '../service.guard';

export const productReleaseSectionWriterGuard = <Args>({
  serviceInstance,
  product,
}: {
  serviceInstance: Source<Args, ServiceInstanceId>;
  product: AsyncSource<Args, ProductReleaseProduct | undefined>;
}): TargetedGuard<Args> =>
  forCaller<'user', Args>('user', async (user, args) => {
    const sectionProduct = await product(user, args);
    if (!sectionProduct) {
      return deny(NotFoundErrorCode.NotFound);
    }
    return serviceGuard<Args>({
      serviceInstance,
      capabilities: [ProductReleaseManageCapability[sectionProduct]],
    }).check(user, args);
  });
