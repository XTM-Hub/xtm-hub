import type { Application, Request, Response } from 'express';
import { toGlobalId } from 'graphql-relay/node/node.js';
import { Readable } from 'stream';
import { v4 as uuidv4 } from 'uuid';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { TestHelper } from '../../../../tests/helper/test.helper';
import {
  contextRegistererUserSecondOrga,
  SERVICES,
  TEST_ORGANIZATIONS,
} from '../../../../tests/tests.const';
import {
  DocumentStatus,
  ServiceRestriction,
} from '../../../__generated__/resolvers-types';
import { requestContext } from '../../../context/request.context';
import Document from '../../../model/kanel/public/Document';
import { OrganizationId } from '../../../model/kanel/public/Organization';
import { ServiceInstanceId } from '../../../model/kanel/public/ServiceInstance';
import { UserLoadUserBy } from '../../../model/user';
import { PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE } from '../../../modules/product-release/product-release.const';
import { UserServiceCapabilityHelper } from '../../../modules/security-management/user-service-capability/user-service-capability.helper';
import { TelemetryApp } from '../../../modules/telemetry/telemetry.app';
import { CAPABILITY_BYPASS } from '../../../portal.const';
import { USER_PLATFORM_TOKEN_HEADER } from '../../../utils/rate-limit.util';
import { documentDownloadEndpoint } from './document-download-endpoint';
import { documentVisualizeEndpoint } from './document-visualize-endpoint';

const { downloadFileMock } = vi.hoisted(() => ({ downloadFileMock: vi.fn() }));
vi.mock('../../../thirdparty/minio/client', () => ({
  MinIOClient: { downloadFile: downloadFileMock },
}));

type Handler = (req: Request, res: Response) => Promise<unknown>;

const MINIO_NAME = 'stored-file';
const FILE_NAME = 'secret-diagram.png';
const NOT_FOUND_BODY = { message: 'Document not found' };
const REGISTERER_ID =
  TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID;
const USER_PLATFORM_TOKEN = uuidv4();

const secondOrgaUser = contextRegistererUserSecondOrga.user as UserLoadUserBy;
const adminUser = {
  ...secondOrgaUser,
  selected_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
  capabilities: [CAPABILITY_BYPASS],
} as UserLoadUserBy;

const downloadHandler = (): Handler => {
  const get = vi.fn();
  documentDownloadEndpoint({
    options: () => ({ get }),
  } as unknown as Application);
  return get.mock.calls[0]![4] as Handler;
};

const visualizeHandler = (): Handler => {
  const get = vi.fn();
  documentVisualizeEndpoint({ get } as unknown as Application);
  return get.mock.calls.find(
    ([path]) => path === '/document/visualize/:serviceInstanceId/:filename'
  )![2] as Handler;
};

const imagesHandler = (): Handler => {
  const get = vi.fn();
  documentVisualizeEndpoint({ get } as unknown as Application);
  return get.mock.calls.find(
    ([path]) => path === '/document/images/:serviceInstanceId/:documentId'
  )![2] as Handler;
};

const buildResponse = () => {
  const res = {
    setHeader: vi.fn(),
    attachment: vi.fn(),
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

type FileResponse = ReturnType<typeof buildResponse>;

type Caller = { sessionUser?: UserLoadUserBy; platformToken?: string };

const buildRequest = ({
  caller,
  serviceInstanceId,
  documentId,
  routeBase,
}: {
  caller: Caller;
  serviceInstanceId: string;
  documentId: string;
  routeBase: string;
}) => {
  const headers: Record<string, string> = caller.platformToken
    ? { [USER_PLATFORM_TOKEN_HEADER.toLowerCase()]: caller.platformToken }
    : {};
  return {
    params: {
      serviceInstanceId: toGlobalId('ServiceInstance', serviceInstanceId),
      filename: toGlobalId('Document', documentId),
      documentId: toGlobalId('Document', documentId),
    },
    query: {},
    path: `${routeBase}/${serviceInstanceId}/${documentId}`,
    originalUrl: `${routeBase}/${serviceInstanceId}/${documentId}`,
    headers,
    session: { user: caller.sessionUser },
    header: (name: string) => headers[name.toLowerCase()],
    get: vi.fn(),
    fresh: false,
  } as unknown as Request;
};

const run = async (handler: Handler, req: Request) => {
  const res = buildResponse();
  requestContext.set({ user: undefined });
  await handler(req, res);
  return res;
};

const ROUTES = [
  {
    name: '/document/visualize',
    base: '/document/visualize',
    handler: visualizeHandler,
  },
  { name: '/document/get', base: '/document/get', handler: downloadHandler },
];

const expectServed = (res: FileResponse) => {
  expect(res.status).not.toHaveBeenCalled();
  expect(downloadFileMock).toHaveBeenCalledExactlyOnceWith(MINIO_NAME);
};

const expectRefusedLikeUnknownId = (res: FileResponse) => {
  expect(res.status).toHaveBeenCalledWith(404);
  expect(res.json).toHaveBeenCalledExactlyOnceWith(NOT_FOUND_BODY);
  expect(res.setHeader).not.toHaveBeenCalled();
  expect(res.attachment).not.toHaveBeenCalled();
  expect(downloadFileMock).not.toHaveBeenCalled();
};

describe('document file routes access', () => {
  const createdDocumentIds: Document['id'][] = [];
  let initialUserPlatformToken: string | null;

  const createDocument = async (
    serviceInstanceId: ServiceInstanceId | null,
    overrides: Partial<Document> = {}
  ) => {
    const document = await TestHelper.document.create({
      service_instance_id: serviceInstanceId,
      status: DocumentStatus.Published,
      minio_name: MINIO_NAME,
      file_name: FILE_NAME,
      mime_type: 'image/png',
      ...overrides,
    });
    createdDocumentIds.push(document.id);
    return document;
  };

  const privateInstance = (subscribedBy: OrganizationId[] = []) =>
    TestHelper.serviceInstanceScene.create({
      isPublic: false,
      subscribedBy,
    });

  beforeAll(async () => {
    ({ platform_token: initialUserPlatformToken } = await TestHelper.user.load({
      id: REGISTERER_ID,
    }));
  });

  beforeEach(() => {
    vi.spyOn(TelemetryApp, 'sendTelemetryEvent').mockResolvedValue(undefined);
    downloadFileMock.mockImplementation(async () => Readable.from(['content']));
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    downloadFileMock.mockReset();
    for (const id of createdDocumentIds.splice(0)) {
      await TestHelper.document.delete({ id });
    }
    await TestHelper.serviceInstanceScene.cleanupAll();
    await TestHelper.user.update(
      { id: REGISTERER_ID },
      { platform_token: initialUserPlatformToken }
    );
  });

  describe.each(ROUTES)('$name', ({ base, handler }) => {
    const call = (
      caller: Caller,
      serviceInstanceId: string,
      documentId: string
    ) =>
      run(
        handler(),
        buildRequest({ caller, serviceInstanceId, documentId, routeBase: base })
      );

    it('should answer 401 without session', async () => {
      // Given
      const { serviceInstance } = await privateInstance([
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
      ]);
      const document = await createDocument(serviceInstance.id);

      // When
      const res = await call({}, serviceInstance.id, document.id);

      // Then
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        message: 'You must be logged in',
      });
      expect(downloadFileMock).not.toHaveBeenCalled();
    });

    it('should serve a published document to a member of a subscribed organization', async () => {
      // Given
      const { serviceInstance } = await privateInstance([
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
      ]);
      const document = await createDocument(serviceInstance.id);

      // When
      const res = await call(
        { sessionUser: secondOrgaUser },
        serviceInstance.id,
        document.id
      );

      // Then
      expectServed(res);
    });

    it('should refuse a document of a private service instance the organization is not subscribed to', async () => {
      // Given
      const { serviceInstance } = await privateInstance([
        TEST_ORGANIZATIONS.FILIGRAN.ID,
      ]);
      const document = await createDocument(serviceInstance.id);

      // When
      const res = await call(
        { sessionUser: secondOrgaUser },
        serviceInstance.id,
        document.id
      );

      // Then
      expectRefusedLikeUnknownId(res);
    });

    it('should serve a document of a subscribed service instance to a platform administrator', async () => {
      // Given
      const { serviceInstance } = await privateInstance([
        TEST_ORGANIZATIONS.FILIGRAN.ID,
      ]);
      const document = await createDocument(serviceInstance.id);

      // When
      const res = await call(
        { sessionUser: adminUser },
        serviceInstance.id,
        document.id
      );

      // Then
      expectServed(res);
    });

    it('should refuse a platform administrator a private service instance the organization is not subscribed to', async () => {
      // Given
      const { serviceInstance } = await privateInstance();
      const document = await createDocument(serviceInstance.id);

      // When
      const res = await call(
        { sessionUser: adminUser },
        serviceInstance.id,
        document.id
      );

      // Then
      expectRefusedLikeUnknownId(res);
    });

    it('should serve a document of a public service instance', async () => {
      // Given
      const { serviceInstance } = await TestHelper.serviceInstanceScene.create({
        isPublic: true,
      });
      const document = await createDocument(serviceInstance.id);

      // When
      const res = await call(
        { sessionUser: secondOrgaUser },
        serviceInstance.id,
        document.id
      );

      // Then
      expectServed(res);
    });

    it('should refuse a document that belongs to another service instance than the one in the path', async () => {
      // Given
      const { serviceInstance: ownInstance } = await privateInstance([
        TEST_ORGANIZATIONS.FILIGRAN.ID,
      ]);
      const { serviceInstance: accessibleInstance } = await privateInstance([
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
      ]);
      const document = await createDocument(ownInstance.id);

      // When
      const res = await call(
        { sessionUser: secondOrgaUser },
        accessibleInstance.id,
        document.id
      );

      // Then
      expectRefusedLikeUnknownId(res);
    });

    it('should refuse a document without service instance', async () => {
      // Given
      const { serviceInstance } = await TestHelper.serviceInstanceScene.create({
        isPublic: true,
      });
      const document = await createDocument(null);

      // When
      const res = await call(
        { sessionUser: secondOrgaUser },
        serviceInstance.id,
        document.id
      );

      // Then
      expectRefusedLikeUnknownId(res);
    });

    it('should answer a refused document like an unknown one', async () => {
      // Given
      const { serviceInstance } = await privateInstance([
        TEST_ORGANIZATIONS.FILIGRAN.ID,
      ]);
      const document = await createDocument(serviceInstance.id);

      // When
      const refused = await call(
        { sessionUser: secondOrgaUser },
        serviceInstance.id,
        document.id
      );
      const unknown = await call(
        { sessionUser: secondOrgaUser },
        serviceInstance.id,
        uuidv4()
      );

      // Then
      expect(refused.status.mock.calls).toEqual(unknown.status.mock.calls);
      expect(refused.json.mock.calls).toEqual(unknown.json.mock.calls);
      expect(refused.json.mock.calls).toEqual([[NOT_FOUND_BODY]]);
    });

    describe('on a service whose documents are published by uploaders', () => {
      const instanceId = SERVICES.INSTANCES.INTEGRATIONS.ID;

      it.each`
        description                          | capabilities                   | status                         | served
        ${'a draft without UPLOAD'}          | ${[]}                          | ${DocumentStatus.Draft}        | ${false}
        ${'an in validation without UPLOAD'} | ${[]}                          | ${DocumentStatus.InValidation} | ${false}
        ${'a published without UPLOAD'}      | ${[]}                          | ${DocumentStatus.Published}    | ${true}
        ${'a draft with UPLOAD'}             | ${[ServiceRestriction.Upload]} | ${DocumentStatus.Draft}        | ${true}
      `(
        'should answer $served for $description',
        async ({
          capabilities,
          status,
          served,
        }: {
          capabilities: ServiceRestriction[];
          status: DocumentStatus;
          served: boolean;
        }) => {
          // Given
          vi.spyOn(
            UserServiceCapabilityHelper,
            'loadCapabilities'
          ).mockResolvedValue(capabilities);
          const document = await createDocument(instanceId, { status });

          // When
          const res = await call(
            { sessionUser: secondOrgaUser },
            instanceId,
            document.id
          );

          // Then
          if (served) {
            expectServed(res);
          } else {
            expectRefusedLikeUnknownId(res);
          }
        }
      );

      it('should serve a draft to a platform administrator', async () => {
        // Given
        const document = await createDocument(instanceId, {
          status: DocumentStatus.Draft,
        });

        // When
        const res = await call(
          { sessionUser: adminUser },
          instanceId,
          document.id
        );

        // Then
        expectServed(res);
      });
    });

    describe('with a user platform token', () => {
      beforeEach(async () => {
        await TestHelper.user.update(
          { id: REGISTERER_ID },
          { platform_token: USER_PLATFORM_TOKEN }
        );
      });

      // The download route reads the platform token header, the visualize route only the session
      const platformCaller: Caller = { platformToken: USER_PLATFORM_TOKEN };

      it('should serve the document of an accessible service instance when the route accepts the token', async () => {
        // Given
        const { serviceInstance } = await privateInstance([
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        ]);
        const document = await createDocument(serviceInstance.id);

        // When
        const res = await call(platformCaller, serviceInstance.id, document.id);

        // Then
        if (base === '/document/get') {
          expectServed(res);
        } else {
          expect(res.status).toHaveBeenCalledWith(401);
        }
      });

      it('should refuse the document of a service instance the selected organization is not subscribed to', async () => {
        // Given
        const { serviceInstance } = await privateInstance();
        const document = await createDocument(serviceInstance.id);

        // When
        const res = await call(platformCaller, serviceInstance.id, document.id);

        // Then
        expect(res.status).toHaveBeenCalledWith(
          base === '/document/get' ? 404 : 401
        );
        expect(downloadFileMock).not.toHaveBeenCalled();
        expect(res.setHeader).not.toHaveBeenCalled();
        expect(res.attachment).not.toHaveBeenCalled();
      });
    });
  });

  describe('/document/get with attach', () => {
    it('should not set the attachment header of a refused document', async () => {
      // Given
      const { serviceInstance } = await privateInstance([
        TEST_ORGANIZATIONS.FILIGRAN.ID,
      ]);
      const document = await createDocument(serviceInstance.id);
      const req = buildRequest({
        caller: { sessionUser: secondOrgaUser },
        serviceInstanceId: serviceInstance.id,
        documentId: document.id,
        routeBase: '/document/get',
      });
      (req as { query: Record<string, string> }).query = { attach: '1' };

      // When
      const res = await run(downloadHandler(), req);

      // Then
      expectRefusedLikeUnknownId(res);
    });

    it('should set the attachment header of a served document', async () => {
      // Given
      const { serviceInstance } = await privateInstance([
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
      ]);
      const document = await createDocument(serviceInstance.id);
      const req = buildRequest({
        caller: { sessionUser: secondOrgaUser },
        serviceInstanceId: serviceInstance.id,
        documentId: document.id,
        routeBase: '/document/get',
      });
      (req as { query: Record<string, string> }).query = { attach: '1' };

      // When
      const res = await run(downloadHandler(), req);

      // Then
      expectServed(res);
      expect(res.attachment).toHaveBeenCalledExactlyOnceWith(FILE_NAME);
    });
  });

  describe('/document/images', () => {
    const imageOverrides = { mime_type: 'image/png', file_name: 'logo.png' };
    const callImage = (
      serviceInstanceId: string,
      documentId: string,
      caller: Caller = {}
    ) =>
      run(
        imagesHandler(),
        buildRequest({
          caller,
          serviceInstanceId,
          documentId,
          routeBase: '/document/images',
        })
      );

    it('should serve an image of the public service instance in the path without session', async () => {
      // Given
      const instanceId = SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID;
      const image = await createDocument(instanceId, imageOverrides);

      // When
      const res = await callImage(instanceId, image.id);

      // Then
      expectServed(res);
    });

    it('should refuse an image of another service instance than the public one in the path', async () => {
      // Given
      const { serviceInstance } = await privateInstance([
        TEST_ORGANIZATIONS.FILIGRAN.ID,
      ]);
      const image = await createDocument(serviceInstance.id, imageOverrides);

      // When
      const res = await callImage(
        SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
        image.id
      );

      // Then
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledExactlyOnceWith(NOT_FOUND_BODY);
      expect(downloadFileMock).not.toHaveBeenCalled();
    });

    it('should serve an image of a private service instance to a member of a subscribed organization', async () => {
      // Given
      const { serviceInstance } = await privateInstance([
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
      ]);
      const image = await createDocument(serviceInstance.id, imageOverrides);

      // When
      const res = await callImage(serviceInstance.id, image.id, {
        sessionUser: secondOrgaUser,
      });

      // Then
      expectServed(res);
    });

    it('should refuse an image of a private service instance to a member of an organization that is not subscribed', async () => {
      // Given
      const { serviceInstance } = await privateInstance([
        TEST_ORGANIZATIONS.FILIGRAN.ID,
      ]);
      const image = await createDocument(serviceInstance.id, imageOverrides);

      // When
      const res = await callImage(serviceInstance.id, image.id, {
        sessionUser: secondOrgaUser,
      });

      // Then
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledExactlyOnceWith(NOT_FOUND_BODY);
      expect(downloadFileMock).not.toHaveBeenCalled();
    });

    it('should refuse an image of a private service instance named in the path without session', async () => {
      // Given
      const { serviceInstance } = await privateInstance([
        TEST_ORGANIZATIONS.FILIGRAN.ID,
      ]);
      const image = await createDocument(serviceInstance.id, imageOverrides);

      // When
      const res = await callImage(serviceInstance.id, image.id);

      // Then
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledExactlyOnceWith(NOT_FOUND_BODY);
      expect(downloadFileMock).not.toHaveBeenCalled();
    });

    it('should refuse a draft image of the public service instance in the path', async () => {
      // Given
      const instanceId = SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID;
      const image = await createDocument(instanceId, {
        ...imageOverrides,
        status: DocumentStatus.Draft,
      });

      // When
      const res = await callImage(instanceId, image.id);

      // Then
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledExactlyOnceWith(NOT_FOUND_BODY);
      expect(downloadFileMock).not.toHaveBeenCalled();
    });

    it('should refuse a release image when the path names the public service instance', async () => {
      // Given
      const instanceId = SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID;
      const image = await createDocument(instanceId, {
        ...imageOverrides,
        type: PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE,
      });

      // When
      const res = await callImage(instanceId, image.id);

      // Then
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledExactlyOnceWith(NOT_FOUND_BODY);
      expect(downloadFileMock).not.toHaveBeenCalled();
    });

    it('should refuse an image without service instance', async () => {
      // Given
      const image = await createDocument(null, imageOverrides);

      // When
      const res = await callImage(
        SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
        image.id
      );

      // Then
      expect(res.status).toHaveBeenCalledWith(404);
      expect(downloadFileMock).not.toHaveBeenCalled();
    });
  });
});
