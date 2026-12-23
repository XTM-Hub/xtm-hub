import config from 'config';
import { toGlobalId } from 'graphql-relay/node/node.js';
import { FileUpload } from 'graphql-upload/processRequest.mjs';
import { v4 as uuidv4 } from 'uuid';
import type { MockInstance } from 'vitest';
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  buildImageUpload,
  GIF_CONTENT,
  HTML_CONTENT,
} from '../../../tests/helper/image-upload.fixture';
import { TestHelper } from '../../../tests/helper/test.helper';
import {
  // eslint-disable-next-line no-restricted-imports
  requestContextAdminUser,
  requestContextSimpleUserFiligran2,
  SERVICES,
  TEST_META_DESCRIPTIONS,
  TEST_ORGANIZATIONS,
  TEST_USE_CASES,
} from '../../../tests/tests.const';
import {
  DocumentImageType,
  DocumentMetadataKeyCode,
  DocumentSourceType,
  DocumentStatus,
  FiligranProduct,
  IntegrationType,
  PlatformIdentifier,
  QueryPublicDocumentsArgs,
  ServiceDefinitionIdentifier,
  ServiceRestriction,
} from '../../__generated__/resolvers-types';
import portalConfig from '../../config';
import { databaseContext } from '../../context/database.context';
import { requestContext } from '../../context/request.context';
import Document, { DocumentId } from '../../model/kanel/public/Document';
import { OrganizationId } from '../../model/kanel/public/Organization';
import ServiceDefinition from '../../model/kanel/public/ServiceDefinition';
import ServiceInstance, {
  ServiceInstanceId,
} from '../../model/kanel/public/ServiceInstance';
import { UserId } from '../../model/kanel/public/User';
import {
  ADMIN_UUID,
  XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID,
} from '../../portal.const';
import { MinIOClient } from '../../thirdparty/minio/client';
import { PgBossProducer } from '../../thirdparty/pgboss/producer';
import { TEAMS_NOTIFICATION_QUEUES } from '../../thirdparty/pgboss/teams-notification.jobs';
import { logApp } from '../../utils/app-logger.util';
import { ErrorCode } from '../../utils/error/error.code';
import { NewsFeedApp } from '../news-feed/news-feed.app';
import { UserDomain } from '../organization-management/user/user-domain/user.domain';
import { PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE } from '../product-release/product-release.const';
import { RegistrationApp } from '../registration/registration.app';
import { UserServiceCapabilityHelper } from '../security-management/user-service-capability/user-service-capability.helper';
import { ServiceDefinitionDomain } from '../service/definition/service-definition.domain';
import { OPENAEV_SCENARIO_DOCUMENT_TYPE } from '../shareable-resource/openaev/scenario/scenario.model';
import {
  CUSTOM_DASHBOARD_METADATA_KEYS,
  OPENCTI_CUSTOM_DASHBOARD_DOCUMENT_TYPE,
} from '../shareable-resource/opencti/custom-dashboard/custom-dashboard.model';
import {
  INTEGRATION_SERVICE_INSTANCE_ID,
  OPENCTI_INTEGRATION_DOCUMENT_TYPE,
  ThirdPartyIntegration,
} from '../shareable-resource/opencti/integration/integration.model';
import { solutionCategoryDomain } from '../solution-category/solution-category.domain';
import { TelemetryApp } from '../telemetry/telemetry.app';
import {
  TelemetryEventService,
  TelemetrySource,
} from '../telemetry/telemetry.const';
import { TelemetryEventType } from '../telemetry/telemetry.types';
import { DocumentApp } from './document.app';
import {
  ALL_METADATA_KEYS,
  DocumentTypeMappedByServiceDefinition,
  ServiceDefinitionIdentifiersByPlatformIdentifier,
} from './document.helper';
import { DOCUMENT_IMAGE_METADATA_KEYS, DocumentImage } from './document.model';
import { DocumentUploadsHelper } from './document.uploads.helper';
import { DocumentChildrenDomain } from './domain/document.children.domain';
import { DocumentDomain } from './domain/document.domain';
import {
  DocumentMetadataDomain,
  DocumentMetadataKeys,
} from './domain/document.metadata.domain';

const UPDATED_META_DESCRIPTION = TEST_META_DESCRIPTIONS.UPDATED;

describe('documentApp', () => {
  const minioFileMock = {
    minioName: 'minioFile',
    mimeType: 'mimeType',
    fileName: 'csvfilename',
    jsonContent: { configuration: { uri: 'https://example.com' } },
  };

  const mockFileUpload: FileUpload = {
    filename: 'test-image.png',
    mimetype: 'image/png',
    encoding: '7bit',
    createReadStream: vi.fn(),
  };

  const mockUpload = {
    file: mockFileUpload,
    promise: Promise.resolve(mockFileUpload),
  };

  // A logo or an image is read for its leading bytes, unlike the source document
  const mockPictureUpload = buildImageUpload();
  const mockFakePictureUpload = buildImageUpload({ content: HTML_CONTENT });

  const documentData = {
    short_description: 'short_description',
    meta_description: TEST_META_DESCRIPTIONS.DEFAULT,
    slug: 'slug',
    uploader_id: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.ID,
    name: 'name',
    description: 'description',
    status: DocumentStatus.Draft,
    use_cases: [],
    solution_categories: [],
  };

  const baseDocumentData = {
    ...documentData,
    status: DocumentStatus.Published,
  };

  const documentUpdateData = {
    short_description: documentData.short_description,
    uploader_id: documentData.uploader_id,
    name: documentData.name,
    description: documentData.description,
    status: DocumentStatus.Published,
  };

  const integrationMetadata = [
    {
      key: DocumentMetadataKeyCode.IntegrationType,
      value: IntegrationType.ThirdPartyIntegration,
    },
    {
      key: DocumentMetadataKeyCode.VendorUrl,
      value: 'https://example.com',
    },
  ];

  beforeEach(() => {
    vi.spyOn(DocumentUploadsHelper, 'processUploads').mockResolvedValue([
      minioFileMock,
    ]);
    vi.spyOn(MinIOClient, 'createFile').mockResolvedValue(minioFileMock);
    vi.spyOn(MinIOClient, 'deleteFile').mockResolvedValue();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await TestHelper.document.delete({});
  });

  afterAll(async () => {
    vi.useRealTimers();
  });

  describe('createDocument', () => {
    it('should refuse an uploader who is not a member of the caller organization', async () => {
      // When
      const call = DocumentApp.createDocument({
        input: {
          ...documentData,
          uploader_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.SIMPLE.ID,
        },
        metadata: [],
        serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
      });

      // Then
      await expect(call).rejects.toThrow(ErrorCode.ForbiddenAccess);
    });

    it('should throw when metadata is missing', async () => {
      // When
      const call = DocumentApp.createDocument({
        input: documentData,
        metadata: [],
        serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
      });

      // Then
      await expect(call).rejects.toThrow(ErrorCode.DocumentMissingMetadata);
    });

    it('should throw when serviceDefinition is not found', async () => {
      // Given
      vi.spyOn(
        ServiceDefinitionDomain,
        'loadServiceDefinitionByServiceInstance'
      ).mockResolvedValue(undefined);

      // When
      const call = DocumentApp.createDocument({
        input: documentData,
        metadata: integrationMetadata,
        serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
      });

      // Then
      await expect(call).rejects.toThrow(ErrorCode.ServiceDefinitionNotFound);
    });

    it('should create document with metadata', async () => {
      // When
      const result = await DocumentApp.createDocument({
        input: documentData,
        metadata: integrationMetadata,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
        sourceDocument: mockUpload,
      });

      const {
        use_cases: _use_cases,
        solution_categories: _solution_categories,
        ...expected
      } = documentData;

      // Then
      expect(result).toMatchObject({
        ...expected,
        integration_type: IntegrationType.ThirdPartyIntegration,
        vendor_url: 'https://example.com',
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
      });
    });

    it('should persist provided data and validate each field in it', async () => {
      // Given
      const input = {
        short_description: 'created short description',
        meta_description: TEST_META_DESCRIPTIONS.DEFAULT,
        slug: `persisted-data-create-${uuidv4()}`,
        uploader_id: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.ID,
        name: 'created name',
        description: 'created description',
        status: DocumentStatus.Draft,
        license_type: 'Commercial',
      };

      // When
      const result = await DocumentApp.createDocument({
        input,
        metadata: integrationMetadata,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
        sourceDocument: mockUpload,
      });

      const persistedDocument = await DocumentDomain.loadDocumentBy({
        id: result.id,
      });
      const licenseTypeFromDb =
        await DocumentMetadataDomain.loadMetadataValueByKey(
          result.id,
          DocumentMetadataKeyCode.LicenseType
        );

      // Then
      expect(result.short_description).toBe(input.short_description);
      expect(result.slug).toBe(input.slug);
      expect(result.uploader_id).toBe(input.uploader_id);
      expect(result.name).toBe(input.name);
      expect(result.description).toBe(input.description);
      expect(result.status).toBe(input.status);
      expect(result.license_type).toBe(input.license_type);
      expect(result.integration_type).toBe(
        IntegrationType.ThirdPartyIntegration
      );
      expect(result.vendor_url).toBe('https://example.com');

      expect(persistedDocument).toMatchObject({
        short_description: input.short_description,
        slug: input.slug,
        uploader_id: input.uploader_id,
        name: input.name,
        description: input.description,
        status: input.status,
      });
      expect(licenseTypeFromDb).toBe(input.license_type);
    });

    it('should persist the trimmed meta description when creating a document', async () => {
      // When
      const result = await DocumentApp.createDocument({
        input: {
          ...documentData,
          meta_description: `  ${documentData.meta_description}  `,
        },
        metadata: integrationMetadata,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
      });

      // Then
      const persistedDocument = await DocumentDomain.loadDocumentBy({
        id: result.id,
      });
      expect(persistedDocument).toMatchObject({
        meta_description: documentData.meta_description,
      });
    });

    it('should link all provided solution categories when multiple are provided on create', async () => {
      // Given
      const category1 = await solutionCategoryDomain.insertSolutionCategory({
        name: `category-${uuidv4()}`,
      });
      const category2 = await solutionCategoryDomain.insertSolutionCategory({
        name: `category-${uuidv4()}`,
      });

      // When
      const createdDocument = await DocumentApp.createDocument({
        input: {
          ...documentData,
          slug: `create-multi-solution-categories-${uuidv4()}`,
          solution_categories: [category1.id, category2.id],
        },
        metadata: integrationMetadata,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
      });

      // Then
      const links =
        await solutionCategoryDomain.buildSolutionCategoriesByDocumentIdQuery([
          createdDocument.id,
        ]);
      expect(links).toHaveLength(2);
      expect(links.map(({ id }) => id)).toEqual(
        expect.arrayContaining([category1.id, category2.id])
      );
    });

    it('should not use document file when document is a third party integration', async () => {
      // When
      const createdDocument = await DocumentApp.createDocument({
        input: documentData,
        metadata: integrationMetadata,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
        sourceDocument: mockUpload,
      });

      // Then
      expect(createdDocument).toMatchObject({
        file_name: null,
        minio_name: null,
        mime_type: null,
      });
    });

    it('should create children image and logo documents', async () => {
      // When
      const createdDocument = await DocumentApp.createDocument({
        input: documentData,
        metadata: integrationMetadata,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
        sourceDocument: mockUpload,
        images: [mockPictureUpload],
        logo: mockPictureUpload,
      });

      const children: DocumentImage[] =
        (await DocumentChildrenDomain.loadChildrenDocuments(
          createdDocument!.id,
          DOCUMENT_IMAGE_METADATA_KEYS
        )) as unknown as DocumentImage[];

      const image = children.find(
        (child) => child.image_type === DocumentImageType.Image
      );
      const logo = children.find(
        (child) => child.image_type === DocumentImageType.Logo
      );

      // Then
      expect(children).toHaveLength(2);
      expect(createdDocument).toBeDefined();
      expect(image).toBeDefined();
      expect(logo).toBeDefined();
    });

    it('should store a logo whose bytes are a GIF declared as image/gif', async () => {
      // Given
      const gifLogo = buildImageUpload({
        content: GIF_CONTENT,
        mimetype: 'image/gif',
        filename: 'logo.gif',
      });

      // When
      const createdDocument = await DocumentApp.createDocument({
        input: documentData,
        metadata: integrationMetadata,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
        sourceDocument: mockUpload,
        logo: gifLogo,
      });

      // Then
      const children = (await DocumentChildrenDomain.loadChildrenDocuments(
        createdDocument.id,
        DOCUMENT_IMAGE_METADATA_KEYS
      )) as unknown as DocumentImage[];
      expect(
        children.filter(
          ({ image_type }) => image_type === DocumentImageType.Logo
        )
      ).toHaveLength(1);
    });

    it('should send a create telemetry event when creating a document', async () => {
      // Given
      vi.useFakeTimers();
      const date = new Date(Date.UTC(2025, 1, 3, 13, 12, 15));
      vi.setSystemTime(date);
      const telemetrySpy = vi
        .spyOn(TelemetryApp, 'sendTelemetryEvent')
        .mockResolvedValue();

      // When
      await DocumentApp.createDocument({
        input: documentData,
        metadata: [
          { key: DocumentMetadataKeyCode.ProductVersion, value: '1.2.3' },
        ],
        serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
        sourceDocument: mockUpload,
      });

      // Then
      expect(telemetrySpy).toHaveBeenCalledExactlyOnceWith({
        '@timestamp': '2025-02-03T13:12:15.000Z',
        event_type: TelemetryEventType.CREATE,
        organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        organization_name: TEST_ORGANIZATIONS.FILIGRAN.NAME,
        organization_type: 'Professional',
        source: TelemetrySource.XTMHUB,
        user_id: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.ID,
        service: TelemetryEventService.CUSTOM_DASHBOARDS_LIBRARY,
        resource_id: expect.any(String),
        resource_title: documentData.name,
        status: 'draft',
        service_type: undefined,
      });
    });

    it.each`
      field      | uploads
      ${'logo'}  | ${{ logo: mockFakePictureUpload }}
      ${'image'} | ${{ images: [mockPictureUpload, mockFakePictureUpload] }}
    `(
      'should throw InvalidImageFile and store nothing when a $field does not match its declared type',
      async ({ uploads }) => {
        // Given
        const processUploadsSpy = vi.spyOn(
          DocumentUploadsHelper,
          'processUploads'
        );
        const createFileSpy = vi.spyOn(MinIOClient, 'createFile');
        const slug = `fake-picture-${uuidv4()}`;

        // When
        const call = DocumentApp.createDocument({
          input: { ...documentData, slug },
          metadata: integrationMetadata,
          serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
          sourceDocument: mockUpload,
          ...uploads,
        });

        // Then
        await expect(call).rejects.toThrow(ErrorCode.InvalidImageFile);
        expect(processUploadsSpy).not.toHaveBeenCalled();
        expect(createFileSpy).not.toHaveBeenCalled();
        expect(await TestHelper.document.load({ slug })).toBeUndefined();
      }
    );

    it('should throw InvalidDocumentCreationStatus and write or upload nothing when the status is published', async () => {
      // Given
      const processUploadsSpy = vi.spyOn(
        DocumentUploadsHelper,
        'processUploads'
      );
      const slug = `published-creation-${uuidv4()}`;

      // When
      const call = DocumentApp.createDocument({
        input: { ...documentData, slug, status: DocumentStatus.Published },
        metadata: integrationMetadata,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
        sourceDocument: mockUpload,
      });

      // Then
      await expect(call).rejects.toThrow(
        ErrorCode.InvalidDocumentCreationStatus
      );
      expect(processUploadsSpy).not.toHaveBeenCalled();
      expect(await TestHelper.document.load({ slug })).toBeUndefined();
    });

    it('should not synchronize the news feed on document creation', async () => {
      // Given
      const upsertResourceNewsFeedSpy = vi
        .spyOn(NewsFeedApp, 'upsertResourceNewsFeed')
        .mockResolvedValue();

      // When
      await DocumentApp.createDocument({
        input: { ...documentData, slug: 'news-feed-creation-slug' },
        metadata: [
          { key: DocumentMetadataKeyCode.ProductVersion, value: '1.0.0' },
        ],
        serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
        sourceDocument: mockUpload,
      });

      // Then
      expect(upsertResourceNewsFeedSpy).not.toHaveBeenCalled();
    });
  });

  describe('updateDocument', () => {
    let createdDocument: Document | undefined;
    beforeEach(async () => {
      await TestHelper.document.delete({});
      createdDocument = await TestHelper.document.createInStatus({
        input: baseDocumentData,
        metadata: integrationMetadata,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
      });
    });
    it('should refuse a caller acting in another organization than the owner of the document', async () => {
      // Given
      await TestHelper.document.update(
        { id: createdDocument!.id },
        { uploader_organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID }
      );

      // When
      const call = DocumentApp.updateDocument({
        parentDocumentId: createdDocument!.id,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
        metadata: integrationMetadata,
        input: { short_description: 'tampered' },
        existingImageIds: [],
      });

      // Then
      await expect(call).rejects.toThrow(ErrorCode.ForbiddenAccess);
    });

    it('should keep the stored publisher when the input does not set one', async () => {
      // Given
      await TestHelper.document.update(
        { id: createdDocument!.id },
        {
          uploader_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.SIMPLE.ID,
          uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        }
      );

      // When
      await DocumentApp.updateDocument({
        parentDocumentId: createdDocument!.id,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
        metadata: integrationMetadata,
        input: { short_description: 'edited' },
        existingImageIds: [],
      });

      // Then
      const persistedDocument = await DocumentDomain.loadDocumentBy({
        id: createdDocument!.id,
      });
      expect(persistedDocument).toMatchObject({
        uploader_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.SIMPLE.ID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
      });
    });

    it('should refuse to attribute the document to an organization the caller does not belong to', async () => {
      // When
      const call = DocumentApp.updateDocument({
        parentDocumentId: createdDocument!.id,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
        metadata: integrationMetadata,
        input: {
          uploader_organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        },
        existingImageIds: [],
      });

      // Then
      await expect(call).rejects.toThrow(ErrorCode.ForbiddenAccess);
    });

    it('should throw when metadata is missing', async () => {
      // When
      const call = DocumentApp.updateDocument({
        parentDocumentId: createdDocument!.id,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
        metadata: [],
        input: baseDocumentData,
        existingImageIds: [],
      });

      // Then
      await expect(call).rejects.toThrow(ErrorCode.DocumentMissingMetadata);
    });

    it('should throw when serviceDefinition is not found', async () => {
      // Given
      vi.spyOn(
        ServiceDefinitionDomain,
        'loadServiceDefinitionByServiceInstance'
      ).mockResolvedValue(undefined);

      // When
      const call = DocumentApp.updateDocument({
        parentDocumentId: createdDocument!.id,
        serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
        metadata: integrationMetadata,
        input: baseDocumentData,
        existingImageIds: [],
      });

      // Then
      await expect(call).rejects.toThrow(ErrorCode.ServiceDefinitionNotFound);
    });

    it('should throw DocumentNotFound when document does not exist', async () => {
      // Given
      const randomDocumentId = uuidv4() as Document['id'];

      // When
      const call = DocumentApp.updateDocument({
        parentDocumentId: randomDocumentId,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
        metadata: integrationMetadata,
        input: baseDocumentData,
        existingImageIds: [],
      });

      // Then
      await expect(call).rejects.toThrow(ErrorCode.DocumentNotFound);
    });

    it('should throw DocumentNotFound when the document belongs to a different service instance', async () => {
      // When
      const call = DocumentApp.updateDocument({
        parentDocumentId: createdDocument!.id,
        serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
        metadata: integrationMetadata,
        input: baseDocumentData,
        existingImageIds: [],
      });

      // Then
      await expect(call).rejects.toThrow(ErrorCode.DocumentNotFound);
    });

    it('should return fields when metadata is missing but optional', async () => {
      // When
      const result = await DocumentApp.updateDocument({
        parentDocumentId: createdDocument!.id,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
        metadata: [
          {
            key: DocumentMetadataKeyCode.IntegrationType,
            value: IntegrationType.ThirdPartyIntegration,
          },
          {
            key: DocumentMetadataKeyCode.VendorUrl,
            value: 'https://changed.com',
          },
        ],
        input: baseDocumentData,
        existingImageIds: [],
      });

      // Then
      expect(result).toMatchObject({
        short_description: 'short_description',
        vendor_url: 'https://changed.com',
      });
    });

    it('should persist the meta description when updating a document', async () => {
      // When
      await DocumentApp.updateDocument({
        parentDocumentId: createdDocument!.id,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
        metadata: integrationMetadata,
        input: { meta_description: UPDATED_META_DESCRIPTION },
        existingImageIds: [],
      });

      // Then
      const persistedDocument = await DocumentDomain.loadDocumentBy({
        id: createdDocument!.id,
      });
      expect(persistedDocument).toMatchObject({
        meta_description: UPDATED_META_DESCRIPTION,
      });
    });

    it('should persist provided data and validate each field in it', async () => {
      // Given
      vi.spyOn(PgBossProducer, 'send').mockResolvedValue('job-id');
      const customDashboardDocument = await TestHelper.document.createInStatus({
        input: {
          ...documentData,
          slug: `persisted-data-update-${uuidv4()}`,
        },
        metadata: [
          { key: DocumentMetadataKeyCode.ProductVersion, value: '1.0.0' },
        ],
        serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
        sourceDocument: mockUpload,
      });

      const input = {
        short_description: 'updated short description',
        uploader_id: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.ID,
        name: 'updated name',
        description: 'updated description',
        status: DocumentStatus.InValidation,
        license_type: 'Commercial',
      };

      // When
      const result = await DocumentApp.updateDocument({
        parentDocumentId: customDashboardDocument.id,
        serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
        metadata: [
          { key: DocumentMetadataKeyCode.ProductVersion, value: '1.1.0' },
        ],
        input,
        existingImageIds: [],
      });

      const persistedDocument = await DocumentDomain.loadDocumentBy({
        id: result.id,
      });
      const [licenseTypeFromDb, productVersionFromDb] = await Promise.all([
        DocumentMetadataDomain.loadMetadataValueByKey(
          result.id,
          DocumentMetadataKeyCode.LicenseType
        ),
        DocumentMetadataDomain.loadMetadataValueByKey(
          result.id,
          DocumentMetadataKeyCode.ProductVersion
        ),
      ]);

      // Then
      expect(result.short_description).toBe(input.short_description);
      expect(result.uploader_id).toBe(input.uploader_id);
      expect(result.name).toBe(input.name);
      expect(result.description).toBe(input.description);
      expect(result.status).toBe(input.status);
      expect(result.license_type).toBe(input.license_type);
      expect(result.product_version).toBe('1.1.0');

      expect(persistedDocument).toMatchObject({
        short_description: input.short_description,
        uploader_id: input.uploader_id,
        name: input.name,
        description: input.description,
        status: input.status,
      });

      expect(licenseTypeFromDb).toBe(input.license_type);
      expect(productVersionFromDb).toBe('1.1.0');
    });

    it('should use first file for document when document is not a third party integration', async () => {
      // When
      const result = await DocumentApp.updateDocument({
        parentDocumentId: createdDocument!.id,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
        metadata: [
          {
            key: DocumentMetadataKeyCode.IntegrationType,
            value: IntegrationType.CsvFeed,
          },
        ],
        sourceDocument: mockUpload,
        existingImageIds: [],
        input: baseDocumentData,
      });

      // Then
      expect(result).toMatchObject({
        file_name: minioFileMock.fileName,
        minio_name: minioFileMock.minioName,
        mime_type: minioFileMock.mimeType,
      });
    });

    it('should not use document file when document is a third party integration', async () => {
      // When
      const result = await DocumentApp.updateDocument({
        parentDocumentId: createdDocument!.id,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
        metadata: integrationMetadata,
        sourceDocument: mockUpload,
        existingImageIds: [],
        input: baseDocumentData,
      });

      // Then
      expect(result).toMatchObject({
        file_name: null,
        minio_name: null,
        mime_type: null,
      });
    });

    it.each`
      field      | uploads
      ${'logo'}  | ${{ logo: mockFakePictureUpload }}
      ${'image'} | ${{ images: [mockFakePictureUpload] }}
    `(
      'should throw InvalidImageFile and change nothing when a $field does not match its declared type',
      async ({ uploads }) => {
        // Given
        const documentWithImage = await TestHelper.document.createInStatus({
          input: { ...baseDocumentData, slug: `with-image-${uuidv4()}` },
          metadata: integrationMetadata,
          serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
          images: [mockPictureUpload],
        });
        const processUploadsSpy = vi.spyOn(
          DocumentUploadsHelper,
          'processUploads'
        );
        processUploadsSpy.mockClear();
        const deleteFileSpy = vi.spyOn(MinIOClient, 'deleteFile');
        const createFileSpy = vi.spyOn(MinIOClient, 'createFile');
        createFileSpy.mockClear();
        // The mocked processUploads answers every call, so the setup also created a logo child
        const loadChildrenIds = async () =>
          (
            await DocumentChildrenDomain.loadChildrenDocuments(
              documentWithImage.id,
              DOCUMENT_IMAGE_METADATA_KEYS
            )
          )
            .map(({ id }) => id)
            .sort();
        const childrenIdsBefore = await loadChildrenIds();

        // When
        const call = DocumentApp.updateDocument({
          parentDocumentId: documentWithImage.id,
          serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
          metadata: integrationMetadata,
          sourceDocument: mockUpload,
          existingImageIds: [],
          input: { ...baseDocumentData, name: 'renamed' },
          ...uploads,
        });

        // Then
        await expect(call).rejects.toThrow(ErrorCode.InvalidImageFile);
        expect(processUploadsSpy).not.toHaveBeenCalled();
        expect(deleteFileSpy).not.toHaveBeenCalled();
        expect(createFileSpy).not.toHaveBeenCalled();
        expect(
          await TestHelper.document.load({ id: documentWithImage.id })
        ).toMatchObject({ name: documentWithImage.name });
        expect(childrenIdsBefore).not.toHaveLength(0);
        expect(await loadChildrenIds()).toEqual(childrenIdsBefore);
      }
    );

    it('should add a logo document when logo file is provided', async () => {
      // When
      const result = await DocumentApp.updateDocument({
        parentDocumentId: createdDocument!.id,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
        metadata: integrationMetadata,
        sourceDocument: mockUpload,
        existingImageIds: [],
        input: baseDocumentData,
        logo: mockPictureUpload,
      });

      const children = (await DocumentChildrenDomain.loadChildrenDocuments(
        result.id,
        DOCUMENT_IMAGE_METADATA_KEYS
      )) as unknown as DocumentImage[];

      const logo = children.find(
        (doc) => doc.image_type === DocumentImageType.Logo
      );

      // Then
      expect(logo).toMatchObject({
        file_name: minioFileMock.fileName,
        minio_name: minioFileMock.minioName,
        mime_type: minioFileMock.mimeType,
      });
    });

    it.each`
      label          | integrationType
      ${'CsvFeed'}   | ${IntegrationType.CsvFeed}
      ${'TaxiiFeed'} | ${IntegrationType.TaxiiFeed}
      ${'Stream'}    | ${IntegrationType.Stream}
    `(
      'should preserve the existing feed_url when no document is uploaded for $label',
      async ({ integrationType }: { integrationType: IntegrationType }) => {
        // Given
        const metadata = [
          {
            key: DocumentMetadataKeyCode.IntegrationType,
            value: integrationType,
          },
        ];

        // When
        const result = await DocumentApp.updateDocument({
          parentDocumentId: createdDocument!.id,
          serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
          metadata,
          input: documentUpdateData,
          sourceDocument: mockUpload,
          existingImageIds: [],
        });

        const feedUrlFromDb =
          await DocumentMetadataDomain.loadMetadataValueByKey(
            result!.id,
            DocumentMetadataKeyCode.FeedUrl
          );
        // Then
        expect(result).toMatchObject({ feed_url: 'https://example.com' });
        expect(feedUrlFromDb).toBe('https://example.com');
      }
    );

    it.each`
      label          | integrationType
      ${'CsvFeed'}   | ${IntegrationType.CsvFeed}
      ${'TaxiiFeed'} | ${IntegrationType.TaxiiFeed}
      ${'Stream'}    | ${IntegrationType.Stream}
    `(
      'should preserve the existing feed_url when an image file is uploaded instead of a json file for $label',
      async ({ integrationType }: { integrationType: IntegrationType }) => {
        // Given
        const slug = 'integration-slug';
        const metadata = [
          {
            key: DocumentMetadataKeyCode.IntegrationType,
            value: integrationType,
          },
        ];

        const createdDocument = await TestHelper.document.createInStatus({
          input: { ...baseDocumentData, slug },
          metadata,
          serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
          sourceDocument: mockUpload,
          images: [mockPictureUpload],
        });

        vi.spyOn(MinIOClient, 'createFile').mockResolvedValue({
          minioName: 'imageFile',
          mimeType: 'image/png',
          fileName: 'image.png',
        });

        // When
        const result = await DocumentApp.updateDocument({
          parentDocumentId: createdDocument!.id,
          serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
          metadata,
          input: documentUpdateData,
          sourceDocument: mockUpload,
          existingImageIds: [],
        });
        const feedUrlFromDb =
          await DocumentMetadataDomain.loadMetadataValueByKey(
            result!.id,
            DocumentMetadataKeyCode.FeedUrl
          );

        // Then
        expect(result).toMatchObject({ feed_url: 'https://example.com' });
        expect(feedUrlFromDb).toBe('https://example.com');
      }
    );

    it('should convert boolean metadata keys to booleans on update', async () => {
      // Given
      // Create a Connector document with required metadata
      const connectorMetadata = [
        {
          key: DocumentMetadataKeyCode.IntegrationType,
          value: IntegrationType.Connector,
        },
        { key: DocumentMetadataKeyCode.ProductVersion, value: '1.0.0' },
        { key: DocumentMetadataKeyCode.Verified, value: 'false' },
        { key: DocumentMetadataKeyCode.ManagerSupported, value: 'false' },
        { key: DocumentMetadataKeyCode.PlaybookSupported, value: 'false' },
        {
          key: DocumentMetadataKeyCode.ContainerImage,
          value: 'container_image_value',
        },
        { key: DocumentMetadataKeyCode.SourceCode, value: 'source_code_value' },
        {
          key: DocumentMetadataKeyCode.SubscriptionLink,
          value: 'subscription_link_value',
        },
      ];
      const slug = 'connector-slug';
      const createdDocument = await TestHelper.document.createInStatus({
        input: { ...baseDocumentData, slug },
        metadata: connectorMetadata,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
        sourceDocument: mockUpload,
      });

      // Update with boolean metadata as strings
      const updatedMetadata = [
        {
          key: DocumentMetadataKeyCode.IntegrationType,
          value: IntegrationType.Connector,
        },
        { key: DocumentMetadataKeyCode.ProductVersion, value: '2.0.0' },
        { key: DocumentMetadataKeyCode.Verified, value: 'true' },
        { key: DocumentMetadataKeyCode.ManagerSupported, value: 'true' },
        { key: DocumentMetadataKeyCode.PlaybookSupported, value: 'false' },
        {
          key: DocumentMetadataKeyCode.ContainerImage,
          value: 'container_image_value',
        },
        { key: DocumentMetadataKeyCode.SourceCode, value: 'source_code_value' },
        {
          key: DocumentMetadataKeyCode.SubscriptionLink,
          value: 'subscription_link_value',
        },
      ];

      // When
      const result = await DocumentApp.updateDocument({
        parentDocumentId: createdDocument!.id,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
        metadata: updatedMetadata,
        input: documentUpdateData,
        existingImageIds: [],
      });

      // Then
      expect(result).toMatchObject({
        verified: true,
        manager_supported: true,
        playbook_supported: false,
        product_version: '2.0.0',
      });
    });

    it('should preserve slug when updating a document', async () => {
      // Given
      const originalSlug = 'my-original-slug';
      const documentWithSlug = await TestHelper.document.createInStatus({
        input: { ...baseDocumentData, slug: originalSlug },
        metadata: integrationMetadata,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
      });

      // When
      const updatedDocument = await DocumentApp.updateDocument({
        parentDocumentId: documentWithSlug!.id,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
        metadata: integrationMetadata,
        input: {
          name: 'Updated Name',
          description: 'Updated description',
        },
        existingImageIds: [],
      });

      // Then
      expect(updatedDocument.slug).toBe(originalSlug);
    });

    describe('solution_categories linking', () => {
      it('should link solution categories when provided on update', async () => {
        // Given
        const category = await solutionCategoryDomain.insertSolutionCategory({
          name: `category-${uuidv4()}`,
        });

        // When
        await DocumentApp.updateDocument({
          parentDocumentId: createdDocument!.id,
          serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
          metadata: integrationMetadata,
          input: {
            ...documentUpdateData,
            solution_categories: [category.id],
          },
          existingImageIds: [],
        });

        // Then
        const links =
          await solutionCategoryDomain.buildSolutionCategoriesByDocumentIdQuery(
            [createdDocument!.id]
          );
        expect(links).toHaveLength(1);
        expect(links[0]).toMatchObject({
          _document_id: createdDocument!.id,
          id: category.id,
        });
      });

      it('should link all provided solution categories when multiple are provided on update', async () => {
        // Given
        const category1 = await solutionCategoryDomain.insertSolutionCategory({
          name: `category-${uuidv4()}`,
        });
        const category2 = await solutionCategoryDomain.insertSolutionCategory({
          name: `category-${uuidv4()}`,
        });

        // When
        await DocumentApp.updateDocument({
          parentDocumentId: createdDocument!.id,
          serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
          metadata: integrationMetadata,
          input: {
            ...documentUpdateData,
            solution_categories: [category1.id, category2.id],
          },
          existingImageIds: [],
        });

        // Then
        const links =
          await solutionCategoryDomain.buildSolutionCategoriesByDocumentIdQuery(
            [createdDocument!.id]
          );
        expect(links).toHaveLength(2);
        expect(links.map(({ id }) => id)).toEqual(
          expect.arrayContaining([category1.id, category2.id])
        );
      });

      it('should replace previous solution category link on update', async () => {
        // Given
        const category1 = await solutionCategoryDomain.insertSolutionCategory({
          name: `category-${uuidv4()}`,
        });
        const category2 = await solutionCategoryDomain.insertSolutionCategory({
          name: `category-${uuidv4()}`,
        });

        await DocumentApp.updateDocument({
          parentDocumentId: createdDocument!.id,
          serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
          metadata: integrationMetadata,
          input: {
            ...documentUpdateData,
            solution_categories: [category1.id],
          },
          existingImageIds: [],
        });

        // When
        await DocumentApp.updateDocument({
          parentDocumentId: createdDocument!.id,
          serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
          metadata: integrationMetadata,
          input: {
            ...documentUpdateData,
            solution_categories: [category2.id],
          },
          existingImageIds: [],
        });

        // Then
        const links =
          await solutionCategoryDomain.buildSolutionCategoriesByDocumentIdQuery(
            [createdDocument!.id]
          );
        expect(links).toHaveLength(1);
        expect(links[0]).toMatchObject({
          _document_id: createdDocument!.id,
          id: category2.id,
        });
      });

      it('should keep existing solution categories link when update omits solution_categories', async () => {
        // Given
        const category = await solutionCategoryDomain.insertSolutionCategory({
          name: `category-${uuidv4()}`,
        });

        await DocumentApp.updateDocument({
          parentDocumentId: createdDocument!.id,
          serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
          metadata: integrationMetadata,
          input: {
            ...documentUpdateData,
            solution_categories: [category.id],
          },
          existingImageIds: [],
        });

        // When
        await DocumentApp.updateDocument({
          parentDocumentId: createdDocument!.id,
          serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
          metadata: integrationMetadata,
          input: documentUpdateData,
          existingImageIds: [],
        });

        // Then
        const links =
          await solutionCategoryDomain.buildSolutionCategoriesByDocumentIdQuery(
            [createdDocument!.id]
          );
        expect(links).toHaveLength(1);
        expect(links[0]).toMatchObject({
          _document_id: createdDocument!.id,
          id: category.id,
        });
      });
    });

    describe('status transitions', () => {
      const METADATA = [
        { key: DocumentMetadataKeyCode.ProductVersion, value: '1.0.0' },
      ];

      const createDocumentWithStatus = (status: DocumentStatus, slug: string) =>
        TestHelper.document.createInStatus({
          input: { ...baseDocumentData, status, slug },
          metadata: METADATA,
          serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
          sourceDocument: mockUpload,
        });

      const updateDocumentStatus = (id: DocumentId, status: DocumentStatus) =>
        DocumentApp.updateDocument({
          parentDocumentId: id,
          serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
          metadata: METADATA,
          input: { status },
          existingImageIds: [],
        });

      beforeEach(() => {
        vi.spyOn(NewsFeedApp, 'upsertResourceNewsFeed').mockResolvedValue();
        vi.spyOn(PgBossProducer, 'send').mockResolvedValue('job-id');
      });

      it.each`
        from                           | to
        ${DocumentStatus.Draft}        | ${DocumentStatus.InValidation}
        ${DocumentStatus.InValidation} | ${DocumentStatus.Published}
      `(
        'should save the new status when the document goes from $from to $to',
        async ({ from, to }: { from: DocumentStatus; to: DocumentStatus }) => {
          // Given
          const document = await createDocumentWithStatus(
            from,
            `status-transition-${from}-to-${to}`
          );

          // When
          await updateDocumentStatus(document.id, to);

          // Then
          const savedDocument = await TestHelper.document.load({
            id: document.id,
          });
          expect(savedDocument?.status).toBe(to);
        }
      );

      it.each`
        from                           | to
        ${DocumentStatus.Draft}        | ${DocumentStatus.Published}
        ${DocumentStatus.InValidation} | ${DocumentStatus.Draft}
        ${DocumentStatus.Published}    | ${DocumentStatus.Draft}
        ${DocumentStatus.Published}    | ${DocumentStatus.InValidation}
      `(
        'should keep the status and throw when the document goes from $from to $to',
        async ({ from, to }: { from: DocumentStatus; to: DocumentStatus }) => {
          // Given
          const document = await createDocumentWithStatus(
            from,
            `status-transition-${from}-to-${to}`
          );

          // When
          const update = updateDocumentStatus(document.id, to);

          // Then
          await expect(update).rejects.toThrow(
            ErrorCode.InvalidDocumentStatusTransition
          );
          const savedDocument = await TestHelper.document.load({
            id: document.id,
          });
          expect(savedDocument?.status).toBe(from);
        }
      );
    });

    describe('teams notification', () => {
      const METADATA = [
        { key: DocumentMetadataKeyCode.ProductVersion, value: '1.0.0' },
      ];
      const AUTHOR = TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2;
      const OTHER_AUTHOR = TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS;

      let sendSpy: MockInstance;
      let customDashboardsLibrary: string;
      let integrationsLibrary: string;

      beforeAll(async () => {
        const [customDashboards, integrations] = await Promise.all([
          ServiceDefinitionDomain.loadServiceDefinitionByServiceInstance(
            SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID
          ),
          ServiceDefinitionDomain.loadServiceDefinitionByServiceInstance(
            SERVICES.INSTANCES.INTEGRATIONS.ID
          ),
        ]);
        customDashboardsLibrary = customDashboards!.name;
        integrationsLibrary = integrations!.name;
      });

      const teamsNotificationCalls = () =>
        sendSpy.mock.calls.filter(
          ([queueName]) => queueName === TEAMS_NOTIFICATION_QUEUES.SEND
        );

      const createDashboard = (status: DocumentStatus, slug: string) =>
        TestHelper.document.createInStatus({
          input: { ...baseDocumentData, status, slug },
          metadata: METADATA,
          serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
          sourceDocument: mockUpload,
        });

      const updateDashboard = (
        id: DocumentId,
        input: { status: DocumentStatus; uploader_id?: UserId }
      ) =>
        DocumentApp.updateDocument({
          parentDocumentId: id,
          serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
          metadata: METADATA,
          input,
          existingImageIds: [],
        });

      beforeEach(() => {
        vi.spyOn(NewsFeedApp, 'upsertResourceNewsFeed').mockResolvedValue();
        sendSpy = vi.spyOn(PgBossProducer, 'send').mockResolvedValue('job-id');
      });

      it('should enqueue one teams notification with the resource payload when a document is created in validation', async () => {
        // Given
        const input = {
          ...baseDocumentData,
          status: DocumentStatus.InValidation,
          slug: 'teams-notification-create',
        };

        // When
        const document = await DocumentApp.createDocument({
          input,
          metadata: METADATA,
          serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
          sourceDocument: mockUpload,
        });

        // Then
        expect(teamsNotificationCalls()).toHaveLength(1);
        expect(teamsNotificationCalls()[0]).toEqual([
          TEAMS_NOTIFICATION_QUEUES.SEND,
          {
            event: 'resource_in_validation',
            payload: {
              library: customDashboardsLibrary,
              resource: {
                name: baseDocumentData.name,
                type: null,
                status: DocumentStatus.InValidation,
                short_description: baseDocumentData.short_description,
                link: `${config.get<string>('base_url_front')}/redirect/${ServiceDefinitionIdentifier.OpenctiCustomDashboards}?document_id=${toGlobalId('Document', document.id)}`,
                author_email: AUTHOR.EMAIL,
              },
            },
          },
        ]);
      });

      it('should label the resource with its integration type when an integration is created in validation', async () => {
        // When
        await TestHelper.document.createInStatus({
          input: {
            ...baseDocumentData,
            status: DocumentStatus.InValidation,
            slug: 'teams-notification-integration',
          },
          metadata: integrationMetadata,
          serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
          sourceDocument: mockUpload,
        });

        // Then
        expect(teamsNotificationCalls()).toHaveLength(1);
        expect(teamsNotificationCalls()[0][1]).toMatchObject({
          event: 'resource_in_validation',
          payload: {
            library: integrationsLibrary,
            resource: { type: 'Third party integration' },
          },
        });
      });

      it('should not enqueue any teams notification when a document is created as draft', async () => {
        // When
        await createDashboard(
          DocumentStatus.Draft,
          'teams-notification-create-draft'
        );

        // Then
        expect(teamsNotificationCalls()).toHaveLength(0);
      });

      it('should send the email of the uploader saved by the update as author', async () => {
        // Given
        const document = await createDashboard(
          DocumentStatus.Draft,
          'teams-notification-author'
        );

        // When
        await updateDashboard(document.id, {
          status: DocumentStatus.InValidation,
          uploader_id: OTHER_AUTHOR.ID,
        });

        // Then
        expect(teamsNotificationCalls()[0][1]).toMatchObject({
          payload: { resource: { author_email: OTHER_AUTHOR.EMAIL } },
        });
      });

      it.each`
        from                           | to                             | notifications
        ${DocumentStatus.Draft}        | ${DocumentStatus.InValidation} | ${1}
        ${DocumentStatus.InValidation} | ${DocumentStatus.InValidation} | ${0}
        ${DocumentStatus.InValidation} | ${DocumentStatus.Published}    | ${0}
      `(
        'should enqueue $notifications teams notification when the document goes from $from to $to',
        async ({
          from,
          to,
          notifications,
        }: {
          from: DocumentStatus;
          to: DocumentStatus;
          notifications: number;
        }) => {
          // Given
          const document = await createDashboard(
            from,
            `teams-notification-${from}-to-${to}`
          );
          sendSpy.mockClear();

          // When
          await updateDashboard(document.id, { status: to });

          // Then
          expect(teamsNotificationCalls()).toHaveLength(notifications);
        }
      );

      it('should not save the document when the teams notification cannot be enqueued', async () => {
        // Given
        sendSpy.mockRejectedValue(new Error('enqueue failed'));
        const slug = 'teams-notification-enqueue-failure';

        // When
        const creation = createDashboard(DocumentStatus.InValidation, slug);

        // Then
        await expect(creation).rejects.toThrow('enqueue failed');
        expect(await TestHelper.document.load({ slug })).toBeUndefined();
      });
    });

    it('should delegate news feed synchronization to NewsFeedApp.upsertResourceNewsFeed', async () => {
      // Given
      const upsertResourceNewsFeedSpy = vi
        .spyOn(NewsFeedApp, 'upsertResourceNewsFeed')
        .mockResolvedValue();
      vi.spyOn(PgBossProducer, 'send').mockResolvedValue('job-id');

      const unpublishedDoc = await TestHelper.document.createInStatus({
        input: {
          ...baseDocumentData,
          status: DocumentStatus.InValidation,
          slug: 'in-validation-to-published',
        },
        metadata: [
          { key: DocumentMetadataKeyCode.ProductVersion, value: '1.0.0' },
        ],
        serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
        sourceDocument: mockUpload,
      });
      upsertResourceNewsFeedSpy.mockClear();

      // When
      const updatedDocument = await DocumentApp.updateDocument({
        parentDocumentId: unpublishedDoc!.id,
        serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
        metadata: [
          { key: DocumentMetadataKeyCode.ProductVersion, value: '1.0.0' },
        ],
        input: { status: DocumentStatus.Published },
        existingImageIds: [],
      });

      // Then
      expect(upsertResourceNewsFeedSpy).toHaveBeenCalledOnce();
      expect(upsertResourceNewsFeedSpy).toHaveBeenCalledWith({
        documentBeforeUpdate: expect.objectContaining({
          id: unpublishedDoc!.id,
          status: DocumentStatus.InValidation,
        }),
        updatedDocument: expect.objectContaining({
          id: updatedDocument.id,
          status: DocumentStatus.Published,
        }),
        serviceDefinitionIdentifier:
          ServiceDefinitionIdentifier.OpenctiCustomDashboards,
      });
    });
  });

  describe('sendResourceNotPublishedReminder', () => {
    const AUTHOR = TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2;
    const OTHER_AUTHOR = TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS;

    let originalFlag: boolean;
    let sendSpy: MockInstance;

    const linkOf = (identifier: string, id: DocumentId) =>
      `${config.get<string>('base_url_front')}/redirect/${identifier}?document_id=${toGlobalId('Document', id)}`;

    const createNotPublished = async ({
      name,
      status,
      serviceInstanceId,
      type,
      uploaderId,
      shortDescription,
      createdAt,
      integrationType,
    }: {
      name: string;
      status: DocumentStatus;
      serviceInstanceId: ServiceInstanceId;
      type: string;
      uploaderId?: UserId;
      shortDescription?: string;
      createdAt: Date;
      integrationType?: IntegrationType;
    }) => {
      const document = await TestHelper.document.create({
        name,
        status,
        service_instance_id: serviceInstanceId,
        type,
        uploader_id: uploaderId,
        short_description: shortDescription,
        created_at: createdAt,
      });
      if (integrationType) {
        await TestHelper.documentMetadata.create({
          document_id: document.id,
          key: DocumentMetadataKeyCode.IntegrationType,
          value: integrationType,
        });
      }
      return document;
    };

    beforeEach(async () => {
      await TestHelper.document.delete({});
      originalFlag =
        portalConfig.enabled_teams_notifications
          .resource_not_published_reminder;
      portalConfig.enabled_teams_notifications.resource_not_published_reminder = true;
      sendSpy = vi.spyOn(PgBossProducer, 'send').mockResolvedValue('job-id');
    });

    afterEach(async () => {
      portalConfig.enabled_teams_notifications.resource_not_published_reminder =
        originalFlag;
      await TestHelper.documentMetadata.delete({});
    });

    it('should not enqueue anything when the reminder is disabled', async () => {
      // Given a draft document and the reminder switched off
      portalConfig.enabled_teams_notifications.resource_not_published_reminder = false;
      await createNotPublished({
        name: 'draft',
        status: DocumentStatus.Draft,
        serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
        type: OPENCTI_CUSTOM_DASHBOARD_DOCUMENT_TYPE,
        createdAt: new Date('2026-01-01T00:00:00Z'),
      });

      // When
      await DocumentApp.sendResourceNotPublishedReminder();

      // Then
      expect(sendSpy).not.toHaveBeenCalled();
    });

    it('should not enqueue anything when every document is published', async () => {
      // Given only a published document
      await createNotPublished({
        name: 'published',
        status: DocumentStatus.Published,
        serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
        type: OPENCTI_CUSTOM_DASHBOARD_DOCUMENT_TYPE,
        createdAt: new Date('2026-01-01T00:00:00Z'),
      });

      // When
      await DocumentApp.sendResourceNotPublishedReminder();

      // Then
      expect(sendSpy).not.toHaveBeenCalled();
    });

    it('should enqueue one job per library listing its draft and in validation resources', async () => {
      // Given two libraries holding drafts and resources in validation
      const [integrationsDefinition, dashboardsDefinition] = await Promise.all([
        ServiceDefinitionDomain.loadServiceDefinitionByServiceInstance(
          SERVICES.INSTANCES.INTEGRATIONS.ID
        ),
        ServiceDefinitionDomain.loadServiceDefinitionByServiceInstance(
          SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID
        ),
      ]);
      const feedDraft = await createNotPublished({
        name: 'Feed draft',
        status: DocumentStatus.Draft,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        uploaderId: AUTHOR.ID,
        shortDescription: 'Feed description',
        createdAt: new Date('2026-01-01T00:00:00Z'),
        integrationType: IntegrationType.CsvFeed,
      });
      const taxiiFeed = await createNotPublished({
        name: 'TAXII feed in validation',
        status: DocumentStatus.InValidation,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        createdAt: new Date('2026-01-02T00:00:00Z'),
        integrationType: IntegrationType.TaxiiFeed,
      });
      const dashboard = await createNotPublished({
        name: 'Dashboard in validation',
        status: DocumentStatus.InValidation,
        serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
        type: OPENCTI_CUSTOM_DASHBOARD_DOCUMENT_TYPE,
        uploaderId: OTHER_AUTHOR.ID,
        createdAt: new Date('2026-01-03T00:00:00Z'),
      });

      // When
      await DocumentApp.sendResourceNotPublishedReminder();

      // Then
      expect(sendSpy).toHaveBeenCalledTimes(2);
      expect(sendSpy).toHaveBeenCalledWith(TEAMS_NOTIFICATION_QUEUES.SEND, {
        event: 'resource_not_published',
        payload: {
          library: integrationsDefinition!.name,
          total_by_status: { draft: 1, in_validation: 1 },
          resources: [
            {
              name: 'Feed draft',
              type: 'CSV Feed',
              status: 'draft',
              short_description: 'Feed description',
              link: linkOf(integrationsDefinition!.identifier, feedDraft.id),
              author_email: AUTHOR.EMAIL,
            },
            {
              name: 'TAXII feed in validation',
              type: 'TAXII Feed',
              status: 'in_validation',
              short_description: null,
              link: linkOf(integrationsDefinition!.identifier, taxiiFeed.id),
              author_email: null,
            },
          ],
        },
      });
      expect(sendSpy).toHaveBeenCalledWith(TEAMS_NOTIFICATION_QUEUES.SEND, {
        event: 'resource_not_published',
        payload: {
          library: dashboardsDefinition!.name,
          total_by_status: { draft: 0, in_validation: 1 },
          resources: [
            {
              name: 'Dashboard in validation',
              type: null,
              status: 'in_validation',
              short_description: null,
              link: linkOf(dashboardsDefinition!.identifier, dashboard.id),
              author_email: OTHER_AUTHOR.EMAIL,
            },
          ],
        },
      });
    });

    it('should send the real total of a status while listing only its 5 oldest resources', async () => {
      // Given 7 drafts in one library
      await Promise.all(
        Array.from({ length: 7 }, (_, index) =>
          createNotPublished({
            name: `draft-${index}`,
            status: DocumentStatus.Draft,
            serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
            type: OPENCTI_CUSTOM_DASHBOARD_DOCUMENT_TYPE,
            createdAt: new Date(Date.UTC(2026, 0, index + 1)),
          })
        )
      );

      // When
      await DocumentApp.sendResourceNotPublishedReminder();

      // Then
      expect(sendSpy).toHaveBeenCalledOnce();
      expect(sendSpy.mock.calls[0]?.[1]).toMatchObject({
        payload: {
          total_by_status: { draft: 7, in_validation: 0 },
          resources: [0, 1, 2, 3, 4].map((index) => ({
            name: `draft-${index}`,
          })),
        },
      });
    });

    it('should keep enqueuing the other libraries and fail at the end when one library cannot be enqueued', async () => {
      // Given two libraries, the first send rejecting
      const errorSpy = vi.spyOn(logApp, 'error').mockImplementation(() => {});
      sendSpy
        .mockRejectedValueOnce(new Error('queue unavailable'))
        .mockResolvedValueOnce('job-id');
      await createNotPublished({
        name: 'integration draft',
        status: DocumentStatus.Draft,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        createdAt: new Date('2026-01-01T00:00:00Z'),
        integrationType: IntegrationType.CsvFeed,
      });
      await createNotPublished({
        name: 'dashboard draft',
        status: DocumentStatus.Draft,
        serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
        type: OPENCTI_CUSTOM_DASHBOARD_DOCUMENT_TYPE,
        createdAt: new Date('2026-01-01T00:00:00Z'),
      });

      // When
      const reminder = DocumentApp.sendResourceNotPublishedReminder();

      // Then
      await expect(reminder).rejects.toThrow(
        'Not published resources reminder failed for 1 of 2 libraries'
      );
      expect(sendSpy).toHaveBeenCalledTimes(2);
      expect(errorSpy).toHaveBeenCalledWith(
        'Unable to enqueue the not published resources reminder',
        {
          error: new Error('queue unavailable'),
          serviceDefinitionId: expect.any(String),
        }
      );
    });

    it('should leave the author email empty when the uploader cannot be loaded', async () => {
      // Given a document whose uploader is not returned by the user query
      vi.spyOn(UserDomain, 'loadEmailsByIds').mockResolvedValue([]);
      await createNotPublished({
        name: 'orphan author',
        status: DocumentStatus.Draft,
        serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
        type: OPENCTI_CUSTOM_DASHBOARD_DOCUMENT_TYPE,
        uploaderId: AUTHOR.ID,
        createdAt: new Date('2026-01-01T00:00:00Z'),
      });

      // When
      await DocumentApp.sendResourceNotPublishedReminder();

      // Then
      expect(sendSpy.mock.calls[0]?.[1]).toMatchObject({
        payload: {
          resources: [{ name: 'orphan author', author_email: null }],
        },
      });
    });

    it('should leave the type empty when an integration has a missing or unrecognized integration type', async () => {
      // Given an integration without type metadata and one with an unknown type
      await createNotPublished({
        name: 'no type',
        status: DocumentStatus.Draft,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        createdAt: new Date('2026-01-01T00:00:00Z'),
      });
      const unknownType = await createNotPublished({
        name: 'unknown type',
        status: DocumentStatus.Draft,
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        createdAt: new Date('2026-01-02T00:00:00Z'),
      });
      await TestHelper.documentMetadata.create({
        document_id: unknownType.id,
        key: DocumentMetadataKeyCode.IntegrationType,
        value: 'not_an_integration_type',
      });

      // When
      await DocumentApp.sendResourceNotPublishedReminder();

      // Then
      expect(sendSpy.mock.calls[0]?.[1]).toMatchObject({
        payload: {
          resources: [
            { name: 'no type', type: null },
            { name: 'unknown type', type: null },
          ],
        },
      });
    });

    it('should load the authors and the integration types in batches, not once per document', async () => {
      // Given several documents of different authors
      const loadEmailsSpy = vi.spyOn(UserDomain, 'loadEmailsByIds');
      const integrationTypeSpy = vi.spyOn(
        DocumentMetadataDomain,
        'buildIntegrationTypeQuery'
      );
      await Promise.all(
        [AUTHOR.ID, OTHER_AUTHOR.ID, AUTHOR.ID].map((uploaderId, index) =>
          createNotPublished({
            name: `batch-${index}`,
            status: DocumentStatus.Draft,
            serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
            type: OPENCTI_CUSTOM_DASHBOARD_DOCUMENT_TYPE,
            uploaderId,
            createdAt: new Date('2026-01-01T00:00:00Z'),
          })
        )
      );

      // When
      await DocumentApp.sendResourceNotPublishedReminder();

      // Then
      expect(loadEmailsSpy).toHaveBeenCalledTimes(1);
      expect(loadEmailsSpy.mock.calls[0]?.[0]).toHaveLength(2);
      expect(integrationTypeSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('deleteDocument', () => {
    it('should refuse a caller acting in another organization than the owner of the document', async () => {
      // Given
      const document = await TestHelper.document.create({
        name: 'document to keep',
        service_instance_id: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
        uploader_organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
      });

      // When
      const call = DocumentApp.deleteDocument(
        document.id,
        SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID
      );

      // Then
      await expect(call).rejects.toThrow(ErrorCode.ForbiddenAccess);
      expect(
        await DocumentDomain.loadDocumentBy({ id: document.id })
      ).toBeDefined();
    });

    it('should delegate the news feed item deletion to NewsFeedApp.deleteResourceNewsFeed', async () => {
      // Given
      const deleteResourceNewsFeedSpy = vi
        .spyOn(NewsFeedApp, 'deleteResourceNewsFeed')
        .mockResolvedValue();
      const document = await TestHelper.document.create({
        name: 'document to delete',
        service_instance_id: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
      });

      // When
      await DocumentApp.deleteDocument(
        document.id,
        SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID
      );

      // Then
      expect(deleteResourceNewsFeedSpy).toHaveBeenCalledOnce();
      expect(deleteResourceNewsFeedSpy).toHaveBeenCalledWith({
        documentId: document.id,
      });
    });

    it('should delegate the news feed item deletion when the file cleanup fails', async () => {
      // Given
      const deleteResourceNewsFeedSpy = vi
        .spyOn(NewsFeedApp, 'deleteResourceNewsFeed')
        .mockResolvedValue();
      vi.spyOn(MinIOClient, 'deleteFile').mockRejectedValue(
        new Error('cleanup-failed')
      );
      const document = await TestHelper.document.create({
        name: 'document to delete',
        minio_name: minioFileMock.minioName,
        service_instance_id: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
      });

      // When
      await expect(
        DocumentApp.deleteDocument(
          document.id,
          SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID
        )
      ).rejects.toThrow('cleanup-failed');

      // Then
      expect(deleteResourceNewsFeedSpy).toHaveBeenCalledWith({
        documentId: document.id,
      });
    });
  });

  describe('loadDocument', () => {
    afterEach(async () => {
      await TestHelper.serviceInstanceScene.cleanupAll();
    });

    it('should return the document with elastic search counters', async () => {
      // Given
      const document = await TestHelper.document.createInStatus({
        input: {
          uploader_id: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID,
          name: 'myCustomDashboard',
          description: 'description',
          short_description: 'short_description',
          meta_description: TEST_META_DESCRIPTIONS.DEFAULT,
          slug: 'slug',
          status: DocumentStatus.Published,
        },
        metadata: [
          { key: DocumentMetadataKeyCode.ProductVersion, value: '1.2.3' },
        ],
        serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
        sourceDocument: mockUpload,
      });

      const documentId = document!.id;

      vi.spyOn(TelemetryApp, 'countEventsByDocumentId').mockImplementation(
        async (eventType: TelemetryEventType, calledDocumentId: string) => {
          if (
            calledDocumentId === documentId &&
            eventType === TelemetryEventType.DOWNLOAD
          )
            return 5;
          if (
            calledDocumentId === documentId &&
            eventType === TelemetryEventType.SHARE
          )
            return 12;
          return 0; // default
        }
      );

      // When
      const documentLoaded = await DocumentApp.loadDocument(
        documentId,
        SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID
      );

      // Then
      expect(documentLoaded.download_number).toBe(5);
      expect(documentLoaded.share_number).toBe(12);
    });

    it('should throw DocumentNotFound for a document of a private service instance the organization is not subscribed to', async () => {
      // Given
      const { serviceInstance } = await TestHelper.serviceInstanceScene.create({
        isPublic: false,
      });
      const document = await TestHelper.document.create({
        service_instance_id: serviceInstance.id,
        status: DocumentStatus.Published,
      });

      // When
      const call = DocumentApp.loadDocument(document.id, serviceInstance.id);

      // Then
      await expect(call).rejects.toThrow(ErrorCode.DocumentNotFound);
    });

    it('should throw DocumentNotFound when the service instance is not the one of the document', async () => {
      // Given
      const document = await TestHelper.document.create({
        service_instance_id: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
        status: DocumentStatus.Published,
      });

      // When
      const call = DocumentApp.loadDocument(
        document.id,
        SERVICES.INSTANCES.CUSTOM_VIEWS.ID
      );

      // Then
      await expect(call).rejects.toThrow(ErrorCode.DocumentNotFound);
    });
  });

  describe('loadReadableDocument', () => {
    it('should return the document of a public service instance', async () => {
      // Given
      const document = await TestHelper.document.create({
        service_instance_id: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
        status: DocumentStatus.Published,
      });

      // When
      const result = await DocumentApp.loadReadableDocument(
        document.id,
        SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID
      );

      // Then
      expect(result).toMatchObject({
        id: document.id,
        service_instance_id: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
      });
    });

    it('should throw DocumentNotFound for an unknown document', async () => {
      // When
      const call = DocumentApp.loadReadableDocument(
        uuidv4() as Document['id'],
        SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID
      );

      // Then
      await expect(call).rejects.toThrow(ErrorCode.DocumentNotFound);
    });

    describe('publication rule on a manageable service', () => {
      it.each`
        description                                        | capabilities                   | status                         | expectedFound
        ${'hide a draft from a user without UPLOAD'}       | ${[]}                          | ${DocumentStatus.Draft}        | ${false}
        ${'hide an in validation document without UPLOAD'} | ${[]}                          | ${DocumentStatus.InValidation} | ${false}
        ${'return a published document without UPLOAD'}    | ${[]}                          | ${DocumentStatus.Published}    | ${true}
        ${'return a draft to a user with UPLOAD'}          | ${[ServiceRestriction.Upload]} | ${DocumentStatus.Draft}        | ${true}
      `(
        'should $description',
        async ({
          capabilities,
          status,
          expectedFound,
        }: {
          capabilities: ServiceRestriction[];
          status: DocumentStatus;
          expectedFound: boolean;
        }) => {
          // Given
          vi.spyOn(
            UserServiceCapabilityHelper,
            'loadCapabilities'
          ).mockResolvedValue(capabilities);
          const document = await TestHelper.document.create({
            service_instance_id: INTEGRATION_SERVICE_INSTANCE_ID,
            status,
          });

          // When
          const call = DocumentApp.loadReadableDocument(
            document.id,
            INTEGRATION_SERVICE_INSTANCE_ID
          );

          // Then
          if (expectedFound) {
            await expect(call).resolves.toMatchObject({ id: document.id });
          } else {
            await expect(call).rejects.toThrow(ErrorCode.DocumentNotFound);
          }
        }
      );

      it('should return a draft to a platform administrator', async () => {
        // Given
        requestContext.set(requestContextAdminUser);
        const document = await TestHelper.document.create({
          service_instance_id: INTEGRATION_SERVICE_INSTANCE_ID,
          status: DocumentStatus.Draft,
        });

        // When
        const result = await DocumentApp.loadReadableDocument(
          document.id,
          INTEGRATION_SERVICE_INSTANCE_ID
        );

        // Then
        expect(result).toMatchObject({ id: document.id });
      });
    });

    describe('when the releases service is public', () => {
      beforeEach(async () => {
        await TestHelper.serviceInstance.update(
          { id: XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID },
          { public: true }
        );
      });

      afterEach(async () => {
        await TestHelper.serviceInstance.update(
          { id: XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID },
          { public: false }
        );
      });

      it('should throw DocumentNotFound when the document is a release image', async () => {
        // Given
        const image = await TestHelper.document.create({
          type: PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE,
          service_instance_id: XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID,
          status: DocumentStatus.Published,
        });

        // When
        const call = DocumentApp.loadReadableDocument(
          image.id,
          XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID
        );

        // Then
        await expect(call).rejects.toThrow(ErrorCode.DocumentNotFound);
      });
    });
  });

  describe('loadPublicDocumentBySlug', () => {
    it('should throw when service definition is not found', async () => {
      // When
      const call = DocumentApp.loadPublicDocumentBySlug(
        uuidv4() as ServiceInstanceId,
        'slug'
      );

      // Then
      await expect(call).rejects.toThrow(ErrorCode.ServiceDefinitionNotFound);
    });

    it('should return the document with elastic search counters', async () => {
      // Given
      const document = await TestHelper.document.createInStatus({
        input: {
          uploader_id: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID,
          name: 'myCustomDashboard',
          description: 'description',
          short_description: 'short_description',
          meta_description: TEST_META_DESCRIPTIONS.DEFAULT,
          slug: 'slug',
          status: DocumentStatus.Published,
        },
        metadata: [
          { key: DocumentMetadataKeyCode.ProductVersion, value: '1.2.3' },
        ],
        serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
        sourceDocument: mockUpload,
      });

      const documentId = document!.id;

      vi.spyOn(TelemetryApp, 'countEventsByDocumentId').mockImplementation(
        async (eventType: TelemetryEventType, calledDocumentId: string) => {
          if (
            calledDocumentId === documentId &&
            eventType === TelemetryEventType.DOWNLOAD
          )
            return 5;
          if (
            calledDocumentId === documentId &&
            eventType === TelemetryEventType.SHARE
          )
            return 12;
          return 0; // default
        }
      );

      // When
      const documentLoaded = await DocumentApp.loadPublicDocumentBySlug(
        SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
        document!.slug!
      );

      // Then
      expect(documentLoaded.download_number).toBe(5);
      expect(documentLoaded.share_number).toBe(12);
    });
  });

  describe('loadPublicDocumentsByServiceSlug', () => {
    it('should throw when service definition is not found', async () => {
      // When
      const call = DocumentApp.loadPublicDocumentsByServiceSlug('unknown-slug');

      // Then
      await expect(call).rejects.toThrow(ErrorCode.ServiceDefinitionNotFound);
    });

    it('should return the documents', async () => {
      // Given
      const loadSeoDocumentsByServiceSlugSpy = vi
        .spyOn(DocumentDomain, 'loadSeoDocumentsByServiceSlug')
        .mockResolvedValue([{}]);

      // When
      await DocumentApp.loadPublicDocumentsByServiceSlug(
        SERVICES.INSTANCES.CUSTOM_DASHBOARDS.SLUG
      );

      // Then
      expect(loadSeoDocumentsByServiceSlugSpy).toHaveBeenCalledWith(
        OPENCTI_CUSTOM_DASHBOARD_DOCUMENT_TYPE,
        SERVICES.INSTANCES.CUSTOM_DASHBOARDS.SLUG,
        CUSTOM_DASHBOARD_METADATA_KEYS
      );
    });
  });

  describe('loadPublicDocumentSlugsByServiceSlug', () => {
    it('should throw when service definition is not found', async () => {
      // When
      const call =
        DocumentApp.loadPublicDocumentSlugsByServiceSlug('unknown-slug');

      // Then
      await expect(call).rejects.toThrow(ErrorCode.ServiceDefinitionNotFound);
    });

    it('should return the document slugs without hydrating metadata', async () => {
      // Given
      const loadSeoDocumentSlugsByServiceSlugSpy = vi
        .spyOn(DocumentDomain, 'loadSeoDocumentSlugsByServiceSlug')
        .mockResolvedValue([{}]);

      // When
      await DocumentApp.loadPublicDocumentSlugsByServiceSlug(
        SERVICES.INSTANCES.CUSTOM_DASHBOARDS.SLUG
      );

      // Then
      expect(loadSeoDocumentSlugsByServiceSlugSpy).toHaveBeenCalledWith(
        OPENCTI_CUSTOM_DASHBOARD_DOCUMENT_TYPE,
        SERVICES.INSTANCES.CUSTOM_DASHBOARDS.SLUG
      );
    });
  });

  describe('loadDocuments visibility', () => {
    let privateServiceInstance: ServiceInstance;

    beforeEach(async () => {
      const seededInstance = await TestHelper.serviceInstance.load({
        id: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
      });
      privateServiceInstance = await TestHelper.serviceInstance.create({
        service_definition_id: seededInstance!.service_definition_id,
        public: false,
        slug: `private-${uuidv4()}`,
      });
      await TestHelper.document.createWholeDocument({
        serviceInstanceId: privateServiceInstance.id,
        metadata: [
          { key: DocumentMetadataKeyCode.ProductVersion, value: '1.2.3' },
        ],
      });
    });

    afterEach(async () => {
      await TestHelper.subscription.delete({
        service_instance_id: privateServiceInstance.id,
      });
      await TestHelper.serviceInstance.delete({
        id: privateServiceInstance.id,
      });
    });

    it('should not return documents of a private service instance the organization is not subscribed to', async () => {
      const result = await DocumentApp.loadDocuments({
        serviceInstanceId: privateServiceInstance.id,
      });

      expect(result.edges).toHaveLength(0);
    });

    it('should return documents of a private service instance the organization is subscribed to', async () => {
      await TestHelper.subscription.create({
        service_instance_id: privateServiceInstance.id,
        organization_id: requestContextSimpleUserFiligran2.user
          .selected_organization_id as OrganizationId,
      });

      const result = await DocumentApp.loadDocuments({
        serviceInstanceId: privateServiceInstance.id,
      });

      expect(result.edges).toHaveLength(1);
    });
  });

  describe('loadDocuments with metadataKeysOverride', () => {
    it('should throw when service definition is not found', async () => {
      // When
      const call = DocumentApp.loadDocuments(
        {
          serviceInstanceId:
            '00000000-0000-0000-0000-000000000000' as ServiceInstanceId,
        },
        [DocumentMetadataKeyCode.IntegrationType]
      );

      // Then
      await expect(call).rejects.toThrow(ErrorCode.ServiceDefinitionNotFound);
    });

    it('should load documents with the caller-provided metadata keys instead of the service definition default', async () => {
      // Given
      const loadParentDocumentsByServiceInstanceSpy = vi
        .spyOn(DocumentDomain, 'loadParentDocumentsByServiceInstance')
        .mockResolvedValue({
          edges: [],
          pageInfo: { hasNextPage: false, hasPreviousPage: false },
          totalCount: 0,
        });
      const input = {
        serviceInstanceId: SERVICES.INSTANCES.INTEGRATIONS.ID,
      };
      const metadataKeys = [DocumentMetadataKeyCode.IntegrationType];

      // When
      await DocumentApp.loadDocuments(input, metadataKeys);

      // Then
      expect(loadParentDocumentsByServiceInstanceSpy).toHaveBeenCalledWith(
        OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        input,
        metadataKeys
      );
    });
  });

  describe('loadPublicDocuments', () => {
    it('should throw if service definition is not found', async () => {
      // Given
      vi.spyOn(
        ServiceDefinitionDomain,
        'loadServiceDefinitionByServiceInstance'
      ).mockResolvedValue(undefined);
      const input = { serviceInstanceId: 'invalid-id', slug: 'test-slug' };

      // When
      const call = DocumentApp.loadPublicDocuments(
        input as QueryPublicDocumentsArgs
      );
      // Then
      await expect(call).rejects.toThrow(ErrorCode.ServiceDefinitionNotFound);
    });

    it('should call DocumentDomain.loadPaginatedSeoDocumentsByServiceSlug with correct params', async () => {
      // Given
      const mockServiceDefinition = {
        identifier: ServiceDefinitionIdentifier.OpenctiCustomDashboards,
      };
      vi.spyOn(
        ServiceDefinitionDomain,
        'loadServiceDefinitionByServiceInstance'
      ).mockResolvedValue(mockServiceDefinition as ServiceDefinition);
      const loadPaginatedSeoDocumentsSpy = vi
        .spyOn(DocumentDomain, 'loadPaginatedSeoDocumentsByServiceSlug')
        .mockResolvedValue({
          edges: [],
          pageInfo: { hasNextPage: false, hasPreviousPage: false },
          totalCount: 0,
        });
      const input = {
        serviceInstanceId: 'valid-id',
        slug: 'test-slug',
        page: 1,
        pageSize: 10,
      };

      // When
      await DocumentApp.loadPublicDocuments(
        input as unknown as QueryPublicDocumentsArgs
      );

      // Then
      expect(loadPaginatedSeoDocumentsSpy).toHaveBeenCalledWith(
        'opencti_custom_dashboard',
        'test-slug',
        { page: 1, pageSize: 10, serviceInstanceId: 'valid-id' },
        [DocumentMetadataKeyCode.ProductVersion]
      );
    });
  });
  describe('createDocumentWithChildrenAndMetadata', () => {
    beforeEach(async () => {
      await TestHelper.objectUseCase.delete({});
    });

    it('should create a document without linking any use case when use_cases is omitted', async () => {
      // When
      const document = await DocumentApp.createDocumentWithChildrenAndMetadata(
        {
          name: 'Document without use cases',
          description: 'description',
          service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
          type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
          status: DocumentStatus.Published,
        },
        []
      );

      // Then
      const links = await TestHelper.objectUseCase.load({
        object_id: document.id,
      });
      expect(links).toHaveLength(0);
    });

    it('should create and link use cases by name when use_cases is provided', async () => {
      // When
      const document = await DocumentApp.createDocumentWithChildrenAndMetadata(
        {
          name: 'Document with use cases',
          description: 'description',
          service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
          type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
          status: DocumentStatus.Published,
          use_cases: [
            TEST_USE_CASES.DETECTION.NAME,
            TEST_USE_CASES.RESPONSE.NAME,
          ],
        },
        []
      );

      // Then
      const links = await TestHelper.objectUseCase.load({
        object_id: document.id,
      });
      expect(links).toHaveLength(2);
      expect(links?.map((link) => link.use_case_id)).toEqual(
        expect.arrayContaining([
          TEST_USE_CASES.DETECTION.ID,
          TEST_USE_CASES.RESPONSE.ID,
        ])
      );
    });

    it('should reuse an existing use case by name (case-insensitive) rather than duplicating it', async () => {
      // When
      const document = await DocumentApp.createDocumentWithChildrenAndMetadata(
        {
          name: 'Document reusing use case',
          description: 'description',
          service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
          type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
          status: DocumentStatus.Published,
          use_cases: ['detection'],
        },
        []
      );

      // Then — no duplicate "Detection" use case was created
      const detectionUseCases = await TestHelper.useCase.loadAll({
        name: TEST_USE_CASES.DETECTION.NAME,
      });
      expect(detectionUseCases).toHaveLength(1);

      const links = await TestHelper.objectUseCase.load({
        object_id: document.id,
      });
      expect(links).toHaveLength(1);
      expect(links?.[0]).toMatchObject({
        object_id: document.id,
        use_case_id: TEST_USE_CASES.DETECTION.ID,
      });
    });
  });

  describe('upsertDocumentWithExternalImage', () => {
    const metadataKeys = [
      {
        key: DocumentMetadataKeyCode.IntegrationType,
        value: IntegrationType.ThirdPartyIntegration,
      },
      { key: DocumentMetadataKeyCode.VendorUrl, value: 'https://example.com' },
    ] as unknown as DocumentMetadataKeys<ThirdPartyIntegration>;

    it('should create a new document with an external image', async () => {
      // Given
      const input = {
        ...documentData,
        uploader_id: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID,
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
      };

      // When
      const doc = await DocumentApp.upsertDocumentWithExternalImage(
        OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        input,
        mockUpload,
        metadataKeys,
        FiligranProduct.Opencti
      );
      const children = await DocumentChildrenDomain.loadChildrenDocuments(
        doc.id
      );
      // Then
      expect(doc).toMatchObject({
        id: expect.any(String),
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        file_name: null,
      });
      expect(children).toHaveLength(1);
      expect(children[0]).toMatchObject({
        source_type: DocumentSourceType.External,
        minio_name: minioFileMock.minioName,
      });
    });

    it('should update an existing document and replace external image', async () => {
      // Given
      // First create
      const input = {
        ...documentData,
        uploader_id: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID,
        slug: 'unique-slug',
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
      };
      vi.spyOn(DocumentUploadsHelper, 'processUploads').mockResolvedValue([
        {
          ...minioFileMock,
          fileName: 'new-image.png',
        },
      ]);
      const newFileUpload = {
        ...mockUpload,
        file: { ...mockFileUpload, filename: 'new-image.png' },
      };
      // When
      const doc1 = await DocumentApp.upsertDocumentWithExternalImage(
        'integration',
        input,
        mockUpload,
        metadataKeys,
        FiligranProduct.Opencti
      );
      // Update with new image
      const doc2 = await DocumentApp.upsertDocumentWithExternalImage(
        'integration',
        input,
        newFileUpload,
        metadataKeys,
        FiligranProduct.Opencti
      );
      const children = await DocumentChildrenDomain.loadChildrenDocuments(
        doc2.id
      );

      // Then
      expect(doc2.id).toBe(doc1.id);

      expect(children).toHaveLength(1);
      expect(children[0]).toMatchObject({
        source_type: DocumentSourceType.External,
        file_name: 'new-image.png',
      });
    });

    describe('obsolete external image files', () => {
      const input = {
        ...documentData,
        uploader_id: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID,
        slug: 'obsolete-files-slug',
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
      };

      const upsertWithFile = async (minioName: string) => {
        vi.spyOn(DocumentUploadsHelper, 'processUploads').mockResolvedValue([
          { ...minioFileMock, minioName },
        ]);
        return DocumentApp.upsertDocumentWithExternalImage(
          'integration',
          input,
          mockUpload,
          metadataKeys,
          FiligranProduct.Opencti
        );
      };

      it('should delete the replaced file once the transaction is committed', async () => {
        // Given
        await upsertWithFile('first-file');
        const inTransactionOnDelete: boolean[] = [];
        vi.spyOn(MinIOClient, 'deleteFile').mockImplementation(async () => {
          inTransactionOnDelete.push(databaseContext.isInTransaction());
        });

        // When
        const doc = await upsertWithFile('second-file');

        // Then
        expect(MinIOClient.deleteFile).toHaveBeenCalledTimes(1);
        expect(MinIOClient.deleteFile).toHaveBeenCalledWith('first-file');
        expect(inTransactionOnDelete).toEqual([false]);
        const children = await DocumentChildrenDomain.loadChildrenDocuments(
          doc.id
        );
        expect(children[0]).toMatchObject({ minio_name: 'second-file' });
      });

      it('should keep the replaced file when the upsert fails', async () => {
        // Given
        await upsertWithFile('first-file');
        vi.spyOn(MinIOClient, 'deleteFile').mockClear();
        vi.spyOn(DocumentApp, 'replaceExternalImage').mockRejectedValueOnce(
          new Error('upsert failed')
        );

        // When
        await expect(upsertWithFile('second-file')).rejects.toThrow(
          'upsert failed'
        );

        // Then
        expect(MinIOClient.deleteFile).not.toHaveBeenCalled();
      });

      it('should not fail the upsert when deleting the replaced file fails', async () => {
        // Given
        await upsertWithFile('first-file');
        vi.spyOn(MinIOClient, 'deleteFile').mockRejectedValue(
          new Error('storage down')
        );

        // When
        const doc = await upsertWithFile('second-file');

        // Then
        const children = await DocumentChildrenDomain.loadChildrenDocuments(
          doc.id
        );
        expect(children[0]).toMatchObject({ minio_name: 'second-file' });
      });
    });

    describe('use_cases linking', () => {
      beforeEach(async () => {
        await TestHelper.objectUseCase.delete({});
      });

      it('should link use cases by name when creating a new document', async () => {
        // Given
        const input = {
          ...documentData,
          uploader_id: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID,
          slug: 'use-case-create-slug',
          service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
          use_cases: [TEST_USE_CASES.DETECTION.NAME],
        };

        // When
        const doc = await DocumentApp.upsertDocumentWithExternalImage(
          OPENCTI_INTEGRATION_DOCUMENT_TYPE,
          input,
          mockUpload,
          metadataKeys,
          FiligranProduct.Opencti
        );

        // Then
        const links = await TestHelper.objectUseCase.load({
          object_id: doc.id,
        });
        expect(links).toHaveLength(1);
        expect(links?.[0]).toMatchObject({
          object_id: doc.id,
          use_case_id: TEST_USE_CASES.DETECTION.ID,
        });
      });

      it('should replace previous use-case links with the new ones on update', async () => {
        // Given — first create with "Detection"
        const input = {
          ...documentData,
          uploader_id: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID,
          slug: 'use-case-update-slug',
          service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
          use_cases: [TEST_USE_CASES.DETECTION.NAME],
        };
        const doc1 = await DocumentApp.upsertDocumentWithExternalImage(
          OPENCTI_INTEGRATION_DOCUMENT_TYPE,
          input,
          mockUpload,
          metadataKeys,
          FiligranProduct.Opencti
        );

        // When — update with "Response" instead
        const doc2 = await DocumentApp.upsertDocumentWithExternalImage(
          OPENCTI_INTEGRATION_DOCUMENT_TYPE,
          { ...input, use_cases: [TEST_USE_CASES.RESPONSE.NAME] },
          mockUpload,
          metadataKeys,
          FiligranProduct.Opencti
        );

        // Then
        expect(doc2.id).toBe(doc1.id);
        const links = await TestHelper.objectUseCase.load({
          object_id: doc2.id,
        });
        expect(links).toHaveLength(1);
        expect(links?.[0]).toMatchObject({
          object_id: doc2.id,
          use_case_id: TEST_USE_CASES.RESPONSE.ID,
        });
      });

      it('should leave existing use-case links untouched when the update omits use_cases', async () => {
        // Given — first create with "Detection"
        const input = {
          ...documentData,
          uploader_id: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID,
          slug: 'use-case-unchanged-slug',
          service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
          use_cases: [TEST_USE_CASES.DETECTION.NAME],
        };
        const doc1 = await DocumentApp.upsertDocumentWithExternalImage(
          OPENCTI_INTEGRATION_DOCUMENT_TYPE,
          input,
          mockUpload,
          metadataKeys,
          FiligranProduct.Opencti
        );

        // When — update without use_cases at all
        // NOTE: unlike `updateDocument` (which clears links when `use_cases`
        // is explicitly undefined), `upsertDocument` only touches links when
        // `use_cases?.length` is truthy — this is the current, intentional
        // behavior being verified here.
        const { use_cases: _useCases, ...inputWithoutUseCases } = input;
        const doc2 = await DocumentApp.upsertDocumentWithExternalImage(
          OPENCTI_INTEGRATION_DOCUMENT_TYPE,
          inputWithoutUseCases,
          mockUpload,
          metadataKeys,
          FiligranProduct.Opencti
        );

        // Then — the original "Detection" link is still present
        expect(doc2.id).toBe(doc1.id);
        const links = await TestHelper.objectUseCase.load({
          object_id: doc2.id,
        });
        expect(links).toHaveLength(1);
        expect(links?.[0]).toMatchObject({
          object_id: doc2.id,
          use_case_id: TEST_USE_CASES.DETECTION.ID,
        });
      });
    });
  });

  describe('replaceExternalImage', () => {
    let parentId: DocumentId;
    let oldExternalId: DocumentId;
    let oldInternalId: DocumentId;

    const insertImage = async (
      source_type: DocumentSourceType,
      minio_name: string
    ) => {
      const id = uuidv4() as DocumentId;
      await TestHelper.document.create({
        id,
        type: 'image',
        source_type,
        minio_name,
        mime_type: 'image/png',
        name: 'Test Image',
        uploader_id: ADMIN_UUID,
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
      });
      await TestHelper.documentChildren.create({
        parent_document_id: parentId,
        child_document_id: id,
      });
      return id;
    };

    const loadParent = () => TestHelper.document.load({ id: parentId });

    const mockNewLogo = (minioName: string) =>
      vi.spyOn(DocumentUploadsHelper, 'processUploads').mockResolvedValue([
        {
          minioName,
          mimeType: 'image/png',
          fileName: 'new-image.png',
        },
      ]);

    beforeEach(async () => {
      parentId = uuidv4() as DocumentId;
      await TestHelper.document.create({
        id: parentId,
        type: 'folder',
        source_type: DocumentSourceType.Internal,
        minio_name: 'parent-folder',
        name: 'Parent',
        uploader_id: ADMIN_UUID,
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
      });
      oldExternalId = await insertImage(
        DocumentSourceType.External,
        'old-external'
      );
      oldInternalId = await insertImage(
        DocumentSourceType.Internal,
        'old-internal'
      );
      mockNewLogo('new-minio');
    });

    afterEach(async () => {
      await TestHelper.documentChildren.delete({});
    });

    it('should replace the external image file in place, keeping its id, and return the old file as obsolete', async () => {
      // When
      const obsoleteMinioNames = await DocumentApp.replaceExternalImage(
        await loadParent(),
        mockUpload
      );

      // Then
      const externalImages =
        await DocumentChildrenDomain.loadExternalImageFiles(parentId);
      expect(externalImages).toMatchObject([
        { id: oldExternalId, minio_name: 'new-minio' },
      ]);
      const internalImage = await TestHelper.document.load({
        id: oldInternalId,
      });
      expect(internalImage.minio_name).toBe('old-internal');
      expect(obsoleteMinioNames).toEqual(['old-external']);
    });

    it('should not return the file as obsolete when the new upload points to the same file', async () => {
      // Given
      mockNewLogo('old-external');

      // When
      const obsoleteMinioNames = await DocumentApp.replaceExternalImage(
        await loadParent(),
        mockUpload
      );

      // Then
      expect(obsoleteMinioNames).toEqual([]);
    });

    it('should keep the oldest external image and return the duplicates as obsolete', async () => {
      // Given
      await insertImage(DocumentSourceType.External, 'duplicate-external');

      // When
      const obsoleteMinioNames = await DocumentApp.replaceExternalImage(
        await loadParent(),
        mockUpload
      );

      // Then
      const externalImages =
        await DocumentChildrenDomain.loadExternalImageFiles(parentId);
      expect(externalImages).toHaveLength(1);
      expect(externalImages[0]!.id).toBe(oldExternalId);
      expect(obsoleteMinioNames).toHaveLength(2);
      expect(obsoleteMinioNames).toEqual(
        expect.arrayContaining(['duplicate-external', 'old-external'])
      );
    });

    it('should not return the file of a duplicate that shares the new upload key as obsolete', async () => {
      // Given
      mockNewLogo('shared-key');
      await insertImage(DocumentSourceType.External, 'shared-key');

      // When
      const obsoleteMinioNames = await DocumentApp.replaceExternalImage(
        await loadParent(),
        mockUpload
      );

      // Then
      const externalImages =
        await DocumentChildrenDomain.loadExternalImageFiles(parentId);
      expect(externalImages).toHaveLength(1);
      expect(externalImages[0]!.minio_name).toBe('shared-key');
      expect(obsoleteMinioNames).toEqual(['old-external']);
    });

    it('should delete the external images when there is no new logo', async () => {
      // Given
      vi.spyOn(DocumentUploadsHelper, 'processUploads').mockResolvedValue([]);

      // When
      const obsoleteMinioNames = await DocumentApp.replaceExternalImage(
        await loadParent(),
        mockUpload
      );

      // Then
      expect(
        await DocumentChildrenDomain.loadExternalImageFiles(parentId)
      ).toEqual([]);
      expect(obsoleteMinioNames).toEqual(['old-external']);
    });

    it('should create the external image when there is none yet', async () => {
      // Given
      await TestHelper.document.update(
        { id: oldExternalId },
        { source_type: DocumentSourceType.Internal }
      );

      // When
      const obsoleteMinioNames = await DocumentApp.replaceExternalImage(
        await loadParent(),
        mockUpload
      );

      // Then
      const externalImages =
        await DocumentChildrenDomain.loadExternalImageFiles(parentId);
      expect(externalImages).toHaveLength(1);
      expect(externalImages[0]!.minio_name).toBe('new-minio');
      expect(obsoleteMinioNames).toEqual([]);
    });

    it('should not affect the external image of another parent', async () => {
      // Given
      const otherParentId = uuidv4() as DocumentId;
      await TestHelper.document.create({
        id: otherParentId,
        type: 'folder',
        source_type: DocumentSourceType.Internal,
        name: 'Other parent',
        uploader_id: ADMIN_UUID,
      });
      const otherChildId = uuidv4() as DocumentId;
      await TestHelper.document.create({
        id: otherChildId,
        type: 'image',
        source_type: DocumentSourceType.External,
        minio_name: 'other-minio',
        name: 'Other image',
        uploader_id: ADMIN_UUID,
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
      });
      await TestHelper.documentChildren.create({
        parent_document_id: otherParentId,
        child_document_id: otherChildId,
      });

      // When
      await DocumentApp.replaceExternalImage(await loadParent(), mockUpload);

      // Then
      expect(
        await DocumentChildrenDomain.loadExternalImageFiles(otherParentId)
      ).toMatchObject([{ id: otherChildId, minio_name: 'other-minio' }]);
    });

    it('should throw when the document has no service instance', async () => {
      // Given
      const doc = { ...(await loadParent()), service_instance_id: null };

      // When / Then
      await expect(
        DocumentApp.replaceExternalImage(doc, mockUpload)
      ).rejects.toThrow(ErrorCode.ServiceInstanceNotFound);
    });
  });

  describe('loadNewestDocuments', () => {
    beforeEach(async () => {
      await DocumentApp.createDocumentWithChildrenAndMetadata(
        {
          name: 'OpenCTI integration',
          description: 'description',
          service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
          type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
          status: DocumentStatus.Published,
        },
        []
      );
      await DocumentApp.createDocumentWithChildrenAndMetadata(
        {
          name: 'OpenAEV scenario',
          description: 'description',
          service_instance_id: SERVICES.INSTANCES.OPENAEV_SCENARIOS.ID,
          type: OPENAEV_SCENARIO_DOCUMENT_TYPE,
          status: DocumentStatus.Published,
        },
        []
      );
    });

    it('should return only documents matching the given platformIdentifiers', async () => {
      // When
      const result = await DocumentApp.loadNewestDocuments(10, [
        PlatformIdentifier.Opencti,
      ]);

      // Then
      expect(result).toHaveLength(1);
      expect(result[0]?.name).toBe('OpenCTI integration');
    });

    it('should return all shareable documents when no platformIdentifiers are given', async () => {
      // When
      const result = await DocumentApp.loadNewestDocuments(10);

      // Then
      expect(result).toHaveLength(2);
    });

    it('should not include service_picture documents when no platformIdentifiers are given', async () => {
      // Given — a service picture (logo) document alongside the shareable ones created in beforeEach
      await DocumentApp.createDocumentWithChildrenAndMetadata(
        {
          name: 'Service logo',
          description: 'description',
          service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
          type: 'service_picture',
          status: DocumentStatus.Published,
        },
        []
      );

      // When — no platform filter provided (homepage / unauthenticated caller scenario)
      const result = await DocumentApp.loadNewestDocuments(10);

      // Then — only the 2 shareable docs from beforeEach should be returned;
      // the service_picture document must not leak through the unfiltered query
      expect(result.map((d) => d.name)).not.toContain('Service logo');
      expect(result).toHaveLength(2);
    });

    it('should enforce the 20-document cap when limit exceeds maximum', async () => {
      // Given
      const domainSpy = vi
        .spyOn(DocumentDomain, 'loadNewestDocuments')
        .mockResolvedValue([]);

      // When
      await DocumentApp.loadNewestDocuments(25);
      expect(domainSpy).toHaveBeenCalledWith(
        20,
        expect.any(Array),
        expect.any(Array)
      );
    });
  });
});

describe('loadMostDeployedDocuments', () => {
  const allShareableDocumentTypes = [
    ...ServiceDefinitionIdentifiersByPlatformIdentifier.values(),
  ]
    .flat()
    .map((identifier) => DocumentTypeMappedByServiceDefinition[identifier]);

  it('delegates to DocumentDomain with all shareable document types when no platform filter', async () => {
    const documents = [{ id: uuidv4() }] as never;
    const domainSpy = vi
      .spyOn(DocumentDomain, 'loadMostDeployedDocuments')
      .mockResolvedValue(documents);

    const result = await DocumentApp.loadMostDeployedDocuments(7);

    expect(result).toBe(documents);
    expect(domainSpy).toHaveBeenCalledWith(
      7,
      ALL_METADATA_KEYS,
      allShareableDocumentTypes
    );
  });

  it('maps platformIdentifiers to their document types', async () => {
    const domainSpy = vi
      .spyOn(DocumentDomain, 'loadMostDeployedDocuments')
      .mockResolvedValue([] as never);

    await DocumentApp.loadMostDeployedDocuments(5, [
      PlatformIdentifier.Openaev,
    ]);

    expect(domainSpy).toHaveBeenCalledWith(5, ALL_METADATA_KEYS, [
      OPENAEV_SCENARIO_DOCUMENT_TYPE,
    ]);
  });

  describe('loadLastDeployedOverview', () => {
    it('throws when the platform is not registered in the organization', async () => {
      vi.spyOn(RegistrationApp, 'loadRegisteredPlatform').mockResolvedValue(
        null
      );

      await expect(
        DocumentApp.loadLastDeployedOverview(
          4,
          'unknown-service-instance' as ServiceInstanceId
        )
      ).rejects.toThrow(ErrorCode.PlatformNotRegistered);
    });

    it('returns an empty overview when the registered platform has no deployments', async () => {
      vi.spyOn(RegistrationApp, 'loadRegisteredPlatform').mockResolvedValue({
        platform_id: 'platform-1',
        tenant_id: null,
      } as never);
      vi.spyOn(TelemetryApp, 'getLastDeployments').mockResolvedValue([]);

      const result = await DocumentApp.loadLastDeployedOverview(
        4,
        'service-instance-1' as ServiceInstanceId
      );

      expect(result).toEqual({ resources: [] });
    });

    it('returns the deployed overview containing documents when the platform has deployments', async () => {
      vi.spyOn(RegistrationApp, 'loadRegisteredPlatform').mockResolvedValue({
        platform_id: 'platform-1',
        tenant_id: null,
      } as never);

      vi.spyOn(TelemetryApp, 'getLastDeployments').mockResolvedValue([
        {
          resource_id: 'doc-1',
          deployed_at: '2023-01-01T12:00:00Z',
          user_id: 'user-1',
        },
      ] as never);

      vi.spyOn(
        DocumentDomain,
        'loadDocumentsWithMetadataByIds'
      ).mockResolvedValue([{ id: 'doc-1', name: 'Document A' }] as never);

      const result = await DocumentApp.loadLastDeployedOverview(
        4,
        'service-instance-1' as ServiceInstanceId
      );

      expect(result).toEqual({
        resources: [
          {
            document: { id: 'doc-1', name: 'Document A' },
            deployedAt: '2023-01-01T12:00:00Z',
            deployedById: 'user-1',
          },
        ],
      });
    });
  });
});
