import { db } from '../../../knexfile';
import {
  FiligranProduct,
  ProductReleaseStatus,
  Timeline,
} from '../../__generated__/resolvers-types';
import Epic, { EpicId } from '../../model/kanel/public/Epic';
import ProductRelease, {
  ProductReleaseId,
} from '../../model/kanel/public/ProductRelease';
import ProductReleaseSection, {
  ProductReleaseSectionId,
} from '../../model/kanel/public/ProductReleaseSection';
import ProductReleaseSectionEpic from '../../model/kanel/public/ProductReleaseSectionEpic';
import { ProductReleaseProducts } from './product-release.const';

export type ProductReleaseModel = ProductRelease & {
  __typename?: 'ProductRelease';
};

export type ProductReleaseSectionModel = ProductReleaseSection & {
  __typename?: 'ProductReleaseSection';
};

type ProductReleaseSectionForUpdate = Pick<
  ProductReleaseSection,
  'id' | 'product' | 'shared_at'
> &
  Pick<ProductRelease, 'status'>;

export const SingleDraftIndexName = 'product_release_single_draft';

const selectableEpicsOf = (product: FiligranProduct) =>
  db<Epic>('Epic')
    .where('Epic.active', true)
    .whereNot('Epic.timeline', Timeline.Finished)
    .whereRaw('"Epic"."products"::text[] @> ARRAY[?]::text[]', [product]);

export const ProductReleaseDomain = {
  loadDraftProductRelease: (): Promise<ProductReleaseModel | undefined> =>
    db<ProductRelease>('ProductRelease')
      .where({ status: ProductReleaseStatus.Draft })
      .first(),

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

  insertDraftProductRelease: async (): Promise<ProductReleaseModel> => {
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

  lockSectionForUpdate: (
    id: ProductReleaseSectionId
  ): Promise<ProductReleaseSectionForUpdate | undefined> =>
    db<ProductReleaseSection>('ProductReleaseSection')
      .join(
        'ProductRelease',
        'ProductRelease.id',
        'ProductReleaseSection.product_release_id'
      )
      .where('ProductReleaseSection.id', id)
      .select(
        'ProductReleaseSection.id',
        'ProductReleaseSection.product',
        'ProductReleaseSection.shared_at',
        'ProductRelease.status'
      )
      .forNoKeyUpdate()
      .first(),

  updateSectionDescription: async (
    id: ProductReleaseSectionId,
    description: string
  ): Promise<ProductReleaseSectionModel> => {
    const [section] = await db<ProductReleaseSection>('ProductReleaseSection')
      .where({ id })
      .update({ description })
      .returning('*');
    if (!section) {
      throw new Error('ProductReleaseSection update returned no row');
    }
    return section;
  },

  replaceSectionEpics: async (
    id: ProductReleaseSectionId,
    epicIds: readonly EpicId[]
  ): Promise<void> => {
    await db<ProductReleaseSectionEpic>('ProductReleaseSection_Epic')
      .where({ product_release_section_id: id })
      .delete();
    if (epicIds.length > 0) {
      await db<ProductReleaseSectionEpic>('ProductReleaseSection_Epic').insert(
        epicIds.map((epicId) => ({
          product_release_section_id: id,
          epic_id: epicId,
        }))
      );
    }
  },

  loadSelectableEpics: (product: FiligranProduct): Promise<Epic[]> =>
    selectableEpicsOf(product).select('Epic.*').orderBy('Epic.title'),

  countSelectableEpics: async (
    section: Pick<ProductReleaseSection, 'id' | 'product'>,
    epicIds: readonly EpicId[]
  ): Promise<number> => {
    const row = await db<Epic>('Epic')
      .whereIn('Epic.id', epicIds)
      .where((accepted) =>
        accepted
          .whereIn(
            'Epic.id',
            selectableEpicsOf(section.product).select('Epic.id')
          )
          .orWhereIn(
            'Epic.id',
            db<ProductReleaseSectionEpic>('ProductReleaseSection_Epic')
              .where('product_release_section_id', section.id)
              .select('epic_id')
          )
      )
      .count<{ count: string }>({ count: '*' })
      .first();
    return Number(row?.count ?? 0);
  },

  loadSectionEpics: (id: ProductReleaseSectionId): Promise<Epic[]> =>
    db<Epic>('Epic')
      .join(
        'ProductReleaseSection_Epic',
        'ProductReleaseSection_Epic.epic_id',
        'Epic.id'
      )
      .where('ProductReleaseSection_Epic.product_release_section_id', id)
      .select('Epic.*')
      .orderBy('Epic.title'),
};
