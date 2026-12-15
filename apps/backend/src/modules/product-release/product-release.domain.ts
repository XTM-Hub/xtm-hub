import { db } from '../../../knexfile';
import { ProductReleaseStatus } from '../../__generated__/resolvers-types';
import ProductRelease, {
  ProductReleaseId,
} from '../../model/kanel/public/ProductRelease';
import ProductReleaseSection from '../../model/kanel/public/ProductReleaseSection';

export type ProductReleaseModel = ProductRelease & {
  __typename?: 'ProductRelease';
};

export const ProductReleaseDomain = {
  loadDraftProductRelease: (): Promise<ProductReleaseModel | undefined> =>
    db<ProductRelease>('ProductRelease')
      .where({ status: ProductReleaseStatus.Draft })
      .first(),

  loadSectionsByReleaseId: (
    productReleaseId: ProductReleaseId
  ): Promise<ProductReleaseSection[]> =>
    db<ProductReleaseSection>('ProductReleaseSection').where({
      product_release_id: productReleaseId,
    }),
};
