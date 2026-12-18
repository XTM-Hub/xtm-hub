import { Knex } from 'knex';
import { db } from '../../../knexfile';
import {
  FiligranProduct,
  ProductReleaseStatus,
} from '../../__generated__/resolvers-types';
import { withTransaction } from '../../context/database.context';
import { DocumentId } from '../../model/kanel/public/Document';
import { EpicId } from '../../model/kanel/public/Epic';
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

export const SingleDraftIndexName = 'product_release_single_draft';

const OWNER_COLUMN_OF_IMAGE_LINK = {
  ProductReleaseSection_Document: 'product_release_section_id',
  ProductRelease_Document: 'product_release_id',
} as const;

const loadLinkedDocumentIdsExcept = (
  linkTable: keyof typeof OWNER_COLUMN_OF_IMAGE_LINK,
  ownerId: ProductReleaseSectionId | ProductReleaseId,
  keptDocumentIds: DocumentId[]
): Knex.QueryBuilder =>
  db(linkTable)
    .select('document_id')
    .where(OWNER_COLUMN_OF_IMAGE_LINK[linkTable], ownerId)
    .whereNotIn('document_id', keptDocumentIds);

export const ProductReleaseDomain = {
  loadDraftProductRelease: (): Promise<ProductReleaseModel | undefined> =>
    db<ProductRelease>('ProductRelease')
      .where({ status: ProductReleaseStatus.Draft })
      .first(),

  loadProductReleaseById: (
    productReleaseId: ProductReleaseId
  ): Promise<ProductRelease | undefined> =>
    db<ProductRelease>('ProductRelease')
      .where({ id: productReleaseId })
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

  updateEditableSectionDescription: async (
    id: ProductReleaseSectionId,
    description: string
  ): Promise<ProductReleaseSectionModel | undefined> => {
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

  loadStatusOfReleaseOfImage: async (
    documentId: DocumentId
  ): Promise<ProductReleaseStatus | undefined> => {
    const release = await db<ProductRelease>('ProductRelease')
      .select('ProductRelease.status')
      .whereIn('ProductRelease.id', (releaseIds) =>
        releaseIds
          .select('ProductRelease_Document.product_release_id')
          .from('ProductRelease_Document')
          .where('ProductRelease_Document.document_id', documentId)
          .union((sectionReleaseIds) =>
            sectionReleaseIds
              .select('ProductReleaseSection.product_release_id')
              .from('ProductReleaseSection')
              .join(
                'ProductReleaseSection_Document',
                'ProductReleaseSection_Document.product_release_section_id',
                'ProductReleaseSection.id'
              )
              .where('ProductReleaseSection_Document.document_id', documentId)
          )
      )
      .first();
    return release?.status;
  },

  loadSectionDocumentIdsExcept: (
    sectionId: ProductReleaseSectionId,
    keptDocumentIds: DocumentId[]
  ): Knex.QueryBuilder =>
    loadLinkedDocumentIdsExcept(
      'ProductReleaseSection_Document',
      sectionId,
      keptDocumentIds
    ),

  loadReleaseDocumentIdsExcept: (
    productReleaseId: ProductReleaseId,
    keptDocumentIds: DocumentId[]
  ): Knex.QueryBuilder =>
    loadLinkedDocumentIdsExcept(
      'ProductRelease_Document',
      productReleaseId,
      keptDocumentIds
    ),
};
