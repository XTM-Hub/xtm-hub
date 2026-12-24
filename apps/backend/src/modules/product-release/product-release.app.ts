import { randomUUID } from 'crypto';
import { Knex } from 'knex';
import { pipeline, Transform } from 'stream';
import { decodeOffsetCursor, encodeOffsetCursor } from '../../../knexfile';
import {
  FiligranProduct,
  ProductReleaseConnection,
  ProductReleaseStatus,
  QueryProductReleasesArgs,
  ServiceRestriction,
} from '../../__generated__/resolvers-types';
import { withTransaction } from '../../context/database.context';
import { requestContext } from '../../context/request.context';
import { DocumentId } from '../../model/kanel/public/Document';
import { EpicId } from '../../model/kanel/public/Epic';
import ProductRelease, {
  ProductReleaseId,
} from '../../model/kanel/public/ProductRelease';
import ProductReleaseSection, {
  ProductReleaseSectionId,
} from '../../model/kanel/public/ProductReleaseSection';
import { XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID } from '../../portal.const';
import { PgBossProducer } from '../../thirdparty/pgboss/producer';
import {
  TEAMS_NOTIFICATION_QUEUES,
  type TeamsNotificationJobData,
} from '../../thirdparty/pgboss/teams-notification.jobs';
import { logApp } from '../../utils/app-logger.util';
import { isUniqueConstraintViolation } from '../../utils/error/error-guard.util';
import {
  AlreadyExistsErrorCode,
  BadRequestErrorCode,
  NotFoundErrorCode,
  UnknownErrorCode,
} from '../../utils/error/error.code';
import { isUuid } from '../../utils/uuid.util';
import { DocumentHelper } from '../document/document.helper';
import {
  DocumentUploadsHelper,
  Upload,
} from '../document/document.uploads.helper';
import { DocumentDomain } from '../document/domain/document.domain';
import { ManageProductVersionApp } from '../manage-product-version/manage-product-version.app';
import { ManageProductVersionDomain } from '../manage-product-version/manage-product-version.domain';
import { NewsFeedApp } from '../news-feed/news-feed.app';
import { UserServiceDomain } from '../user-service/user-service.domain';
import { EpicApp } from '../xtm-platform-roadmap/epic.app';
import {
  PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE,
  ProductReleaseDescriptionMaxLength,
  ProductReleaseFirstShareBaselineVersion,
  ProductReleaseImageExtensions,
  ProductReleaseImageMaxBytes,
  ProductReleaseProduct,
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
  buildProductReleaseLink,
  buildProductReleasePublishedPayload,
  buildTeamsChannelUrl,
  decodeProductReleaseId,
  extractProductReleaseImageIds,
  hasDescriptionContent,
  productReleaseImageUrl,
  sanitizeSectionDescription,
  toAbsoluteImageSources,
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

const loadVersionsToAttach = async (
  section: ProductReleaseSection,
  product: ProductReleaseProduct,
  sharedAt: Date
) => {
  const previousSharedAt =
    await ProductReleaseDomain.loadPreviousSharedAt(section);
  if (previousSharedAt) {
    return ManageProductVersionDomain.loadProductVersionsCreatedBetween(
      product,
      { after: previousSharedAt, until: sharedAt }
    );
  }
  const baselineVersion = ProductReleaseFirstShareBaselineVersion[product];
  if (baselineVersion === null) {
    throw new Error(UnknownErrorCode.ProductReleaseFirstShareBaselineMissing);
  }
  return ManageProductVersionApp.loadProductVersionsAfterVersion(product, {
    afterVersion: baselineVersion,
    until: sharedAt,
  });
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

const limitUploadSize = (upload: Upload, maxBytes: number): Upload => {
  const createReadStream = () => {
    let received = 0;
    const limiter = new Transform({
      transform(chunk: Buffer, _encoding, callback) {
        received += chunk.length;
        callback(
          received > maxBytes
            ? new Error(BadRequestErrorCode.InvalidImageFile)
            : null,
          chunk
        );
      },
    });
    return pipeline(upload.file.createReadStream(), limiter, () => undefined);
  };
  return { ...upload, file: { ...upload.file, createReadStream } };
};

const withGeneratedFileName = (upload: Upload): Upload => ({
  ...upload,
  file: {
    ...upload.file,
    filename: `${randomUUID()}.${ProductReleaseImageExtensions[upload.file.mimetype]}`,
  },
});

const loadSectionRefusalCode = async (id: ProductReleaseSectionId) =>
  (await ProductReleaseDomain.loadSectionById(id))
    ? BadRequestErrorCode.ProductReleaseSectionShared
    : NotFoundErrorCode.NotFound;

const uploadImage = async (
  upload: Upload,
  insertLink: (documentId: DocumentId) => Promise<boolean>,
  isOwnerOpen: () => Promise<boolean>,
  loadRefusalCode: () => Promise<string>
): Promise<string> => {
  await DocumentUploadsHelper.assertPictureUploads(upload);
  if (!Object.hasOwn(ProductReleaseImageExtensions, upload.file.mimetype)) {
    throw new Error(BadRequestErrorCode.InvalidImageFile);
  }
  const storedUpload = withGeneratedFileName(
    limitUploadSize(upload, ProductReleaseImageMaxBytes)
  );
  const minioName = await DocumentHelper.storeUploadedFile(
    storedUpload,
    XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID
  );
  let documentId: DocumentId;
  try {
    documentId = await withTransaction(async () => {
      const document = await DocumentHelper.createUploadedDocument(
        storedUpload,
        XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID,
        minioName,
        PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE
      );
      if (!(await insertLink(document.id))) {
        throw new Error(await loadRefusalCode());
      }
      return document.id;
    });
  } catch (error) {
    await DocumentHelper.deleteObsoleteFiles([minioName]);
    throw error;
  }
  if (!(await isOwnerOpen())) {
    await DocumentDomain.deleteDocuments([documentId]);
    await DocumentHelper.deleteObsoleteFiles([minioName]);
    throw new Error(await loadRefusalCode());
  }
  return productReleaseImageUrl(documentId);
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

const deleteRemovedSectionImages = async (id: ProductReleaseSectionId) => {
  try {
    await ProductReleaseApp.deleteSectionImagesMissingFromDescription(id);
  } catch (error) {
    logApp.error('Unable to delete the images removed from a section', {
      error,
      sectionId: id,
    });
  }
};

const MIN_PRODUCT_RELEASES_PAGE_SIZE = 1;
const MAX_PRODUCT_RELEASES_PAGE_SIZE = 20;

const NEWER_RELEASES_AROUND_SHARED_RELEASE = 5;

interface PublishedProductReleasesBounds {
  start: number;
  first: number;
  searchTerm?: string | null;
}

const loadSharedReleasePosition = async (
  releaseId: string
): Promise<number> => {
  const productReleaseId = decodeProductReleaseId(releaseId);
  if (!productReleaseId) {
    return 0;
  }
  return (
    (await ProductReleaseDomain.loadPublishedProductReleasePosition(
      productReleaseId
    )) ?? 0
  );
};

const loadPublishedProductReleasesBounds = async ({
  pageSize,
  after,
  before,
  searchTerm,
  releaseId,
}: {
  pageSize: number;
  after?: string | null;
  before?: string | null;
  searchTerm?: string | null;
  releaseId?: string | null;
}): Promise<PublishedProductReleasesBounds> => {
  if (releaseId) {
    const position = await loadSharedReleasePosition(releaseId);
    return {
      start: Math.max(
        0,
        position - Math.min(NEWER_RELEASES_AROUND_SHARED_RELEASE, pageSize - 1)
      ),
      first: pageSize,
    };
  }
  if (before) {
    const end = Math.max(0, decodeOffsetCursor(before) - 1);
    const start = Math.max(0, end - pageSize);
    return { start, first: end - start, searchTerm };
  }
  return { start: decodeOffsetCursor(after), first: pageSize, searchTerm };
};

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

  loadPublishedProductReleases: async ({
    first,
    after,
    before,
    searchTerm,
    releaseId,
  }: QueryProductReleasesArgs): Promise<ProductReleaseModelConnection> => {
    const pageSize = Math.min(
      Math.max(first, MIN_PRODUCT_RELEASES_PAGE_SIZE),
      MAX_PRODUCT_RELEASES_PAGE_SIZE
    );
    const bounds = await loadPublishedProductReleasesBounds({
      pageSize,
      after,
      before,
      searchTerm,
      releaseId,
    });
    const connection =
      await ProductReleaseDomain.loadPublishedProductReleases<ProductReleaseModelConnection>(
        {
          first: bounds.first,
          after: encodeOffsetCursor(bounds.start),
          searchTerm: bounds.searchTerm,
        }
      );
    return {
      ...connection,
      pageInfo: { ...connection.pageInfo, hasPreviousPage: bounds.start > 0 },
    };
  },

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
    const updated = await withTransaction(async () => {
      const updated =
        await ProductReleaseDomain.updateEditableSectionDescription(
          id,
          sanitized
        );
      if (!updated) {
        throw new Error(await loadSectionRefusalCode(id));
      }
      const selectedEpicIds = await validateProductReleaseSectionEpicIds(
        updated,
        epicIds
      );
      await ProductReleaseDomain.replaceSectionEpics(id, selectedEpicIds);
      return updated;
    });
    await deleteRemovedSectionImages(id);
    return updated;
  },

  uploadSectionImage: (id: ProductReleaseSectionId, upload: Upload) =>
    uploadImage(
      upload,
      (documentId) =>
        ProductReleaseDomain.insertImageLinkOfEditableSection(id, documentId),
      () => ProductReleaseDomain.checkSectionIsEditable(id),
      () => loadSectionRefusalCode(id)
    ),

  uploadMarketingImage: (id: ProductReleaseId, upload: Upload) =>
    uploadImage(
      upload,
      (documentId) =>
        ProductReleaseDomain.insertImageLinkOfFullySharedDraft(id, documentId),
      () => ProductReleaseDomain.checkReleaseIsFullySharedDraft(id),
      () => loadMarketingRefusalCode(id)
    ),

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
      if (!productRelease.external_published_at) {
        throw new Error(UnknownErrorCode.UnknownError);
      }
      await NewsFeedApp.createProductReleaseNewsFeedItems({
        productReleaseId: id,
        title,
        publishedAt: productRelease.external_published_at,
        productVersions: await ProductReleaseDomain.loadVersionsByReleaseId(id),
      });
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

  shareSection: async (
    id: ProductReleaseSectionId
  ): Promise<ProductReleaseSection> => {
    const user = requestContext.requireUser();
    return withTransaction(async () => {
      const section = await ProductReleaseDomain.loadSectionById(id);
      const product = ProductReleaseProducts.find(
        (releaseProduct) => releaseProduct === section?.product
      );
      if (!section || !product) {
        throw new Error(NotFoundErrorCode.NotFound);
      }
      const productRelease = await ProductReleaseDomain.lockDraftProductRelease(
        section.product_release_id
      );
      if (!productRelease) {
        throw new Error(BadRequestErrorCode.ProductReleaseSectionShared);
      }
      const shared = await ProductReleaseDomain.markEditableSectionShared(id);
      if (!shared?.shared_at) {
        throw new Error(BadRequestErrorCode.ProductReleaseSectionShared);
      }
      if (!hasDescriptionContent(shared.description)) {
        throw new Error(
          BadRequestErrorCode.ProductReleaseSectionDescriptionRequired
        );
      }
      const epics = await EpicApp.loadProductReleaseSectionEpics(id);
      if (epics.length === 0) {
        throw new Error(BadRequestErrorCode.ProductReleaseSectionEpicRequired);
      }
      await EpicApp.finishEpics(epics);

      const versions = await loadVersionsToAttach(
        shared,
        product,
        shared.shared_at
      );
      await ProductReleaseDomain.insertSectionProductVersions(
        id,
        versions.map(({ id: versionId }) => versionId)
      );

      const releaseLink = buildProductReleaseLink(section.product_release_id);
      const [latestVersion] = versions;
      await PgBossProducer.send<
        TeamsNotificationJobData<'product_release_product_shared'>
      >(TEAMS_NOTIFICATION_QUEUES.SEND, {
        event: 'product_release_product_shared',
        payload: {
          product,
          release_title: productRelease.title,
          author_email: user.email,
          ...toAbsoluteImageSources(shared.description),
          latest_version: latestVersion
            ? {
                version: latestVersion.version,
                created_at: latestVersion.created_at.toISOString(),
              }
            : null,
          release_link: releaseLink,
        },
      });

      const sectionsOfRelease =
        await ProductReleaseDomain.loadSectionsByReleaseIds([
          section.product_release_id,
        ]);
      const sharedSectionCount = sectionsOfRelease.filter(
        ({ shared_at }) => shared_at !== null
      ).length;
      if (sharedSectionCount === ProductReleaseProducts.length) {
        const emails =
          await UserServiceDomain.loadUserEmailsByServiceCapabilities(
            XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID,
            [ServiceRestriction.ManageMarketing]
          );
        if (emails.length === 0) {
          logApp.warn(
            '[PRODUCT RELEASE] No marketing manager to notify: the release is ready for marketing',
            { product_release_id: section.product_release_id }
          );
        }
        await PgBossProducer.send<
          TeamsNotificationJobData<'product_release_ready_for_marketing'>
        >(TEAMS_NOTIFICATION_QUEUES.SEND, {
          event: 'product_release_ready_for_marketing',
          payload: {
            release_link: releaseLink,
            emails,
          },
        });
      }
      return shared;
    });
  },

  loadTeamsChannels: (): { product: FiligranProduct; url: string | null }[] =>
    ProductReleaseProducts.map((product) => ({
      product,
      url: buildTeamsChannelUrl(product),
    })),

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
