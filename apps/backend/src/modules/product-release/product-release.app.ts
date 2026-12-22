import { Knex } from 'knex';
import {
  ProductReleaseConnection,
  ProductReleaseStatus,
  QueryProductReleasesArgs,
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
import { PgBossProducer } from '../../thirdparty/pgboss/producer';
import {
  TEAMS_NOTIFICATION_QUEUES,
  TeamsNotificationJobData,
} from '../../thirdparty/pgboss/teams-notification.jobs';
import { logApp } from '../../utils/app-logger.util';
import { isUniqueConstraintViolation } from '../../utils/error/error-guard.util';
import {
  AlreadyExistsErrorCode,
  BadRequestErrorCode,
  NotFoundErrorCode,
} from '../../utils/error/error.code';
import { isUuid } from '../../utils/uuid.util';
import { DocumentHelper } from '../document/document.helper';
import { DocumentDomain } from '../document/domain/document.domain';
import { EpicApp } from '../xtm-platform-roadmap/epic.app';
import {
  PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE,
  ProductReleaseDescriptionMaxLength,
  ProductReleaseProducts,
  ProductReleaseSectionDescriptionMaxLength,
  ProductReleaseTitleMaxLength,
} from './product-release.const';
import {
  ProductReleaseDomain,
  ProductReleaseMarketing,
  SingleDraftIndexName,
} from './product-release.domain';
import {
  buildProductReleasePublishedPayload,
  extractProductReleaseImageIds,
  sanitizeSectionDescription,
} from './product-release.helper';

const validateProductReleaseSectionEpicIds = async (
  section: Pick<ProductReleaseSection, 'id' | 'product'>,
  epicIds: readonly string[]
): Promise<EpicId[]> => {
  const uniqueIds = [...new Set(epicIds)];
  if (!uniqueIds.every((id): id is EpicId => isUuid(id))) {
    throw new Error(BadRequestErrorCode.InvalidProductReleaseEpic);
  }
  if (uniqueIds.length === 0) {
    return uniqueIds;
  }
  const validCount = await EpicApp.countValidProductReleaseSectionEpics(
    section,
    uniqueIds
  );
  if (validCount !== uniqueIds.length) {
    throw new Error(BadRequestErrorCode.InvalidProductReleaseEpic);
  }
  return uniqueIds;
};

const deleteImagesMissingFromDescription = async (
  loadDescription: () => Promise<string | null | undefined>,
  documentIdsExcept: (keptIds: DocumentId[]) => Knex.QueryBuilder
) => {
  const deletedDocuments = await withTransaction(async () => {
    const description = await loadDescription();
    return DocumentDomain.deleteDocumentsWhereIdIn(
      documentIdsExcept(extractProductReleaseImageIds(description ?? ''))
    );
  });
  await DocumentHelper.deleteObsoleteFiles(
    deletedDocuments.flatMap(({ minio_name }) =>
      minio_name ? [minio_name] : []
    )
  );
};

const validateMarketingLength = ({
  title,
  description,
}: ProductReleaseMarketing) => {
  if (title.length > ProductReleaseTitleMaxLength) {
    throw new Error(BadRequestErrorCode.ProductReleaseTitleTooLong);
  }
  if (description.length > ProductReleaseDescriptionMaxLength) {
    throw new Error(BadRequestErrorCode.ProductReleaseDescriptionTooLong);
  }
};

const loadMarketingRefusalCode = async (id: ProductReleaseId) => {
  const productRelease = await ProductReleaseDomain.loadProductReleaseById(id);
  if (!productRelease) {
    return NotFoundErrorCode.NotFound;
  }
  return productRelease.status === ProductReleaseStatus.Published
    ? BadRequestErrorCode.ProductReleasePublished
    : BadRequestErrorCode.ProductReleaseSectionsNotShared;
};

// S3 deletions cannot be rolled back, so they run once the transaction is committed
const deleteRemovedReleaseImages = async (id: ProductReleaseId) => {
  try {
    await ProductReleaseApp.deleteReleaseImagesMissingFromDescription(id);
  } catch (error) {
    logApp.error('Unable to delete the images removed from a release', {
      error,
      productReleaseId: id,
    });
  }
};

const MIN_PRODUCT_RELEASES_PAGE_SIZE = 1;
const MAX_PRODUCT_RELEASES_PAGE_SIZE = 20;

export type ProductReleaseModel = ProductRelease & {
  __typename?: 'ProductRelease';
};

export type ProductReleaseSectionModel = ProductReleaseSection & {
  __typename?: 'ProductReleaseSection';
};

export type ProductReleaseModelConnection = Omit<
  ProductReleaseConnection,
  'edges'
> & {
  edges: { cursor: string; node: ProductReleaseModel }[];
};

export const ProductReleaseApp = {
  loadDraftProductRelease: (): Promise<ProductReleaseModel | undefined> =>
    ProductReleaseDomain.loadDraftProductRelease(),

  loadPublishedProductReleases: (
    args: QueryProductReleasesArgs
  ): Promise<ProductReleaseModelConnection> =>
    ProductReleaseDomain.loadPublishedProductReleases<ProductReleaseModelConnection>(
      {
        ...args,
        first: Math.min(
          Math.max(args.first, MIN_PRODUCT_RELEASES_PAGE_SIZE),
          MAX_PRODUCT_RELEASES_PAGE_SIZE
        ),
      }
    ),

  createProductRelease: async (): Promise<ProductReleaseModel> => {
    try {
      return await withTransaction(async () => {
        const productRelease =
          await ProductReleaseDomain.insertDraftProductRelease();
        await ProductReleaseDomain.insertSections(
          productRelease.id,
          ProductReleaseProducts
        );
        return productRelease;
      });
    } catch (error) {
      if (isUniqueConstraintViolation(error, SingleDraftIndexName)) {
        throw new Error(
          AlreadyExistsErrorCode.ProductReleaseDraftAlreadyExists,
          {
            cause: error,
          }
        );
      }
      throw error;
    }
  },

  updateSection: async ({
    id,
    description,
    epicIds,
  }: {
    id: ProductReleaseSectionId;
    description: string;
    epicIds: readonly string[];
  }): Promise<ProductReleaseSection> => {
    const sanitized = sanitizeSectionDescription(description);
    if (sanitized.length > ProductReleaseSectionDescriptionMaxLength) {
      throw new Error(
        BadRequestErrorCode.ProductReleaseSectionDescriptionTooLong
      );
    }
    return withTransaction(async () => {
      const updated =
        await ProductReleaseDomain.updateEditableSectionDescription(
          id,
          sanitized
        );
      if (!updated) {
        const section = await ProductReleaseDomain.loadSectionById(id);
        throw new Error(
          section
            ? BadRequestErrorCode.ProductReleaseSectionShared
            : NotFoundErrorCode.NotFound
        );
      }
      const selectedEpicIds = await validateProductReleaseSectionEpicIds(
        updated,
        epicIds
      );
      await ProductReleaseDomain.replaceSectionEpics(id, selectedEpicIds);
      return updated;
    });
  },

  updateMarketing: async ({
    id,
    title,
    description,
  }: ProductReleaseMarketing & {
    id: ProductReleaseId;
  }): Promise<ProductReleaseModel> => {
    validateMarketingLength({ title, description });
    const updated =
      await ProductReleaseDomain.updateMarketingOfFullySharedDraft(id, {
        title,
        description,
      });
    if (!updated) {
      throw new Error(await loadMarketingRefusalCode(id));
    }
    await deleteRemovedReleaseImages(id);
    return updated;
  },

  publishProductRelease: async ({
    id,
    title,
    description,
  }: ProductReleaseMarketing & {
    id: ProductReleaseId;
  }): Promise<ProductReleaseModel> => {
    validateMarketingLength({ title, description });
    if (!title.trim() || !description.trim()) {
      throw new Error(BadRequestErrorCode.ProductReleaseMarketingIncomplete);
    }
    const published = await withTransaction(async () => {
      const productRelease = await ProductReleaseDomain.publishFullySharedDraft(
        id,
        { title, description }
      );
      if (!productRelease) {
        throw new Error(await loadMarketingRefusalCode(id));
      }
      await PgBossProducer.send<
        TeamsNotificationJobData<'product_release_published'>
      >(TEAMS_NOTIFICATION_QUEUES.SEND, {
        event: 'product_release_published',
        payload: buildProductReleasePublishedPayload({
          id,
          title,
          description,
        }),
      });
      return productRelease;
    });
    await deleteRemovedReleaseImages(id);
    return published;
  },

  getDate: ({
    status,
    created_at,
    external_published_at,
  }: Pick<
    ProductReleaseModel,
    'status' | 'created_at' | 'external_published_at'
  >) =>
    status === ProductReleaseStatus.Draft ? created_at : external_published_at,

  loadImage: (documentId: DocumentId) =>
    DocumentDomain.loadDocumentBy({
      id: documentId,
      type: PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE,
    }),

  loadStatusOfReleaseOfImage: (documentId: DocumentId) =>
    ProductReleaseDomain.loadStatusOfReleaseOfImage(documentId),

  deleteSectionImagesMissingFromDescription: (
    sectionId: ProductReleaseSectionId
  ) =>
    deleteImagesMissingFromDescription(
      async () =>
        (await ProductReleaseDomain.loadSectionById(sectionId))?.description,
      (keptIds) =>
        ProductReleaseDomain.loadSectionDocumentIdsExcept(sectionId, keptIds)
    ),

  deleteReleaseImagesMissingFromDescription: (
    productReleaseId: ProductReleaseId
  ) =>
    deleteImagesMissingFromDescription(
      async () =>
        (await ProductReleaseDomain.loadProductReleaseById(productReleaseId))
          ?.description,
      (keptIds) =>
        ProductReleaseDomain.loadReleaseDocumentIdsExcept(
          productReleaseId,
          keptIds
        )
    ),
};
