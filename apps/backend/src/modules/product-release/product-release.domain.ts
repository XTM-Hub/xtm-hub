import { Knex } from 'knex';
import {
  db,
  dbRaw,
  paginate,
  PRODUCT_RELEASE_PUBLICATION_ORDERING,
} from '../../../knexfile';
import {
  FiligranProduct,
  ProductReleaseStatus,
} from '../../__generated__/resolvers-types';
import { withTransaction } from '../../context/database.context';
import { DocumentId } from '../../model/kanel/public/Document';
import { EpicId } from '../../model/kanel/public/Epic';
import ProductRelease, {
  ProductReleaseId,
  ProductReleaseMutator,
} from '../../model/kanel/public/ProductRelease';
import ProductReleaseSection, {
  ProductReleaseSectionId,
} from '../../model/kanel/public/ProductReleaseSection';
import ProductReleaseSectionEpic from '../../model/kanel/public/ProductReleaseSectionEpic';
import ProductReleaseSectionProductVersion from '../../model/kanel/public/ProductReleaseSectionProductVersion';
import { ProductVersionId } from '../../model/kanel/public/ProductVersion';
import { ProductReleaseProducts } from './product-release.const';

export interface PublishedProductReleasesArgs {
  first: number;
  after?: string | null;
  searchTerm?: string | null;
}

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

const buildFullySharedDraftQuery = (id: ProductReleaseId) =>
  db<ProductRelease>('ProductRelease')
    .where({ id, status: ProductReleaseStatus.Draft })
    .whereNotExists(
      db<ProductReleaseSection>('ProductReleaseSection')
        .whereRaw('?? = ??', [
          'ProductReleaseSection.product_release_id',
          'ProductRelease.id',
        ])
        .whereNull('ProductReleaseSection.shared_at')
        .select('ProductReleaseSection.id')
    );

const updateFullySharedDraft = async (
  id: ProductReleaseId,
  changes: ProductReleaseMutator
): Promise<ProductRelease | undefined> => {
  const [productRelease] = await buildFullySharedDraftQuery(id)
    .update(changes)
    .returning('*');
  return productRelease;
};

const buildEditableSectionQuery = (sectionId: ProductReleaseSectionId) =>
  db<ProductReleaseSection>('ProductReleaseSection')
    .where({ id: sectionId, shared_at: null })
    .whereIn(
      'product_release_id',
      db<ProductRelease>('ProductRelease')
        .where({ status: ProductReleaseStatus.Draft })
        .select('id')
    );

const insertImageLinkOfOwner = async (
  linkTable: keyof typeof OWNER_COLUMN_OF_IMAGE_LINK,
  owner: Knex.QueryBuilder,
  documentId: DocumentId
): Promise<boolean> => {
  const links = await db(linkTable)
    .insert(
      dbRaw('(??, ??) ?', [
        OWNER_COLUMN_OF_IMAGE_LINK[linkTable],
        'document_id',
        owner.select('id', dbRaw('?', [documentId])),
      ])
    )
    .returning('document_id');
  return links.length > 0;
};

export interface ProductReleaseMarketing {
  title: string;
  description: string;
}

const updateEditableSection = async (
  id: ProductReleaseSectionId,
  values: Knex.DbRecord<ProductReleaseSection>
): Promise<ProductReleaseSection | undefined> => {
  const [section] = await db<ProductReleaseSection>('ProductReleaseSection')
    .where({ id, shared_at: null })
    .whereIn(
      'product_release_id',
      db<ProductRelease>('ProductRelease')
        .where({ status: ProductReleaseStatus.Draft })
        .select('id')
    )
    .update(values)
    .returning('*');
  return section;
};

export const ProductReleaseDomain = {
  updateMarketingOfFullySharedDraft: (
    id: ProductReleaseId,
    { title, description }: ProductReleaseMarketing
  ): Promise<ProductRelease | undefined> =>
    updateFullySharedDraft(id, { title, description }),

  publishFullySharedDraft: (
    id: ProductReleaseId,
    { title, description }: ProductReleaseMarketing
  ): Promise<ProductRelease | undefined> =>
    updateFullySharedDraft(id, {
      title,
      description,
      status: ProductReleaseStatus.Published,
      external_published_at: new Date(),
    }),

  loadDraftProductRelease: (): Promise<ProductRelease | undefined> =>
    db<ProductRelease>('ProductRelease')
      .where({ status: ProductReleaseStatus.Draft })
      .first(),

  loadProductReleaseById: (
    productReleaseId: ProductReleaseId
  ): Promise<ProductRelease | undefined> =>
    db<ProductRelease>('ProductRelease')
      .where({ id: productReleaseId })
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

  loadPublishedProductReleasePosition: async (
    productReleaseId: ProductReleaseId
  ): Promise<number | undefined> => {
    const release = await db<ProductRelease>('ProductRelease')
      .where({ id: productReleaseId, status: ProductReleaseStatus.Published })
      .select<{ position: number }[]>(
        dbRaw(
          `(SELECT count(*) FROM "ProductRelease" AS "newer"
            WHERE "newer".status = ?
            AND ("newer".external_published_at, "newer".id)
              > ("ProductRelease".external_published_at, "ProductRelease".id)
          )::int AS position`,
          [ProductReleaseStatus.Published]
        )
      )
      .first();
    return release?.position;
  },

  loadSectionsByReleaseIds: (
    productReleaseIds: readonly ProductReleaseId[]
  ): Promise<ProductReleaseSection[]> =>
    db<ProductReleaseSection>('ProductReleaseSection')
      .whereIn('ProductReleaseSection.product_release_id', [
        ...productReleaseIds,
      ])
      .orderByRaw(
        'array_position(?::text[], "ProductReleaseSection"."product"::text)',
        [[...ProductReleaseProducts]]
      ),

  loadLatestVersionsBySectionIds: (
    sectionIds: readonly ProductReleaseSectionId[]
  ): Promise<{ section_id: ProductReleaseSectionId; version: string }[]> =>
    db('ProductReleaseSection_ProductVersion')
      .join(
        'ProductVersion',
        'ProductVersion.id',
        'ProductReleaseSection_ProductVersion.product_version_id'
      )
      .join(
        'ProductReleaseSection',
        'ProductReleaseSection.id',
        'ProductReleaseSection_ProductVersion.section_id'
      )
      .whereIn('ProductReleaseSection_ProductVersion.section_id', [
        ...sectionIds,
      ])
      .whereRaw('"ProductVersion".product = "ProductReleaseSection".product')
      .distinctOn('ProductReleaseSection_ProductVersion.section_id')
      .orderBy([
        { column: 'ProductReleaseSection_ProductVersion.section_id' },
        { column: 'ProductVersion.version_padded', order: 'desc' },
      ])
      .select(
        'ProductReleaseSection_ProductVersion.section_id',
        'ProductVersion.version'
      ),

  loadVersionsByReleaseId: (
    productReleaseId: ProductReleaseId
  ): Promise<{ product: FiligranProduct; version: string }[]> =>
    db('ProductReleaseSection_ProductVersion')
      .join(
        'ProductVersion',
        'ProductVersion.id',
        'ProductReleaseSection_ProductVersion.product_version_id'
      )
      .join(
        'ProductReleaseSection',
        'ProductReleaseSection.id',
        'ProductReleaseSection_ProductVersion.section_id'
      )
      .where('ProductReleaseSection.product_release_id', productReleaseId)
      .whereRaw('"ProductVersion".product = "ProductReleaseSection".product')
      .orderBy('ProductVersion.version_padded', 'desc')
      .select('ProductReleaseSection.product', 'ProductVersion.version'),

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

  updateEditableSectionDescription: (
    id: ProductReleaseSectionId,
    description: string
  ): Promise<ProductReleaseSection | undefined> =>
    updateEditableSection(id, { description }),

  lockDraftProductRelease: (
    id: ProductReleaseId
  ): Promise<ProductRelease | undefined> =>
    db<ProductRelease>('ProductRelease')
      .where({ id, status: ProductReleaseStatus.Draft })
      .forUpdate()
      .first(),

  markEditableSectionShared: (
    id: ProductReleaseSectionId
  ): Promise<ProductReleaseSection | undefined> =>
    updateEditableSection(id, { shared_at: dbRaw('now()') }),

  loadPreviousSharedAt: async (
    section: Pick<ProductReleaseSection, 'id' | 'product'>
  ): Promise<Date | null> => {
    const previous = await db<ProductReleaseSection>('ProductReleaseSection')
      .where({ product: section.product })
      .whereNot({ id: section.id })
      .whereNotNull('shared_at')
      .max<{ shared_at: Date | null }>({ shared_at: 'shared_at' })
      .first();
    return previous?.shared_at ?? null;
  },

  insertSectionProductVersions: async (
    id: ProductReleaseSectionId,
    productVersionIds: readonly ProductVersionId[]
  ): Promise<void> => {
    if (productVersionIds.length === 0) {
      return;
    }
    await db<ProductReleaseSectionProductVersion>(
      'ProductReleaseSection_ProductVersion'
    ).insert(
      productVersionIds.map((productVersionId) => ({
        section_id: id,
        product_version_id: productVersionId,
      }))
    );
  },

  insertImageLinkOfEditableSection: (
    sectionId: ProductReleaseSectionId,
    documentId: DocumentId
  ): Promise<boolean> =>
    insertImageLinkOfOwner(
      'ProductReleaseSection_Document',
      buildEditableSectionQuery(sectionId),
      documentId
    ),

  checkSectionIsEditable: async (
    sectionId: ProductReleaseSectionId
  ): Promise<boolean> =>
    !!(await buildEditableSectionQuery(sectionId).first('id')),

  checkReleaseIsFullySharedDraft: async (
    productReleaseId: ProductReleaseId
  ): Promise<boolean> =>
    !!(await buildFullySharedDraftQuery(productReleaseId).first('id')),

  insertImageLinkOfFullySharedDraft: (
    productReleaseId: ProductReleaseId,
    documentId: DocumentId
  ): Promise<boolean> =>
    insertImageLinkOfOwner(
      'ProductRelease_Document',
      buildFullySharedDraftQuery(productReleaseId),
      documentId
    ),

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
