import type { Application, Request, Response } from 'express';
import { Readable } from 'stream';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  loadDocumentByMock,
  loadReadableDocumentMock,
  loadAccessibleServiceInstanceMock,
  downloadFileMock,
} = vi.hoisted(() => ({
  loadDocumentByMock: vi.fn(),
  loadReadableDocumentMock: vi.fn(),
  loadAccessibleServiceInstanceMock: vi.fn(),
  downloadFileMock: vi.fn(),
}));
vi.mock('../../../modules/document/domain/document.domain', () => ({
  DocumentDomain: { loadDocumentBy: loadDocumentByMock },
}));
vi.mock('../../../modules/document/document.app', () => ({
  DocumentApp: { loadReadableDocument: loadReadableDocumentMock },
}));
vi.mock('../../../modules/service/instance/service-instance.domain', () => ({
  ServiceInstanceDomain: {
    loadAccessibleServiceInstanceBy: loadAccessibleServiceInstanceMock,
  },
}));
vi.mock('../../../context/request.context', () => ({
  requestContext: { update: vi.fn() },
}));
vi.mock('../../../thirdparty/minio/client', () => ({
  MinIOClient: { downloadFile: downloadFileMock },
}));
vi.mock('../../../utils/app-logger.util', () => ({
  logApp: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

import { toGlobalId } from 'graphql-relay/node/node.js';
import { buildETag } from '../shared/http-cache.util';
import { STORED_FILE_CONTENT_SECURITY_POLICY } from '../shared/stored-file.util';
import { documentVisualizeEndpoint } from './document-visualize-endpoint';

type Handler = (req: Request, res: Response) => Promise<unknown>;

const getImageHandler = (): Handler => {
  const get = vi.fn();
  documentVisualizeEndpoint({ get } as unknown as Application);
  const imagesRoute = get.mock.calls.find(
    ([path]) => path === '/document/images/:serviceInstanceId/:documentId'
  );
  return imagesRoute![2] as Handler;
};

const getVisualizeHandler = (): Handler => {
  const get = vi.fn();
  documentVisualizeEndpoint({ get } as unknown as Application);
  const visualizeRoute = get.mock.calls.find(
    ([path]) => path === '/document/visualize/:serviceInstanceId/:filename'
  );
  return visualizeRoute![2] as Handler;
};

const buildRequest = (fresh = false) =>
  ({
    params: {
      serviceInstanceId: toGlobalId('ServiceInstance', 'service-instance'),
      documentId: toGlobalId('Document', 'document'),
    },
    originalUrl: '/document/images/service-instance/document',
    session: {},
    get: vi.fn(),
    fresh,
  }) as unknown as Request;

const buildResponse = () => {
  const res = {
    setHeader: vi.fn(),
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
    end: vi.fn().mockReturnThis(),
    write: vi.fn(),
    on: vi.fn(),
    once: vi.fn(),
    emit: vi.fn(),
  };
  return res as typeof res & Response;
};

describe('documentVisualizeEndpoint images route', () => {
  const image = {
    id: 'document',
    mime_type: 'image/png',
    file_name: 'logo.png',
    minio_name: 'minio-name',
    service_instance_id: 'service-instance',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    loadAccessibleServiceInstanceMock.mockResolvedValue({
      id: 'service-instance',
    });
    loadDocumentByMock.mockResolvedValue(image);
    downloadFileMock.mockResolvedValue(Readable.from(['image-content']));
  });

  it('should return 404 when the service instance is not accessible', async () => {
    loadAccessibleServiceInstanceMock.mockResolvedValue(undefined);
    const res = buildResponse();

    await getImageHandler()(buildRequest(), res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(downloadFileMock).not.toHaveBeenCalled();
  });

  it('should look the image up by id and by the service instance of the path, published only', async () => {
    const res = buildResponse();

    await getImageHandler()(buildRequest(), res);

    expect(loadDocumentByMock).toHaveBeenCalledWith(
      { id: 'document', service_instance_id: 'service-instance' },
      { publishedOnly: true }
    );
  });

  it('should return 404 when no image matches the id on the service instance of the path', async () => {
    loadDocumentByMock.mockResolvedValue(undefined);
    const res = buildResponse();

    await getImageHandler()(buildRequest(), res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'Document not found' });
    expect(res.setHeader).not.toHaveBeenCalled();
    expect(downloadFileMock).not.toHaveBeenCalled();
  });

  it('should return 404 when the document is not an image', async () => {
    loadDocumentByMock.mockResolvedValue({ ...image, mime_type: 'text/csv' });
    const res = buildResponse();

    await getImageHandler()(buildRequest(), res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(downloadFileMock).not.toHaveBeenCalled();
  });

  it('should set a revalidation ETag derived from the storage name', async () => {
    const res = buildResponse();

    await getImageHandler()(buildRequest(), res);

    expect(res.setHeader).toHaveBeenCalledWith('ETag', buildETag('minio-name'));
    expect(res.setHeader).toHaveBeenCalledWith(
      'Cache-Control',
      'public, no-cache'
    );
    expect(downloadFileMock).toHaveBeenCalledWith('minio-name');
  });

  it('should serve the image with a sandboxing Content-Security-Policy', async () => {
    // Given
    loadDocumentByMock.mockResolvedValue({
      ...image,
      mime_type: 'image/svg+xml',
      file_name: 'logo.svg',
    });
    const res = buildResponse();

    // When
    await getImageHandler()(buildRequest(), res);

    // Then
    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Security-Policy',
      STORED_FILE_CONTENT_SECURITY_POLICY
    );
    expect(STORED_FILE_CONTENT_SECURITY_POLICY).toContain('sandbox');
    expect(STORED_FILE_CONTENT_SECURITY_POLICY).toContain("default-src 'none'");
  });

  it('should answer 304 without downloading the file when the client copy is fresh', async () => {
    const res = buildResponse();

    await getImageHandler()(buildRequest(true), res);

    expect(res.status).toHaveBeenCalledWith(304);
    expect(res.end).toHaveBeenCalled();
    expect(downloadFileMock).not.toHaveBeenCalled();
    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Security-Policy',
      "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox"
    );
  });
});

describe('documentVisualizeEndpoint visualize route', () => {
  const STORED_FILE_CSP =
    "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox";

  const buildVisualizeRequest = () =>
    ({
      params: {
        serviceInstanceId: toGlobalId('ServiceInstance', 'service-instance'),
        filename: toGlobalId('Document', 'document'),
      },
      session: { user: { id: 'user-1' } },
    }) as unknown as Request;

  beforeEach(() => {
    vi.clearAllMocks();
    loadReadableDocumentMock.mockResolvedValue({
      id: 'document',
      mime_type: 'image/svg+xml',
      file_name: 'logo.svg',
      minio_name: 'minio-name',
    });
    downloadFileMock.mockResolvedValue(Readable.from(['image-content']));
  });

  it('should load the document of the path before serving it', async () => {
    // Given
    const res = buildResponse();

    // When
    await getVisualizeHandler()(buildVisualizeRequest(), res);

    // Then
    expect(loadReadableDocumentMock).toHaveBeenCalledExactlyOnceWith(
      'document',
      'service-instance'
    );
    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Disposition',
      'inline; filename="logo.svg"'
    );
  });

  it('should serve the file with a sandboxing Content-Security-Policy', async () => {
    // Given
    const res = buildResponse();

    // When
    await getVisualizeHandler()(buildVisualizeRequest(), res);

    // Then
    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Security-Policy',
      STORED_FILE_CSP
    );
    expect(
      res.setHeader.mock.calls.filter(
        ([name]) => name === 'Content-Security-Policy'
      )
    ).toHaveLength(1);
  });

  it('should answer 404 without any header or file read when the document is refused', async () => {
    // Given
    loadReadableDocumentMock.mockRejectedValue(new Error('DOCUMENT_NOT_FOUND'));
    const res = buildResponse();

    // When
    await getVisualizeHandler()(buildVisualizeRequest(), res);

    // Then
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledExactlyOnceWith({
      message: 'Document not found',
    });
    expect(res.setHeader).not.toHaveBeenCalled();
    expect(downloadFileMock).not.toHaveBeenCalled();
  });
});
