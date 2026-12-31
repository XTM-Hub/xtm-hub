import { Express, Request, Response } from 'express';
import { Readable } from 'stream';
import {
  PortalCapability,
  ProductReleaseStatus,
} from '../../../__generated__/resolvers-types';
import { DocumentId } from '../../../model/kanel/public/Document';
import { ProductReleaseApp } from '../../../modules/product-release/product-release.app';
import {
  PRODUCT_RELEASE_IMAGE_PATH,
  ProductReleaseReadCapabilities,
} from '../../../modules/product-release/product-release.const';
import { decodeProductReleaseImageId } from '../../../modules/product-release/product-release.helper';
import { XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID } from '../../../portal.const';
import { runGuard } from '../../../security/guarded/guarded.decorator';
import { systemCallerGuard } from '../../../security/guarded/guards/caller.guard';
import { anyOf } from '../../../security/guarded/guards/combinators';
import {
  publicServiceInstance,
  subscribedGuard,
} from '../../../security/guarded/guards/service-instance.guard';
import { serviceGuard } from '../../../security/guarded/guards/service.guard';
import { SYSTEM_TOKEN_HEADER } from '../../../security/util/token-headers';
import { MinIOClient } from '../../../thirdparty/minio/client';
import { logApp } from '../../../utils/app-logger.util';
import { productReleaseImageRateLimiter } from '../../../utils/rate-limit.util';
import {
  setStoredFileSecurityHeaders,
  toStoredImageContentType,
} from '../shared/stored-file.util';

const releasesService = () => XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID;

const SYSTEM_CALLER_GUARD = systemCallerGuard([
  PortalCapability.ReadProductReleaseImages,
]);

const DRAFT_IMAGE_GUARD = serviceGuard({
  serviceInstance: releasesService,
  capabilities: ProductReleaseReadCapabilities,
});

const PUBLISHED_IMAGE_GUARD = anyOf(
  publicServiceInstance({ serviceInstance: releasesService }),
  subscribedGuard({ serviceInstance: releasesService })
);

const guardOf = async (req: Request, imageId: DocumentId | undefined) => {
  if (req.header(SYSTEM_TOKEN_HEADER) !== undefined) {
    return SYSTEM_CALLER_GUARD;
  }
  const status =
    imageId === undefined
      ? undefined
      : await ProductReleaseApp.loadStatusOfReleaseOfImage(imageId);
  return status === ProductReleaseStatus.Published
    ? PUBLISHED_IMAGE_GUARD
    : DRAFT_IMAGE_GUARD;
};

const sendNotFound = (res: Response) => {
  res.status(404).json({ message: 'Image not found' });
};

const judgeCaller = async (
  req: Request,
  imageId: DocumentId | undefined
): Promise<'anonymous' | 'allowed' | 'refused'> => {
  const guard = await guardOf(req, imageId);
  const principal = await guard.principalFrom({ user: req.session.user, req });
  const result = await runGuard(guard, principal, undefined);
  if (result.allowed === true) {
    return 'allowed';
  }
  return principal.kind === 'anonymous' ? 'anonymous' : 'refused';
};

const loadRequestedImage = (encodedId: unknown) => {
  const documentId =
    typeof encodedId === 'string'
      ? decodeProductReleaseImageId(encodedId)
      : undefined;
  return documentId ? ProductReleaseApp.loadImage(documentId) : undefined;
};

const getProductReleaseImage = async (req: Request, res: Response) => {
  try {
    const image = await loadRequestedImage(req.params.documentId);
    const caller = await judgeCaller(req, image?.id);
    if (caller === 'anonymous') {
      res.status(401).json({ message: 'You must be logged in' });
      return;
    }
    if (caller === 'refused' || !image?.minio_name) {
      sendNotFound(res);
      return;
    }
    const stream = await MinIOClient.downloadFile(image.minio_name);
    if (!(stream instanceof Readable)) {
      logApp.error(`Missing stored file of the release image ${image.id}`);
      sendNotFound(res);
      return;
    }
    res.setHeader(
      'Content-Type',
      toStoredImageContentType(image.mime_type ?? undefined)
    );
    res.setHeader('Cache-Control', 'no-store');
    setStoredFileSecurityHeaders(res);
    stream.on('error', (error) => {
      logApp.error('Error while streaming a release image', { error });
      res.destroy(error);
    });
    stream.pipe(res);
  } catch (error) {
    logApp.error('Error while retrieving a release image', { error });
    if (res.headersSent) {
      res.destroy();
      return;
    }
    sendNotFound(res);
  }
};

export const productReleaseImageEndpoint = (app: Express) => {
  app.get(
    `${PRODUCT_RELEASE_IMAGE_PATH}/:documentId`,
    productReleaseImageRateLimiter,
    getProductReleaseImage
  );
};
