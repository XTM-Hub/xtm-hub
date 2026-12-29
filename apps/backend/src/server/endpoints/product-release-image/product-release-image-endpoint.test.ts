import type { Express, Request, Response } from 'express';
import { toGlobalId } from 'graphql-relay/node/node.js';
import { Readable } from 'stream';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../../tests/helper/test.helper';
import {
  TEST_ORGANIZATIONS,
  TEST_SYSTEM_TOKEN,
} from '../../../../tests/tests.const';
import {
  ProductReleaseStatus,
  ServiceRestriction,
} from '../../../__generated__/resolvers-types';
import { requestContext } from '../../../context/request.context';
import Document from '../../../model/kanel/public/Document';
import { UserId } from '../../../model/kanel/public/User';
import { UserLoadUserBy } from '../../../model/user';
import { UserDomain } from '../../../modules/organization-management/user/user-domain/user.domain';
import { PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE } from '../../../modules/product-release/product-release.const';
import { GenericServiceCapabilityIds } from '../../../modules/security-management/service-capability/generic-service-capability.const';
import { XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID } from '../../../portal.const';
import { SYSTEM_TOKEN_HEADER } from '../../../security/util/token-headers';
import { STORED_FILE_CONTENT_SECURITY_POLICY } from '../shared/stored-file.util';
import { productReleaseImageEndpoint } from './product-release-image-endpoint';

const { downloadFileMock } = vi.hoisted(() => ({ downloadFileMock: vi.fn() }));
vi.mock('../../../thirdparty/minio/client', () => ({
  MinIOClient: { downloadFile: downloadFileMock },
}));

type Handler = (req: Request, res: Response) => Promise<unknown>;
type Cleanup = () => Promise<void>;

const IMAGE_MIME_TYPE = 'image/png';
const NOT_A_UUID = 'not-a-uuid';
const EXTERNAL_PUBLISHED_AT = new Date('2026-12-01T10:00:00.000Z');

const RELEASES_READ_CAPABILITIES = [
  ServiceRestriction.ManageOpencti,
  ServiceRestriction.ManageOpenaev,
  ServiceRestriction.ManageXtmhub,
  ServiceRestriction.ManageXtmone,
  ServiceRestriction.ManageMarketing,
] as const;

const getImageHandler = (): Handler => {
  const get = vi.fn();
  productReleaseImageEndpoint({ get } as unknown as Express);
  return get.mock.calls[0]![2] as Handler;
};

const buildRequest = ({
  documentId,
  encodedId = toGlobalId('Document', documentId ?? ''),
  headers = {},
  sessionUser,
}: {
  documentId?: string;
  encodedId?: string;
  headers?: Record<string, string>;
  sessionUser?: UserLoadUserBy;
}): Request =>
  ({
    params: { documentId: encodedId },
    headers,
    header: (name: string) => headers[name.toLowerCase()],
    session: { user: sessionUser },
  }) as unknown as Request;

const buildResponse = () => {
  const res = {
    setHeader: vi.fn(),
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
    end: vi.fn().mockReturnThis(),
    destroy: vi.fn(),
    write: vi.fn(),
    on: vi.fn(),
    once: vi.fn(),
    emit: vi.fn(),
  };
  return res as typeof res & Response;
};

const requestImage = async (req: Request) => {
  const res = buildResponse();
  await requestContext.run({ user: req.session.user }, () =>
    getImageHandler()(req, res)
  );
  return res;
};

const loadSessionUser = async (userId: UserId) => {
  const user = await UserDomain.loadUserBy({ 'User.id': userId });
  expect(user).toBeDefined();
  return user!;
};

describe('productReleaseImageEndpoint', () => {
  const cleanups: Cleanup[] = [];
  let image: Document;

  const givenFiligranMember = async () => {
    const { user } = await TestHelper.user.insertInOrganization(
      TEST_ORGANIZATIONS.FILIGRAN.ID
    );
    cleanups.push(async () => {
      await TestHelper.user_Service.delete({ user_id: user.id });
      await TestHelper.user_Organization.delete({ user_id: user.id });
      await TestHelper.user.delete({ id: user.id });
    });
    return user;
  };

  const givenReleasesMember = async (
    grant: (userId: UserId, subscriptionId: string) => Promise<unknown>
  ) => {
    const subscription = await TestHelper.subscription.create({
      organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
      service_instance_id: XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID,
    });
    cleanups.push(async () => {
      await TestHelper.user_Service.delete({
        subscription_id: subscription.id,
      });
      await TestHelper.subscriptionCapability.delete({
        subscription_id: subscription.id,
      });
      await TestHelper.subscription.delete({ id: subscription.id });
    });
    const user = await givenFiligranMember();
    await grant(user.id, subscription.id);
    return loadSessionUser(user.id);
  };

  const givenCapabilityHolder = (capability: ServiceRestriction) =>
    givenReleasesMember((user_id, subscription_id) =>
      TestHelper.user_Service.createWithServiceCapabilities({
        user_id,
        subscription_id,
        capabilityNames: [capability],
      })
    );

  const givenAccessOnlyMember = () =>
    givenReleasesMember((user_id, subscription_id) =>
      TestHelper.user_Service.createWithGenericCapabilities({
        user_id,
        subscription_id,
        capabilities: [GenericServiceCapabilityIds.AccessId],
      })
    );

  const givenPlatformAdmin = () =>
    loadSessionUser(TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID);

  const givenPublicReleasesService = async () => {
    await TestHelper.serviceInstance.update(
      { id: XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID },
      { public: true }
    );
    cleanups.push(() =>
      TestHelper.serviceInstance.update(
        { id: XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID },
        { public: false }
      )
    );
  };

  const givenImageOfPublishedRelease = async () => {
    const release = await TestHelper.productRelease.create({
      status: ProductReleaseStatus.Published,
      external_published_at: EXTERNAL_PUBLISHED_AT,
    });
    cleanups.push(() => TestHelper.productRelease.delete({ id: release.id }));
    return TestHelper.productReleaseImage.create({
      product_release_id: release.id,
    });
  };

  beforeEach(async () => {
    downloadFileMock.mockImplementation(async () =>
      Readable.from(['image-content'])
    );
    const release = await TestHelper.productRelease.create({
      status: ProductReleaseStatus.Draft,
    });
    cleanups.push(() => TestHelper.productRelease.delete({ id: release.id }));
    image = await TestHelper.productReleaseImage.create(
      { product_release_id: release.id },
      { mime_type: IMAGE_MIME_TYPE }
    );
  });

  afterEach(async () => {
    vi.clearAllMocks();
    for (const cleanup of cleanups.splice(0).reverse()) {
      await cleanup();
    }
    await TestHelper.document.delete({
      type: PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE,
    });
  });

  it.each([
    {
      label: 'a valid system token',
      buildCaller: async () => ({
        headers: { [SYSTEM_TOKEN_HEADER]: TEST_SYSTEM_TOKEN },
      }),
    },
    {
      label: 'a platform admin session',
      buildCaller: async () => ({ sessionUser: await givenPlatformAdmin() }),
    },
    ...RELEASES_READ_CAPABILITIES.map((capability) => ({
      label: `the session of a member holding ${capability}`,
      buildCaller: async () => ({
        sessionUser: await givenCapabilityHolder(capability),
      }),
    })),
  ])(
    'should serve the image of a draft release when the caller sends $label',
    async ({ buildCaller }) => {
      // Given
      const caller = await buildCaller();

      // When
      const res = await requestImage(
        buildRequest({ documentId: image.id, ...caller })
      );

      // Then
      expect(res.status).not.toHaveBeenCalled();
      expect(downloadFileMock).toHaveBeenCalledExactlyOnceWith(
        image.minio_name
      );
    }
  );

  it('should send the stored image type, no cache and the sandboxing policy when the image is served', async () => {
    // Given
    const sessionUser = await givenPlatformAdmin();

    // When
    const res = await requestImage(
      buildRequest({ documentId: image.id, sessionUser })
    );

    // Then
    expect(res.setHeader.mock.calls).toEqual(
      expect.arrayContaining([
        ['Content-Type', IMAGE_MIME_TYPE],
        ['Cache-Control', 'no-store'],
        ['Content-Security-Policy', STORED_FILE_CONTENT_SECURITY_POLICY],
      ])
    );
  });

  it.each([
    {
      label: 'an invalid system token',
      headers: { [SYSTEM_TOKEN_HEADER]: 'invalid-token' },
    },
    {
      label: 'neither a session nor a token for the image of a draft release',
      headers: {},
    },
  ])('should answer 401 when the caller sends $label', async ({ headers }) => {
    // When
    const res = await requestImage(
      buildRequest({ documentId: image.id, headers })
    );

    // Then
    expect(res.status).toHaveBeenCalledWith(401);
    expect(downloadFileMock).not.toHaveBeenCalled();
  });

  it.each([
    {
      label:
        'a member holds only ACCESS on the releases service and asks for the image of a draft release',
      buildRequestOf: async (imageId: string) =>
        buildRequest({
          documentId: imageId,
          sessionUser: await givenAccessOnlyMember(),
        }),
    },
    {
      label: 'a platform admin asks for a document that is not a release image',
      buildRequestOf: async () => {
        const otherDocument = await TestHelper.document.create({
          mime_type: IMAGE_MIME_TYPE,
          minio_name: 'other-document',
        });
        cleanups.push(() =>
          TestHelper.document.delete({ id: otherDocument.id })
        );
        return buildRequest({
          documentId: otherDocument.id,
          sessionUser: await givenPlatformAdmin(),
        });
      },
    },
    {
      label: 'a platform admin asks for an id that is not an encoded id',
      buildRequestOf: async () =>
        buildRequest({
          encodedId: NOT_A_UUID,
          sessionUser: await givenPlatformAdmin(),
        }),
    },
  ])('should answer 404 when $label', async ({ buildRequestOf }) => {
    // Given
    const req = await buildRequestOf(image.id);

    // When
    const res = await requestImage(req);

    // Then
    expect(res.status).toHaveBeenCalledWith(404);
    expect(downloadFileMock).not.toHaveBeenCalled();
  });

  it.each([
    {
      label:
        'a member of a subscribed organization holding no releases capability',
      buildCaller: async () => ({ sessionUser: await givenAccessOnlyMember() }),
    },
    {
      label: 'an anonymous caller when the releases service is public',
      buildCaller: async () => {
        await givenPublicReleasesService();
        return {};
      },
    },
  ])(
    'should serve the image of a published release to $label',
    async ({ buildCaller }) => {
      // Given
      const publishedImage = await givenImageOfPublishedRelease();
      const caller = await buildCaller();

      // When
      const res = await requestImage(
        buildRequest({ documentId: publishedImage.id, ...caller })
      );

      // Then
      expect(res.status).not.toHaveBeenCalled();
      expect(downloadFileMock).toHaveBeenCalledExactlyOnceWith(
        publishedImage.minio_name
      );
    }
  );

  it('should answer 404 when a member of an organization that does not subscribe to the releases service asks for the image of a published release', async () => {
    // Given
    const publishedImage = await givenImageOfPublishedRelease();
    const member = await givenFiligranMember();
    const sessionUser = await loadSessionUser(member.id);

    // When
    const res = await requestImage(
      buildRequest({ documentId: publishedImage.id, sessionUser })
    );

    // Then
    expect(res.status).toHaveBeenCalledWith(404);
    expect(downloadFileMock).not.toHaveBeenCalled();
  });
});
