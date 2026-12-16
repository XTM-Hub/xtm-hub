import {
  ProductReleaseManageCapability,
  ProductReleaseProduct,
} from '../../../../modules/product-release/product-release.const';
import { releasesGuard } from '../../../../modules/product-release/product-release.guard';
import { NotFoundErrorCode } from '../../../../utils/error/error.code';
import { deny, forCaller, TargetedGuard } from '../../guard.types';
import { AsyncSource } from '../../sources';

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
    return releasesGuard<Args>([
      ProductReleaseManageCapability[sectionProduct],
    ]).check(user, args);
  });
