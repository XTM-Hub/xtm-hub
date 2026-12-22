import {
  CreateDocumentInput,
  DocumentImageType,
  DocumentMetadataKeyCode,
  DocumentMetadata as DocumentMetadataResolverType,
  DocumentSourceType,
  DocumentStatus,
  FiligranProduct,
  MutationUpdateDocumentArgs as MutationUpdateDocumentArgsResolverType,
  PlatformIdentifier,
  QueryDocumentsArgs,
  QueryPublicDocumentsArgs,
} from '../../__generated__/resolvers-types';
import portalConfig from '../../config';
import { withTransaction } from '../../context/database.context';
import { requestContext } from '../../context/request.context';
import Document, {
  DocumentId,
  default as DocumentModel,
} from '../../model/kanel/public/Document';
import { ObjectSolutionCategoryObjectId } from '../../model/kanel/public/ObjectSolutionCategory';
import { ObjectUseCaseObjectId } from '../../model/kanel/public/ObjectUseCase';
import { OrganizationId } from '../../model/kanel/public/Organization';
import ServiceDefinition from '../../model/kanel/public/ServiceDefinition';
import { ServiceInstanceId } from '../../model/kanel/public/ServiceInstance';
import { SolutionCategoryId } from '../../model/kanel/public/SolutionCategory';
import { PgBossProducer } from '../../thirdparty/pgboss/producer';
import {
  TEAMS_NOTIFICATION_QUEUES,
  type TeamsNotificationJobData,
} from '../../thirdparty/pgboss/teams-notification.jobs';
import { logApp } from '../../utils/app-logger.util';
import { ErrorCode, UnknownErrorCode } from '../../utils/error/error.code';
import { ForbiddenAccess } from '../../utils/error/error.util';
import { shareCountRateLimiter } from '../../utils/rate-limit.util';
import { NewsFeedApp } from '../news-feed/news-feed.app';
import { OrganizationDomain } from '../organization-management/organization/organization.domain';
import { UserDomain } from '../organization-management/user/user-domain/user.domain';
import { PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE } from '../product-release/product-release.const';
import { RegistrationApp } from '../registration/registration.app';
import { ServiceDefinitionDomain } from '../service/definition/service-definition.domain';
import { ServiceInstanceDomain } from '../service/instance/service-instance.domain';
import { OPENCTI_INTEGRATION_DOCUMENT_TYPE } from '../shareable-resource/opencti/integration/integration.model';
import { objectSolutionCategoryDomain } from '../solution-category/object-solution-category/object-solution-category.domain';
import { solutionCategoryApp } from '../solution-category/solution-category.app';
import { TelemetryApp } from '../telemetry/telemetry.app';
import { TelemetryHelper } from '../telemetry/telemetry.helper';
import { objectUseCaseDomain } from '../use-case/object-use-case/object-use-case.domain';
import { useCaseApp } from '../use-case/use-case.app';
import {
  ALL_METADATA_KEYS,
  BOOLEAN_METADATA,
  DOCUMENT_TYPE,
  DocumentHelper,
  DocumentTypeMappedByServiceDefinition,
  Document as DocumentWithUseCases,
  ManageableServiceDefinitionIdentifier,
  ServiceDefinitionIdentifiersByPlatformIdentifier,
} from './document.helper';
import { DocumentListOptions } from './document.model';
import {
  assertCanAttributeDocument,
  assertOwnsDocument,
  isUserRestrictedToPublishedDocument,
} from './document.security';
import { DocumentUploadsHelper, Upload } from './document.uploads.helper';
import {
  DocumentChildrenDomain,
  ExternalImageFile,
} from './domain/document.children.domain';
import { DocumentData, DocumentDomain } from './domain/document.domain';
import {
  DocumentMetadataDomain,
  DocumentMetadataKeys,
} from './domain/document.metadata.domain';

type DocumentMetadataValue = string | boolean | null;
type DocumentWithDynamicMetadata = DocumentModel &
  Record<string, DocumentMetadataValue>;

const toObjectUseCaseObjectId = (id: string): ObjectUseCaseObjectId =>
  id as ObjectUseCaseObjectId;
const toObjectSolutionCategoryObjectId = (
  id: string
): ObjectSolutionCategoryObjectId => id as ObjectSolutionCategoryObjectId;

const setDocumentMetadataValue = (
  document: DocumentModel,
  key: string,
  value: DocumentMetadataValue
): void => {
  (document as DocumentWithDynamicMetadata)[key] = value;
};

const toMinioNames = (images: ExternalImageFile[]): string[] =>
  images.flatMap(({ minio_name }) => (minio_name ? [minio_name] : []));

const notifyInValidation = async (
  document: DocumentModel,
  serviceDefinition: ServiceDefinition
) => {
  const author = document.uploader_id
    ? await UserDomain.loadSimpleUserBy({ id: document.uploader_id })
    : undefined;
  const integrationType =
    document.type === OPENCTI_INTEGRATION_DOCUMENT_TYPE
      ? await DocumentMetadataDomain.loadMetadataValueByKey(
          document.id,
          DocumentMetadataKeyCode.IntegrationType
        )
      : null;

  await PgBossProducer.send<TeamsNotificationJobData<'resource_in_validation'>>(
    TEAMS_NOTIFICATION_QUEUES.SEND,
    {
      event: 'resource_in_validation',
      payload: DocumentHelper.buildInValidationPayload({
        document,
        serviceDefinition,
        integrationType: DocumentHelper.toIntegrationType(
          document.type,
          integrationType
        ),
        authorEmail: author?.email ?? null,
      }),
    }
  );
};

// The logo and the images are pictures: refuse them before the first write, the source document is not checked
const assertPicturesAreValid = async (
  logo: Upload | undefined,
  images: Upload[] | undefined
) => {
  await DocumentUploadsHelper.assertPictureUploads(logo);
  await DocumentUploadsHelper.assertPictureUploads(images);
};

const NOT_PUBLISHED_REMINDER_LIMIT_PER_STATUS = 5;

export const DocumentApp = {
  createDocument: async ({
    input,
    metadata,
    serviceInstanceId,
    sourceDocument,
    logo,
    images = [],
  }: {
    input: CreateDocumentInput;
    metadata: DocumentMetadataResolverType[];
    serviceInstanceId: ServiceInstanceId;
    sourceDocument?: Upload;
    logo?: Upload;
    images?: Upload[];
  }) => {
    DocumentHelper.assertCreationStatus(input.status);
    await assertCanAttributeDocument(requestContext.requireUser(), {
      uploaderId: input.uploader_id,
    });

    const serviceDefinition =
      await ServiceDefinitionDomain.loadServiceDefinitionByServiceInstance(
        serviceInstanceId
      );
    if (!serviceDefinition) {
      throw new Error(ErrorCode.ServiceDefinitionNotFound);
    }

    const metaDescription = DocumentHelper.validateMetaDescription({
      serviceDefinitionIdentifier:
        serviceDefinition.identifier as ManageableServiceDefinitionIdentifier,
      summary: input.meta_description,
      name: input.name,
    });

    await assertPicturesAreValid(logo, images);

    const [sourceDocumentFile] = await DocumentUploadsHelper.processUploads(
      sourceDocument,
      serviceInstanceId
    );
    const imagesFiles = await DocumentUploadsHelper.processUploads(
      images,
      serviceInstanceId
    );
    const [logoFile] = await DocumentUploadsHelper.processUploads(
      logo,
      serviceInstanceId
    );

    const documentMetadata: DocumentMetadataResolverType[] =
      DocumentHelper.buildCompleteMetadataFromDocumentFile({
        sourceDocumentFile,
        metadata,
      });

    if (input.entity_types != null) {
      documentMetadata.push({
        key: DocumentMetadataKeyCode.EntityTypes,
        value: JSON.stringify(input.entity_types),
      });
    }
    if (input.license_type != null) {
      documentMetadata.push({
        key: DocumentMetadataKeyCode.LicenseType,
        value: input.license_type,
      });
    }

    DocumentHelper.assertMetadataIsNotMissing(
      serviceDefinition.identifier as ManageableServiceDefinitionIdentifier,
      documentMetadata
    );

    const documentType =
      DocumentHelper.retrieveDocumentTypeFromServiceDefinition(
        serviceDefinition.identifier as ManageableServiceDefinitionIdentifier
      );

    DocumentHelper.assertDocumentFileIsNotMissing({
      hasDocument: !!sourceDocument,
      documentType,
      documentMetadata,
    });

    const isDocumentFileRequired = DocumentHelper.isDocumentFileRequired({
      documentType,
      documentMetadata,
    });

    const {
      entity_types: _entityTypes,
      license_type: _licenseType,
      ...documentColumnInput
    } = input;
    const documentData: DocumentData<Document> = {
      ...documentColumnInput,
      meta_description: metaDescription,
      use_cases: input.use_cases ?? undefined,
      solution_categories: input.solution_categories ?? undefined,
      service_instance_id: serviceInstanceId,
      type: documentType,
      ...(sourceDocumentFile && isDocumentFileRequired
        ? {
            file_name: sourceDocumentFile.fileName,
            minio_name: sourceDocumentFile.minioName,
            mime_type: sourceDocumentFile.mimeType,
          }
        : {}),
    };

    const createdDocument = await withTransaction(async () => {
      const metadataKeys = documentMetadata.map(
        ({ key }) => key
      ) as DocumentMetadataKeys<Document>;
      const document = await DocumentDomain.createDocument(
        documentData,
        metadataKeys
      );

      if (documentMetadata.length) {
        await DocumentMetadataDomain.insertMetadataFromKeyValue(
          document.id,
          documentMetadata
        );

        for (const meta of documentMetadata) {
          setDocumentMetadataValue(document, meta.key, meta.value);
        }
      }

      await DocumentChildrenDomain.createImageDocuments(
        document.id,
        serviceInstanceId,
        imagesFiles,
        DocumentImageType.Image
      );

      if (logoFile) {
        await DocumentChildrenDomain.createImageDocuments(
          document.id,
          serviceInstanceId,
          [logoFile],
          DocumentImageType.Logo
        );
      }

      if (documentData.use_cases?.length) {
        await objectUseCaseDomain.insertObjectUseCase(
          documentData.use_cases.map((id) => ({
            object_id: toObjectUseCaseObjectId(document.id),
            use_case_id: id,
          }))
        );
      }

      if (input.solution_categories?.length) {
        await objectSolutionCategoryDomain.insertObjectSolutionCategory(
          input.solution_categories.map((solutionCategoryId) => ({
            object_id: toObjectSolutionCategoryObjectId(document.id),
            solution_category_id: solutionCategoryId,
          }))
        );
      }

      if (document.status === DocumentStatus.InValidation) {
        await notifyInValidation(document, serviceDefinition);
      }

      return document;
    });

    try {
      const createEvent =
        await TelemetryHelper.buildCreateEvent(createdDocument);
      await TelemetryApp.sendTelemetryEvent(createEvent);
    } catch (error) {
      logApp.error('Unable to send telemetry event for document creation', {
        error,
        documentId: createdDocument.id,
      });
    }

    return createdDocument;
  },

  updateDocument: async ({
    parentDocumentId,
    serviceInstanceId,
    metadata,
    sourceDocument,
    existingImageIds,
    input,
    images,
    logo,
  }: {
    parentDocumentId: DocumentId;
    serviceInstanceId: ServiceInstanceId;
    metadata: DocumentMetadataResolverType[];
    sourceDocument?: Upload;
    existingImageIds: DocumentId[];
    logo?: Upload;
    images?: Upload[];
    input: MutationUpdateDocumentArgsResolverType['input'];
  }) => {
    const user = requestContext.requireUser();

    const serviceDefinition =
      await ServiceDefinitionDomain.loadServiceDefinitionByServiceInstance(
        serviceInstanceId
      );
    if (!serviceDefinition) {
      throw new Error(ErrorCode.ServiceDefinitionNotFound);
    }

    const documentBeforeUpdate = await DocumentDomain.loadDocumentBy({
      id: parentDocumentId,
    });

    if (!documentBeforeUpdate) {
      throw new Error(ErrorCode.DocumentNotFound);
    }

    if (documentBeforeUpdate.service_instance_id !== serviceInstanceId) {
      throw new Error(ErrorCode.DocumentNotFound);
    }

    assertOwnsDocument(user, documentBeforeUpdate);
    await assertCanAttributeDocument(user, {
      uploaderId: input.uploader_id,
      uploaderOrganizationId: input.uploader_organization_id,
    });

    const metaDescription = DocumentHelper.validateUpdatedMetaDescription({
      serviceDefinitionIdentifier:
        serviceDefinition.identifier as ManageableServiceDefinitionIdentifier,
      summary: input.meta_description,
      name: input.name,
      storedDocument: documentBeforeUpdate,
    });

    // Not atomic with the update below: two editors saving at once can skip
    // the rule. Accepted, editors are few and the status shows in the list.
    if (input.status) {
      DocumentHelper.assertStatusTransition(
        documentBeforeUpdate.status,
        input.status
      );
    }

    const documentType =
      DocumentHelper.retrieveDocumentTypeFromServiceDefinition(
        serviceDefinition.identifier as ManageableServiceDefinitionIdentifier
      );
    await assertPicturesAreValid(logo, images);

    const [sourceDocumentFile] = await DocumentUploadsHelper.processUploads(
      sourceDocument,
      serviceInstanceId
    );
    const imagesFiles = await DocumentUploadsHelper.processUploads(
      images,
      serviceInstanceId
    );
    const [logoFile] = await DocumentUploadsHelper.processUploads(
      logo,
      serviceInstanceId
    );

    let documentMetadata = DocumentHelper.buildCompleteMetadataFromDocumentFile(
      {
        sourceDocumentFile,
        metadata,
      }
    );

    if (
      !documentMetadata.some(
        ({ key }) => key === DocumentMetadataKeyCode.FeedUrl
      )
    ) {
      const existingFeedUrl =
        await DocumentMetadataDomain.loadMetadataValueByKey(
          parentDocumentId,
          DocumentMetadataKeyCode.FeedUrl
        );
      if (existingFeedUrl) {
        documentMetadata = [
          ...documentMetadata,
          { key: DocumentMetadataKeyCode.FeedUrl, value: existingFeedUrl },
        ];
      }
    }

    // entity_types is multi-valued: serialize it as a JSON metadata entry so it is
    // persisted in Document_Metadata (and stripped from the Document column update below).
    if (input.entity_types != null) {
      documentMetadata = [
        ...documentMetadata,
        {
          key: DocumentMetadataKeyCode.EntityTypes,
          value: JSON.stringify(input.entity_types),
        },
      ];
    }
    if (input.license_type != null) {
      documentMetadata = [
        ...documentMetadata,
        {
          key: DocumentMetadataKeyCode.LicenseType,
          value: input.license_type,
        },
      ];
    }

    DocumentHelper.assertMetadataIsNotMissing(
      serviceDefinition.identifier as ManageableServiceDefinitionIdentifier,
      documentMetadata
    );

    const updatedDocument = await withTransaction(async () => {
      // Attribution not asked for keeps the stored publisher
      const uploader_organization_id = (input.uploader_organization_id ??
        documentBeforeUpdate.uploader_organization_id) as OrganizationId | null;
      const uploader_id =
        input.uploader_id ?? documentBeforeUpdate.uploader_id ?? user.id;

      const file = DocumentHelper.isDocumentFileRequired({
        documentType,
        documentMetadata,
      })
        ? sourceDocumentFile
        : undefined;

      // entity_types and license_type are persisted as metadata (see above), not as Document columns.
      // meta_description is a column, but only its validated, trimmed value is written, and a
      // missing or blank one keeps the stored value.
      const {
        entity_types: _entityTypes,
        license_type: _licenseType,
        meta_description: _metaDescription,
        ...documentColumnData
      } = input;
      const doc = await DocumentDomain.updateDocument({
        parentDocumentId,
        document: {
          data: {
            ...documentColumnData,
            ...(metaDescription ? { meta_description: metaDescription } : {}),
          },
          file,
          type: documentType,
        },
        uploader_organization_id,
        uploader_id,
      });

      if (!doc) {
        throw new Error(UnknownErrorCode.DocumentUpdateError);
      }

      // If use_cases is null => that mean we want to update the field to empty
      if (input.use_cases !== undefined) {
        await objectUseCaseDomain.deleteObjectUseCaseBy({
          object_id: toObjectUseCaseObjectId(parentDocumentId),
        });

        if (input.use_cases && input.use_cases.length > 0) {
          await objectUseCaseDomain.insertObjectUseCase(
            input.use_cases.map((id) => ({
              object_id: toObjectUseCaseObjectId(parentDocumentId),
              use_case_id: id,
            }))
          );
        }
      }

      if (input.solution_categories?.length) {
        await objectSolutionCategoryDomain.deleteObjectSolutionCategoryBy({
          object_id: toObjectSolutionCategoryObjectId(parentDocumentId),
        });
        await objectSolutionCategoryDomain.insertObjectSolutionCategory(
          input.solution_categories.map((solutionCategoryId) => ({
            object_id: toObjectSolutionCategoryObjectId(parentDocumentId),
            solution_category_id: solutionCategoryId as SolutionCategoryId,
          }))
        );
      }

      if (documentMetadata.length) {
        await DocumentMetadataDomain.deleteMetadata({ id: parentDocumentId });
        await DocumentMetadataDomain.insertMetadataFromKeyValue(
          doc.id,
          documentMetadata
        );

        for (const meta of documentMetadata) {
          setDocumentMetadataValue(
            doc,
            meta.key,
            BOOLEAN_METADATA.includes(meta.key)
              ? meta.value === 'true'
              : meta.value
          );
        }
      }

      // Delete the images that are not in the existingImages array
      const childIds = await DocumentChildrenDomain.loadChildrenIds(
        parentDocumentId,
        existingImageIds
      );
      if (childIds.length > 0) {
        await DocumentDomain.deleteDocuments(childIds);
      }

      await DocumentChildrenDomain.createImageDocuments(
        parentDocumentId,
        serviceInstanceId,
        imagesFiles,
        DocumentImageType.Image
      );

      if (logoFile) {
        await DocumentChildrenDomain.createImageDocuments(
          parentDocumentId,
          serviceInstanceId,
          [logoFile],
          DocumentImageType.Logo
        );
      }

      if (
        documentBeforeUpdate.status !== DocumentStatus.InValidation &&
        doc.status === DocumentStatus.InValidation
      ) {
        await notifyInValidation(doc, serviceDefinition);
      }

      return doc;
    });

    void NewsFeedApp.upsertResourceNewsFeed({
      documentBeforeUpdate,
      updatedDocument,
      serviceDefinitionIdentifier: serviceDefinition.identifier,
    });

    return updatedDocument;
  },

  createDocumentWithChildrenAndMetadata: async <T extends DocumentModel>(
    documentData: DocumentData<T, string>,
    metadataKeys: DocumentMetadataKeys<T> = []
  ): Promise<T> => {
    return await withTransaction(async () => {
      const document = await DocumentDomain.createDocument(
        documentData,
        metadataKeys
      );

      if (documentData.parent_document_id) {
        await DocumentChildrenDomain.insertChildRelationship({
          parentDocumentId: documentData.parent_document_id,
          childDocumentId: document.id,
        });
      }

      if (documentData.use_cases?.length) {
        await useCaseApp.linkUseCasesByNameToObject(
          toObjectUseCaseObjectId(document.id),
          documentData.use_cases
        );
      }

      if (metadataKeys.length) {
        const metadatas = await DocumentMetadataDomain.insertMetadata(
          document.id,
          documentData,
          metadataKeys
        );

        for (const metadata of metadatas) {
          setDocumentMetadataValue(document, metadata.key, metadata.value);
        }
      }

      return document as T;
    });
  },

  /**
   * Replaces the external image of `doc` and returns the storage names of the
   * files it made obsolete. It does not delete them: the caller must do so
   * once its outermost transaction is committed, so a rollback keeps them.
   */
  replaceExternalImage: async <T extends DocumentModel>(
    doc: T,
    externalImageUpload: Upload
  ): Promise<string[]> => {
    const { service_instance_id } = doc;
    if (!service_instance_id) {
      throw new Error(ErrorCode.ServiceInstanceNotFound);
    }

    const [logoFile] = await DocumentUploadsHelper.processUploads(
      externalImageUpload,
      service_instance_id
    );

    const obsoleteMinioNames = await withTransaction(async () => {
      if (!logoFile) {
        const deleted = await DocumentChildrenDomain.deleteExternalImages(
          doc.id
        );
        return toMinioNames(deleted);
      }

      // Keep the id of the existing external image: its URL is public, indexed
      // by search engines and shared in link previews, so it must stay valid.
      const [existingImage] =
        await DocumentChildrenDomain.loadExternalImageFiles(doc.id);
      if (!existingImage) {
        await DocumentChildrenDomain.createImageDocuments(
          doc.id,
          service_instance_id,
          [logoFile],
          DocumentImageType.Logo,
          DocumentSourceType.External
        );
        return [];
      }

      await DocumentChildrenDomain.replaceImageFile(existingImage.id, logoFile);
      const deletedDuplicates =
        await DocumentChildrenDomain.deleteExternalImages(
          doc.id,
          existingImage.id
        );
      // The retained image now references the new file: never delete it, even
      // if the replaced image or a duplicate pointed to the same object.
      return toMinioNames([existingImage, ...deletedDuplicates]).filter(
        (minioName) => minioName !== logoFile.minioName
      );
    });

    return [...new Set(obsoleteMinioNames)];
  },

  upsertDocumentWithExternalImage: async <T extends DocumentModel>(
    type: string,
    input: DocumentData<T, string>,
    externalImageUpload: Upload,
    metadataKeys: DocumentMetadataKeys<T>,
    product: FiligranProduct
  ) => {
    const { doc, obsoleteMinioNames } = await withTransaction(async () => {
      const doc = await upsertDocument<T>(
        {
          ...input,
          type,
        },
        metadataKeys,
        product
      );

      const obsoleteMinioNames = await DocumentApp.replaceExternalImage(
        doc,
        externalImageUpload
      );

      return { doc, obsoleteMinioNames };
    });

    // Only once committed: a rollback keeps the previous files, and readers
    // never see a reference to a deleted file.
    await DocumentHelper.deleteObsoleteFiles(obsoleteMinioNames);

    return doc;
  },

  sendResourceNotPublishedReminder: async (): Promise<void> => {
    if (
      !portalConfig.enabled_teams_notifications.resource_not_published_reminder
    ) {
      logApp.info('Not published resources Teams reminder is disabled.');
      return;
    }

    const notPublished = await DocumentDomain.loadNotPublishedForReminder(
      NOT_PUBLISHED_REMINDER_LIMIT_PER_STATUS
    );
    if (!notPublished.length) {
      return;
    }

    const authorIds = [
      ...new Set(
        notPublished.flatMap(({ document }) =>
          document.uploader_id ? [document.uploader_id] : []
        )
      ),
    ];
    const [authors, integrationTypes] = await Promise.all([
      UserDomain.loadEmailsByIds(authorIds),
      DocumentMetadataDomain.buildIntegrationTypeQuery(
        notPublished.map(({ document }) => document.id)
      ),
    ]);
    const libraries = DocumentHelper.groupNotPublishedByLibrary({
      notPublished,
      authors,
      integrationTypes,
    });

    let failed = 0;
    for (const library of libraries) {
      try {
        await PgBossProducer.send<
          TeamsNotificationJobData<'resource_not_published'>
        >(TEAMS_NOTIFICATION_QUEUES.SEND, {
          event: 'resource_not_published',
          payload: DocumentHelper.buildNotPublishedPayload(library),
        });
      } catch (error) {
        failed += 1;
        logApp.error('Unable to enqueue the not published resources reminder', {
          error,
          serviceDefinitionId: library.serviceDefinition.id,
        });
      }
    }

    logApp.info('Not published resources Teams reminder enqueued', {
      libraries: libraries.length,
      failed,
    });
    if (failed > 0) {
      throw new Error(
        `Not published resources reminder failed for ${failed} of ${libraries.length} libraries`
      );
    }
  },

  deleteDocument: async <T extends DocumentModel>(
    documentId: DocumentId,
    serviceInstanceId: ServiceInstanceId
  ): Promise<T> => {
    const user = requestContext.requireUser();
    const documentFromDb = await DocumentDomain.loadDocumentBy({
      id: documentId,
      service_instance_id: serviceInstanceId,
    });

    if (!documentFromDb) {
      throw new Error('Document not found');
    }
    assertOwnsDocument(user, documentFromDb);

    const childIds = await DocumentChildrenDomain.loadChildrenIds(documentId);
    // Get all minio_name before their deletion
    const childrenDocumentFromDB = (
      await Promise.all(
        childIds.map((id) => DocumentDomain.loadDocumentBy({ id }))
      )
    ).filter(
      (childDocument): childDocument is DocumentModel =>
        childDocument !== undefined
    );
    await withTransaction(async () => {
      await DocumentChildrenDomain.deleteChildrenByParent(documentId);

      await DocumentDomain.deleteDocuments([...childIds, documentId]);

      // Use Cases
      await objectUseCaseDomain.deleteObjectUseCaseBy({
        object_id: toObjectUseCaseObjectId(documentId),
      });
    });
    void NewsFeedApp.deleteResourceNewsFeed({ documentId });
    await DocumentHelper.deleteFileFromMinIO(
      childrenDocumentFromDB,
      documentFromDb
    );
    return documentFromDb as T;
  },

  // `metadataKeysOverride` lets callers (e.g. the CSV export) hydrate a caller-chosen metadata
  // key list instead of the service definition's default one, avoiding unused metadata. `first`
  // is optional in the input type so exports aren't row-capped like the paginated GraphQL API.
  loadDocuments: async (
    input: Partial<QueryDocumentsArgs> &
      DocumentListOptions &
      Pick<QueryDocumentsArgs, 'serviceInstanceId'>,
    metadataKeysOverride?: DocumentMetadataKeyCode[]
  ) => {
    const serviceDefinition =
      await ServiceDefinitionDomain.loadServiceDefinitionByServiceInstance(
        input.serviceInstanceId
      );
    if (!serviceDefinition) {
      throw new Error(ErrorCode.ServiceDefinitionNotFound);
    }

    const { documentType, metadataKeys } =
      getMetadataKeysAndDocumentTypeFromServiceDefinition(serviceDefinition);

    return DocumentDomain.loadParentDocumentsByServiceInstance(
      documentType,
      input,
      metadataKeysOverride ?? metadataKeys
    );
  },

  loadPublicDocumentsByServiceSlug: async (
    serviceInstanceSlug: string
  ): Promise<Document[]> => {
    const serviceDefinition =
      await ServiceDefinitionDomain.loadServiceDefinitionByServiceInstanceSlug(
        serviceInstanceSlug
      );
    if (!serviceDefinition) {
      throw new Error(ErrorCode.ServiceDefinitionNotFound);
    }

    const { documentType, metadataKeys } =
      getMetadataKeysAndDocumentTypeFromServiceDefinition(serviceDefinition);

    return DocumentDomain.loadSeoDocumentsByServiceSlug(
      documentType,
      serviceInstanceSlug,
      metadataKeys
    );
  },

  loadPublicDocumentSlugsByServiceSlug: async (
    serviceInstanceSlug: string
  ): Promise<Pick<Document, 'slug' | 'created_at' | 'updated_at'>[]> => {
    const serviceDefinition =
      await ServiceDefinitionDomain.loadServiceDefinitionByServiceInstanceSlug(
        serviceInstanceSlug
      );
    if (!serviceDefinition) {
      throw new Error(ErrorCode.ServiceDefinitionNotFound);
    }

    const { documentType } =
      getMetadataKeysAndDocumentTypeFromServiceDefinition(serviceDefinition);

    return DocumentDomain.loadSeoDocumentSlugsByServiceSlug(
      documentType,
      serviceInstanceSlug
    );
  },

  loadPublicDocumentBySlug: async (
    serviceInstanceId: ServiceInstanceId,
    slug: string
  ) => {
    const serviceDefinition =
      await ServiceDefinitionDomain.loadServiceDefinitionByServiceInstance(
        serviceInstanceId
      );
    if (!serviceDefinition) {
      throw new Error(ErrorCode.ServiceDefinitionNotFound);
    }

    const { documentType, metadataKeys } =
      getMetadataKeysAndDocumentTypeFromServiceDefinition(serviceDefinition);

    return DocumentHelper.loadSeoDocumentWithCountersBySlug(
      documentType,
      slug,
      metadataKeys
    );
  },

  loadPublicDocuments: async (input: QueryPublicDocumentsArgs) => {
    const serviceDefinition =
      await ServiceDefinitionDomain.loadServiceDefinitionByServiceInstance(
        input.serviceInstanceId
      );
    if (!serviceDefinition) {
      throw new Error(ErrorCode.ServiceDefinitionNotFound);
    }
    const serviceDefinitionIdentifier =
      serviceDefinition.identifier as ManageableServiceDefinitionIdentifier;

    const metadataKeys = DocumentHelper.getMetadataKeysForServiceDefinition(
      serviceDefinitionIdentifier
    );

    const documentType =
      DocumentHelper.retrieveDocumentTypeFromServiceDefinition(
        serviceDefinitionIdentifier
      );

    const { slug, ...opts } = input;

    return DocumentDomain.loadPaginatedSeoDocumentsByServiceSlug(
      documentType,
      slug,
      opts,
      metadataKeys
    );
  },

  loadMostDeployedDocuments: async (
    limit: number,
    platformIdentifiers?: PlatformIdentifier[]
  ) => {
    const allShareableIdentifiers = [
      ...ServiceDefinitionIdentifiersByPlatformIdentifier.values(),
    ].flat();

    const serviceDefinitionIdentifiers = platformIdentifiers?.length
      ? platformIdentifiers.flatMap(
          (p) => ServiceDefinitionIdentifiersByPlatformIdentifier.get(p) ?? []
        )
      : allShareableIdentifiers;

    const documentTypes = serviceDefinitionIdentifiers.map(
      (identifier) => DocumentTypeMappedByServiceDefinition[identifier]
    );

    return DocumentDomain.loadMostDeployedDocuments(
      limit,
      ALL_METADATA_KEYS,
      documentTypes
    );
  },

  loadNewestDocuments: async (
    limit: number,
    platformIdentifiers?: PlatformIdentifier[]
  ) => {
    const NEWEST_DOCUMENTS_MAX_LIMIT = 20;

    // Default to all shareable service definitions so that non-shareable
    // types (e.g. service_picture) are never exposed when no platform
    // filter is provided.
    const allShareableIdentifiers = [
      ...ServiceDefinitionIdentifiersByPlatformIdentifier.values(),
    ].flat();

    const serviceDefinitionIdentifiers = platformIdentifiers?.length
      ? platformIdentifiers.flatMap(
          (p) => ServiceDefinitionIdentifiersByPlatformIdentifier.get(p) ?? []
        )
      : allShareableIdentifiers;

    const documentTypes = serviceDefinitionIdentifiers.map(
      (identifier) => DocumentTypeMappedByServiceDefinition[identifier]
    );

    return DocumentDomain.loadNewestDocuments(
      Math.min(limit, NEWEST_DOCUMENTS_MAX_LIMIT),
      ALL_METADATA_KEYS,
      documentTypes
    );
  },

  loadLastDeployedOverview: async (
    limit: number,
    serviceInstanceId: ServiceInstanceId
  ) => {
    const platform =
      await RegistrationApp.loadRegisteredPlatform(serviceInstanceId);
    if (!platform) {
      throw ForbiddenAccess(ErrorCode.PlatformNotRegistered);
    }
    const deployments = await TelemetryApp.getLastDeployments(
      platform.platform_id,
      platform.tenant_id ?? null,
      limit
    );

    if (deployments.length === 0) {
      return { resources: [] };
    }

    const uniqueResourceIds = [
      ...new Set(deployments.map((deployment) => deployment.resource_id)),
    ];

    const documents = await DocumentDomain.loadDocumentsWithMetadataByIds(
      uniqueResourceIds,
      ALL_METADATA_KEYS
    );
    const documentById = new Map(documents.map((d) => [d.id as string, d]));

    const resources = deployments.flatMap((deployment) => {
      const document = documentById.get(deployment.resource_id);
      if (!document) {
        return [];
      }
      return [
        {
          document,
          deployedAt: deployment.deployed_at,
          deployedById: deployment.user_id,
        },
      ];
    });

    return { resources };
  },

  /**
   * The document, on its own service instance when that instance is visible to the caller. Unpublished only to
   * someone allowed to see them there: a platform admin, or a holder of UPLOAD. An unknown service instance answers
   * like a hidden document, the same as one the caller may not see.
   */
  loadReadableDocument: async (
    documentId: DocumentId,
    serviceInstanceId: ServiceInstanceId
  ) => {
    let publishedOnly: boolean;
    try {
      publishedOnly = await isUserRestrictedToPublishedDocument(
        requestContext.requireUser(),
        serviceInstanceId
      );
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === ErrorCode.ServiceDefinitionNotFound
      ) {
        throw new Error(ErrorCode.DocumentNotFound, { cause: error });
      }
      throw error;
    }
    const document = await DocumentDomain.loadDocumentBy(
      { id: documentId, service_instance_id: serviceInstanceId },
      { accessibleOnly: true, publishedOnly }
    );
    if (!document || document.type === PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE) {
      throw new Error(ErrorCode.DocumentNotFound);
    }
    return document;
  },

  loadDocument: async (
    documentId: DocumentId,
    serviceInstanceId: ServiceInstanceId
  ) => {
    const document = await DocumentApp.loadReadableDocument(
      documentId,
      serviceInstanceId
    );
    const [hydrated] = await DocumentMetadataDomain.hydrateMetadata(
      [document as DocumentWithUseCases],
      ALL_METADATA_KEYS
    );
    return DocumentHelper.updateDocumentWithCounters(
      hydrated as DocumentWithUseCases
    );
  },

  /**
   * Records a share of the document and returns it with its counters. The share counter is public and the mutation
   * needs no session, so an address counts one share per document per hour: later calls return the document without
   * counting. The address comes from the request context, which holds the Express `req.ip` on `/graphql-api` and
   * `/graphql-sse` alike. A document the caller may not see (unpublished, or on a service instance hidden from them)
   * answers like one that does not exist, before anything is counted.
   */
  shareDocument: async (documentId: DocumentId) => {
    const document = await DocumentDomain.loadShareableDocumentById(documentId);
    if (!document || document.type === PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE) {
      throw new Error(ErrorCode.DocumentNotFound);
    }
    const documentWithCounters =
      await DocumentHelper.updateDocumentWithCounters(document);
    const { user, ip } = requestContext.get() ?? {};
    if (!(await shareCountRateLimiter.tryConsumeForIp(ip, documentId))) {
      return documentWithCounters;
    }
    try {
      if (!document.service_instance_id) {
        throw new Error(ErrorCode.ServiceInstanceNotFound);
      }
      const serviceDefinition =
        await ServiceInstanceDomain.loadServiceDefinitionByServiceInstance(
          document.service_instance_id
        );
      if (!serviceDefinition) {
        throw new Error(ErrorCode.ServiceDefinitionNotFound);
      }
      if (
        TelemetryHelper.shouldSendEventForService(serviceDefinition.identifier)
      ) {
        const selectedOrga = user
          ? await OrganizationDomain.loadOrganizationBy({
              id: user.selected_organization_id,
            })
          : undefined;
        const shareEvent = await TelemetryHelper.buildShareEvent(
          selectedOrga,
          user?.id,
          serviceDefinition.identifier,
          document.id,
          document.name ?? ''
        );
        await TelemetryApp.sendTelemetryEvent(shareEvent);
      }
    } catch (error) {
      logApp.error('Unable to send telemetry event', {
        error,
      });
    }
    return documentWithCounters;
  },
};

const upsertDocument = async <T extends DocumentModel>(
  documentData: DocumentData<T, string>,
  metadataKeys: DocumentMetadataKeys<T>,
  product: FiligranProduct
): Promise<T> => {
  return await withTransaction(async () => {
    // Prepare the data to insert
    const document = await DocumentDomain.upsertOnSlug(
      documentData,
      metadataKeys
    );

    const documentWasUpdated = !!document.updated_at;

    // Handle parent document relationship
    if (documentData.parent_document_id) {
      // First, delete existing relationship if it exists (for upsert scenario)
      if (documentWasUpdated) {
        await DocumentChildrenDomain.deleteChild(document.id);
      }

      // Insert new relationship
      await DocumentChildrenDomain.insertChildRelationship({
        parentDocumentId: documentData.parent_document_id,
        childDocumentId: document.id,
      });
    }

    if (documentData.use_cases?.length) {
      if (documentWasUpdated) {
        await objectUseCaseDomain.deleteObjectUseCaseBy({
          object_id: toObjectUseCaseObjectId(document.id),
        });
      }
      await useCaseApp.linkUseCasesByNameToObject(
        toObjectUseCaseObjectId(document.id),
        documentData.use_cases
      );
    }

    if (documentData.solution_categories !== undefined) {
      if (documentWasUpdated) {
        await objectSolutionCategoryDomain.deleteObjectSolutionCategoryBy({
          object_id: toObjectSolutionCategoryObjectId(document.id),
        });
      }
      await solutionCategoryApp.linkSolutionCategoriesByNameToObject({
        objectId: toObjectSolutionCategoryObjectId(document.id),
        names: documentData.solution_categories,
        product,
      });
    }

    if (metadataKeys.length > 0) {
      // If document was updated (not created)
      if (documentWasUpdated) {
        // Delete all existing metadata except 'version'
        await DocumentMetadataDomain.deleteMetadata({
          id: document.id,
          excludedKeys: [DocumentMetadataKeyCode.ProductVersion],
        });
        const existingVersion = await DocumentMetadataDomain.loadProductVersion(
          document.id
        );
        if (existingVersion) {
          setDocumentMetadataValue(
            document,
            DocumentMetadataKeyCode.ProductVersion,
            existingVersion
          );
        }
      }

      // Insert new metadata (excluding version) if documentWasUpdated
      const metadataKeysWithoutProductVersion = metadataKeys.filter(
        (key) =>
          key !== DocumentMetadataKeyCode.ProductVersion || !documentWasUpdated
      );

      const metadatas = await DocumentMetadataDomain.insertMetadata(
        document.id,
        documentData,
        metadataKeysWithoutProductVersion
      );

      for (const metadata of metadatas) {
        setDocumentMetadataValue(document, metadata.key, metadata.value);
      }
    }

    return document as T;
  });
};

const getMetadataKeysAndDocumentTypeFromServiceDefinition = (
  serviceDefinition: ServiceDefinition
): { documentType: DOCUMENT_TYPE; metadataKeys: DocumentMetadataKeyCode[] } => {
  const serviceDefinitionIdentifier =
    serviceDefinition.identifier as ManageableServiceDefinitionIdentifier;

  const metadataKeys = DocumentHelper.getMetadataKeysForServiceDefinition(
    serviceDefinitionIdentifier
  );

  const documentType = DocumentHelper.retrieveDocumentTypeFromServiceDefinition(
    serviceDefinitionIdentifier
  );

  return {
    documentType,
    metadataKeys,
  };
};
