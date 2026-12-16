import {
  db,
  paginate,
  PRODUCT_RELEASE_PUBLICATION_ORDERING,
} from '../../../knexfile';
import {
  FiligranProduct,
  ProductReleaseStatus,
} from '../../__generated__/resolvers-types';
import { withTransaction } from '../../context/database.context';
import { EpicId } from '../../model/kanel/public/Epic';
import ProductRelease, {
  ProductReleaseId,
} from '../../model/kanel/public/ProductRelease';
import ProductReleaseSection, {
  ProductReleaseSectionId,
} from '../../model/kanel/public/ProductReleaseSection';
import ProductReleaseSectionEpic from '../../model/kanel/public/ProductReleaseSectionEpic';
import { ProductReleaseProducts } from './product-release.const';

export interface PublishedProductReleasesArgs {
  first: number;
  after?: string | null;
  searchTerm?: string | null;
}

export const SingleDraftIndexName = 'product_release_single_draft';

export const ProductReleaseDomain = {
  loadDraftProductRelease: (): Promise<ProductRelease | undefined> =>
    db<ProductRelease>('ProductRelease')
      .where({ status: ProductReleaseStatus.Draft })
      .first(),

  loadPublishedProductReleases: <Page>({
    first,
    after,
    searchTerm,
  }: PublishedProductReleasesArgs): Promise<Page> =>
    paginate<ProductRelease, Page>(
      'ProductRelease',
      {
        first,
        after,
        searchTerm,
        orderBy: PRODUCT_RELEASE_PUBLICATION_ORDERING,
        orderMode: 'desc',
      },
      undefined,
      db<ProductRelease>('ProductRelease').where(
        'ProductRelease.status',
        ProductReleaseStatus.Published
      )
    ),

  loadSectionsByReleaseId: (
    productReleaseId: ProductReleaseId
  ): Promise<ProductReleaseSection[]> =>
    db<ProductReleaseSection>('ProductReleaseSection')
      .where({ product_release_id: productReleaseId })
      .orderByRaw('array_position(?::text[], "product"::text)', [
        [...ProductReleaseProducts],
      ]),

  loadSectionById: (
    id: ProductReleaseSectionId
  ): Promise<ProductReleaseSection | undefined> =>
    db<ProductReleaseSection>('ProductReleaseSection').where({ id }).first(),

  insertDraftProductRelease: async (): Promise<ProductRelease> => {
    const [productRelease] = await db<ProductRelease>('ProductRelease')
      .insert({ status: ProductReleaseStatus.Draft })
      .returning('*');
    if (!productRelease) {
      throw new Error('ProductRelease insert returned no row');
    }
    return productRelease;
  },

  insertSections: async (
    productReleaseId: ProductReleaseId,
    products: readonly FiligranProduct[]
  ): Promise<void> => {
    await db<ProductReleaseSection>('ProductReleaseSection').insert(
      products.map((product) => ({
        product_release_id: productReleaseId,
        product,
      }))
    );
  },

  updateEditableSectionDescription: async (
    id: ProductReleaseSectionId,
    description: string
  ): Promise<ProductReleaseSection | undefined> => {
    const [section] = await db<ProductReleaseSection>('ProductReleaseSection')
      .where({ id, shared_at: null })
      .whereIn(
        'product_release_id',
        db<ProductRelease>('ProductRelease')
          .where({ status: ProductReleaseStatus.Draft })
          .select('id')
      )
      .update({ description })
      .returning('*');
    return section;
  },

  replaceSectionEpics: (
    id: ProductReleaseSectionId,
    epicIds: readonly EpicId[]
  ): Promise<void> =>
    withTransaction(async () => {
      await db<ProductReleaseSectionEpic>('ProductReleaseSection_Epic')
        .where({ product_release_section_id: id })
        .whereNotIn('epic_id', epicIds)
        .delete();
      if (epicIds.length > 0) {
        await db<ProductReleaseSectionEpic>('ProductReleaseSection_Epic')
          .insert(
            epicIds.map((epicId) => ({
              product_release_section_id: id,
              epic_id: epicId,
            }))
          )
          .onConflict(['product_release_section_id', 'epic_id'])
          .ignore();
      }
    }),
};
