import { v4 as uuidv4 } from 'uuid';
import { describe, expect, it, vi } from 'vitest';
import DeploymentRequest from '../../../model/kanel/public/DeploymentRequest';
import { DeploymentRequestDomain } from '../../../modules/deployment/deployment.domain';
import { validateAndGetRequestedPlatformToken } from './platform-token.util';

describe('platform Token Validation', () => {
  describe('validateAndGetRequestedPlatformToken', () => {
    it('should return true when valid header for requested are provided', async () => {
      const platformId = uuidv4();
      const platformToken = uuidv4();

      vi.spyOn(
        DeploymentRequestDomain,
        'loadDeploymentRequestBy'
      ).mockResolvedValue({
        platform_id: platformId,
      } as DeploymentRequest);

      const result = await validateAndGetRequestedPlatformToken({
        platform_id: platformId,
        token: platformToken,
      });

      expect(result).toBeTruthy();
    });

    it('should return null when platform id header provided is unknown', async () => {
      const platformId = uuidv4();
      const platformToken = uuidv4();

      vi.spyOn(
        DeploymentRequestDomain,
        'loadDeploymentRequestBy'
      ).mockResolvedValue(undefined);

      const result = await validateAndGetRequestedPlatformToken({
        platform_id: platformId,
        token: platformToken,
      });

      expect(result).toBe(undefined);
    });

    it('should return undefined when platform id does not match the deployment request token', async () => {
      const platformId = uuidv4();
      const platformToken = uuidv4();

      vi.spyOn(
        DeploymentRequestDomain,
        'loadDeploymentRequestBy'
      ).mockResolvedValue({
        platform_id: uuidv4(),
      } as DeploymentRequest);

      const result = await validateAndGetRequestedPlatformToken({
        platform_id: platformId,
        token: platformToken,
      });

      expect(result).toBe(undefined);
    });

    it('should return undefined when deployment request has no platform_id yet', async () => {
      const platformId = uuidv4();
      const platformToken = uuidv4();

      vi.spyOn(
        DeploymentRequestDomain,
        'loadDeploymentRequestBy'
      ).mockResolvedValue({
        platform_id: null,
      } as DeploymentRequest);

      const result = await validateAndGetRequestedPlatformToken({
        platform_id: platformId,
        token: platformToken,
      });

      expect(result).toBe(undefined);
    });

    it.each([
      { name: 'its own platform', allowUnbound: false, isBound: true },
      { name: 'no platform yet', allowUnbound: true, isBound: false },
    ])(
      'should return undefined when the token of a deployment request naming $name was consumed',
      async ({ allowUnbound, isBound }) => {
        // Given
        const platformId = uuidv4();
        vi.spyOn(
          DeploymentRequestDomain,
          'loadDeploymentRequestBy'
        ).mockResolvedValue({
          platform_id: isBound ? platformId : null,
          platform_token_consumed_at: new Date(),
        } as DeploymentRequest);

        // When
        const result = await validateAndGetRequestedPlatformToken({
          platform_id: platformId,
          token: uuidv4(),
          allowUnbound,
        });

        // Then
        expect(result).toBe(undefined);
      }
    );
  });
});
