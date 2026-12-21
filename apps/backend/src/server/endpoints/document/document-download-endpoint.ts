import cors from 'cors';
import { Express, Request } from 'express';
import { Readable } from 'stream';
import { requestContext } from '../../../context/request.context';
import { DocumentId } from '../../../model/kanel/public/Document';
import { ServiceInstanceId } from '../../../model/kanel/public/ServiceInstance';
import { UserLoadUserBy } from '../../../model/user';
import { DocumentApp } from '../../../modules/document/document.app';
import { OrganizationDomain } from '../../../modules/organization-management/organization/organization.domain';
import { UserDomain } from '../../../modules/organization-management/user/user-domain/user.domain';
import {
  authenticatePlatform,
  handlePlatformAuthentication,
  hasPlatformAssertion,
  PlatformAuthenticationErrorCode,
  PlatformAuthenticationHandlers,
  PlatformAuthenticationOutcome,
} from '../../../modules/security-management/token/platform-authentication.util';
import { extractPlatformToken } from '../../../modules/security-management/token/platform-token.util';
import { ServiceInstanceDomain } from '../../../modules/service/instance/service-instance.domain';
import { TelemetryApp } from '../../../modules/telemetry/telemetry.app';
import { TelemetryHelper } from '../../../modules/telemetry/telemetry.helper';
import { MinIOClient } from '../../../thirdparty/minio/client';
import { logApp } from '../../../utils/app-logger.util';
import { ErrorCode } from '../../../utils/error/error.code';
import {
  documentDownloadIpRateLimiter,
  documentDownloadUserRateLimiter,
  USER_PLATFORM_TOKEN_HEADER,
} from '../../../utils/rate-limit.util';
import { extractId } from '../../../utils/utils';

const loadUser = async (
  req: Request
): Promise<{
  user: UserLoadUserBy | null;
  isLoadedFromUserPlatformToken?: boolean;
}> => {
  const userLoadFromCookie: UserLoadUserBy | undefined = req.session.user;
  if (userLoadFromCookie) {
    return { user: userLoadFromCookie };
  }

  const user_platform_token = req.header(USER_PLATFORM_TOKEN_HEADER);
  if (!user_platform_token) {
    return { user: null };
  }

  const userLoadFromUserPlatformToken = await UserDomain.loadUserBy({
    'User.platform_token': user_platform_token,
  });
  return {
    user: userLoadFromUserPlatformToken ?? null,
    isLoadedFromUserPlatformToken: true,
  };
};

type PlatformRefusal = { code?: PlatformAuthenticationErrorCode };

// Anything but an authenticated registration refuses the download. Only an explicit refusal carries a code.
const REFUSAL_OF_OUTCOME: PlatformAuthenticationHandlers<
  PlatformRefusal | undefined,
  'registration'
> = {
  [PlatformAuthenticationOutcome.MISSING]: () => ({}),
  [PlatformAuthenticationOutcome.REFUSED]: ({ code }) => ({ code }),
  [PlatformAuthenticationOutcome.REJECTED]: () => ({}),
  [PlatformAuthenticationOutcome.AUTHENTICATED]: () => undefined,
};

/**
 * Checks the platform that downloads for its user, if any. An assertion must be signed for this very path (htu), so
 * an assertion for one document opens no other. Without one, the platform token is checked only when present, to keep
 * old OpenCTI versions compatible. Returns the refusal, or undefined when the download may go on.
 */
const checkPlatformOfRequest = async (
  req: Request,
  isLoadedFromUserPlatformToken: boolean | undefined
): Promise<PlatformRefusal | undefined> => {
  if (
    !hasPlatformAssertion(req) &&
    (!isLoadedFromUserPlatformToken || !extractPlatformToken(req))
  ) {
    return undefined;
  }
  return handlePlatformAuthentication(
    await authenticatePlatform(req, {
      credential: 'registration',
      acceptedStatusesOnly: true,
      htu: req.path,
    }),
    REFUSAL_OF_OUTCOME
  );
};

export const documentDownloadEndpoint = (app: Express) => {
  app
    .options(`/document/get/:serviceInstanceId/:filename`, cors())
    .get(
      `/document/get/:serviceInstanceId/:filename`,
      cors(),
      documentDownloadIpRateLimiter,
      documentDownloadUserRateLimiter,
      async (req: Request, res) => {
        const { attach } = req.query;
        const { user, isLoadedFromUserPlatformToken } = await loadUser(req);
        if (!user) {
          res.status(401).json({ message: 'You must be logged in' });
          return;
        }

        requestContext.update({ user });
        const refusal = await checkPlatformOfRequest(
          req,
          isLoadedFromUserPlatformToken
        );
        if (refusal) {
          return res.status(403).json({
            message: 'platform registration is not valid',
            ...(refusal.code && { code: refusal.code }),
          });
        }

        const filename = Array.isArray(req.params.filename)
          ? req.params.filename[0]
          : req.params.filename;

        if (!filename) {
          logApp.error(
            'Error while retrieving document: filename not provided'
          );
          res.status(400).json({ message: 'Missing filename parameter' });
          return;
        }

        const serviceInstanceIdParam = Array.isArray(
          req.params.serviceInstanceId
        )
          ? req.params.serviceInstanceId[0]
          : req.params.serviceInstanceId;
        if (!serviceInstanceIdParam) {
          res
            .status(400)
            .json({ message: 'Missing serviceInstanceId parameter' });
          return;
        }

        logApp.info('Downloading file:', { filename });

        try {
          const serviceInstanceId = extractId<ServiceInstanceId>(
            serviceInstanceIdParam
          );
          const document = await DocumentApp.loadReadableDocument(
            extractId<DocumentId>(filename),
            serviceInstanceId
          );

          if (!document.minio_name) {
            logApp.error(
              `Download Error - Invalid document - Missing name for ${document.id}`
            );
            return res.status(404).json({ message: 'Invalid document' });
          }

          const serviceDefinition =
            await ServiceInstanceDomain.loadServiceDefinitionByServiceInstance(
              serviceInstanceId
            );
          if (!serviceDefinition) {
            throw new Error(ErrorCode.ServiceDefinitionNotFound);
          }

          const stream = (await MinIOClient.downloadFile(
            document.minio_name
          )) as Readable;
          if (attach) {
            res.attachment(document.file_name ?? undefined);
          }
          try {
            if (
              TelemetryHelper.shouldSendEventForService(
                serviceDefinition.identifier
              )
            ) {
              const selectedOrga = await OrganizationDomain.loadOrganizationBy({
                id: user.selected_organization_id,
              });

              if (!selectedOrga) {
                throw new Error(ErrorCode.OrganizationNotFound);
              }
              const downloadEvent = await TelemetryHelper.buildDownloadEvent(
                selectedOrga,
                user.id,
                serviceDefinition.identifier,
                document.id,
                document.name ?? ''
              );
              await TelemetryApp.sendTelemetryEvent(downloadEvent);
            }
          } catch (error) {
            logApp.error('Unable to send telemetry event for download', {
              error,
            });
          }

          stream.pipe(res);
        } catch (error) {
          logApp.error('Error while retrieving document: ', { error });
          res.status(404).json({ message: 'Document not found' });
          return;
        }
      }
    );
};
