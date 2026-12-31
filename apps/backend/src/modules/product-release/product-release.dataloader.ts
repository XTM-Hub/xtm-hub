import DataLoader from 'dataloader';
import { ProductReleaseId } from '../../model/kanel/public/ProductRelease';
import { ProductReleaseSectionId } from '../../model/kanel/public/ProductReleaseSection';
import type { ProductReleaseSectionModel } from './product-release.app';
import { ProductReleaseDomain } from './product-release.domain';

export interface ProductReleaseDataLoaders {
  sectionsByProductReleaseIdLoader: DataLoader<
    ProductReleaseId,
    ProductReleaseSectionModel[]
  >;
  latestVersionBySectionIdLoader: DataLoader<
    ProductReleaseSectionId,
    string | null
  >;
}

export const ProductReleaseDataLoader = {
  batchLoadSectionsByProductReleaseId: async (
    ids: readonly ProductReleaseId[]
  ): Promise<ProductReleaseSectionModel[][]> => {
    const rows = await ProductReleaseDomain.loadSectionsByReleaseIds(ids);

    const map = new Map<ProductReleaseId, ProductReleaseSectionModel[]>();
    for (const row of rows) {
      const existing = map.get(row.product_release_id) ?? [];
      existing.push(row);
      map.set(row.product_release_id, existing);
    }
    return ids.map((id) => map.get(id) ?? []);
  },

  batchLoadLatestVersionBySectionId: async (
    ids: readonly ProductReleaseSectionId[]
  ): Promise<(string | null)[]> => {
    const rows = await ProductReleaseDomain.loadLatestVersionsBySectionIds(ids);
    const versions = new Map(
      rows.map(({ section_id, version }) => [section_id, version])
    );
    return ids.map((id) => versions.get(id) ?? null);
  },

  create: (): ProductReleaseDataLoaders => ({
    sectionsByProductReleaseIdLoader: new DataLoader(
      ProductReleaseDataLoader.batchLoadSectionsByProductReleaseId
    ),
    latestVersionBySectionIdLoader: new DataLoader(
      ProductReleaseDataLoader.batchLoadLatestVersionBySectionId
    ),
  }),
};
