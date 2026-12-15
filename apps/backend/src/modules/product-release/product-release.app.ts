import { ProductReleaseStatus } from '../../__generated__/resolvers-types';
import { ProductReleaseId } from '../../model/kanel/public/ProductRelease';
import {
  ProductReleaseDomain,
  ProductReleaseModel,
} from './product-release.domain';

export const ProductReleaseApp = {
  loadDraftProductRelease: () => ProductReleaseDomain.loadDraftProductRelease(),

  loadSections: (productReleaseId: ProductReleaseId) =>
    ProductReleaseDomain.loadSectionsByReleaseId(productReleaseId),

  getDate: ({
    status,
    created_at,
    external_published_at,
  }: Pick<
    ProductReleaseModel,
    'status' | 'created_at' | 'external_published_at'
  >) =>
    status === ProductReleaseStatus.Draft ? created_at : external_published_at,
};
