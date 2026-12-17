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
import { isUniqueConstraintViolation } from '../../utils/error/error-guard.util';
import {
  AlreadyExistsErrorCode,
  BadRequestErrorCode,
  NotFoundErrorCode,
} from '../../utils/error/error.code';
import { assertUuid, isUuid } from '../../utils/uuid.util';
import { DocumentHelper } from '../document/document.helper';
import { DocumentDomain } from '../document/domain/document.domain';
import { EpicApp } from '../xtm-platform-roadmap/epic.app';
import {
  PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE,
  PRODUCT_RELEASE_IMAGE_PATH,
  ProductReleaseProducts,
  ProductReleaseSectionDescriptionMaxLength,
} from './product-release.const';
import {
  ProductReleaseDomain,
  SingleDraftIndexName,
  StoredDocument,
} from './product-release.domain';
import { sanitizeSectionDescription } from './product-release.helper';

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

const IMAGE_URL_PATTERN = new RegExp(
  `${PRODUCT_RELEASE_IMAGE_PATH}/(?<id>[0-9a-fA-F-]{36})`,
  'g'
);

const extractImageIds = (text: string): DocumentId[] =>
  [...text.matchAll(IMAGE_URL_PATTERN)].flatMap(({ groups }) =>
    groups?.id && isUuid(groups.id) ? [assertUuid<DocumentId>(groups.id)] : []
  );

const deleteImagesMissingFromDescription = async (
  loadDescription: () => Promise<string | null | undefined>,
  loadDocumentsExcept: (keptIds: DocumentId[]) => Promise<StoredDocument[]>
) => {
  const obsoleteDocuments = await withTransaction(async () => {
    const description = await loadDescription();
    const documents = await loadDocumentsExcept(
      extractImageIds(description ?? '')
    );
    await DocumentDomain.deleteDocuments(documents.map(({ id }) => id));
    return documents;
  });
  await DocumentHelper.deleteObsoleteFiles(
    obsoleteDocuments.flatMap(({ minio_name }) =>
      minio_name ? [minio_name] : []
    )
  );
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
        ProductReleaseDomain.loadSectionDocumentsExcept(sectionId, keptIds)
    ),

  deleteReleaseImagesMissingFromDescription: (
    productReleaseId: ProductReleaseId
  ) =>
    deleteImagesMissingFromDescription(
      async () =>
        (await ProductReleaseDomain.loadProductReleaseById(productReleaseId))
          ?.description,
      (keptIds) =>
        ProductReleaseDomain.loadReleaseDocumentsExcept(
          productReleaseId,
          keptIds
        )
    ),
};
