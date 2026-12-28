import cors from 'cors';
import { Application, Request, Response } from 'express';
import { Readable } from 'stream';
import { requestContext } from '../../../context/request.context';
import { DocumentId } from '../../../model/kanel/public/Document';
import { ServiceInstanceId } from '../../../model/kanel/public/ServiceInstance';
import { DocumentApp } from '../../../modules/document/document.app';
import { DocumentDomain } from '../../../modules/document/domain/document.domain';
import { PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE } from '../../../modules/product-release/product-release.const';
import { ServiceInstanceDomain } from '../../../modules/service/instance/service-instance.domain';
import { MinIOClient } from '../../../thirdparty/minio/client';
import { logApp } from '../../../utils/app-logger.util';
import { extractId } from '../../../utils/utils';
import {
  buildETag,
  CacheControl,
  respondNotModifiedIfFresh,
} from '../shared/http-cache.util';
import { setStoredFileSecurityHeaders } from '../shared/stored-file.util';

export const documentVisualizeEndpoint = (app: Application) => {
  app.get(
    `/document/visualize/:serviceInstanceId/:filename`,
    cors(),
    async (req: Request, res: Response) => {
      const filename = Array.isArray(req.params.filename)
        ? req.params.filename[0]
        : req.params.filename;
      if (!filename) {
        res.status(400).json({ message: 'Missing filename parameter' });
        return;
      }
      const serviceInstanceIdParam = Array.isArray(req.params.serviceInstanceId)
        ? req.params.serviceInstanceId[0]
        : req.params.serviceInstanceId;
      if (!serviceInstanceIdParam) {
        res
          .status(400)
          .json({ message: 'Missing serviceInstanceId parameter' });
        return;
      }
      const { user } = req.session;
      if (!user) {
        res.status(401).json({ message: 'You must be logged in' });
        return;
      }
      try {
        requestContext.update({ user });
        const serviceInstanceId = extractId<ServiceInstanceId>(
          serviceInstanceIdParam
        );
        const document = await DocumentApp.loadReadableDocument(
          extractId<DocumentId>(filename),
          serviceInstanceId
        );
        if (!document.minio_name) {
          logApp.error(
            `VISUALIZE Error - Invalid document - Missing name for ${document.id}`
          );
          return res.status(404).json({ message: 'Invalid document' });
        }
        const stream = (await MinIOClient.downloadFile(
          document.minio_name
        )) as Readable;

        res.setHeader(
          'Content-Type',
          document.mime_type ?? 'application/octet-stream'
        );
        res.setHeader(
          'Content-Disposition',
          `inline; filename="${document.file_name ?? 'document'}"`
        );
        setStoredFileSecurityHeaders(res);

        stream.pipe(res);
      } catch (error) {
        logApp.error('Error while retrieving document VISUALIZE: ', { error });
        res.status(404).json({ message: 'Document not found' });
      }
    }
  );

  app.get(
    '/document/images/:serviceInstanceId/:documentId',
    cors(),
    async (req: Request, res: Response) => {
      try {
        const serviceInstanceIdParam = Array.isArray(
          req.params.serviceInstanceId
        )
          ? req.params.serviceInstanceId[0]
          : req.params.serviceInstanceId;
        const documentIdParam = Array.isArray(req.params.documentId)
          ? req.params.documentId[0]
          : req.params.documentId;
        if (!serviceInstanceIdParam || !documentIdParam) {
          return res.status(400).json({
            message: 'Missing serviceInstanceId or documentId parameter',
          });
        }
        const serviceInstanceId = extractId<ServiceInstanceId>(
          serviceInstanceIdParam
        );
        // Anonymous callers reach public service instances only; a logged-in user also
        // reaches the ones the listing shows them
        const { user } = req.session;
        if (user) {
          requestContext.update({ user });
        }
        const serviceInstance =
          await ServiceInstanceDomain.loadAccessibleServiceInstanceBy({
            id: serviceInstanceId,
          });
        if (!serviceInstance) {
          logApp.error(
            `Service instance not accessible. Required: ${serviceInstanceId}`
          );
          return res.status(404).json({ message: 'Document not found' });
        }
        const documentId = extractId<DocumentId>(documentIdParam);
        const document = await DocumentDomain.loadDocumentBy(
          { id: documentId, service_instance_id: serviceInstanceId },
          { publishedOnly: true }
        );

        if (
          !document?.mime_type?.startsWith('image/') ||
          document.type === PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE
        ) {
          logApp.warn(
            `Document not found. Required documentId: ${documentId}`,
            { path: req.originalUrl, user_agent: req.get('user-agent') }
          );
          return res.status(404).json({ message: 'Document not found' });
        }

        if (!document.minio_name) {
          logApp.error(`Invalid document - Missing name for ${documentId}`);
          return res.status(404).json({ message: 'Invalid document' });
        }

        // Set before the freshness check: a 304 must carry it too, or a copy cached
        // without it keeps being served unsandboxed
        setStoredFileSecurityHeaders(res);

        // The URL of an image stays the same when its file is replaced (e.g. a
        // connector logo), so clients must revalidate instead of caching blindly.
        // The MinIO name changes with every upload, which makes it a reliable ETag.
        if (
          respondNotModifiedIfFresh(req, res, {
            etag: buildETag(document.minio_name),
            cacheControl: CacheControl.PublicRevalidate,
          })
        ) {
          return;
        }

        const stream = (await MinIOClient.downloadFile(
          document.minio_name
        )) as Readable;

        res.setHeader(
          'Content-Type',
          document.mime_type ?? 'application/octet-stream'
        );
        res.setHeader(
          'Content-Disposition',
          `inline; filename="${document.file_name ?? 'document'}"`
        );

        stream.pipe(res);
      } catch (error) {
        logApp.error('Error while retrieving document VISUALIZE: ', { error });
        res.status(404).json({ message: 'Document not found' });
      }
    }
  );
};
