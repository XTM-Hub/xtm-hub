import type DeploymentRequest from '../../../model/kanel/public/DeploymentRequest';
import { logApp } from '../../../utils/app-logger.util';
import { DeploymentRequestDomain } from '../../deployment/deployment.domain';
import { PLATFORM_TOKEN_HEADER } from './platform-headers.const';

export type HeadersOf = {
  headers?: Readonly<Record<string, unknown>>;
};

// The one reader of the platform headers: a header that is not a non-empty string is absent.
// A consumed token (the trial registered or enrolled its public key) authenticates nothing.
export const hasConsumedPlatformToken = (
  deploymentRequest: Pick<DeploymentRequest, 'platform_token_consumed_at'>
): boolean => Boolean(deploymentRequest.platform_token_consumed_at);

export const readHeaderValue = (
  req: HeadersOf | undefined,
  name: string
): string | undefined => {
  const value = req?.headers?.[name];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
};

export const extractPlatformToken = (req: HeadersOf): string | null =>
  readHeaderValue(req, PLATFORM_TOKEN_HEADER) ?? null;

export const validateAndGetRequestedPlatformToken = async ({
  platform_id,
  token,
  allowUnbound = false,
}: {
  platform_id: string;
  token: string;
  allowUnbound?: boolean;
}): Promise<DeploymentRequest | undefined> => {
  const deploymentRequest =
    await DeploymentRequestDomain.loadDeploymentRequestBy({
      platform_token: token,
    });

  const isValid =
    deploymentRequest &&
    !hasConsumedPlatformToken(deploymentRequest) &&
    (deploymentRequest.platform_id === null
      ? allowUnbound
      : deploymentRequest.platform_id === platform_id);
  if (!isValid) {
    logApp.warn(
      '[validatePlatformToken] No registration matching token, or invalid platformId provided'
    );
  }

  return isValid ? deploymentRequest : undefined;
};
