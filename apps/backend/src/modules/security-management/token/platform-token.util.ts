import express from 'express';
import type DeploymentRequest from '../../../model/kanel/public/DeploymentRequest';
import { logApp } from '../../../utils/app-logger.util';
import { DeploymentRequestDomain } from '../../deployment/deployment.domain';
import { PLATFORM_TOKEN_HEADER } from './platform-headers.const';

export const extractPlatformToken = (req: express.Request): string | null => {
  return (req?.headers?.[PLATFORM_TOKEN_HEADER] as string) || null;
};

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
