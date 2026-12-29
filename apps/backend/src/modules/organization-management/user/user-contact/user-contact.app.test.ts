import { MockInstance } from '@vitest/spy';
import config from 'config';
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
import { TestHelper } from '../../../../../tests/helper/test.helper';
import {
  requestContextAdminSecondOrga,
  requestContextRegistererUserSecondOrga,
  TEST_ORGANIZATIONS,
} from '../../../../../tests/tests.const';
import {
  DeploymentRequestDeploymentType,
  PlatformContract,
  PlatformIdentifier,
} from '../../../../__generated__/resolvers-types';
import { requestContext } from '../../../../context/request.context';
import { loadPlatformCredentialMatch } from '../../../../security/platform-credential';
import { ErrorCode } from '../../../../utils/error/error.code';
import { contactSalesRateLimiter } from '../../../../utils/rate-limit.util';
import * as utils from '../../../../utils/utils';
import { PlatformConfigurationDomain } from '../../../registration/platform-configuration/platform-configuration.domain';
import { RegistrationApp } from '../../../registration/registration.app';
import { OrganizationDomain } from '../../organization/organization.domain';
import { UserContactApp } from './user-contact.app';

vi.mock('config', async (importOriginal) => {
  const mod = await importOriginal<{ default: typeof config }>();
  return {
    default: {
      get: vi.fn(mod.default.get.bind(mod.default)),
      has: mod.default.has.bind(mod.default),
      util: mod.default.util,
    },
  };
});

describe('user contact app', () => {
  let realConfigGet: typeof config.get;

  beforeAll(() => {
    realConfigGet = vi
      .mocked(config.get)
      .getMockImplementation() as typeof config.get;
  });
  let fetchSpy: MockInstance;

  beforeEach(async () => {
    await contactSalesRateLimiter.reset();
  });

  afterEach(async () => {
    await TestHelper.deploymentRequest.delete({});
  });

  describe('contactSales', () => {
    beforeEach(() => {
      fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValue({} as Response);
      vi.spyOn(utils, 'isValidUrl').mockReturnValue(true);
      vi.mocked(config.get).mockImplementation((key: string) => {
        if (key === 'hubspot_use_queue_processing') return false;
        return realConfigGet(key);
      });
    });

    it('should refuse a platform id that matches no deployment request', async () => {
      // When
      const call = UserContactApp.contactSales({ platformId: uuidv4() });

      // Then
      await expect(call).rejects.toThrow(ErrorCode.DeploymentRequestNotFound);
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('should refuse a platform id whose deployment request is not a trial', async () => {
      // Given
      const platformId = uuidv4();
      await TestHelper.deploymentRequest.createWithServiceInstanceAndSubscription(
        {
          platform_id: platformId,
          type: 'unknown' as DeploymentRequestDeploymentType,
        }
      );

      // When
      const call = UserContactApp.contactSales({ platformId });

      // Then
      await expect(call).rejects.toThrow(ErrorCode.DeploymentRequestNotFound);
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('should refuse a platform id whose trial belongs to another organization', async () => {
      // Given
      const platformId = uuidv4();
      await TestHelper.deploymentRequest.createWithServiceInstanceAndSubscription(
        { platform_id: platformId }
      );
      requestContext.set(requestContextAdminSecondOrga);

      // When
      const call = UserContactApp.contactSales({ platformId });

      // Then
      await expect(call).rejects.toThrow(ErrorCode.DeploymentRequestNotFound);
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('should refuse a platform token that matches no trial', async () => {
      // When
      const call = UserContactApp.contactSales({ platformToken: uuidv4() });

      // Then
      await expect(call).rejects.toThrow(ErrorCode.InvalidPlatformToken);
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('should refuse the platform token of a trial that registered its public key', async () => {
      // Given
      const deploymentRequest =
        await TestHelper.deploymentRequest.createWithServiceInstanceAndSubscription(
          { platform_token_consumed_at: new Date() }
        );

      // When
      const call = UserContactApp.contactSales({
        platformToken: deploymentRequest.platform_token!,
      });

      // Then
      await expect(call).rejects.toThrow(ErrorCode.InvalidPlatformToken);
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('should refuse a platform token whose trial belongs to another organization', async () => {
      // Given
      const deploymentRequest =
        await TestHelper.deploymentRequest.createWithServiceInstanceAndSubscription(
          {}
        );
      requestContext.set(requestContextAdminSecondOrga);

      // When
      const call = UserContactApp.contactSales({
        platformToken: deploymentRequest.platform_token!,
      });

      // Then
      await expect(call).rejects.toThrow(ErrorCode.InvalidPlatformToken);
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('should send message when request is retrieved from platform id and user is authorized', async () => {
      const platformId = uuidv4();
      await TestHelper.deploymentRequest.createWithServiceInstanceAndSubscription(
        {
          platform_id: platformId,
        }
      );

      await UserContactApp.contactSales({ platformId });

      expect(fetchSpy).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          body: JSON.stringify({
            type: 'reachOutSales',
            email: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.EMAIL,
            firstname: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.FIRST_NAME,
            lastname: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.LAST_NAME,
            company: TEST_ORGANIZATIONS.FILIGRAN.NAME,
            message:
              'opencti: Message sent for free trial: pending trial.\n\nPlease contact me about the OpenCTI free trial',
          }),
        })
      );
    });

    it('should refuse a sixth message from the same user within the hour without sending it', async () => {
      // Given
      const platformId = uuidv4();
      await TestHelper.deploymentRequest.createWithServiceInstanceAndSubscription(
        { platform_id: platformId }
      );
      for (let sent = 0; sent < 5; sent++) {
        await UserContactApp.contactSales({ platformId });
      }

      // When
      const call = UserContactApp.contactSales({ platformId });

      // Then
      await expect(call).rejects.toThrow(ErrorCode.TooManyRequests);
      expect(fetchSpy).toHaveBeenCalledTimes(5);
    });

    it('should not count a refused message against the sender', async () => {
      // Given
      for (let refused = 0; refused < 5; refused++) {
        await expect(
          UserContactApp.contactSales({ platformId: uuidv4() })
        ).rejects.toThrow(ErrorCode.DeploymentRequestNotFound);
      }
      const platformId = uuidv4();
      await TestHelper.deploymentRequest.createWithServiceInstanceAndSubscription(
        { platform_id: platformId }
      );

      // When
      await UserContactApp.contactSales({ platformId });

      // Then
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });

    it('should send message when request is retrieved from platform token', async () => {
      const deploymentRequest =
        await TestHelper.deploymentRequest.createWithServiceInstanceAndSubscription(
          {}
        );

      await UserContactApp.contactSales({
        platformToken: deploymentRequest.platform_token!,
      });

      expect(fetchSpy).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          body: JSON.stringify({
            type: 'reachOutSales',
            email: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.EMAIL,
            firstname: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.FIRST_NAME,
            lastname: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.LAST_NAME,
            company: TEST_ORGANIZATIONS.FILIGRAN.NAME,
            message:
              'opencti: Message sent for free trial: pending trial.\n\nPlease contact me about the OpenCTI free trial',
          }),
        })
      );
    });

    it('should send empty message when request is not found from user id and platform identifier', async () => {
      await UserContactApp.contactSales({});
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          body: JSON.stringify({
            type: 'reachOutSales',
            email: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.EMAIL,
            firstname: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.FIRST_NAME,
            lastname: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.LAST_NAME,
            company: TEST_ORGANIZATIONS.FILIGRAN.NAME,
            message: 'opencti: Please contact me about the OpenCTI free trial',
          }),
        })
      );
    });

    it('should send the sender as contact even when another member of their organization requested a trial of the product', async () => {
      // Given
      await TestHelper.deploymentRequest.createWithServiceInstanceAndSubscription(
        {}
      );

      // When
      await UserContactApp.contactSales({});

      // Then
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          body: JSON.stringify({
            type: 'reachOutSales',
            email: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.EMAIL,
            firstname: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.FIRST_NAME,
            lastname: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.LAST_NAME,
            company: TEST_ORGANIZATIONS.FILIGRAN.NAME,
            message: 'opencti: Please contact me about the OpenCTI free trial',
          }),
        })
      );
    });

    it('should send the sender as contact with the bundled products in the message when another member of their organization requested the bundle', async () => {
      // Given
      await TestHelper.deploymentRequest.createBundle({
        children: [
          { platform_identifier: PlatformIdentifier.Opencti },
          { platform_identifier: PlatformIdentifier.Openaev },
        ],
      });

      // When
      await UserContactApp.contactSales({
        deploymentRequestType: DeploymentRequestDeploymentType.Bundle,
      });

      // Then
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          body: JSON.stringify({
            type: 'reachOutSales',
            email: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.EMAIL,
            firstname: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.FIRST_NAME,
            lastname: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.LAST_NAME,
            company: TEST_ORGANIZATIONS.FILIGRAN.NAME,
            message:
              'openaev, opencti: Message sent for free trial: pending bundle.\n\nPlease contact me about the OpenCTI free trial',
          }),
        })
      );
    });

    it('should send generic message when no bundle deployment request is found for the user', async () => {
      await UserContactApp.contactSales({
        deploymentRequestType: DeploymentRequestDeploymentType.Bundle,
      });

      expect(fetchSpy).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          body: JSON.stringify({
            type: 'reachOutSales',
            email: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.EMAIL,
            firstname: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.FIRST_NAME,
            lastname: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.LAST_NAME,
            company: TEST_ORGANIZATIONS.FILIGRAN.NAME,
            message: 'opencti: Please contact me about the OpenCTI free trial',
          }),
        })
      );
    });

    it('should ignore an existing bundle deployment request when deploymentRequestType is omitted', async () => {
      await TestHelper.deploymentRequest.createBundle();

      await UserContactApp.contactSales({});

      expect(fetchSpy).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          body: JSON.stringify({
            type: 'reachOutSales',
            email: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.EMAIL,
            firstname: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.FIRST_NAME,
            lastname: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.LAST_NAME,
            company: TEST_ORGANIZATIONS.FILIGRAN.NAME,
            message: 'opencti: Please contact me about the OpenCTI free trial',
          }),
        })
      );
    });
  });

  describe('contactSalesFromPlatform', () => {
    const MESSAGE = 'Please call me';

    const expectSentContact = (contact: Record<string, string>) =>
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          body: JSON.stringify({ type: 'reachOutSales', ...contact }),
        })
      );

    const matchOf = async (platform_id: string, token: string) => {
      const match = await loadPlatformCredentialMatch({ platform_id, token });
      if (!match) {
        throw new Error('The platform id and token must match a credential');
      }
      return match;
    };

    beforeEach(() => {
      fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValue({} as Response);
      vi.spyOn(utils, 'isValidUrl').mockReturnValue(true);
      vi.mocked(config.get).mockImplementation((key: string) => {
        if (key === 'hubspot_use_queue_processing') return false;
        return realConfigGet(key);
      });
    });

    it('should send the trial requester as contact for a trial deployment request', async () => {
      // Given
      const platformId = uuidv4();
      const deploymentRequest =
        await TestHelper.deploymentRequest.createWithServiceInstanceAndSubscription(
          { platform_id: platformId }
        );

      // When
      await UserContactApp.contactSalesFromPlatform({
        message: MESSAGE,
        match: await matchOf(platformId, deploymentRequest.platform_token),
      });

      // Then
      expectSentContact({
        email: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.EMAIL,
        firstname: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.FIRST_NAME,
        lastname: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.LAST_NAME,
        company: TEST_ORGANIZATIONS.FILIGRAN.NAME,
        message: `opencti: Message sent for free trial: pending trial.\n\n${MESSAGE}`,
      });
    });

    it('should keep the trial requester as contact once the trial platform registered itself', async () => {
      // Given
      const platformId = uuidv4();
      const deploymentRequest =
        await TestHelper.deploymentRequest.createWithServiceInstanceAndSubscription(
          { platform_id: platformId }
        );
      await RegistrationApp.autoRegisterPlatform(
        deploymentRequest.platform_token,
        {
          platform: {
            id: platformId,
            title: 'My OpenCTI platform',
            url: 'http://example.com',
            contract: PlatformContract.Trial,
            version: '6.8.0',
          },
        }
      );
      fetchSpy.mockClear();
      const match = await matchOf(platformId, deploymentRequest.platform_token);
      expect(match.credential).toBe('registration');

      // When
      await UserContactApp.contactSalesFromPlatform({
        message: MESSAGE,
        match,
      });

      // Then
      expectSentContact({
        email: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.EMAIL,
        firstname: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.FIRST_NAME,
        lastname: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.LAST_NAME,
        company: TEST_ORGANIZATIONS.FILIGRAN.NAME,
        message: `opencti: Message sent for free trial: pending trial.\n\n${MESSAGE}`,
      });
    });

    it('should limit the contacts of an unbound trial by its deployment request, not by the platform id it sends', async () => {
      // Given
      const deploymentRequest =
        await TestHelper.deploymentRequest.createWithServiceInstanceAndSubscription(
          { platform_id: null }
        );
      const consumeSpy = vi.spyOn(contactSalesRateLimiter, 'consumeOrThrow');
      const match = await loadPlatformCredentialMatch({
        platform_id: uuidv4(),
        token: deploymentRequest.platform_token,
        allowUnboundTrial: true,
      });
      if (!match) {
        throw new Error('The unbound trial must match its token');
      }

      // When
      await UserContactApp.contactSalesFromPlatform({
        message: MESSAGE,
        match,
      });

      // Then
      expect(consumeSpy).toHaveBeenCalledWith(`trial:${deploymentRequest.id}`);
    });

    it('should send the registerer as contact for a registration', async () => {
      // Given
      const platformId = uuidv4();
      requestContext.set(requestContextRegistererUserSecondOrga);
      const { token } = await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: {
          id: platformId,
          title: 'My OpenCTI platform',
          url: 'http://example.com',
          contract: PlatformContract.Ee,
          version: '6.8.0',
        },
        identifier: PlatformIdentifier.Opencti,
      });
      fetchSpy.mockClear();

      // When
      await UserContactApp.contactSalesFromPlatform({
        message: MESSAGE,
        match: await matchOf(platformId, token),
      });

      // Then
      expectSentContact({
        email: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.EMAIL,
        firstname:
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.FIRST_NAME,
        lastname:
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.LAST_NAME,
        company: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
        message: `opencti: ${MESSAGE}`,
      });
    });

    it('should send the registerer as contact for the registration an assertion authenticates', async () => {
      // Given
      const caller = await TestHelper.keyedPlatformCaller.create();
      const registration =
        (await PlatformConfigurationDomain.loadResolvedConfigurationByServiceInstance(
          caller.serviceInstanceId
        ))!;
      const organization = (await OrganizationDomain.loadOrganizationBy({
        id: caller.organizationId,
      }))!;

      // When
      await UserContactApp.contactSalesFromPlatform({
        message: MESSAGE,
        match: {
          platformId: caller.platformId,
          credential: 'registration',
          registration,
          organization,
        },
      });
      await caller.cleanup();

      // Then
      expectSentContact({
        email: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.EMAIL,
        firstname:
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.FIRST_NAME,
        lastname:
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.LAST_NAME,
        company: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
        message: `opencti: ${MESSAGE}`,
      });
    });

    it('should refuse a sixth message from the same platform within the hour without sending it', async () => {
      // Given
      const platformId = uuidv4();
      const deploymentRequest =
        await TestHelper.deploymentRequest.createWithServiceInstanceAndSubscription(
          { platform_id: platformId }
        );
      const input = {
        message: MESSAGE,
        match: await matchOf(platformId, deploymentRequest.platform_token),
      };
      for (let sent = 0; sent < 5; sent++) {
        await UserContactApp.contactSalesFromPlatform(input);
      }

      // When
      const call = UserContactApp.contactSalesFromPlatform(input);

      // Then
      await expect(call).rejects.toThrow(ErrorCode.TooManyRequests);
      expect(fetchSpy).toHaveBeenCalledTimes(5);
    });

    it('should refuse a deployment request that is not a trial without sending anything', async () => {
      // Given
      const platformId = uuidv4();
      const deploymentRequest =
        await TestHelper.deploymentRequest.createWithServiceInstanceAndSubscription(
          {
            platform_id: platformId,
            type: DeploymentRequestDeploymentType.Bundle,
          }
        );

      // When
      const call = UserContactApp.contactSalesFromPlatform({
        message: MESSAGE,
        match: await matchOf(platformId, deploymentRequest.platform_token),
      });

      // Then
      await expect(call).rejects.toThrow(ErrorCode.InvalidPlatformToken);
      expect(fetchSpy).not.toHaveBeenCalled();
    });
  });
});
