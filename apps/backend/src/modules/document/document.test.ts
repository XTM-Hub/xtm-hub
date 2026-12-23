import { Readable } from 'stream';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { buildImageUpload } from '../../../tests/helper/image-upload.fixture';
import { TestHelper } from '../../../tests/helper/test.helper';
import {
  contextSimpleUserSecondOrga,
  GRAPHQL_RESOLVE_INFO,
  requestContextSimpleUserSecondOrga,
  SERVICES,
  TEST_ORGANIZATIONS,
} from '../../../tests/tests.const';
import {
  DocumentStatus,
  IntegrationType,
} from '../../__generated__/resolvers-types';
import { requestContext } from '../../context/request.context';
import { DocumentId } from '../../model/kanel/public/Document';
import { ServiceInstanceId } from '../../model/kanel/public/ServiceInstance';
import { PortalContext } from '../../model/portal-context';
import { MinIOClient } from '../../thirdparty/minio/client';
import { ErrorCode } from '../../utils/error/error.code';
import { PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE } from '../product-release/product-release.const';
import { OPENCTI_CUSTOM_DASHBOARD_DOCUMENT_TYPE } from '../shareable-resource/opencti/custom-dashboard/custom-dashboard.model';
import {
  CsvFeed,
  INTEGRATION_CSV_FEED_METADATA_KEYS,
  OPENCTI_INTEGRATION_DOCUMENT_TYPE,
} from '../shareable-resource/opencti/integration/integration.model';
import { TelemetryApp } from '../telemetry/telemetry.app';
import {
  TelemetryEventService,
  TelemetryEventServiceType,
  TelemetrySource,
} from '../telemetry/telemetry.const';
import { TelemetryEventType } from '../telemetry/telemetry.types';
import { DocumentApp } from './document.app';
import { DocumentHelper } from './document.helper';
import documentResolver from './document.resolver';

describe('should call S3 to send file', () => {
  it('should call S3', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(
      new Date('2023-01-01T00:00:00Z').getTime()
    );
    const mockInsertFileInMinio = vi
      .spyOn(MinIOClient, 'insertFile')
      .mockResolvedValueOnce('mocked response');

    const fileMock = {
      mimetype: 'mimeType',
      filename: 'name',
      encoding: 'utf8',
      createReadStream: () => Readable.from(['file content']),
    };

    await MinIOClient.sendFile(
      fileMock,
      'name',
      TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID,
      TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS
        .ID as unknown as ServiceInstanceId // unknown used because this id is an user id (#personalSpace)
    );

    const expectedResult = {
      Bucket: 'xtmhubbucket',
      Key: DocumentHelper.getDocumentName(fileMock.filename),
      Body: fileMock.createReadStream(),
      Metadata: {
        mimetype: 'mimeType',
        filename: 'name',
        encoding: 'utf8',
        Uploadinguserid: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID,
      },
    };
    expect(mockInsertFileInMinio).toHaveBeenCalledTimes(1);
    const callArguments = mockInsertFileInMinio?.mock?.calls?.[0]?.[0];
    expect(callArguments?.Bucket).toBe(expectedResult.Bucket);
    expect(callArguments?.Metadata).toMatchObject(expectedResult.Metadata);
  });
});

describe('uploadNewFile', () => {
  const STORED_MINIO_NAME = 'stored-picture';

  beforeEach(() => {
    vi.spyOn(MinIOClient, 'sendFile').mockResolvedValue({
      minioName: STORED_MINIO_NAME,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should delete the stored file and rethrow when the document cannot be created', async () => {
    // Given
    vi.spyOn(
      DocumentApp,
      'createDocumentWithChildrenAndMetadata'
    ).mockRejectedValue(new Error('insert failed'));
    const deleteFile = vi.spyOn(MinIOClient, 'deleteFile').mockResolvedValue();

    // When
    const upload = DocumentHelper.uploadNewFile(
      buildImageUpload(),
      SERVICES.INSTANCES.INTEGRATIONS.ID
    );

    // Then
    await expect(upload).rejects.toThrow('insert failed');
    expect(deleteFile).toHaveBeenCalledExactlyOnceWith(STORED_MINIO_NAME);
  });
});

describe('getFileName', () => {
  it('should set the correct fileName', () => {
    vi.spyOn(Date, 'now').mockReturnValue(
      new Date('2023-01-01T00:00:00Z').getTime()
    );
    const result = DocumentHelper.getDocumentName('test.pdf');
    expect(result).toEqual('test_1672531200000.pdf');
  });
});

describe('should normalize filename', () => {
  it('should send a normalized fileName', () => {
    const result = DocumentHelper.normalizeDocumentName('Naîà-méE&mo!');
    expect(result).toStrictEqual('naia-mee-mo');
  });
});

describe('documents loading', () => {
  beforeAll(async () => {
    await DocumentApp.createDocumentWithChildrenAndMetadata(
      {
        id: 'aefd2d32-adae-4329-b772-90a2fb8516ad' as DocumentId,
        uploader_id: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID,
        description: 'description',
        minio_name: 'minioName',
        file_name: 'filename',
        service_instance_id: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
        type: OPENCTI_CUSTOM_DASHBOARD_DOCUMENT_TYPE,
      },
      []
    );
    await DocumentApp.createDocumentWithChildrenAndMetadata(
      {
        id: '96847916-2f35-4402-8e64-888c5d5e8b7a' as DocumentId,
        uploader_id: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID,
        description: 'xdescription',
        minio_name: 'xminioName',
        file_name: 'xfilename',
        service_instance_id: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
        type: OPENCTI_CUSTOM_DASHBOARD_DOCUMENT_TYPE,
      },
      []
    );
  });

  it('should load all documents', async () => {
    const response = await documentResolver.Query!.documents!(
      {},
      {
        first: 50,
        searchTerm: '',
        orderBy: 'file_name',
        orderMode: 'asc',
        serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
      },
      contextSimpleUserSecondOrga as PortalContext,
      GRAPHQL_RESOLVE_INFO
    );
    expect(response?.totalCount).toStrictEqual('2');
    expect(response?.edges[0]?.node.file_name).toStrictEqual('filename');
    expect(response?.edges[1]?.node.file_name).toStrictEqual('xfilename');
  });

  it('should load all documents by desc order', async () => {
    const response = await documentResolver.Query.documents(
      {},
      {
        count: 50,
        searchTerm: '',
        orderBy: 'file_name',
        orderMode: 'desc',
        serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
      },
      contextSimpleUserSecondOrga
    );
    expect(response?.totalCount).toStrictEqual('2');
    expect(response?.edges[0].node.file_name).toStrictEqual('xfilename');
    expect(response?.edges[1].node.file_name).toStrictEqual('filename');
  });

  it('should filter documents', async () => {
    const response = await documentResolver.Query.documents(
      {},
      {
        first: 50,
        after: 0,
        searchTerm: 'xfi',
        orderBy: 'file_name',
        orderMode: 'asc',
        serviceInstanceId: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
      },
      contextSimpleUserSecondOrga
    );
    expect(response?.totalCount).toStrictEqual('1');
    expect(response?.edges[0].node.file_name).toStrictEqual('xfilename');
  });
});

describe('increment shared counter', () => {
  const documentId = '117804d0-2e0e-42f0-b87c-019de622f605';
  beforeEach(async () => {
    const testContext = {
      user: requestContextSimpleUserSecondOrga.user,
    };
    requestContext.set(testContext);
    await DocumentApp.createDocumentWithChildrenAndMetadata<CsvFeed>(
      {
        id: documentId as DocumentId,
        uploader_id: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID,
        name: 'Csv Feed',
        description: 'xdescription',
        minio_name: 'xminioName',
        file_name: 'csvfilename',
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        integration_type: IntegrationType.CsvFeed,
      },
      INTEGRATION_CSV_FEED_METADATA_KEYS
    );
    vi.spyOn(TelemetryApp, 'countEventsByDocumentId').mockImplementation(
      async (eventType: TelemetryEventType, documentId: string) => {
        if (
          documentId === documentId &&
          eventType === TelemetryEventType.DOWNLOAD
        )
          return 5;
        if (documentId === documentId && eventType === TelemetryEventType.SHARE)
          return 12;
        return 0; // default
      }
    );
  });

  afterEach(async () => {
    await TestHelper.document.delete({});
    vi.useRealTimers();
  });

  it('should send a share telemetry event for a logged user', async () => {
    vi.useFakeTimers();
    const date = new Date(Date.UTC(2025, 1, 3, 13, 12, 15));
    vi.setSystemTime(date);
    const telemetrySpy = vi
      .spyOn(TelemetryApp, 'sendTelemetryEvent')
      .mockResolvedValue();

    await documentResolver.Mutation.incrementShareNumberDocument(
      {},
      {
        documentId,
      },
      contextSimpleUserSecondOrga
    );
    expect(telemetrySpy).toHaveBeenCalledExactlyOnceWith({
      '@timestamp': '2025-02-03T13:12:15.000Z',
      event_type: TelemetryEventType.SHARE,
      organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
      organization_name: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
      organization_type: 'Professional',
      source: TelemetrySource.XTMHUB,
      user_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.SIMPLE.ID,
      service: TelemetryEventService.INTEGRATIONS_LIBRARY,
      service_type: TelemetryEventServiceType.CSV_FEEDS,
      resource_id: documentId,
      resource_title: 'Csv Feed',
    });
  });

  it('should send a share telemetry event for an anonymous user', async () => {
    vi.useFakeTimers();
    const date = new Date(Date.UTC(2025, 1, 3, 13, 12, 15));
    vi.setSystemTime(date);
    const telemetrySpy = vi
      .spyOn(TelemetryApp, 'sendTelemetryEvent')
      .mockResolvedValue();
    // An anonymous request: the share reads the user from the request context, whose default in tests is a signed-in user
    requestContext.set({});

    await documentResolver.Mutation.incrementShareNumberDocument(
      {},
      {
        documentId,
      },
      {}
    );
    expect(telemetrySpy).toHaveBeenCalledExactlyOnceWith({
      '@timestamp': '2025-02-03T13:12:15.000Z',
      event_type: TelemetryEventType.SHARE,
      organization_type: 'Public',
      source: TelemetrySource.XTMHUB,
      service: TelemetryEventService.INTEGRATIONS_LIBRARY,
      service_type: TelemetryEventServiceType.CSV_FEEDS,
      resource_id: documentId,
      resource_title: 'Csv Feed',
    });
  });

  it('should refuse to share a release image and send no telemetry event when the shared document is a release image', async () => {
    // Given
    const releaseImage = await TestHelper.document.create({
      type: PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE,
      mime_type: 'image/png',
      minio_name: 'release-image',
      // Shareable in every other respect, so only its type can refuse it
      service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
      status: DocumentStatus.Published,
    });
    const telemetrySpy = vi
      .spyOn(TelemetryApp, 'sendTelemetryEvent')
      .mockResolvedValue();

    // When
    const share = documentResolver.Mutation.incrementShareNumberDocument(
      {},
      { documentId: releaseImage.id },
      {}
    );

    // Then
    await expect(share).rejects.toThrow(ErrorCode.DocumentNotFound);
    expect(telemetrySpy).not.toHaveBeenCalled();
  });
});
