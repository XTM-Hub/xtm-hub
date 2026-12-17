import { MockInstance } from '@vitest/spy';
import { v4 as uuidv4 } from 'uuid';
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import {
  // eslint-disable-next-line no-restricted-imports
  contextBypassUser,
  requestContextAdminSecondOrga,
  // eslint-disable-next-line no-restricted-imports
  requestContextAdminUser,
  requestContextRegistererUserSecondOrga,
  requestContextSimpleUserFiligran2,
  requestContextSimpleUserSecondOrga,
  requestContextSystemUserManageDeployment,
  SERVICES,
  TEST_ORGANIZATIONS,
} from '../../../tests/tests.const';
import {
  AdminRegisteredPlatformOrdering,
  CommercialModel,
  DeploymentRequestActivitySector,
  DeploymentRequestDeploymentType,
  DeploymentRequestHubStatus,
  DeploymentRequestJobTitle,
  DeploymentRequestPlatformRegion,
  DeploymentRequestPlatformState,
  DeploymentRequestUseCase,
  NewsFeedItemType,
  OrderingMode,
  OrganizationCapability,
  PlatformConfigurationStatus,
  PlatformContract,
  PlatformIdentifier,
  PlatformInput,
  PlatformKeyEnrollmentStatus,
  PlatformRegistrationConnectivityStatus,
  PlatformRegistrationStatus,
  RegisteredPlatformCredentialKind,
  ServiceDefinitionIdentifier,
  ServiceInstanceCreationStatus,
} from '../../__generated__/resolvers-types';
import { requestContext } from '../../context/request.context';
import DeploymentRequest, {
  DeploymentRequestId,
} from '../../model/kanel/public/DeploymentRequest';
import { OrganizationId } from '../../model/kanel/public/Organization';
import PlatformConfiguration from '../../model/kanel/public/PlatformConfiguration';
import ServiceInstance, {
  ServiceInstanceId,
} from '../../model/kanel/public/ServiceInstance';
import { SubscriptionId } from '../../model/kanel/public/Subscription';
import { UserId } from '../../model/kanel/public/User';
import * as MailService from '../../server/mail-service';
import { logApp } from '../../utils/app-logger.util';
import { ServiceInstanceDomain } from '../service/instance/service-instance.domain';

import {
  BadRequestErrorCode,
  ErrorCode,
  ForbiddenErrorCode,
  NotFoundErrorCode,
  UnauthenticatedErrorCode,
} from '../../utils/error/error.code';
import { RequiredPlatformVersions } from '../../utils/required-platform-version';
import { DeploymentApp } from '../deployment/deployment.app';
import { DeploymentRequestDomain } from '../deployment/deployment.domain';
import { NewsFeedApp } from '../news-feed/news-feed.app';
import { NewsFeedDomain } from '../news-feed/news-feed.domain';
import { OrganizationDomain } from '../organization-management/organization/organization.domain';
import { SaasManagerInstanceDomain } from '../saas-manager-instance/saas-manager-instance.domain';
import { AuthHelper } from '../security-management/capability/auth.helper';
import {
  authenticatePlatform,
  PlatformAuthenticationOutcome,
} from '../security-management/token/platform-authentication.util';
import { SubscriptionDomain } from '../subscription/subscription.domain';
import { TelemetryApp } from '../telemetry/telemetry.app';
import {
  TelemetryOrganizationType,
  TelemetrySource,
  TelemetryTargetProduct,
} from '../telemetry/telemetry.const';
import { TelemetryEventType } from '../telemetry/telemetry.types';
import { PlatformConfigurationDomain } from './platform-configuration/platform-configuration.domain';
import { RegistrationApp } from './registration.app';
import { RegistrationConnectivityApp } from './registration.connectivity.app';
import {
  ADMIN_REGISTERED_PLATFORMS_SEARCH_TERM_MAX_LENGTH,
  RegistrationDomain,
} from './registration.domain';
import { RegistrationEnrollKeyApp } from './registration.enroll-key.app';
import { OPENAEV_DEFAULT_TENANT_ID } from './registration.helper';

const BLOGPOST_REQUIRED_VERSION = '7.260901.0';
const BELOW_BLOGPOST_VERSION = '7.260831.0';

// Returns the function restoring the original required versions
const enableBlogpostGate = () => {
  const originalBlogpostSupport =
    RequiredPlatformVersions.NewsFeedBlogpostSupport;
  RequiredPlatformVersions.NewsFeedBlogpostSupport = {
    [PlatformIdentifier.Opencti]: BLOGPOST_REQUIRED_VERSION,
    [PlatformIdentifier.Openaev]: null,
    [PlatformIdentifier.Xtmone]: null,
  };
  return () => {
    RequiredPlatformVersions.NewsFeedBlogpostSupport = originalBlogpostSupport;
  };
};

// The blogpost number 1 is the newest one
const createBlogposts = async (count: number) => {
  const blogposts = [];
  for (let number = 1; number <= count; number++) {
    blogposts.push(
      await TestHelper.newsFeed.createItem({
        title: `Blogpost ${number}`,
        type: NewsFeedItemType.BlogPost,
        platform_identifier: PlatformIdentifier.Opencti,
        creation_date: new Date(Date.now() - number * 24 * 60 * 60 * 1000),
      })
    );
  }
  return blogposts;
};

const loadProvisionedItemIds = async (platformId: string) =>
  (await TestHelper.newsFeed.loadProvisioned({ platform_id: platformId }))
    .map((row) => row.news_feed_item_id)
    .sort();

// The backfill is fire and forget: waits for the ones the registration started
const waitForBackfills = (backfillSpy: MockInstance) =>
  Promise.all(backfillSpy.mock.results.map((result) => result.value));

describe('registration app', () => {
  afterAll(async () => {
    vi.useRealTimers();
  });

  describe('loadPlatformAssociatedOrganization', () => {
    it('should return null when platform is not found', async () => {
      const result =
        await RegistrationApp.loadPlatformAssociatedOrganization(uuidv4());

      expect(result).toBeNull();
    });

    it('should throw an error when subscription is not found', async () => {
      const platformId = uuidv4();
      const serviceInstanceId = uuidv4() as ServiceInstanceId;
      await TestHelper.serviceInstance.create({
        id: serviceInstanceId,
        name: 'test',
        service_definition_id: SERVICES.DEFINITIONS.OPENCTI_REGISTRATION.ID,
      });
      await TestHelper.platformConfiguration.create({
        service_instance_id: serviceInstanceId,
        platform_id: platformId,
        status: PlatformConfigurationStatus.Active,
      });

      const call =
        RegistrationApp.loadPlatformAssociatedOrganization(platformId);

      await expect(call).rejects.toThrow(ErrorCode.SubscriptionNotFound);
    });

    it('should throw an error when user is not in the organization', async () => {
      const platformId = uuidv4();
      const serviceInstanceId = uuidv4() as ServiceInstanceId;
      const subscriptionId = uuidv4() as SubscriptionId;
      await TestHelper.serviceInstance.create({
        id: serviceInstanceId,
        name: 'test',
        service_definition_id: SERVICES.DEFINITIONS.OPENCTI_REGISTRATION.ID,
      });
      await TestHelper.platformConfiguration.create({
        service_instance_id: serviceInstanceId,
        platform_id: platformId,
        status: PlatformConfigurationStatus.Active,
      });
      await TestHelper.subscription.create({
        id: subscriptionId,
        organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        service_instance_id: serviceInstanceId,
      });
      requestContext.set(requestContextSimpleUserSecondOrga);
      const call =
        RegistrationApp.loadPlatformAssociatedOrganization(platformId);

      await expect(call).rejects.toThrow(ErrorCode.UserIsNotInOrganization);
    });

    it('should throw TenantIdMandatory when platform requires tenantId and none is provided', async () => {
      const platformId = uuidv4();
      const serviceInstanceId = uuidv4() as ServiceInstanceId;

      // Use OpenAEV service definition (OpenAEV requires tenantId from v2.4.0)
      await TestHelper.serviceInstance.create({
        id: serviceInstanceId,
        name: 'test',
        service_definition_id: SERVICES.DEFINITIONS.OPENAEV_REGISTRATION.ID,
      });
      await TestHelper.platformConfiguration.create({
        service_instance_id: serviceInstanceId,
        platform_id: platformId,
        platform_version: '2.5.0',
        status: PlatformConfigurationStatus.Active,
      });

      const call =
        RegistrationApp.loadPlatformAssociatedOrganization(platformId);
      await expect(call).rejects.toThrow(BadRequestErrorCode.TenantIdMandatory);
    });

    it('should return an organization when platform is found and user is allowed', async () => {
      const platformId = uuidv4();
      const serviceInstanceId = uuidv4() as ServiceInstanceId;
      const subscriptionId = uuidv4() as SubscriptionId;
      await TestHelper.serviceInstance.create({
        id: serviceInstanceId,
        name: 'test',
        service_definition_id: SERVICES.DEFINITIONS.OPENCTI_REGISTRATION.ID,
      });
      await TestHelper.platformConfiguration.create({
        service_instance_id: serviceInstanceId,
        platform_id: platformId,
        status: PlatformConfigurationStatus.Active,
      });
      await TestHelper.subscription.create({
        id: subscriptionId,
        organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        service_instance_id: serviceInstanceId,
      });

      requestContext.set(requestContextRegistererUserSecondOrga);

      const result =
        await RegistrationApp.loadPlatformAssociatedOrganization(platformId);

      expect(result).toBeDefined();
      expect(result?.id).toBe(TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID);
    });
  });

  describe('isPlatformRegistered', () => {
    it(`should return never registered when platform is not registered`, async () => {
      const platformId = uuidv4();
      const result = await RegistrationApp.isPlatformRegistered({
        platformId,
      });

      expect(result).toBeDefined();
      expect(result.status).toBe(PlatformRegistrationStatus.NeverRegistered);
      expect(result.organization).toBeUndefined();
      expect(result.platformTitle).toBeUndefined();
    });

    it('should throw subscription not found error when associated subscription is not found', async () => {
      const platformId = uuidv4();
      const serviceInstanceId = uuidv4() as ServiceInstanceId;
      await TestHelper.serviceInstance.create({
        id: serviceInstanceId,
        name: 'test',
      });
      await TestHelper.platformConfiguration.create({
        service_instance_id: serviceInstanceId,
        platform_id: platformId,
        status: PlatformConfigurationStatus.Active,
      });

      const call = RegistrationApp.isPlatformRegistered({
        platformId,
      });

      await expect(call).rejects.toThrow(ErrorCode.SubscriptionNotFound);
    });

    it('should return registered when platform registration is active', async () => {
      const platformId = uuidv4();
      const platformTitle = 'Platform title';
      const serviceInstanceId = uuidv4() as ServiceInstanceId;
      const subscriptionId = uuidv4() as SubscriptionId;

      await TestHelper.serviceInstance.create({
        id: serviceInstanceId,
        name: 'test',
      });
      await TestHelper.platformConfiguration.create({
        service_instance_id: serviceInstanceId,
        platform_id: platformId,
        platform_title: platformTitle,
        status: PlatformConfigurationStatus.Active,
      });
      await TestHelper.subscription.create({
        id: subscriptionId,
        organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        service_instance_id: serviceInstanceId,
      });
      requestContext.set(requestContextSimpleUserSecondOrga);

      const result = await RegistrationApp.isPlatformRegistered({
        platformId,
      });

      expect(result).toBeDefined();
      expect(result.status).toBe(PlatformRegistrationStatus.Registered);
      expect(result.organization?.id).toBe(
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
      );
      expect(result.platformTitle).toBe(platformTitle);
    });

    it('should return unregistered when platform registration is inactive', async () => {
      const platformId = uuidv4();
      const platformTitle = 'Platform title';
      const serviceInstanceId = uuidv4() as ServiceInstanceId;
      const subscriptionId = uuidv4() as SubscriptionId;

      await TestHelper.serviceInstance.create({
        id: serviceInstanceId,
        name: 'test',
      });
      await TestHelper.platformConfiguration.create({
        service_instance_id: serviceInstanceId,
        platform_id: platformId,
        platform_title: platformTitle,
        status: PlatformConfigurationStatus.Inactive,
      });
      await TestHelper.subscription.create({
        id: subscriptionId,
        organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        service_instance_id: serviceInstanceId,
      });
      requestContext.set(requestContextSimpleUserSecondOrga);

      const result = await RegistrationApp.isPlatformRegistered({
        platformId,
      });

      expect(result).toBeDefined();
      expect(result.status).toBe(PlatformRegistrationStatus.Unregistered);
      expect(result.organization?.id).toBe(
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
      );
      expect(result.platformTitle).toBe(platformTitle);
    });

    it.each`
      description                       | status                                  | expectedStatus
      ${'registered'}                   | ${PlatformConfigurationStatus.Active}   | ${PlatformRegistrationStatus.Registered}
      ${'registered then unregistered'} | ${PlatformConfigurationStatus.Inactive} | ${PlatformRegistrationStatus.Unregistered}
    `(
      'should return only the status of a platform $description by another organization',
      async ({
        status,
        expectedStatus,
      }: {
        status: PlatformConfigurationStatus;
        expectedStatus: PlatformRegistrationStatus;
      }) => {
        // Given — a platform owned by the second organization, asked by a user outside it
        const platformId = uuidv4();
        const serviceInstanceId = uuidv4() as ServiceInstanceId;
        await TestHelper.serviceInstance.create({
          id: serviceInstanceId,
          name: 'test',
        });
        await TestHelper.platformConfiguration.create({
          service_instance_id: serviceInstanceId,
          platform_id: platformId,
          platform_title: 'Platform title',
          status,
        });
        await TestHelper.subscription.create({
          id: uuidv4() as SubscriptionId,
          organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          service_instance_id: serviceInstanceId,
        });
        requestContext.set(requestContextSimpleUserFiligran2);

        // When
        const result = await RegistrationApp.isPlatformRegistered({
          platformId,
        });

        // Then
        expect(result.status).toBe(expectedStatus);
        expect(result.organization).toBeUndefined();
        expect(result.platformTitle).toBeUndefined();
      }
    );

    it('should return the owner organization of a platform to a bypass user outside it', async () => {
      // Given — a platform owned by the second organization, asked by a bypass user outside it
      const platformId = uuidv4();
      const serviceInstanceId = uuidv4() as ServiceInstanceId;
      await TestHelper.serviceInstance.create({
        id: serviceInstanceId,
        name: 'test',
      });
      await TestHelper.platformConfiguration.create({
        service_instance_id: serviceInstanceId,
        platform_id: platformId,
        platform_title: 'Platform title',
        status: PlatformConfigurationStatus.Active,
      });
      await TestHelper.subscription.create({
        id: uuidv4() as SubscriptionId,
        organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        service_instance_id: serviceInstanceId,
      });
      requestContext.set(requestContextAdminUser);

      // When
      const result = await RegistrationApp.isPlatformRegistered({
        platformId,
      });

      // Then
      expect(result.status).toBe(PlatformRegistrationStatus.Registered);
      expect(result.organization).toEqual({
        id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
      });
      expect(result.platformTitle).toBe('Platform title');
    });

    describe('with tenantId', () => {
      let platformId: string;
      let tenantId: string;
      let tenantName: string;

      beforeEach(async () => {
        // Given — an OpenAEV platform registered with a specific tenantId
        requestContext.set(requestContextRegistererUserSecondOrga);
        platformId = uuidv4();
        tenantId = uuidv4();
        tenantName = 'My OpenAEV tenant';

        await RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: {
            id: platformId,
            title: 'My OpenAEV platform',
            url: 'http://example.com',
            contract: PlatformContract.Ee,
            version: '1.0.0',
            tenantId,
            tenantName,
          },
          identifier: PlatformIdentifier.Openaev,
        });
      });

      it.each`
        description               | getTenantId       | expectedStatus
        ${'matching tenantId'}    | ${() => tenantId} | ${PlatformRegistrationStatus.Registered}
        ${'a different tenantId'} | ${() => uuidv4()} | ${PlatformRegistrationStatus.NeverRegistered}
      `(
        'should return $expectedStatus when queried with $description',
        async ({
          getTenantId,
          expectedStatus,
        }: {
          getTenantId: () => string;
          expectedStatus: PlatformRegistrationStatus;
        }) => {
          // When
          const result = await RegistrationApp.isPlatformRegistered({
            platformId,
            tenantId: getTenantId(),
          });

          // Then
          expect(result).toMatchObject({ status: expectedStatus });
        }
      );
    });
  });

  describe('registerPlatform', () => {
    const platform: PlatformInput = {
      id: uuidv4(),
      title: 'My OpenCTI platform',
      url: 'http://example.com',
      contract: PlatformContract.Ee,
      version: '1.0.0',
    };

    afterEach(() => {
      vi.useRealTimers();
    });

    describe('invalid configuration', async () => {
      it('should throw when platformId is not valid', async () => {
        const call = RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: {
            ...platform,
            id: 'hello',
          },
          identifier: PlatformIdentifier.Opencti,
        });

        await expect(call).rejects.toThrow(
          ErrorCode.InvalidPlatformConfiguration
        );
      });

      it('should throw when platformUrl is not valid', async () => {
        const call = RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: {
            ...platform,
            url: 'hello',
          },
          identifier: PlatformIdentifier.Opencti,
        });

        await expect(call).rejects.toThrow(
          ErrorCode.InvalidPlatformConfiguration
        );
      });

      it('should throw when platform version is not a valid semantic version', async () => {
        const call = RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: {
            ...platform,
            version: '9.Y.Z',
          },
          identifier: PlatformIdentifier.Opencti,
        });

        await expect(call).rejects.toThrow(
          BadRequestErrorCode.InvalidPlatformVersion
        );
      });
    });

    it('should throw when user does not belong to the organization', async () => {
      requestContext.set(requestContextRegistererUserSecondOrga);
      const call = RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.FILIGRAN.ID,
        platform,
        identifier: PlatformIdentifier.Opencti,
      });

      await expect(call).rejects.toThrow(ErrorCode.UserIsNotInOrganization);
    });

    it('should throw when user does not have the required capabilities', async () => {
      requestContext.set(requestContextSimpleUserSecondOrga);
      const call = RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform,
        identifier: PlatformIdentifier.Opencti,
      });

      await expect(call).rejects.toThrow(
        ErrorCode.MissingCapabilityOnOrganization
      );
    });

    it('return token when platform is registered', async () => {
      requestContext.set(requestContextRegistererUserSecondOrga);

      const { token } = await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform,
        identifier: PlatformIdentifier.Opencti,
      });

      expect(token).toBeDefined();
    });

    it('should return the name of the organization the platform is registered in', async () => {
      // Given
      requestContext.set(requestContextRegistererUserSecondOrga);

      // When
      const { organizationName } = await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: { ...platform, id: uuidv4() },
        identifier: PlatformIdentifier.Opencti,
      });

      // Then
      expect(organizationName).toBe(
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME
      );
    });

    it('should not register the platform when its organization cannot be loaded', async () => {
      // Given
      requestContext.set(requestContextRegistererUserSecondOrga);
      const platformId = uuidv4();
      const loadOrganizationSpy = vi
        .spyOn(OrganizationDomain, 'loadOrganizationBy')
        .mockRejectedValueOnce(new Error('database unavailable'));

      // When
      const call = RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: { ...platform, id: platformId },
        identifier: PlatformIdentifier.Opencti,
      });

      // Then
      await expect(call).rejects.toThrow('database unavailable');
      loadOrganizationSpy.mockRestore();
      expect(
        await PlatformConfigurationDomain.loadConfigurationByPlatform(
          platformId
        )
      ).toBeUndefined();
    });

    describe('blogpost backfill', () => {
      let restoreBlogpostGate: () => void;
      let backfillSpy: MockInstance;

      beforeEach(() => {
        requestContext.set(requestContextRegistererUserSecondOrga);
        restoreBlogpostGate = enableBlogpostGate();
        backfillSpy = vi.spyOn(NewsFeedApp, 'backfillBlogpostsForPlatform');
      });

      afterEach(async () => {
        vi.restoreAllMocks();
        restoreBlogpostGate();
        await TestHelper.newsFeed.deleteItem();
      });

      const registerOpenCtiPlatform = (
        platformId: string,
        version: string | undefined
      ) =>
        RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: { ...platform, id: platformId, version },
          identifier: PlatformIdentifier.Opencti,
        });

      it('should backfill the newest blogposts once when a platform with a supported version is registered', async () => {
        // Given
        const platformId = uuidv4();
        const blogposts = await createBlogposts(2);

        // When
        await registerOpenCtiPlatform(platformId, BLOGPOST_REQUIRED_VERSION);
        await waitForBackfills(backfillSpy);

        // Then
        expect(backfillSpy).toHaveBeenCalledExactlyOnceWith({
          platformId,
          platformIdentifier: PlatformIdentifier.Opencti,
          platformVersion: BLOGPOST_REQUIRED_VERSION,
        });
        expect(await loadProvisionedItemIds(platformId)).toEqual(
          blogposts.map(({ id }) => id).sort()
        );
      });

      it.each`
        description                 | version
        ${'below the required one'} | ${BELOW_BLOGPOST_VERSION}
        ${'missing'}                | ${undefined}
      `(
        'should not provision blogposts when the registered platform version is $description',
        async ({ version }) => {
          // Given
          const platformId = uuidv4();
          await createBlogposts(2);

          // When
          await registerOpenCtiPlatform(platformId, version);
          await waitForBackfills(backfillSpy);

          // Then
          expect(await loadProvisionedItemIds(platformId)).toEqual([]);
        }
      );

      it('should not provision blogposts to an OpenAEV platform', async () => {
        // Given
        const platformId = uuidv4();
        await createBlogposts(2);

        // When
        await RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: {
            ...platform,
            id: platformId,
            version: '2.4.0',
            tenantId: uuidv4(),
          },
          identifier: PlatformIdentifier.Openaev,
        });
        await waitForBackfills(backfillSpy);

        // Then
        expect(await loadProvisionedItemIds(platformId)).toEqual([]);
      });

      it('should register the platform when the backfill fails', async () => {
        // Given
        const platformId = uuidv4();
        await createBlogposts(1);
        vi.spyOn(
          NewsFeedDomain,
          'provisionLatestBlogpostsToPlatform'
        ).mockRejectedValue(new Error('database unavailable'));
        vi.spyOn(logApp, 'error').mockImplementation(() => logApp);

        // When
        const { token } = await registerOpenCtiPlatform(
          platformId,
          BLOGPOST_REQUIRED_VERSION
        );
        await waitForBackfills(backfillSpy);

        // Then
        const configuration =
          await PlatformConfigurationDomain.loadConfigurationByPlatform(
            platformId
          );
        expect(configuration).toMatchObject({
          platform_id: platformId,
          token,
          status: PlatformConfigurationStatus.Active,
        });
        expect(await loadProvisionedItemIds(platformId)).toEqual([]);
      });

      it('should leave the provisioned blogposts unchanged when the platform is registered again', async () => {
        // Given
        const platformId = uuidv4();
        const blogposts = await createBlogposts(2);
        await registerOpenCtiPlatform(platformId, BLOGPOST_REQUIRED_VERSION);
        await waitForBackfills(backfillSpy);

        // When
        await registerOpenCtiPlatform(platformId, BLOGPOST_REQUIRED_VERSION);
        await waitForBackfills(backfillSpy);

        // Then
        expect(backfillSpy).toHaveBeenCalledTimes(2);
        expect(await loadProvisionedItemIds(platformId)).toEqual(
          blogposts.map(({ id }) => id).sort()
        );
      });
    });

    describe('commercial model', () => {
      const registerNewPlatform = async () => {
        const newPlatform = { ...platform, id: uuidv4() };
        await RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: newPlatform,
          identifier: PlatformIdentifier.Opencti,
        });
        return PlatformConfigurationDomain.loadConfigurationByPlatform(
          newPlatform.id
        );
      };

      beforeEach(() => {
        requestContext.set(requestContextRegistererUserSecondOrga);
      });

      it('should register the platform without waiting for the SaaS Manager', async () => {
        // Given
        const callSpy = vi.spyOn(SaasManagerInstanceDomain, 'loadInstance');

        // When
        const configuration = await registerNewPlatform();

        // Then
        expect(callSpy).not.toHaveBeenCalled();
        expect(configuration?.commercial_model).toBe(CommercialModel.Other);
      });
    });

    it.each`
      platformName                  | telemetryProduct
      ${PlatformIdentifier.Opencti} | ${TelemetryTargetProduct.OPEN_CTI}
      ${PlatformIdentifier.Openaev} | ${TelemetryTargetProduct.OPEN_AEV}
    `(
      'should send a telemetry event when $platformName platform is registered',
      async ({ platformName, telemetryProduct }) => {
        requestContext.set(requestContextRegistererUserSecondOrga);

        const date = new Date(Date.UTC(2025, 1, 3, 13, 12, 15));
        vi.setSystemTime(date);
        const telemetrySpy = vi
          .spyOn(TelemetryApp, 'sendTelemetryEvent')
          .mockResolvedValue();
        // Each product registers its own platform_id: one platform_id cannot be registered as two products.
        const productPlatform = { ...platform, id: uuidv4() };

        await RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: productPlatform,
          identifier: platformName,
        });

        expect(telemetrySpy).toHaveBeenCalledExactlyOnceWith({
          '@timestamp': '2025-02-03T13:12:15.000Z',
          event_type: TelemetryEventType.REGISTER,
          organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          organization_name: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
          source: TelemetrySource.XTMHUB,
          user_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID,
          platform_contract: 'EE',
          platform_version: '1.0.0',
          platform_id: productPlatform.id,
          platform_url: platform.url,
          target_product: telemetryProduct,
          organization_type: 'Professional',
        });
      }
    );

    it('should include tenant_id in register event when tenantId is provided', async () => {
      vi.useFakeTimers();
      requestContext.set(requestContextRegistererUserSecondOrga);

      const date = new Date(Date.UTC(2025, 1, 3, 13, 12, 15));
      vi.setSystemTime(date);
      const telemetrySpy = vi
        .spyOn(TelemetryApp, 'sendTelemetryEvent')
        .mockResolvedValue();

      const tenantId = uuidv4();
      const tenantName = 'My OpenAEV tenant';
      // An OpenAEV platform_id of its own: the shared one is already registered as OpenCTI.
      const openaevPlatform = { ...platform, id: uuidv4() };
      await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: { ...openaevPlatform, tenantId, tenantName },
        identifier: PlatformIdentifier.Openaev,
      });

      expect(telemetrySpy).toHaveBeenCalledExactlyOnceWith({
        '@timestamp': '2025-02-03T13:12:15.000Z',
        event_type: TelemetryEventType.REGISTER,
        organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        organization_name: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
        source: TelemetrySource.XTMHUB,
        user_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID,
        platform_contract: 'EE',
        platform_version: '1.0.0',
        platform_id: openaevPlatform.id,
        platform_url: platform.url,
        target_product: TelemetryTargetProduct.OPEN_AEV,
        organization_type: 'Professional',
        tenant_id: tenantId,
      });
    });

    describe('with tenantId', () => {
      beforeEach(() => {
        requestContext.set(requestContextRegistererUserSecondOrga);
      });

      it('should store tenant_id and tenant_name in the config when  provided', async () => {
        // Given
        const platformId = uuidv4();
        const tenantId = uuidv4();
        const tenantName = 'My OpenAEV tenant';

        // When
        await RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: {
            id: platformId,
            title: 'My OpenAEV platform',
            url: 'http://example.com',
            contract: PlatformContract.Ee,
            version: '1.0.0',
            tenantId,
            tenantName,
          },
          identifier: PlatformIdentifier.Openaev,
        });

        // Then
        const configuration =
          await PlatformConfigurationDomain.loadConfigurationByPlatform(
            platformId,
            { tenantId }
          );
        expect(configuration).toMatchObject({
          platform_id: platformId,
          tenant_id: tenantId,
          tenant_name: tenantName,
        });
      });

      it('should not store tenant_id in the config when tenantId is absent', async () => {
        // Given
        const platformId = uuidv4();

        // When
        await RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: {
            id: platformId,
            title: 'My OpenAEV platform',
            url: 'http://example.com',
            contract: PlatformContract.Ee,
            version: '1.0.0',
          },
          identifier: PlatformIdentifier.Openaev,
        });

        // Then
        const configuration =
          await PlatformConfigurationDomain.loadConfigurationByPlatform(
            platformId
          );
        expect(configuration?.tenant_id).toBeNull();
        expect(configuration?.tenant_name).toBeNull();
      });

      it('should create separate service instances for the same platform_id with different tenantId values', async () => {
        // Given
        const platformId = uuidv4();
        const tenantId1 = uuidv4();
        const tenantId2 = uuidv4();
        const tenantName1 = 'Tenant One';
        const tenantName2 = 'Tenant Two';
        const basePlatform = {
          id: platformId,
          title: 'My OpenAEV platform',
          url: 'http://example.com',
          contract: PlatformContract.Ee,
          version: '1.0.0',
        };

        // When
        await RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: {
            ...basePlatform,
            tenantId: tenantId1,
            tenantName: tenantName1,
          },
          identifier: PlatformIdentifier.Openaev,
        });
        await RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: {
            ...basePlatform,
            tenantId: tenantId2,
            tenantName: tenantName2,
          },
          identifier: PlatformIdentifier.Openaev,
        });

        // Then
        const config1 =
          await PlatformConfigurationDomain.loadConfigurationByPlatform(
            platformId,
            { tenantId: tenantId1 }
          );
        const config2 =
          await PlatformConfigurationDomain.loadConfigurationByPlatform(
            platformId,
            { tenantId: tenantId2 }
          );
        expect(config1).toMatchObject({
          platform_id: platformId,
          tenant_id: tenantId1,
          tenant_name: tenantName1,
        });
        expect(config2).toMatchObject({
          platform_id: platformId,
          tenant_id: tenantId2,
          tenant_name: tenantName2,
        });
        expect(config1?.service_instance_id).not.toBe(
          config2?.service_instance_id
        );
      });

      it('should give up the key of an unregistered registration that is registered again with a token', async () => {
        // Given
        const keyed = await TestHelper.keyedPlatformCaller.create();
        await TestHelper.platformConfiguration.update(
          { platform_id: keyed.platformId },
          {
            status: PlatformConfigurationStatus.Inactive,
            unregistered_at: new Date(),
          }
        );

        // When
        const { token } = await RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: {
            id: keyed.platformId,
            title: 'My OpenCTI platform',
            url: 'http://example.com',
            contract: PlatformContract.Ee,
            version: '6.8.0',
          },
          identifier: PlatformIdentifier.Opencti,
        });

        // Then
        const configuration =
          await PlatformConfigurationDomain.loadConfigurationByPlatform(
            keyed.platformId
          );
        await keyed.cleanup();
        expect(configuration).toMatchObject({
          token,
          public_key: null,
          public_key_id: null,
          key_enrolled_at: null,
        });
      });

      it('should re-register the same service instance when (platform_id, tenantId) already exists', async () => {
        // Given
        const platformId = uuidv4();
        const tenantId = uuidv4();
        const tenantName = 'My OpenAEV tenant';
        const openaevPlatform = {
          id: platformId,
          title: 'My OpenAEV platform',
          url: 'http://example.com',
          contract: PlatformContract.Ee,
          version: '1.0.0',
          tenantId,
          tenantName,
        };
        await RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: openaevPlatform,
          identifier: PlatformIdentifier.Openaev,
        });
        const firstConfig =
          await PlatformConfigurationDomain.loadConfigurationByPlatform(
            platformId,
            { tenantId }
          );

        // When — register again with the same (platform_id, tenantId)
        await RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: {
            ...openaevPlatform,
            title: 'Updated title',
            tenantName: 'newTenant',
          },
          identifier: PlatformIdentifier.Openaev,
        });

        // Then — same service instance is reused, title is updated
        const secondConfig =
          await PlatformConfigurationDomain.loadConfigurationByPlatform(
            platformId,
            { tenantId }
          );
        expect(secondConfig?.service_instance_id).toBe(
          firstConfig?.service_instance_id
        );
        expect(secondConfig).toMatchObject({
          platform_title: 'Updated title',
          tenant_name: 'newTenant',
        });
      });
    });

    describe('tenantId mandatory validation', () => {
      beforeEach(() => {
        requestContext.set(requestContextRegistererUserSecondOrga);
      });

      it.each`
        version    | description
        ${'2.4.0'} | ${'exact threshold'}
        ${'2.4.1'} | ${'just above threshold'}
        ${'3.0.0'} | ${'major version above threshold'}
      `(
        'should throw TENANT_ID_MANDATORY for OpenAEV $description ($version) without tenantId',
        async ({ version }: { version: string }) => {
          const call = RegistrationApp.registerPlatform({
            organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
            platform: {
              id: uuidv4(),
              title: 'My OpenAEV platform',
              url: 'http://example.com',
              contract: PlatformContract.Ee,
              version,
            },
            identifier: PlatformIdentifier.Openaev,
          });

          await expect(call).rejects.toThrow(
            BadRequestErrorCode.TenantIdMandatory
          );
        }
      );

      it.each`
        version    | description
        ${'2.3.9'} | ${'just below threshold'}
        ${'1.0.0'} | ${'old version'}
      `(
        'should not throw TENANT_ID_MANDATORY for OpenAEV $description ($version) without tenantId',
        async ({ version }: { version: string }) => {
          const call = RegistrationApp.registerPlatform({
            organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
            platform: {
              id: uuidv4(),
              title: 'My OpenAEV platform',
              url: 'http://example.com',
              contract: PlatformContract.Ee,
              version,
            },
            identifier: PlatformIdentifier.Openaev,
          });

          await expect(call).resolves.toBeDefined();
        }
      );

      it('should not throw TENANT_ID_MANDATORY for OpenCTI regardless of version', async () => {
        const call = RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: {
            id: uuidv4(),
            title: 'My OpenCTI platform',
            url: 'http://example.com',
            contract: PlatformContract.Ee,
            version: '2.4.0',
          },
          identifier: PlatformIdentifier.Opencti,
        });

        await expect(call).resolves.toBeDefined();
      });

      it('should throw TENANT_ID_MANDATORY when re-registering a tenanted platform without tenantId', async () => {
        // Given — platform already registered with a tenantId (new client)
        const platformId = uuidv4();
        const tenantId = uuidv4();
        const tenantName = 'My OpenAEV tenant';
        await RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: {
            id: platformId,
            title: 'My OpenAEV platform',
            url: 'http://example.com',
            contract: PlatformContract.Ee,
            version: '2.4.0',
            tenantId,
            tenantName,
          },
          identifier: PlatformIdentifier.Openaev,
        });

        // When — re-register without tenantId (legacy client below threshold)
        const call = RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: {
            id: platformId,
            title: 'My OpenAEV platform',
            url: 'http://example.com',
            contract: PlatformContract.Ee,
            version: '2.2.0',
          },
          identifier: PlatformIdentifier.Openaev,
        });

        await expect(call).rejects.toThrow(
          BadRequestErrorCode.TenantIdMandatory
        );
      });

      it('should succeed when upgrading a legacy platform (no tenantId) to a version that requires it, with tenantId provided', async () => {
        // Given — platform registered with a pre-tenant version (below threshold, no tenantId)
        const platformId = uuidv4();
        const tenantId = uuidv4();
        const tenantName = 'My OpenAEV tenant';
        await RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: {
            id: platformId,
            title: 'My OpenAEV platform',
            url: 'http://example.com',
            contract: PlatformContract.Ee,
            version: '2.3.9',
          },
          identifier: PlatformIdentifier.Openaev,
        });

        // When — re-register after upgrade to a version that requires tenantId, with tenantId provided
        await RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: {
            id: platformId,
            title: 'My OpenAEV platform',
            url: 'http://example.com',
            contract: PlatformContract.Ee,
            version: '2.4.0',
            tenantId,
            tenantName,
          },
          identifier: PlatformIdentifier.Openaev,
        });

        // Then — the new configuration has tenant_id stored
        const configuration =
          await PlatformConfigurationDomain.loadConfigurationByPlatform(
            platformId,
            { tenantId }
          );
        expect(configuration).toMatchObject({
          tenant_id: tenantId,
          status: PlatformConfigurationStatus.Active,
        });
      });
    });
  });

  describe('registerPlatform, one owner per platform', () => {
    const registerOpencti = (platformId: string, tenantId?: string) =>
      RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: {
          id: platformId,
          title: 'My OpenCTI platform',
          url: 'http://example.com',
          contract: PlatformContract.Ee,
          version: '6.8.0',
          ...(tenantId ? { tenantId, tenantName: 'Injected tenant' } : {}),
        },
        identifier: PlatformIdentifier.Opencti,
      });

    beforeEach(() => {
      requestContext.set(requestContextRegistererUserSecondOrga);
    });

    it('should refuse a tenantId for an OpenCTI registration', async () => {
      // When
      const call = registerOpencti(uuidv4(), uuidv4());

      // Then
      await expect(call).rejects.toThrow(
        BadRequestErrorCode.TenantIdNotSupported
      );
    });

    it('should not create a second registration of an OpenCTI platform_id when a made-up tenantId is sent', async () => {
      // Given
      const platformId = uuidv4();
      await registerOpencti(platformId);
      const injectedTenantId = uuidv4();

      // When
      const call = registerOpencti(platformId, injectedTenantId);

      // Then
      await expect(call).rejects.toThrow(
        BadRequestErrorCode.TenantIdNotSupported
      );
      const injectedConfig =
        await PlatformConfigurationDomain.loadConfigurationByPlatform(
          platformId,
          { tenantId: injectedTenantId }
        );
      expect(injectedConfig).toBeUndefined();
    });

    it('should refuse to register an existing platform_id as another product', async () => {
      // Given
      const platformId = uuidv4();
      await registerOpencti(platformId);

      // When
      const call = RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: {
          id: platformId,
          title: 'My OpenAEV platform',
          url: 'http://example.com',
          contract: PlatformContract.Ee,
          version: '2.4.0',
          tenantId: uuidv4(),
          tenantName: 'Injected tenant',
        },
        identifier: PlatformIdentifier.Openaev,
      });

      // Then
      await expect(call).rejects.toThrow(ErrorCode.InvalidPlatformIdentifier);
    });

    describe('legacy OpenAEV registration', () => {
      const openaevPlatform = {
        title: 'My OpenAEV platform',
        url: 'http://example.com',
        contract: PlatformContract.Ee,
      };
      let platformId: string;
      let legacyConfig: PlatformConfiguration | undefined;

      const registerOpenaevTenant = (tenantId: string) =>
        RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: {
            ...openaevPlatform,
            id: platformId,
            version: '2.4.0',
            tenantId,
            tenantName: 'My OpenAEV tenant',
          },
          identifier: PlatformIdentifier.Openaev,
        });

      beforeEach(async () => {
        // Given an OpenAEV platform registered before it used tenants
        platformId = uuidv4();
        await RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: { ...openaevPlatform, id: platformId, version: '2.3.9' },
          identifier: PlatformIdentifier.Openaev,
        });
        legacyConfig =
          await PlatformConfigurationDomain.loadConfigurationByPlatform(
            platformId
          );
      });

      it('should move the legacy registration to the default tenant instead of creating a second registration', async () => {
        // When
        await registerOpenaevTenant(OPENAEV_DEFAULT_TENANT_ID);

        // Then
        const tenantConfig =
          await PlatformConfigurationDomain.loadConfigurationByPlatform(
            platformId,
            { tenantId: OPENAEV_DEFAULT_TENANT_ID }
          );
        expect(tenantConfig?.service_instance_id).toBe(
          legacyConfig?.service_instance_id
        );
      });

      it('should give another tenant its own registration and keep the legacy one for the default tenant', async () => {
        // Given
        const tenantId = uuidv4();

        // When
        await registerOpenaevTenant(tenantId);

        // Then
        const tenantConfig =
          await PlatformConfigurationDomain.loadConfigurationByPlatform(
            platformId,
            { tenantId }
          );
        expect(tenantConfig?.service_instance_id).not.toBe(
          legacyConfig?.service_instance_id
        );
        const legacyConfigAfter =
          await PlatformConfigurationDomain.loadConfigurationByPlatform(
            platformId,
            { tenant_id: null }
          );
        expect(legacyConfigAfter).toMatchObject({
          tenant_id: null,
          status: PlatformConfigurationStatus.Active,
        });
      });

      it.each`
        description             | getTenantId                        | expectedStatus
        ${'the default tenant'} | ${() => OPENAEV_DEFAULT_TENANT_ID} | ${PlatformRegistrationStatus.Registered}
        ${'another tenant'}     | ${() => uuidv4()}                  | ${PlatformRegistrationStatus.NeverRegistered}
      `(
        'should return $expectedStatus from isPlatformRegistered for $description',
        async ({
          getTenantId,
          expectedStatus,
        }: {
          getTenantId: () => string;
          expectedStatus: PlatformRegistrationStatus;
        }) => {
          // When
          const result = await RegistrationApp.isPlatformRegistered({
            platformId,
            tenantId: getTenantId(),
          });

          // Then
          expect(result).toMatchObject({ status: expectedStatus });
        }
      );

      it('should return the organization of the legacy registration to the default tenant', async () => {
        // When
        const organization =
          await RegistrationApp.loadPlatformAssociatedOrganization(
            platformId,
            OPENAEV_DEFAULT_TENANT_ID
          );

        // Then
        expect(organization?.id).toBe(
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
        );
      });

      it('should not return the organization of the legacy registration to another tenant', async () => {
        // When
        const organization =
          await RegistrationApp.loadPlatformAssociatedOrganization(
            platformId,
            uuidv4()
          );

        // Then
        expect(organization).toBeNull();
      });

      it('should let the default tenant unregister the legacy registration', async () => {
        // When
        await RegistrationApp.unregisterPlatform({
          platformId,
          identifier: PlatformIdentifier.Openaev,
          tenantId: OPENAEV_DEFAULT_TENANT_ID,
        });

        // Then
        const legacyConfigAfter =
          await PlatformConfigurationDomain.loadConfigurationByPlatform(
            platformId,
            { tenant_id: null }
          );
        expect(legacyConfigAfter?.status).toBe(
          PlatformConfigurationStatus.Inactive
        );
      });

      it('should not let another tenant unregister the legacy registration', async () => {
        // When
        await RegistrationApp.unregisterPlatform({
          platformId,
          identifier: PlatformIdentifier.Openaev,
          tenantId: uuidv4(),
        });

        // Then
        const legacyConfigAfter =
          await PlatformConfigurationDomain.loadConfigurationByPlatform(
            platformId,
            { tenant_id: null }
          );
        expect(legacyConfigAfter?.status).toBe(
          PlatformConfigurationStatus.Active
        );
      });

      it('should let the default tenant check whether it can unregister the legacy registration', async () => {
        // When
        const result = await RegistrationApp.canUnregisterPlatform({
          platformId,
          tenantId: OPENAEV_DEFAULT_TENANT_ID,
        });

        // Then
        expect(result.organizationId).toBe(
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
        );
      });
    });
  });

  describe('registerPlatform, taking over a platform of another organization', () => {
    const OWNER_ORGANIZATION_ID = TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID;
    const NEW_OPENAEV_TENANT_NAME = 'Taken over tenant';
    let platformId: string;
    let ownerToken: string;
    let serviceInstanceId: ServiceInstanceId;
    let createdServiceInstanceIds: ServiceInstanceId[];
    let createdOrganizationIds: OrganizationId[];
    let createdUserIds: UserId[];

    type Caller = Awaited<ReturnType<typeof createCallerOfAnotherOrganization>>;

    // A registered platform and the way to connect it, whatever product it belongs to
    interface DeactivatedPlatform {
      platform: PlatformInput;
      identifier: PlatformIdentifier;
      serviceInstanceId: ServiceInstanceId;
      ownerOrganizationId: OrganizationId;
    }

    const buildPlatform = (): PlatformInput => ({
      id: platformId,
      title: 'My OpenCTI platform',
      url: 'http://example.com',
      contract: PlatformContract.Ee,
      version: '6.8.0',
    });

    // A member of a new organization, which is not the owner one. It manages platform registrations in the
    // capabilities of its own organization only, unless it is also a member of the owner organization.
    const createCallerOfAnotherOrganization = async ({
      capabilities,
      extraOrganizations = 0,
      ownerMembership,
    }: {
      capabilities: OrganizationCapability[];
      extraOrganizations?: number;
      ownerMembership?: {
        organizationId: OrganizationId;
        capabilities: OrganizationCapability[];
      };
    }) => {
      const { id: organizationId, name: organizationName } =
        await TestHelper.organization.create();
      createdOrganizationIds.push(organizationId);
      const { user, userOrganization } =
        await TestHelper.user.insertInOrganization(organizationId);
      createdUserIds.push(user.id);
      for (const name of capabilities) {
        await TestHelper.user_OrganizationCapability.create({
          user_organization_id: userOrganization.id,
          name,
        });
      }
      for (let index = 0; index < extraOrganizations; index++) {
        const { id: extraOrganizationId } =
          await TestHelper.organization.create();
        createdOrganizationIds.push(extraOrganizationId);
        await TestHelper.user_Organization.create({
          user_id: user.id,
          organization_id: extraOrganizationId,
        });
      }
      if (ownerMembership) {
        const ownerUserOrganization = await TestHelper.user_Organization.create(
          {
            user_id: user.id,
            organization_id: ownerMembership.organizationId,
          }
        );
        for (const name of ownerMembership.capabilities) {
          await TestHelper.user_OrganizationCapability.create({
            user_organization_id: ownerUserOrganization!.id,
            name,
          });
        }
      }
      const callerContext = {
        user: {
          ...requestContextRegistererUserSecondOrga.user,
          id: user.id,
          email: user.email,
          selected_organization_id: organizationId,
        },
      };
      return {
        organizationId,
        organizationName,
        userId: user.id,
        email: user.email,
        callerContext,
      };
    };

    const takeOver = (
      caller: Caller,
      {
        platform = buildPlatform(),
        identifier = PlatformIdentifier.Opencti,
      }: { platform?: PlatformInput; identifier?: PlatformIdentifier } = {}
    ) => {
      requestContext.set(caller.callerContext);
      return RegistrationApp.registerPlatform({
        organizationId: caller.organizationId,
        platform,
        identifier,
      });
    };

    const loadOwnerOrganizationId = async (id = serviceInstanceId) =>
      (await TestHelper.subscription.load({ service_instance_id: id }))
        ?.organization_id;

    const loadRegistration = (id = serviceInstanceId) =>
      TestHelper.platformConfiguration.load({ service_instance_id: id });

    const unregisterAsOwnerOrganization = async () => {
      requestContext.set(requestContextRegistererUserSecondOrga);
      await RegistrationApp.unregisterPlatform({
        platformId,
        identifier: PlatformIdentifier.Opencti,
      });
    };

    const unregisterAsPlatformAdmin = async () => {
      await RegistrationApp.adminUnregisterPlatform(serviceInstanceId);
    };

    const unregistrations = [
      {
        name: 'the owner organization',
        unregister: unregisterAsOwnerOrganization,
      },
      { name: 'a platform admin', unregister: unregisterAsPlatformAdmin },
    ];

    const registerOpenaevTenant = async (
      openaevPlatformId: string,
      tenantId: string
    ) => {
      requestContext.set(requestContextRegistererUserSecondOrga);
      const { token } = await RegistrationApp.registerPlatform({
        organizationId: OWNER_ORGANIZATION_ID,
        platform: {
          id: openaevPlatformId,
          title: 'My OpenAEV platform',
          url: `http://example.com/${tenantId}`,
          contract: PlatformContract.Ee,
          version: '2.4.0',
          tenantId,
          tenantName: `Tenant ${tenantId}`,
        },
        identifier: PlatformIdentifier.Openaev,
      });
      const registration =
        await PlatformConfigurationDomain.loadConfigurationByPlatform(
          openaevPlatformId,
          { tenantId }
        );
      createdServiceInstanceIds.push(registration!.service_instance_id);
      return { token, serviceInstanceId: registration!.service_instance_id };
    };

    // A connectivity check deactivates a tenant its platform stopped refreshing, through the real code path
    const deactivateByConnectivityCheck =
      async (): Promise<DeactivatedPlatform> => {
        const openaevPlatformId = uuidv4();
        const listedTenantId = uuidv4();
        const omittedTenantId = uuidv4();
        const listed = await registerOpenaevTenant(
          openaevPlatformId,
          listedTenantId
        );
        const omitted = await registerOpenaevTenant(
          openaevPlatformId,
          omittedTenantId
        );
        await PlatformConfigurationDomain.updateConfiguration(
          omitted.serviceInstanceId,
          {
            last_connectivity_check: new Date(Date.now() - 4 * 60 * 60 * 1000),
          }
        );

        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusAllTenants(
          {
            platformId: openaevPlatformId,
            platformVersion: '2.4.0',
            platformIdentifier: PlatformIdentifier.Openaev,
            tenants: [
              {
                tenantId: listedTenantId,
                tenantName: `Tenant ${listedTenantId}`,
                token: listed.token,
                url: `http://example.com/${listedTenantId}`,
              },
            ],
          }
        );

        return {
          platform: {
            id: openaevPlatformId,
            title: 'My OpenAEV platform',
            url: `http://example.com/${omittedTenantId}`,
            contract: PlatformContract.Ee,
            version: '2.4.0',
            tenantId: omittedTenantId,
            tenantName: NEW_OPENAEV_TENANT_NAME,
          },
          identifier: PlatformIdentifier.Openaev,
          serviceInstanceId: omitted.serviceInstanceId,
          ownerOrganizationId: OWNER_ORGANIZATION_ID,
        };
      };

    // The platform reports its deployment removed, through the real code path
    const deactivateByPlatformReportedRemoval =
      async (): Promise<DeactivatedPlatform> => {
        const removedPlatformId = uuidv4();
        const deployment =
          await TestHelper.deploymentRequest.createWithServiceInstanceAndSubscription(
            {
              hub_status: DeploymentRequestHubStatus.Pending,
              target_state: DeploymentRequestPlatformState.Active,
              actual_state: DeploymentRequestPlatformState.Provisioning,
            }
          );
        createdServiceInstanceIds.push(deployment.service_instance_id);
        await TestHelper.platformConfiguration.create({
          service_instance_id: deployment.service_instance_id,
          platform_id: removedPlatformId,
          status: PlatformConfigurationStatus.Active,
        });
        requestContext.set(requestContextSystemUserManageDeployment);
        await DeploymentApp.updateDeploymentRequest({
          id: deployment.id as DeploymentRequestId,
          actual_state: DeploymentRequestPlatformState.Removed,
        });

        return {
          platform: { ...buildPlatform(), id: removedPlatformId },
          identifier: PlatformIdentifier.Opencti,
          serviceInstanceId: deployment.service_instance_id,
          ownerOrganizationId: TEST_ORGANIZATIONS.FILIGRAN.ID,
        };
      };

    beforeEach(async () => {
      createdServiceInstanceIds = [];
      createdOrganizationIds = [];
      createdUserIds = [];
      platformId = uuidv4();
      vi.spyOn(MailService, 'sendMail').mockResolvedValue();
      vi.spyOn(TelemetryApp, 'sendTelemetryEvent').mockResolvedValue();

      // Given a platform registered by the owner organization
      requestContext.set(requestContextRegistererUserSecondOrga);
      ({ token: ownerToken } = await RegistrationApp.registerPlatform({
        organizationId: OWNER_ORGANIZATION_ID,
        platform: buildPlatform(),
        identifier: PlatformIdentifier.Opencti,
      }));
      serviceInstanceId =
        (await PlatformConfigurationDomain.loadConfigurationByPlatform(
          platformId
        ))!.service_instance_id;
      createdServiceInstanceIds.push(serviceInstanceId);
    });

    afterEach(async () => {
      for (const id of createdServiceInstanceIds) {
        await DeploymentRequestDomain.deleteDeploymentRequestBy({
          service_instance_id: id,
        });
        await TestHelper.subscription.delete({ service_instance_id: id });
        await PlatformConfigurationDomain.deleteConfigurationBy({
          service_instance_id: id,
        });
        await ServiceInstanceDomain.deleteServiceInstanceBy({ id });
      }
      for (const id of createdUserIds) {
        await TestHelper.user.delete({ id });
      }
      for (const id of createdOrganizationIds) {
        await TestHelper.organization.delete({ id });
      }
    });

    describe('when the registration was explicitly unregistered', () => {
      it.each(unregistrations)(
        'should mark the registration as unregistered when $name unregisters it',
        async ({ unregister }) => {
          // When
          await unregister();

          // Then
          expect(await loadRegistration()).toMatchObject({
            status: PlatformConfigurationStatus.Inactive,
            unregistered_at: expect.any(Date),
          });
        }
      );

      it.each(unregistrations)(
        'should let a user of another organization, who only manages platform registrations on it, take the platform over after $name unregistered it',
        async ({ unregister }) => {
          // Given
          await unregister();
          const caller = await createCallerOfAnotherOrganization({
            capabilities: [OrganizationCapability.ManagePlatformRegistration],
          });

          // When
          const { token, organizationName } = await takeOver(caller, {
            platform: { ...buildPlatform(), title: 'Taken over' },
          });

          // Then
          expect(token).not.toBe(ownerToken);
          expect(organizationName).toBe(caller.organizationName);
          expect(await loadOwnerOrganizationId()).toBe(caller.organizationId);
          expect(await loadRegistration()).toMatchObject({
            service_instance_id: serviceInstanceId,
            status: PlatformConfigurationStatus.Active,
            token,
            registerer_id: caller.userId,
            platform_title: 'Taken over',
            unregistered_at: null,
          });
        }
      );

      it('should clear the unregistration when the owner organization connects the platform again', async () => {
        // Given
        await unregisterAsOwnerOrganization();
        requestContext.set(requestContextRegistererUserSecondOrga);

        // When
        const { token } = await RegistrationApp.registerPlatform({
          organizationId: OWNER_ORGANIZATION_ID,
          platform: buildPlatform(),
          identifier: PlatformIdentifier.Opencti,
        });

        // Then
        expect(await loadOwnerOrganizationId()).toBe(OWNER_ORGANIZATION_ID);
        expect(await loadRegistration()).toMatchObject({
          status: PlatformConfigurationStatus.Active,
          token,
          unregistered_at: null,
        });
      });

      it('should log who took the platform over from which organization, and when it had been unregistered', async () => {
        // Given
        await unregisterAsOwnerOrganization();
        const unregisteredAt = (await loadRegistration())?.unregistered_at;
        const caller = await createCallerOfAnotherOrganization({
          capabilities: [OrganizationCapability.ManagePlatformRegistration],
        });
        const logSpy = vi
          .spyOn(logApp, 'info')
          .mockImplementation(() => logApp);

        // When
        await takeOver(caller);

        // Then
        expect(unregisteredAt).toEqual(expect.any(Date));
        expect(logSpy).toHaveBeenCalledWith(
          'Platform taken over by another organization',
          {
            serviceInstanceId,
            previousOrganizationId: OWNER_ORGANIZATION_ID,
            organizationId: caller.organizationId,
            actorId: caller.userId,
            previousUnregisteredAt: unregisteredAt,
          }
        );
      });

      it('should not log a takeover when the owner organization connects the platform again', async () => {
        // Given
        await unregisterAsOwnerOrganization();
        requestContext.set(requestContextRegistererUserSecondOrga);
        const logSpy = vi
          .spyOn(logApp, 'info')
          .mockImplementation(() => logApp);

        // When
        await RegistrationApp.registerPlatform({
          organizationId: OWNER_ORGANIZATION_ID,
          platform: buildPlatform(),
          identifier: PlatformIdentifier.Opencti,
        });

        // Then
        expect(logSpy).not.toHaveBeenCalledWith(
          'Platform taken over by another organization',
          expect.anything()
        );
      });

      describe('a platform that enrolled a key', () => {
        let signedJtis: string[];

        // The platform replaces its token with a key, the way a product enrolls it.
        const enrollKey = async () => {
          const key = await TestHelper.platformKey.create({ platformId });
          signedJtis = key.signedJtis;
          const result = await RegistrationEnrollKeyApp.enrollPlatformKey({
            input: { publicKey: key.publicJwk },
            credentials: {
              platformId,
              token: ownerToken,
              assertion: await key.sign(),
            },
          });
          expect(result).toEqual({
            status: PlatformKeyEnrollmentStatus.Enrolled,
          });
          return key;
        };

        beforeEach(() => {
          signedJtis = [];
        });

        afterEach(async () => {
          await TestHelper.platformAssertionJti.deleteAll(signedJtis);
        });

        it.each(unregistrations)(
          'should unregister the platform and keep its key unused when $name unregisters it',
          async ({ unregister }) => {
            // Given
            const key = await enrollKey();

            // When
            await unregister();

            // Then
            const registration = await loadRegistration();
            expect(registration).toMatchObject({
              status: PlatformConfigurationStatus.Inactive,
              unregistered_at: expect.any(Date),
              public_key_id: key.publicJwk.kid,
              token: null,
            });
          }
        );

        it.each(unregistrations)(
          'should no longer authenticate the platform with its key after $name unregistered it',
          async ({ unregister }) => {
            // Given
            const key = await enrollKey();
            const authenticateWithKey = async () =>
              authenticatePlatform({
                headers: TestHelper.keyedPlatformCaller.assertionHeaders(
                  await key.sign()
                ),
              });
            expect(await authenticateWithKey()).toMatchObject({
              outcome: PlatformAuthenticationOutcome.AUTHENTICATED,
            });
            await unregister();

            // When
            const authentication = await authenticateWithKey();

            // Then
            expect(authentication).toMatchObject({
              outcome: PlatformAuthenticationOutcome.REFUSED,
              code: UnauthenticatedErrorCode.PlatformKeyMismatch,
            });
          }
        );

        it('should let the owner organization connect the platform again with a new token', async () => {
          // Given
          await enrollKey();
          await unregisterAsOwnerOrganization();

          // When
          const { token } = await RegistrationApp.registerPlatform({
            organizationId: OWNER_ORGANIZATION_ID,
            platform: buildPlatform(),
            identifier: PlatformIdentifier.Opencti,
          });

          // Then
          expect(await loadRegistration()).toMatchObject({
            status: PlatformConfigurationStatus.Active,
            token,
            public_key_id: null,
            unregistered_at: null,
          });
        });
      });

      describe('a trial', () => {
        const trials = [
          {
            name: 'a trial contract',
            contract: PlatformContract.Trial,
            deploymentType: undefined,
          },
          {
            name: 'a trial deployment request, whatever its contract',
            contract: PlatformContract.Ee,
            deploymentType: DeploymentRequestDeploymentType.Trial,
          },
        ];

        // A trial registered by the owner organization, then unregistered by it
        const registerAndUnregisterTrial = async ({
          contract,
          deploymentType,
        }: (typeof trials)[number]) => {
          const trialPlatform: PlatformInput = {
            ...buildPlatform(),
            id: uuidv4(),
            contract,
          };
          requestContext.set(requestContextRegistererUserSecondOrga);
          const { token } = await RegistrationApp.registerPlatform({
            organizationId: OWNER_ORGANIZATION_ID,
            platform: trialPlatform,
            identifier: PlatformIdentifier.Opencti,
          });
          const trialServiceInstanceId =
            (await PlatformConfigurationDomain.loadConfigurationByPlatform(
              trialPlatform.id
            ))!.service_instance_id;
          createdServiceInstanceIds.push(trialServiceInstanceId);
          if (deploymentType) {
            await TestHelper.deploymentRequest.create({
              service_instance_id: trialServiceInstanceId,
              organization_requester_id: OWNER_ORGANIZATION_ID,
              user_requester_id:
                TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID,
              type: deploymentType,
            });
          }
          await RegistrationApp.unregisterPlatform({
            platformId: trialPlatform.id,
            identifier: PlatformIdentifier.Opencti,
          });
          return { trialPlatform, trialServiceInstanceId, token };
        };

        it.each(trials)(
          'should refuse another organization to take it over after it was unregistered: $name',
          async (trial) => {
            // Given
            const { trialPlatform, trialServiceInstanceId, token } =
              await registerAndUnregisterTrial(trial);
            const caller = await createCallerOfAnotherOrganization({
              capabilities: [OrganizationCapability.ManagePlatformRegistration],
            });

            // When
            const call = takeOver(caller, { platform: trialPlatform });

            // Then
            await expect(call).rejects.toThrow(
              ErrorCode.RegistrationOnAnotherOrganizationForbidden
            );
            expect(await loadOwnerOrganizationId(trialServiceInstanceId)).toBe(
              OWNER_ORGANIZATION_ID
            );
            expect(
              await loadRegistration(trialServiceInstanceId)
            ).toMatchObject({
              status: PlatformConfigurationStatus.Inactive,
              token,
              unregistered_at: expect.any(Date),
            });
          }
        );

        it.each(trials)(
          'should let the owner organization connect it again after it was unregistered: $name',
          async (trial) => {
            // Given
            const { trialPlatform, trialServiceInstanceId } =
              await registerAndUnregisterTrial(trial);
            requestContext.set(requestContextRegistererUserSecondOrga);

            // When
            const { token } = await RegistrationApp.registerPlatform({
              organizationId: OWNER_ORGANIZATION_ID,
              platform: trialPlatform,
              identifier: PlatformIdentifier.Opencti,
            });

            // Then
            expect(await loadOwnerOrganizationId(trialServiceInstanceId)).toBe(
              OWNER_ORGANIZATION_ID
            );
            expect(
              await loadRegistration(trialServiceInstanceId)
            ).toMatchObject({
              status: PlatformConfigurationStatus.Active,
              token,
              unregistered_at: null,
            });
          }
        );
      });

      it('should keep the deployment request of a deployment by the Hub with its requester organization', async () => {
        // Given a bundle deployed by the Hub, unregistered by a platform admin, with its deployment request
        const trialPlatformId = uuidv4();
        const deployment =
          await TestHelper.deploymentRequest.createWithServiceInstanceAndSubscription(
            {
              type: DeploymentRequestDeploymentType.Bundle,
              hub_status: DeploymentRequestHubStatus.Active,
              target_state: DeploymentRequestPlatformState.Active,
              actual_state: DeploymentRequestPlatformState.Active,
            }
          );
        createdServiceInstanceIds.push(deployment.service_instance_id);
        await TestHelper.platformConfiguration.create({
          service_instance_id: deployment.service_instance_id,
          platform_id: trialPlatformId,
          status: PlatformConfigurationStatus.Active,
        });
        requestContext.set(requestContextAdminUser);
        await RegistrationApp.unregisterPlatform({
          platformId: trialPlatformId,
          identifier: PlatformIdentifier.Opencti,
        });
        const caller = await createCallerOfAnotherOrganization({
          capabilities: [OrganizationCapability.ManagePlatformRegistration],
        });

        // When
        await takeOver(caller, {
          platform: { ...buildPlatform(), id: trialPlatformId },
        });

        // Then the platform belongs to the new organization, the deployment request still to its requester
        expect(
          await loadOwnerOrganizationId(deployment.service_instance_id)
        ).toBe(caller.organizationId);
        expect(
          await DeploymentRequestDomain.loadDeploymentRequestBy({
            id: deployment.id,
          })
        ).toMatchObject({
          organization_requester_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
          user_requester_id: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID,
          service_instance_id: deployment.service_instance_id,
        });
      });

      it('should refuse a user of another organization who cannot manage platform registrations on it', async () => {
        // Given
        await unregisterAsOwnerOrganization();
        const caller = await createCallerOfAnotherOrganization({
          capabilities: [],
        });

        // When
        const call = takeOver(caller);

        // Then
        await expect(call).rejects.toThrow(
          ErrorCode.MissingCapabilityOnOrganization
        );
        expect(await loadOwnerOrganizationId()).toBe(OWNER_ORGANIZATION_ID);
        expect(await loadRegistration()).toMatchObject({
          status: PlatformConfigurationStatus.Inactive,
          token: ownerToken,
          unregistered_at: expect.any(Date),
        });
      });

      it('should still refuse a user who belongs to more than 2 organizations', async () => {
        // Given
        await unregisterAsOwnerOrganization();
        const caller = await createCallerOfAnotherOrganization({
          capabilities: [OrganizationCapability.ManagePlatformRegistration],
          extraOrganizations: 2,
        });

        // When
        const call = takeOver(caller);

        // Then
        await expect(call).rejects.toThrow(
          ErrorCode.RegistrationOnAnotherOrganizationForbidden
        );
        expect(await loadOwnerOrganizationId()).toBe(OWNER_ORGANIZATION_ID);
        expect(await loadRegistration()).toMatchObject({
          status: PlatformConfigurationStatus.Inactive,
          token: ownerToken,
          unregistered_at: expect.any(Date),
        });
      });
    });

    describe('auto registration of a platform deployed by the Hub, after an explicit unregistration', () => {
      const HUB_OWNER_ORGANIZATION_ID = TEST_ORGANIZATIONS.FILIGRAN.ID;
      let hubPlatformId: string;
      let hubDeployment: DeploymentRequest;

      const hubAutoRegisterPlatform: Omit<PlatformInput, 'id'> = {
        title: 'Deployed by the Hub',
        url: 'http://deployed-by-the-hub.example.com',
        contract: PlatformContract.Ee,
        version: '6.9.0',
      };

      const autoRegister = () =>
        RegistrationApp.autoRegisterPlatform(
          hubDeployment.platform_token as string,
          { platform: { ...hubAutoRegisterPlatform, id: hubPlatformId } }
        );

      const loadHubRegistration = () =>
        loadRegistration(hubDeployment.service_instance_id);

      // A non trial platform the Hub deployed, registered, then unregistered by a platform admin
      beforeEach(async () => {
        hubPlatformId = uuidv4();
        hubDeployment =
          await TestHelper.deploymentRequest.createWithServiceInstanceAndSubscription(
            {
              type: DeploymentRequestDeploymentType.Bundle,
              hub_status: DeploymentRequestHubStatus.Active,
              target_state: DeploymentRequestPlatformState.Active,
              actual_state: DeploymentRequestPlatformState.Active,
            }
          );
        createdServiceInstanceIds.push(hubDeployment.service_instance_id);
        await TestHelper.platformConfiguration.create({
          service_instance_id: hubDeployment.service_instance_id,
          platform_id: hubPlatformId,
          status: PlatformConfigurationStatus.Active,
        });
        requestContext.set(requestContextAdminUser);
        await RegistrationApp.unregisterPlatform({
          platformId: hubPlatformId,
          identifier: PlatformIdentifier.Opencti,
        });
      });

      it('should ignore the deployment token of its former owner once another organization took it over', async () => {
        // Given
        const caller = await createCallerOfAnotherOrganization({
          capabilities: [OrganizationCapability.ManagePlatformRegistration],
        });
        const { token: takeoverToken } = await takeOver(caller, {
          platform: {
            ...buildPlatform(),
            id: hubPlatformId,
            title: 'Taken over platform',
            url: 'http://taken-over.example.com',
          },
        });
        const logSpy = vi
          .spyOn(logApp, 'info')
          .mockImplementation(() => logApp);

        // When
        await autoRegister();

        // Then
        expect(
          await loadOwnerOrganizationId(hubDeployment.service_instance_id)
        ).toBe(caller.organizationId);
        expect(await loadHubRegistration()).toMatchObject({
          status: PlatformConfigurationStatus.Active,
          token: takeoverToken,
          platform_id: hubPlatformId,
          platform_title: 'Taken over platform',
          platform_url: 'http://taken-over.example.com',
          platform_version: '6.8.0',
          unregistered_at: null,
        });
        expect(logSpy).toHaveBeenCalledWith(
          'Ignored the auto registration of a platform taken over by another organization',
          {
            serviceInstanceId: hubDeployment.service_instance_id,
            platformId: hubPlatformId,
            ownerOrganizationId: caller.organizationId,
            requesterOrganizationId: HUB_OWNER_ORGANIZATION_ID,
          }
        );
      });

      it('should still auto register for the original owner once it connected the platform again', async () => {
        // Given
        requestContext.set(requestContextAdminUser);
        const { token: reconnectionToken } =
          await RegistrationApp.registerPlatform({
            organizationId: HUB_OWNER_ORGANIZATION_ID,
            platform: { ...buildPlatform(), id: hubPlatformId },
            identifier: PlatformIdentifier.Opencti,
          });
        expect(await loadHubRegistration()).toMatchObject({
          status: PlatformConfigurationStatus.Active,
          token: reconnectionToken,
          unregistered_at: null,
        });
        expect(
          await loadOwnerOrganizationId(hubDeployment.service_instance_id)
        ).toBe(HUB_OWNER_ORGANIZATION_ID);

        // When
        await autoRegister();

        // Then
        expect(
          await loadOwnerOrganizationId(hubDeployment.service_instance_id)
        ).toBe(HUB_OWNER_ORGANIZATION_ID);
        expect(await loadHubRegistration()).toMatchObject({
          status: PlatformConfigurationStatus.Active,
          token: hubDeployment.platform_token,
          platform_id: hubPlatformId,
          platform_title: hubAutoRegisterPlatform.title,
          platform_url: hubAutoRegisterPlatform.url,
          platform_version: hubAutoRegisterPlatform.version,
          unregistered_at: null,
        });
      });

      it('should auto register again when the original owner reclaimed the platform after a takeover', async () => {
        // Given the platform taken over by another organization, which unregisters it
        const caller = await createCallerOfAnotherOrganization({
          capabilities: [OrganizationCapability.ManagePlatformRegistration],
        });
        await takeOver(caller, {
          platform: { ...buildPlatform(), id: hubPlatformId },
        });
        requestContext.set(caller.callerContext);
        await RegistrationApp.unregisterPlatform({
          platformId: hubPlatformId,
          identifier: PlatformIdentifier.Opencti,
        });
        expect(
          await loadOwnerOrganizationId(hubDeployment.service_instance_id)
        ).toBe(caller.organizationId);

        // and the original organization connecting it again
        requestContext.set(requestContextAdminUser);
        await RegistrationApp.registerPlatform({
          organizationId: HUB_OWNER_ORGANIZATION_ID,
          platform: { ...buildPlatform(), id: hubPlatformId },
          identifier: PlatformIdentifier.Opencti,
        });
        expect(
          await loadOwnerOrganizationId(hubDeployment.service_instance_id)
        ).toBe(HUB_OWNER_ORGANIZATION_ID);

        // When
        await autoRegister();

        // Then
        expect(await loadHubRegistration()).toMatchObject({
          status: PlatformConfigurationStatus.Active,
          token: hubDeployment.platform_token,
          platform_id: hubPlatformId,
          platform_title: hubAutoRegisterPlatform.title,
          platform_url: hubAutoRegisterPlatform.url,
          platform_version: hubAutoRegisterPlatform.version,
          unregistered_at: null,
        });
      });
    });

    describe('when the registration was deactivated without an explicit unregistration', () => {
      const deactivations = [
        {
          name: 'a connectivity check deactivated it',
          deactivate: deactivateByConnectivityCheck,
        },
        {
          name: 'the platform reported it removed',
          deactivate: deactivateByPlatformReportedRemoval,
        },
      ];
      const callers = [
        {
          name: 'a user of another organization',
          isOwnerMember: false,
          expectedError: ErrorCode.UserIsNotInOrganization,
        },
        {
          name: 'a member of the owner organization who cannot manage platform registrations on it',
          isOwnerMember: true,
          expectedError: ErrorCode.MissingCapabilityOnOrganization,
        },
      ];

      describe.each(deactivations)('when $name', ({ deactivate }) => {
        it.each(callers)(
          'should refuse $name, who manages platform registrations on their own organization',
          async ({ isOwnerMember, expectedError }) => {
            // Given
            const deactivated = await deactivate();
            const registrationBefore = await loadRegistration(
              deactivated.serviceInstanceId
            );
            expect(registrationBefore).toMatchObject({
              status: PlatformConfigurationStatus.Inactive,
              unregistered_at: null,
            });
            const caller = await createCallerOfAnotherOrganization({
              capabilities: [OrganizationCapability.ManagePlatformRegistration],
              ownerMembership: isOwnerMember
                ? {
                    organizationId: deactivated.ownerOrganizationId,
                    capabilities: [],
                  }
                : undefined,
            });

            // When
            const call = takeOver(caller, {
              platform: deactivated.platform,
              identifier: deactivated.identifier,
            });

            // Then
            await expect(call).rejects.toThrow(expectedError);
            expect(
              await loadOwnerOrganizationId(deactivated.serviceInstanceId)
            ).toBe(deactivated.ownerOrganizationId);
            expect(
              await loadRegistration(deactivated.serviceInstanceId)
            ).toEqual(registrationBefore);
          }
        );
      });
    });

    describe('when the registration is still active', () => {
      it('should refuse a user of another organization who does not manage the owner organization', async () => {
        // Given
        const caller = await createCallerOfAnotherOrganization({
          capabilities: [OrganizationCapability.ManagePlatformRegistration],
        });

        // When
        const call = takeOver(caller);

        // Then
        await expect(call).rejects.toThrow(ErrorCode.UserIsNotInOrganization);
        expect(await loadOwnerOrganizationId()).toBe(OWNER_ORGANIZATION_ID);
        expect(await loadRegistration()).toMatchObject({
          status: PlatformConfigurationStatus.Active,
          token: ownerToken,
          unregistered_at: null,
        });
      });

      it('should refuse a user who cannot manage platform registrations on the organization they connect it to', async () => {
        // Given a member of the owner organization who manages its registrations, but not those of their own
        const caller = await createCallerOfAnotherOrganization({
          capabilities: [],
          ownerMembership: {
            organizationId: OWNER_ORGANIZATION_ID,
            capabilities: [OrganizationCapability.ManagePlatformRegistration],
          },
        });

        // When
        const call = takeOver(caller);

        // Then
        await expect(call).rejects.toThrow(
          ErrorCode.MissingCapabilityOnOrganization
        );
        expect(await loadOwnerOrganizationId()).toBe(OWNER_ORGANIZATION_ID);
        expect(await loadRegistration()).toMatchObject({
          status: PlatformConfigurationStatus.Active,
          token: ownerToken,
        });
      });

      it('should still let a user who manages platform registrations on both organizations move it', async () => {
        // Given
        const caller = await createCallerOfAnotherOrganization({
          capabilities: [OrganizationCapability.ManagePlatformRegistration],
          ownerMembership: {
            organizationId: OWNER_ORGANIZATION_ID,
            capabilities: [OrganizationCapability.ManagePlatformRegistration],
          },
        });

        // When
        const { token } = await takeOver(caller);

        // Then
        expect(await loadOwnerOrganizationId()).toBe(caller.organizationId);
        expect(await loadRegistration()).toMatchObject({
          status: PlatformConfigurationStatus.Active,
          token,
          registerer_id: caller.userId,
          unregistered_at: null,
        });
      });
    });
  });

  describe('loadRegisteredPlatform', () => {
    let pushedInstanceIds: string[] = [];

    beforeEach(() => {
      requestContext.set(requestContextRegistererUserSecondOrga);
    });

    afterEach(async () => {
      await TestHelper.saasManagerInstance.delete(pushedInstanceIds);
      pushedInstanceIds = [];
    });

    it.each([CommercialModel.Saas, CommercialModel.Other])(
      'should return the %s commercial model of the platform',
      async (commercialModel) => {
        // Given
        const serviceInstanceId = await RegistrationDomain.registerNewPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          serviceDefinitionId: SERVICES.DEFINITIONS.OPENCTI_REGISTRATION.ID,
          configuration: {
            registerer_id:
              TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID,
            platform_id: uuidv4(),
            platform_url: 'http://example.com',
            platform_title: 'My OpenCTI platform',
            platform_contract: PlatformContract.Ee,
            platform_version: '6.7.17',
            token: uuidv4(),
            commercial_model: commercialModel,
          },
          platformIdentifier: PlatformIdentifier.Opencti,
        });

        // When
        const platform =
          await RegistrationApp.loadRegisteredPlatform(serviceInstanceId);

        // Then
        expect(platform?.commercial_model).toBe(commercialModel);
      }
    );

    it.each([
      [
        'SAAS when the SaaS Manager pushed it as PROD',
        'PROD',
        CommercialModel.Saas,
      ],
      [
        'OTHER when the SaaS Manager pushed it as another model',
        'DEV',
        CommercialModel.Other,
      ],
    ])(
      'should return a platform stored as OTHER as %s',
      async (_, pushedCommercialModel, expectedCommercialModel) => {
        // Given
        const platformId = uuidv4();
        const serviceInstanceId = await RegistrationDomain.registerNewPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          serviceDefinitionId: SERVICES.DEFINITIONS.OPENCTI_REGISTRATION.ID,
          configuration: {
            registerer_id:
              TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID,
            platform_id: platformId,
            platform_url: 'http://example.com',
            platform_title: 'My OpenCTI platform',
            platform_contract: PlatformContract.Ee,
            platform_version: '6.7.17',
            token: uuidv4(),
            commercial_model: CommercialModel.Other,
          },
          platformIdentifier: PlatformIdentifier.Opencti,
        });
        pushedInstanceIds.push(
          await TestHelper.saasManagerInstance.create({
            id: platformId,
            data: { commercial_model: pushedCommercialModel },
          })
        );

        // When
        const platform =
          await RegistrationApp.loadRegisteredPlatform(serviceInstanceId);

        // Then
        expect(platform?.commercial_model).toBe(expectedCommercialModel);
      }
    );

    it.each([
      ['6.7.17', '6.7.17'],
      [undefined, ''],
    ])(
      'should return the version reported by the platform when it is %s',
      async (platformVersion, expectedVersion) => {
        // Given
        const serviceInstanceId = await RegistrationDomain.registerNewPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          serviceDefinitionId: SERVICES.DEFINITIONS.OPENCTI_REGISTRATION.ID,
          configuration: {
            registerer_id:
              TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID,
            platform_id: uuidv4(),
            platform_url: 'http://example.com',
            platform_title: 'My OpenCTI platform',
            platform_contract: PlatformContract.Ee,
            platform_version: platformVersion,
            token: uuidv4(),
          },
          platformIdentifier: PlatformIdentifier.Opencti,
        });

        // When
        const platform =
          await RegistrationApp.loadRegisteredPlatform(serviceInstanceId);

        // Then
        expect(platform?.version).toBe(expectedVersion);
      }
    );
  });

  describe('loadRegisteredPlatformByPlatformId', () => {
    let platformId: string;

    beforeEach(async () => {
      // Given an OpenAEV platform registered before it used tenants
      requestContext.set(requestContextRegistererUserSecondOrga);
      platformId = uuidv4();
      await RegistrationDomain.registerNewPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        serviceDefinitionId: SERVICES.DEFINITIONS.OPENAEV_REGISTRATION.ID,
        configuration: {
          registerer_id:
            TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID,
          platform_id: platformId,
          platform_url: 'http://example.com',
          platform_title: 'My OpenAEV platform',
          platform_contract: PlatformContract.Ee,
          platform_version: '2.3.9',
          token: uuidv4(),
        },
        platformIdentifier: PlatformIdentifier.Openaev,
      });
    });

    it('should return the legacy registration to the default tenant', async () => {
      // When
      const platform = await RegistrationApp.loadRegisteredPlatformByPlatformId(
        {
          identifier: PlatformIdentifier.Openaev,
          platformId,
          tenantId: OPENAEV_DEFAULT_TENANT_ID,
        }
      );

      // Then
      expect(platform).toMatchObject({
        platform_id: platformId,
        tenant_id: null,
      });
    });

    // Without the check, PostgreSQL rejects the value of a uuid column
    it.each`
      description          | platformId      | tenantId
      ${'the platform id'} | ${'not-a-uuid'} | ${null}
      ${'the tenant id'}   | ${uuidv4()}     | ${'not-a-uuid'}
    `(
      'should return nothing when $description is not a UUID',
      async ({
        platformId,
        tenantId,
      }: {
        platformId: string;
        tenantId: string | null;
      }) => {
        // When
        const platform =
          await RegistrationApp.loadRegisteredPlatformByPlatformId({
            identifier: PlatformIdentifier.Openaev,
            platformId,
            tenantId,
          });

        // Then
        expect(platform).toBeNull();
      }
    );

    it('should not return the legacy registration to another tenant', async () => {
      // When
      const platform = await RegistrationApp.loadRegisteredPlatformByPlatformId(
        {
          identifier: PlatformIdentifier.Openaev,
          platformId,
          tenantId: uuidv4(),
        }
      );

      // Then
      expect(platform).toBeNull();
    });

    it('should return the registration of an OpenCTI platform, which has no tenant', async () => {
      // Given
      const openctiPlatformId = uuidv4();
      await RegistrationDomain.registerNewPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        serviceDefinitionId: SERVICES.DEFINITIONS.OPENCTI_REGISTRATION.ID,
        configuration: {
          registerer_id:
            TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID,
          platform_id: openctiPlatformId,
          platform_url: 'http://example.com',
          platform_title: 'My OpenCTI platform',
          platform_contract: PlatformContract.Ee,
          platform_version: '7.260527.0',
          token: uuidv4(),
        },
        platformIdentifier: PlatformIdentifier.Opencti,
      });

      // When
      const platform = await RegistrationApp.loadRegisteredPlatformByPlatformId(
        {
          identifier: PlatformIdentifier.Opencti,
          platformId: openctiPlatformId,
          tenantId: null,
        }
      );

      // Then
      expect(platform).toMatchObject({
        identifier: ServiceDefinitionIdentifier.OpenctiRegistration,
        platform_id: openctiPlatformId,
        tenant_id: null,
      });
    });
  });

  describe('unregisterPlatform', () => {
    let platformId: string;
    let platform: PlatformInput;

    beforeEach(() => {
      requestContext.set(requestContextRegistererUserSecondOrga);

      platformId = uuidv4();
      platform = {
        id: platformId,
        title: 'My OpenCTI platform',
        url: 'http://example.com',
        contract: PlatformContract.Ee,
        version: '1.0.0',
      };
    });

    it('should throw when user does not belong to the organization', async () => {
      requestContext.set(requestContextAdminUser);

      await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.FILIGRAN.ID,
        platform,
        identifier: PlatformIdentifier.Opencti,
      });
      requestContext.set(requestContextRegistererUserSecondOrga);

      const call = RegistrationApp.unregisterPlatform({
        platformId,
        identifier: PlatformIdentifier.Opencti,
      });

      await expect(call).rejects.toThrow(ErrorCode.UserIsNotInOrganization);
    });

    it('should throw when user does not have the required capabilities', async () => {
      requestContext.set(requestContextAdminSecondOrga);
      await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform,
        identifier: PlatformIdentifier.Opencti,
      });

      requestContext.set(requestContextSimpleUserSecondOrga);
      const call = RegistrationApp.unregisterPlatform({
        platformId,
        identifier: PlatformIdentifier.Opencti,
      });

      await expect(call).rejects.toThrow(
        ErrorCode.MissingCapabilityOnOrganization
      );
    });

    it.each([
      {
        name: 'a member of the owner organization who manages platform registrations',
        context: requestContextRegistererUserSecondOrga,
      },
      {
        name: 'an administrator of the owner organization',
        context: requestContextAdminSecondOrga,
      },
      {
        name: 'a platform admin outside the owner organization',
        context: requestContextAdminUser,
      },
    ])('should let $name unregister the platform', async ({ context }) => {
      // Given a platform registered in SECOND ORGA
      await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform,
        identifier: PlatformIdentifier.Opencti,
      });
      requestContext.set(context);

      // When
      await RegistrationApp.unregisterPlatform({
        platformId,
        identifier: PlatformIdentifier.Opencti,
      });

      // Then
      const platformConfiguration =
        await PlatformConfigurationDomain.loadConfigurationByPlatform(
          platformId
        );
      expect(platformConfiguration?.status).toBe(
        PlatformConfigurationStatus.Inactive
      );
    });

    it('should throw when identifier is not the right type', async () => {
      await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform,
        identifier: PlatformIdentifier.Opencti,
      });

      const call = RegistrationApp.unregisterPlatform({
        platformId,
        identifier: PlatformIdentifier.Openaev,
      });

      await expect(call).rejects.toThrow(ErrorCode.InvalidPlatformIdentifier);
    });

    it('should unregister platform when the platform is still active', async () => {
      await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform,
        identifier: PlatformIdentifier.Opencti,
      });

      await RegistrationApp.unregisterPlatform({
        platformId,
        identifier: PlatformIdentifier.Opencti,
      });

      const platformConfiguration =
        await PlatformConfigurationDomain.loadConfigurationByPlatform(
          platformId
        );

      expect(platformConfiguration).toBeDefined();
      expect(platformConfiguration?.status).toBe(
        PlatformConfigurationStatus.Inactive
      );

      const subscription = await TestHelper.subscription.load({
        service_instance_id: platformConfiguration!.service_instance_id,
      });

      expect(subscription).toBeDefined();
      expect(subscription?.end_date).toBeDefined();
    });

    describe('telemetry', () => {
      afterEach(() => {
        vi.useRealTimers();
      });

      it('should send an unregister telemetry event when the platform is unregistered', async () => {
        await RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform,
          identifier: PlatformIdentifier.Opencti,
        });

        vi.useFakeTimers();
        const date = new Date(Date.UTC(2025, 1, 3, 13, 12, 15));
        vi.setSystemTime(date);
        const telemetrySpy = vi
          .spyOn(TelemetryApp, 'sendTelemetryEvent')
          .mockResolvedValue();

        await RegistrationApp.unregisterPlatform({
          platformId,
          identifier: PlatformIdentifier.Opencti,
        });

        expect(telemetrySpy).toHaveBeenCalledExactlyOnceWith({
          '@timestamp': '2025-02-03T13:12:15.000Z',
          event_type: TelemetryEventType.UNREGISTER,
          organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          organization_name: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
          organization_type: TelemetryOrganizationType.PROFESSIONAL,
          source: TelemetrySource.XTMHUB,
          user_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID,
          platform_contract: PlatformContract.Ee,
          platform_version: '1.0.0',
          platform_id: platformId,
          platform_url: platform.url,
          target_product: TelemetryTargetProduct.OPEN_CTI,
        });
      });

      it('should include tenant_id in the unregister event when the platform is tenanted', async () => {
        const tenantId = uuidv4();
        await RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: { ...platform, tenantId, tenantName: 'My OpenAEV tenant' },
          identifier: PlatformIdentifier.Openaev,
        });

        vi.useFakeTimers();
        const date = new Date(Date.UTC(2025, 1, 3, 13, 12, 15));
        vi.setSystemTime(date);
        const telemetrySpy = vi
          .spyOn(TelemetryApp, 'sendTelemetryEvent')
          .mockResolvedValue();

        await RegistrationApp.unregisterPlatform({
          platformId,
          identifier: PlatformIdentifier.Openaev,
          tenantId,
        });

        expect(telemetrySpy).toHaveBeenCalledExactlyOnceWith({
          '@timestamp': '2025-02-03T13:12:15.000Z',
          event_type: TelemetryEventType.UNREGISTER,
          organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          organization_name: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
          organization_type: TelemetryOrganizationType.PROFESSIONAL,
          source: TelemetrySource.XTMHUB,
          user_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID,
          platform_contract: PlatformContract.Ee,
          platform_version: '1.0.0',
          platform_id: platformId,
          platform_url: platform.url,
          target_product: TelemetryTargetProduct.OPEN_AEV,
          tenant_id: tenantId,
        });
      });

      it('should not fail the unregistration when telemetry emission fails', async () => {
        await RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform,
          identifier: PlatformIdentifier.Opencti,
        });

        const telemetrySpy = vi
          .spyOn(TelemetryApp, 'sendTelemetryEvent')
          .mockRejectedValue(new Error('telemetry unavailable'));

        await expect(
          RegistrationApp.unregisterPlatform({
            platformId,
            identifier: PlatformIdentifier.Opencti,
          })
        ).resolves.toBeUndefined();

        expect(telemetrySpy).toHaveBeenCalledOnce();
        const configuration =
          await PlatformConfigurationDomain.loadConfigurationByPlatform(
            platformId
          );
        expect(configuration?.status).toBe(
          PlatformConfigurationStatus.Inactive
        );
      });
    });

    describe('with tenantId', () => {
      let tenantId: string;

      beforeEach(async () => {
        // Given — an OpenAEV platform registered with a specific tenantId
        tenantId = uuidv4();
        await RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: { ...platform, tenantId, tenantName: 'My OpenAEV tenant' },
          identifier: PlatformIdentifier.Openaev,
        });
      });

      it('should set the specific tenant configuration to inactive', async () => {
        // When
        await RegistrationApp.unregisterPlatform({
          platformId,
          identifier: PlatformIdentifier.Openaev,
          tenantId,
        });

        // Then
        const configuration =
          await PlatformConfigurationDomain.loadConfigurationByPlatform(
            platformId,
            { tenantId }
          );
        expect(configuration).toMatchObject({
          status: PlatformConfigurationStatus.Inactive,
        });
      });

      it('should not unregister when tenantId does not match any active configuration', async () => {
        // When
        await RegistrationApp.unregisterPlatform({
          platformId,
          identifier: PlatformIdentifier.Openaev,
          tenantId: uuidv4(),
        });

        // Then — original tenant configuration is still active
        const configuration =
          await PlatformConfigurationDomain.loadConfigurationByPlatform(
            platformId,
            { tenantId }
          );
        expect(configuration).toMatchObject({
          status: PlatformConfigurationStatus.Active,
        });
      });
    });

    it('should throw TENANT_ID_MANDATORY when unregistering a tenanted platform without providing tenantId', async () => {
      // Given — an OpenAEV platform registered with a tenantId
      const tenantId = uuidv4();
      await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: { ...platform, tenantId, tenantName: 'My OpenAEV tenant' },
        identifier: PlatformIdentifier.Openaev,
      });

      // When
      const call = RegistrationApp.unregisterPlatform({
        platformId,
        identifier: PlatformIdentifier.Openaev,
        // no tenantId
      });

      // Then
      await expect(call).rejects.toThrow(BadRequestErrorCode.TenantIdMandatory);
    });
  });

  describe('canUnregisterPlatform', () => {
    const platformId = uuidv4();

    let isUserAllowedOnOrganizationSpy: MockInstance;
    let loadResolvedConfigurationByPlatformSpy: MockInstance;
    let loadSubscriptionBySpy: MockInstance;

    const buildResolved = (overrides = {}) => ({
      platformConfiguration: { service_instance_id: uuidv4() },
      serviceDefinition: {
        id: uuidv4(),
        identifier: ServiceDefinitionIdentifier.OpenctiRegistration,
      },
      platformIdentifier: PlatformIdentifier.Opencti,
      ...overrides,
    });

    beforeEach(() => {
      isUserAllowedOnOrganizationSpy = vi.spyOn(
        AuthHelper,
        'isUserAllowedOnOrganization'
      );
      loadResolvedConfigurationByPlatformSpy = vi.spyOn(
        PlatformConfigurationDomain,
        'loadResolvedConfigurationByPlatform'
      );
      loadSubscriptionBySpy = vi.spyOn(
        SubscriptionDomain,
        'loadSubscriptionBy'
      );
    });

    it('should throw an error when configuration for platform does not exist', async () => {
      loadResolvedConfigurationByPlatformSpy.mockReturnValue(
        Promise.resolve(undefined)
      );

      const call = RegistrationApp.canUnregisterPlatform({
        platformId,
      });

      await expect(call).rejects.toThrow(ErrorCode.PlatformNotRegistered);
    });

    it('should throw an error when subscription does not exist', async () => {
      loadResolvedConfigurationByPlatformSpy.mockReturnValue(
        Promise.resolve(buildResolved())
      );
      loadSubscriptionBySpy.mockReturnValue(Promise.resolve(null));

      const call = RegistrationApp.canUnregisterPlatform({
        platformId,
      });

      await expect(call).rejects.toThrow(ErrorCode.PlatformNotRegistered);
    });

    it('should allow user to register when he has the required capabilities', async () => {
      const organizationId = TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID;
      isUserAllowedOnOrganizationSpy.mockReturnValue(
        Promise.resolve({ isAllowed: true, isInOrganization: true })
      );
      loadResolvedConfigurationByPlatformSpy.mockReturnValue(
        Promise.resolve(buildResolved())
      );
      loadSubscriptionBySpy.mockReturnValue(
        Promise.resolve({ organization_id: organizationId })
      );

      const result = await RegistrationApp.canUnregisterPlatform({
        platformId,
      });

      expect(result.isAllowed).toBeTruthy();
      expect(result.organizationId).toBe(organizationId);
      expect(result.organizationName).toBe(
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME
      );
    });

    it('should not allow user to register when he does not have the required capabilities', async () => {
      const organizationId = TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID;
      loadResolvedConfigurationByPlatformSpy.mockReturnValue(
        Promise.resolve(buildResolved())
      );
      loadSubscriptionBySpy.mockReturnValue(
        Promise.resolve({ organization_id: organizationId })
      );
      isUserAllowedOnOrganizationSpy.mockReturnValue(
        Promise.resolve({ isAllowed: false, isInOrganization: false })
      );

      const result = await RegistrationApp.canUnregisterPlatform({
        platformId,
      });

      expect(result.isAllowed).toBeFalsy();
      expect(result.isInOrganization).toBeFalsy();
      expect(result.organizationId).toBeNull();
      expect(result.organizationName).toBeNull();
    });

    it('should return the owner organization to a member without the required capabilities', async () => {
      // Given — a member of the owner organization who cannot manage platform registrations
      const organizationId = TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID;
      loadResolvedConfigurationByPlatformSpy.mockReturnValue(
        Promise.resolve(buildResolved())
      );
      loadSubscriptionBySpy.mockReturnValue(
        Promise.resolve({ organization_id: organizationId })
      );
      isUserAllowedOnOrganizationSpy.mockReturnValue(
        Promise.resolve({ isAllowed: false, isInOrganization: true })
      );

      // When
      const result = await RegistrationApp.canUnregisterPlatform({
        platformId,
      });

      // Then
      expect(result.isAllowed).toBeFalsy();
      expect(result.isInOrganization).toBeTruthy();
      expect(result.organizationId).toBe(organizationId);
      expect(result.organizationName).toBeNull();
    });
  });

  describe('loadPlatformRegistrationStatus', () => {
    beforeEach(() => {
      requestContext.set(requestContextRegistererUserSecondOrga);
    });
    it('should return inactive when platform is not registered', async () => {
      const result = await RegistrationApp.loadPlatformRegistrationStatus({
        platformId: uuidv4(),
        token: uuidv4(),
      });

      expect(result.status).toBe(
        PlatformRegistrationConnectivityStatus.Inactive
      );
    });

    it('should return active when platform is registered', async () => {
      const platformId = uuidv4();
      const { token } = await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: {
          id: platformId,
          url: 'http://example.com',
          contract: PlatformContract.Ee,
          title: 'Fake title',
          version: '1.0.0',
        },
        identifier: PlatformIdentifier.Opencti,
      });

      const result = await RegistrationApp.loadPlatformRegistrationStatus({
        platformId,
        token,
      });

      expect(result.status).toBe(PlatformRegistrationConnectivityStatus.Active);
    });

    it('should return inactive when platform is unregistered', async () => {
      const platformId = uuidv4();
      const { token } = await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: {
          id: platformId,
          url: 'http://example.com',
          contract: PlatformContract.Ee,
          title: 'Fake title',
          version: '1.0.0',
        },
        identifier: PlatformIdentifier.Opencti,
      });

      await RegistrationApp.unregisterPlatform({
        platformId,
        identifier: PlatformIdentifier.Opencti,
      });

      const result = await RegistrationApp.loadPlatformRegistrationStatus({
        platformId: platformId,
        token,
      });

      expect(result.status).toBe(
        PlatformRegistrationConnectivityStatus.Inactive
      );
    });
  });

  describe('refreshUserPlatformToken', () => {
    it('should generate a token and add it to the user each time it is called', async () => {
      requestContext.set(requestContextAdminUser);
      const { token } = await RegistrationApp.refreshUserPlatformToken(
        contextBypassUser.user.id
      );
      const user = await TestHelper.user.load({
        id: contextBypassUser.user.id,
      });

      expect(token).toBe(user.platform_token);

      const { token: anotherToken } =
        await RegistrationApp.refreshUserPlatformToken(
          contextBypassUser.user.id
        );
      const updatedUser = await TestHelper.user.load({
        id: contextBypassUser.user.id,
      });

      expect(anotherToken).toBe(updatedUser.platform_token);
      expect(anotherToken === token).toBeFalsy();
    });
  });

  describe('autoRegisterPlatform', () => {
    let deploymentRequest: DeploymentRequest;
    const platformConfiguration = {
      id: uuidv4(),
      title: 'My OpenCTI platform',
      url: 'http://example.com',
      contract: PlatformContract.Trial,
      version: '1.0.0',
    };

    beforeEach(async () => {
      requestContext.set(requestContextRegistererUserSecondOrga);

      const serviceInstanceId = await RegistrationDomain.registerNewPlatform({
        serviceDefinitionId: SERVICES.DEFINITIONS.OPENCTI_REGISTRATION.ID,
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platformIdentifier: PlatformIdentifier.Opencti,
        serviceInstanceCreationStatus: ServiceInstanceCreationStatus.Pending,
      });

      deploymentRequest =
        (await DeploymentRequestDomain.insertDeploymentRequest({
          activity_sector: DeploymentRequestActivitySector.ComputerGames,
          id: uuidv4() as DeploymentRequestId,
          job_title: DeploymentRequestJobTitle.CLevel,
          organization_requester_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform_identifier: PlatformIdentifier.Opencti,
          platform_token: uuidv4(),
          region: DeploymentRequestPlatformRegion.UsEast,
          request_date: new Date(Date.UTC(2025, 1, 3, 13, 12, 15)),
          hub_status: DeploymentRequestHubStatus.Pending,
          target_state: DeploymentRequestPlatformState.Active,
          actual_state: DeploymentRequestPlatformState.Provisioning,
          ordering: 1,
          type: DeploymentRequestDeploymentType.Trial,
          use_case: DeploymentRequestUseCase.ThreatHunting,
          service_instance_id: serviceInstanceId as ServiceInstanceId,
          user_requester_id:
            TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID,
        })) as DeploymentRequest;
    });
    afterEach(async () => {
      await DeploymentRequestDomain.deleteDeploymentRequestBy({});
      await PlatformConfigurationDomain.deleteConfigurationBy({});
      await ServiceInstanceDomain.deleteServiceInstanceBy({});
    });
    it('should throw if deployment request is not found', async () => {
      const call = RegistrationApp.autoRegisterPlatform(uuidv4(), {
        platform: platformConfiguration,
      });
      await expect(call).rejects.toThrow(
        NotFoundErrorCode.DeploymentRequestNotFound
      );
    });
    it('should throw if wrong platform id is provided', async () => {
      await DeploymentRequestDomain.updateDeploymentRequestById(
        deploymentRequest.id,
        { platform_id: uuidv4() }
      );

      const call = RegistrationApp.autoRegisterPlatform(
        deploymentRequest.platform_token as string,
        { platform: { ...platformConfiguration, id: uuidv4() } }
      );
      await expect(call).rejects.toThrow(BadRequestErrorCode.InvalidPlatformId);
    });
    it('should throw if deployment status is not authorized', async () => {
      await DeploymentRequestDomain.updateDeploymentRequestById(
        deploymentRequest.id,
        {
          hub_status: DeploymentRequestHubStatus.Queued,
          target_state: undefined,
          actual_state: undefined,
        }
      );

      const call = RegistrationApp.autoRegisterPlatform(
        deploymentRequest.platform_token as string,
        { platform: platformConfiguration }
      );
      await expect(call).rejects.toThrow(
        ForbiddenErrorCode.NotAllowedByDeploymentStatus
      );
    });
    it('should register the provided platform', async () => {
      await RegistrationApp.autoRegisterPlatform(
        deploymentRequest.platform_token as string,
        { platform: platformConfiguration }
      );

      const serviceInstance: ServiceInstance =
        await ServiceInstanceDomain.loadServiceInstanceBy({
          id: deploymentRequest.service_instance_id,
        });
      const configuration =
        await PlatformConfigurationDomain.loadConfigurationByPlatform(
          platformConfiguration.id
        );
      expect(serviceInstance.creation_status).toBe(
        ServiceInstanceCreationStatus.Ready
      );
      expect(configuration).toMatchObject({
        platform_contract: platformConfiguration.contract,
        platform_id: platformConfiguration.id,
        platform_title: platformConfiguration.title,
        platform_url: platformConfiguration.url,
        platform_version: platformConfiguration.version,
        registerer_id:
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID,
        token: deploymentRequest.platform_token,
        service_instance_id: deploymentRequest.service_instance_id,
        status: PlatformConfigurationStatus.Active,
        unregistered_at: null,
      });
    });
    it("should successfully register the provided platform if it's already registered", async () => {
      const newPlatformConfiguration = {
        id: uuidv4(),
        title: 'My New OpenCTI platform',
        url: 'http://example2.com',
        contract: PlatformContract.Trial,
        version: 'A.B.C',
      };
      await RegistrationApp.autoRegisterPlatform(
        deploymentRequest.platform_token as string,
        { platform: platformConfiguration }
      );

      await RegistrationApp.autoRegisterPlatform(
        deploymentRequest.platform_token as string,
        { platform: newPlatformConfiguration }
      );

      const oldConfiguration =
        await PlatformConfigurationDomain.loadConfigurationByPlatform(
          platformConfiguration.id
        );
      const newConfiguration =
        await PlatformConfigurationDomain.loadConfigurationByPlatform(
          newPlatformConfiguration.id
        );
      expect(oldConfiguration).toBeUndefined();
      expect(newConfiguration).toMatchObject({
        platform_contract: newPlatformConfiguration.contract,
        platform_id: newPlatformConfiguration.id,
        platform_title: newPlatformConfiguration.title,
        platform_url: newPlatformConfiguration.url,
        platform_version: newPlatformConfiguration.version,
        registerer_id:
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID,
        token: deploymentRequest.platform_token,
        service_instance_id: deploymentRequest.service_instance_id,
        status: PlatformConfigurationStatus.Active,
      });
    });

    describe('when the platform was unregistered', () => {
      const newPlatformConfiguration = {
        id: uuidv4(),
        title: 'My New OpenCTI platform',
        url: 'http://example2.com',
        contract: PlatformContract.Ee,
        version: '2.0.0',
      };
      let backfillSpy: MockInstance;

      beforeEach(async () => {
        await RegistrationApp.autoRegisterPlatform(
          deploymentRequest.platform_token as string,
          { platform: platformConfiguration }
        );
        await PlatformConfigurationDomain.deactivateConfiguration(
          deploymentRequest.service_instance_id,
          { explicit: true }
        );
        await ServiceInstanceDomain.updateServiceInstance(
          deploymentRequest.service_instance_id,
          { creation_status: ServiceInstanceCreationStatus.Pending }
        );
        backfillSpy = vi.spyOn(NewsFeedApp, 'backfillBlogpostsForPlatform');
      });

      it('should change nothing, send no telemetry and backfill no news', async () => {
        // Given
        const telemetrySpy = vi
          .spyOn(TelemetryApp, 'sendTelemetryEvent')
          .mockResolvedValue();
        const unregistered =
          await PlatformConfigurationDomain.loadConfigurationByPlatform(
            platformConfiguration.id
          );
        expect(unregistered?.unregistered_at).toEqual(expect.any(Date));

        // When
        await RegistrationApp.autoRegisterPlatform(
          deploymentRequest.platform_token as string,
          { platform: newPlatformConfiguration }
        );

        // Then
        const configuration =
          await PlatformConfigurationDomain.loadConfigurationByPlatform(
            platformConfiguration.id
          );
        expect(configuration).toMatchObject({
          platform_id: platformConfiguration.id,
          platform_title: platformConfiguration.title,
          platform_url: platformConfiguration.url,
          platform_version: platformConfiguration.version,
          platform_contract: platformConfiguration.contract,
          status: PlatformConfigurationStatus.Inactive,
          unregistered_at: unregistered?.unregistered_at,
          service_instance_id: deploymentRequest.service_instance_id,
        });
        expect(
          await PlatformConfigurationDomain.loadConfigurationByPlatform(
            newPlatformConfiguration.id
          )
        ).toBeUndefined();
        const serviceInstance =
          await ServiceInstanceDomain.loadServiceInstanceBy({
            id: deploymentRequest.service_instance_id,
          });
        expect(serviceInstance.creation_status).toBe(
          ServiceInstanceCreationStatus.Pending
        );
        expect(telemetrySpy).not.toHaveBeenCalled();
        expect(backfillSpy).not.toHaveBeenCalled();
      });

      it('should still refuse an unknown token', async () => {
        const call = RegistrationApp.autoRegisterPlatform(uuidv4(), {
          platform: newPlatformConfiguration,
        });

        await expect(call).rejects.toThrow(
          NotFoundErrorCode.DeploymentRequestNotFound
        );
      });
    });

    describe('telemetry', () => {
      it('should send register event when platform is autoregistered', async () => {
        vi.useFakeTimers();
        const date = new Date(Date.UTC(2025, 1, 3, 13, 12, 15));
        vi.setSystemTime(date);

        const telemetrySpy = vi
          .spyOn(TelemetryApp, 'sendTelemetryEvent')
          .mockResolvedValue();

        await RegistrationApp.autoRegisterPlatform(
          deploymentRequest.platform_token as string,
          { platform: platformConfiguration }
        );

        expect(telemetrySpy).toHaveBeenCalledExactlyOnceWith({
          '@timestamp': '2025-02-03T13:12:15.000Z',
          event_type: TelemetryEventType.REGISTER,
          organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          organization_name: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
          organization_type: TelemetryOrganizationType.PROFESSIONAL,
          platform_contract: PlatformContract.Trial,
          platform_id: platformConfiguration.id,
          platform_version: platformConfiguration.version,
          platform_url: platformConfiguration.url,
          source: TelemetrySource.XTMHUB,
          target_product: 'open-cti',
          user_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID,
        });
      });

      it('should include existing_users_count in register event when provided', async () => {
        vi.useFakeTimers();
        const date = new Date(Date.UTC(2025, 1, 3, 13, 12, 15));
        vi.setSystemTime(date);

        const telemetrySpy = vi
          .spyOn(TelemetryApp, 'sendTelemetryEvent')
          .mockResolvedValue();

        await RegistrationApp.autoRegisterPlatform(
          deploymentRequest.platform_token as string,
          { platform: platformConfiguration, existing_users_count: 42 }
        );

        expect(telemetrySpy).toHaveBeenCalledExactlyOnceWith({
          '@timestamp': '2025-02-03T13:12:15.000Z',
          event_type: TelemetryEventType.REGISTER,
          organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          organization_name: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
          organization_type: TelemetryOrganizationType.PROFESSIONAL,
          platform_contract: PlatformContract.Trial,
          platform_id: platformConfiguration.id,
          platform_version: platformConfiguration.version,
          platform_url: platformConfiguration.url,
          source: TelemetrySource.XTMHUB,
          target_product: 'open-cti',
          user_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID,
          existing_users_count: 42,
        });
      });

      it('should include tenant_id in register event when tenantId is provided', async () => {
        vi.useFakeTimers();
        const date = new Date(Date.UTC(2025, 1, 3, 13, 12, 15));
        vi.setSystemTime(date);

        const serviceInstanceId = await RegistrationDomain.registerNewPlatform({
          serviceDefinitionId: SERVICES.DEFINITIONS.OPENCTI_REGISTRATION.ID,
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platformIdentifier: PlatformIdentifier.Openaev,
          serviceInstanceCreationStatus: ServiceInstanceCreationStatus.Pending,
        });

        deploymentRequest =
          (await DeploymentRequestDomain.insertDeploymentRequest({
            activity_sector: DeploymentRequestActivitySector.ComputerGames,
            id: uuidv4() as DeploymentRequestId,
            job_title: DeploymentRequestJobTitle.CLevel,
            organization_requester_id:
              TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
            platform_identifier: PlatformIdentifier.Openaev,
            platform_token: uuidv4(),
            region: DeploymentRequestPlatformRegion.UsEast,
            request_date: new Date(Date.UTC(2025, 1, 3, 13, 12, 15)),
            hub_status: DeploymentRequestHubStatus.Pending,
            target_state: DeploymentRequestPlatformState.Active,
            actual_state: DeploymentRequestPlatformState.Provisioning,
            ordering: 1,
            type: DeploymentRequestDeploymentType.Trial,
            use_case: DeploymentRequestUseCase.ThreatHunting,
            service_instance_id: serviceInstanceId as ServiceInstanceId,
            user_requester_id:
              TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID,
          })) as DeploymentRequest;

        const telemetrySpy = vi
          .spyOn(TelemetryApp, 'sendTelemetryEvent')
          .mockResolvedValue();

        const openaevPlatformConfiguration = {
          id: uuidv4(),
          title: 'My OpenAEV platform',
          url: 'http://example.com',
          contract: PlatformContract.Trial,
          version: '4.4.2',
          tenantId: uuidv4(),
          tenantName: 'My OpenAEV tenant',
        };
        await RegistrationApp.autoRegisterPlatform(
          deploymentRequest.platform_token as string,
          { platform: openaevPlatformConfiguration }
        );

        expect(telemetrySpy).toHaveBeenCalledExactlyOnceWith({
          '@timestamp': '2025-02-03T13:12:15.000Z',
          event_type: TelemetryEventType.REGISTER,
          organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          organization_name: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
          organization_type: TelemetryOrganizationType.PROFESSIONAL,
          platform_contract: PlatformContract.Trial,
          platform_id: openaevPlatformConfiguration.id,
          platform_version: openaevPlatformConfiguration.version,
          platform_url: openaevPlatformConfiguration.url,
          source: TelemetrySource.XTMHUB,
          target_product: TelemetryTargetProduct.OPEN_AEV,
          user_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID,
          tenant_id: openaevPlatformConfiguration.tenantId,
        });
      });
    });

    it('should store tenant_id and tenant_name in the config when provided', async () => {
      // Given
      const tenantId = uuidv4();
      const tenantName = 'My OpenAEV tenant';

      // When
      await RegistrationApp.autoRegisterPlatform(
        deploymentRequest.platform_token as string,
        { platform: { ...platformConfiguration, tenantId, tenantName } }
      );

      // Then
      const configuration =
        await PlatformConfigurationDomain.loadConfigurationByPlatform(
          platformConfiguration.id,
          { tenantId }
        );
      expect(configuration).toMatchObject({
        platform_id: platformConfiguration.id,
        tenant_id: tenantId,
        tenant_name: tenantName,
        service_instance_id: deploymentRequest.service_instance_id,
        status: PlatformConfigurationStatus.Active,
      });
    });

    describe('blogpost backfill', () => {
      let restoreBlogpostGate: () => void;
      let backfillSpy: MockInstance;

      beforeEach(() => {
        restoreBlogpostGate = enableBlogpostGate();
        backfillSpy = vi.spyOn(NewsFeedApp, 'backfillBlogpostsForPlatform');
      });

      afterEach(async () => {
        vi.restoreAllMocks();
        restoreBlogpostGate();
        await TestHelper.newsFeed.deleteItem();
      });

      it('should backfill the newest blogposts once after the registration when the version is supported', async () => {
        // Given
        const blogposts = await createBlogposts(2);

        // When
        await RegistrationApp.autoRegisterPlatform(
          deploymentRequest.platform_token as string,
          {
            platform: {
              ...platformConfiguration,
              version: BLOGPOST_REQUIRED_VERSION,
            },
          }
        );
        await waitForBackfills(backfillSpy);

        // Then
        expect(backfillSpy).toHaveBeenCalledExactlyOnceWith({
          platformId: platformConfiguration.id,
          platformIdentifier: PlatformIdentifier.Opencti,
          platformVersion: BLOGPOST_REQUIRED_VERSION,
        });
        expect(await loadProvisionedItemIds(platformConfiguration.id)).toEqual(
          blogposts.map(({ id }) => id).sort()
        );
      });

      it('should not provision blogposts when the version is below the required one', async () => {
        // Given
        await createBlogposts(2);

        // When
        await RegistrationApp.autoRegisterPlatform(
          deploymentRequest.platform_token as string,
          {
            platform: {
              ...platformConfiguration,
              version: BELOW_BLOGPOST_VERSION,
            },
          }
        );
        await waitForBackfills(backfillSpy);

        // Then
        expect(await loadProvisionedItemIds(platformConfiguration.id)).toEqual(
          []
        );
      });

      it('should not backfill when the registration fails', async () => {
        // Given
        await createBlogposts(1);

        // When
        const call = RegistrationApp.autoRegisterPlatform(uuidv4(), {
          platform: {
            ...platformConfiguration,
            version: BLOGPOST_REQUIRED_VERSION,
          },
        });

        // Then
        await expect(call).rejects.toThrow(
          NotFoundErrorCode.DeploymentRequestNotFound
        );
        expect(backfillSpy).not.toHaveBeenCalled();
      });

      it('should register the platform when the backfill fails', async () => {
        // Given
        await createBlogposts(1);
        vi.spyOn(
          NewsFeedDomain,
          'provisionLatestBlogpostsToPlatform'
        ).mockRejectedValue(new Error('database unavailable'));
        vi.spyOn(logApp, 'error').mockImplementation(() => logApp);

        // When
        await RegistrationApp.autoRegisterPlatform(
          deploymentRequest.platform_token as string,
          {
            platform: {
              ...platformConfiguration,
              version: BLOGPOST_REQUIRED_VERSION,
            },
          }
        );
        await waitForBackfills(backfillSpy);

        // Then
        const configuration =
          await PlatformConfigurationDomain.loadConfigurationByPlatform(
            platformConfiguration.id
          );
        expect(configuration).toMatchObject({
          platform_id: platformConfiguration.id,
          status: PlatformConfigurationStatus.Active,
        });
        expect(await loadProvisionedItemIds(platformConfiguration.id)).toEqual(
          []
        );
      });
    });
  });
});

// A registration of the second organization, which the platform admin is not a member of
const createAdminFixture = async ({
  title,
  identifier = PlatformIdentifier.Opencti,
  status = PlatformConfigurationStatus.Active,
  tenantName = null,
  creationStatus,
  contract,
  withKey = false,
  withToken = false,
}: {
  title: string;
  identifier?: PlatformIdentifier;
  status?: PlatformConfigurationStatus;
  tenantName?: string | null;
  creationStatus?: ServiceInstanceCreationStatus;
  contract?: PlatformContract;
  withKey?: boolean;
  withToken?: boolean;
}): Promise<PlatformConfiguration> => {
  const serviceInstance = await TestHelper.serviceInstance.create({
    ...(creationStatus ? { creation_status: creationStatus } : {}),
    service_definition_id:
      identifier === PlatformIdentifier.Openaev
        ? SERVICES.DEFINITIONS.OPENAEV_REGISTRATION.ID
        : SERVICES.DEFINITIONS.OPENCTI_REGISTRATION.ID,
  });
  await TestHelper.subscription.create({
    organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
    service_instance_id: serviceInstance.id,
    start_date: new Date(),
  });
  return TestHelper.platformConfiguration.create({
    service_instance_id: serviceInstance.id,
    platform_title: title,
    status,
    tenant_id: tenantName ? uuidv4() : null,
    tenant_name: tenantName,
    ...(contract ? { platform_contract: contract } : {}),
    ...(withKey ? enrolledKeyColumns(withToken) : {}),
  });
};

// A registration that enrolled a key no longer holds a token, unless the test keeps one: the CHECK allows both.
const enrolledKeyColumns = (withToken: boolean) => {
  const kid = uuidv4();
  return {
    token: withToken ? uuidv4() : null,
    public_key: JSON.stringify({ kty: 'OKP', crv: 'Ed25519', x: 'x', kid }),
    public_key_id: kid,
    key_enrolled_at: new Date(),
  };
};

const loadAdminTitles = async (
  args: Partial<
    Parameters<typeof RegistrationApp.loadAdminRegisteredPlatforms>[0]
  >
) => {
  const connection = await RegistrationApp.loadAdminRegisteredPlatforms({
    first: 50,
    orderBy: AdminRegisteredPlatformOrdering.Title,
    orderMode: OrderingMode.Asc,
    ...args,
  });
  return connection.edges.map(({ node }) => node.title);
};

describe('registration app, platform admin', () => {
  beforeEach(() => {
    requestContext.set(requestContextAdminUser);
  });

  describe('loadAdminRegisteredPlatforms', () => {
    let marker: string;

    beforeEach(() => {
      marker = uuidv4();
    });

    it('should return the registrations of every organization with their owner and registerer', async () => {
      const configuration = await createAdminFixture({ title: `${marker} A` });

      const connection = await RegistrationApp.loadAdminRegisteredPlatforms({
        first: 10,
        searchTerm: marker,
      });

      expect(connection.totalCount).toBe(1);
      expect(connection.edges[0]?.node).toEqual({
        service_instance_id: configuration.service_instance_id,
        platform_id: configuration.platform_id,
        title: `${marker} A`,
        url: configuration.platform_url,
        identifier: PlatformIdentifier.Opencti,
        version: configuration.platform_version,
        contract: configuration.platform_contract,
        commercial_model: configuration.commercial_model,
        tenant_id: null,
        tenant_name: null,
        status: PlatformConfigurationStatus.Active,
        last_connectivity_check: configuration.last_connectivity_check,
        organization: {
          id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          name: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
        },
        registerer: {
          id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID,
          email: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.EMAIL,
          first_name:
            TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.FIRST_NAME,
          last_name:
            TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.LAST_NAME,
        },
        credential: {
          kind: RegisteredPlatformCredentialKind.Token,
          key_id: null,
          key_enrolled_at: null,
        },
        is_trial: false,
      });
    });

    it.each([
      {
        credential: RegisteredPlatformCredentialKind.Token,
        expected: ['token'],
      },
      { credential: RegisteredPlatformCredentialKind.Key, expected: ['key'] },
      { credential: RegisteredPlatformCredentialKind.None, expected: [] },
    ])(
      'should filter on the $credential credential',
      async ({ credential, expected }) => {
        // Given
        await createAdminFixture({ title: `${marker} token` });
        await createAdminFixture({ title: `${marker} key`, withKey: true });

        // When
        const titles = await loadAdminTitles({
          searchTerm: marker,
          filter: { credential },
        });

        // Then
        expect(titles).toEqual(expected.map((title) => `${marker} ${title}`));
      }
    );

    it('should count the active registrations of a product still on a token, apart from the keyed ones', async () => {
      // Given
      await createAdminFixture({ title: `${marker} token 1` });
      await createAdminFixture({ title: `${marker} token 2` });
      await createAdminFixture({
        title: `${marker} token inactive`,
        status: PlatformConfigurationStatus.Inactive,
      });
      await createAdminFixture({ title: `${marker} key`, withKey: true });
      await createAdminFixture({
        title: `${marker} OpenAEV token`,
        identifier: PlatformIdentifier.Openaev,
      });
      const countWith = async (credential: RegisteredPlatformCredentialKind) =>
        (
          await RegistrationApp.loadAdminRegisteredPlatforms({
            first: 1,
            searchTerm: marker,
            filter: {
              identifier: PlatformIdentifier.Opencti,
              status: PlatformConfigurationStatus.Active,
              credential,
            },
          })
        ).totalCount;

      // When
      const tokenCount = await countWith(
        RegisteredPlatformCredentialKind.Token
      );
      const keyCount = await countWith(RegisteredPlatformCredentialKind.Key);

      // Then
      expect(tokenCount).toBe(2);
      expect(keyCount).toBe(1);
    });

    it('should report a registration holding both a token and a key as a key, outside the token filter', async () => {
      // Given
      await createAdminFixture({
        title: `${marker} both`,
        withKey: true,
        withToken: true,
      });

      // When
      const keyTitles = await loadAdminTitles({
        filter: { credential: RegisteredPlatformCredentialKind.Key },
        searchTerm: marker,
      });
      const tokenTitles = await loadAdminTitles({
        filter: { credential: RegisteredPlatformCredentialKind.Token },
        searchTerm: marker,
      });

      // Then
      expect(keyTitles).toEqual([`${marker} both`]);
      expect(tokenTitles).toEqual([]);
    });

    it('should report the key credential of a registration that enrolled a key, with its id and enrollment date', async () => {
      // Given
      const configuration = await createAdminFixture({
        title: `${marker} key`,
        withKey: true,
      });

      // When
      const connection = await RegistrationApp.loadAdminRegisteredPlatforms({
        first: 10,
        searchTerm: marker,
      });

      // Then
      expect(connection.edges[0]?.node.credential).toEqual({
        kind: RegisteredPlatformCredentialKind.Key,
        key_id: configuration.public_key_id,
        key_enrolled_at: configuration.key_enrolled_at,
      });
    });

    it('should never return the token value', async () => {
      const configuration = await createAdminFixture({ title: `${marker} A` });

      const connection = await RegistrationApp.loadAdminRegisteredPlatforms({
        first: 10,
        searchTerm: marker,
      });

      expect(JSON.stringify(connection)).not.toContain(configuration.token);
    });

    it.each([
      {
        name: 'product',
        filter: { identifier: PlatformIdentifier.Openaev },
        expected: ['OpenAEV inactive'],
      },
      {
        name: 'status',
        filter: { status: PlatformConfigurationStatus.Active },
        expected: ['OpenCTI active'],
      },
      {
        name: 'organization',
        filter: { organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID },
        expected: ['OpenAEV inactive', 'OpenCTI active'],
      },
      {
        name: 'another organization',
        filter: { organizationId: TEST_ORGANIZATIONS.FILIGRAN.ID },
        expected: [],
      },
    ])('should filter on $name', async ({ filter, expected }) => {
      // Given
      await createAdminFixture({ title: `${marker} OpenCTI active` });
      await createAdminFixture({
        title: `${marker} OpenAEV inactive`,
        identifier: PlatformIdentifier.Openaev,
        status: PlatformConfigurationStatus.Inactive,
      });

      // When
      const titles = await loadAdminTitles({ searchTerm: marker, filter });

      // Then
      expect(titles).toEqual(expected.map((title) => `${marker} ${title}`));
    });

    it('should search the tenant name', async () => {
      await createAdminFixture({
        title: 'Tenanted platform',
        identifier: PlatformIdentifier.Openaev,
        tenantName: `tenant ${marker}`,
      });

      const titles = await loadAdminTitles({ searchTerm: `TENANT ${marker}` });

      expect(titles).toEqual(['Tenanted platform']);
    });

    it('should take the LIKE wildcards of the search term literally', async () => {
      await createAdminFixture({ title: `${marker} A` });

      const titles = await loadAdminTitles({ searchTerm: `${marker}%` });

      expect(titles).toEqual([]);
    });

    it('should not return the registration of a disabled service instance', async () => {
      // Given
      await createAdminFixture({
        title: `${marker} Disabled`,
        creationStatus: ServiceInstanceCreationStatus.Disabled,
      });
      await createAdminFixture({ title: `${marker} Enabled` });

      // When
      const titles = await loadAdminTitles({ searchTerm: marker });

      // Then
      expect(titles).toEqual([`${marker} Enabled`]);
    });

    it('should cap the length of the search term', async () => {
      // Given a title the first characters of the term match, and the characters past the cap do not
      const title = marker.padEnd(
        ADMIN_REGISTERED_PLATFORMS_SEARCH_TERM_MAX_LENGTH,
        'x'
      );
      await createAdminFixture({ title });

      // When
      const titles = await loadAdminTitles({
        searchTerm: `${title}${'b'.repeat(500)}`,
      });

      // Then
      expect(titles).toEqual([title]);
    });

    it('should paginate', async () => {
      await createAdminFixture({ title: `${marker} A` });
      await createAdminFixture({ title: `${marker} B` });
      await createAdminFixture({ title: `${marker} C` });

      const firstPage = await RegistrationApp.loadAdminRegisteredPlatforms({
        first: 2,
        searchTerm: marker,
        orderBy: AdminRegisteredPlatformOrdering.Title,
        orderMode: OrderingMode.Asc,
      });
      const secondPage = await RegistrationApp.loadAdminRegisteredPlatforms({
        first: 2,
        after: firstPage.pageInfo.endCursor,
        searchTerm: marker,
        orderBy: AdminRegisteredPlatformOrdering.Title,
        orderMode: OrderingMode.Asc,
      });

      expect(firstPage.totalCount).toBe(3);
      expect(firstPage.edges.map(({ node }) => node.title)).toEqual([
        `${marker} A`,
        `${marker} B`,
      ]);
      expect(firstPage.pageInfo).toEqual({
        startCursor: btoa('1'),
        endCursor: btoa('2'),
        hasNextPage: true,
        hasPreviousPage: false,
      });
      expect(secondPage.edges.map(({ node }) => node.title)).toEqual([
        `${marker} C`,
      ]);
      expect(secondPage.pageInfo).toEqual({
        startCursor: btoa('3'),
        endCursor: btoa('3'),
        hasNextPage: false,
        hasPreviousPage: true,
      });
    });

    it('should return at least one registration when the page size is not positive', async () => {
      await createAdminFixture({ title: `${marker} A` });
      await createAdminFixture({ title: `${marker} B` });

      const page = await RegistrationApp.loadAdminRegisteredPlatforms({
        first: 0,
        searchTerm: marker,
        orderBy: AdminRegisteredPlatformOrdering.Title,
        orderMode: OrderingMode.Asc,
      });

      expect(page.totalCount).toBe(2);
      expect(page.edges.map(({ node }) => node.title)).toEqual([`${marker} A`]);
      expect(page.pageInfo.hasNextPage).toBe(true);
    });

    it('should return an empty page past the last registration', async () => {
      await createAdminFixture({ title: `${marker} A` });

      const page = await RegistrationApp.loadAdminRegisteredPlatforms({
        first: 10,
        after: btoa('5'),
        searchTerm: marker,
      });

      expect(page).toMatchObject({
        totalCount: 1,
        edges: [],
        pageInfo: {
          startCursor: null,
          endCursor: null,
          hasNextPage: false,
          hasPreviousPage: true,
        },
      });
    });

    it('should report no next page when the last page is exactly full', async () => {
      await createAdminFixture({ title: `${marker} A` });
      await createAdminFixture({ title: `${marker} B` });

      const page = await RegistrationApp.loadAdminRegisteredPlatforms({
        first: 2,
        searchTerm: marker,
      });

      expect(page.edges).toHaveLength(2);
      expect(page.pageInfo.hasNextPage).toBe(false);
    });

    it('should start from the first page when the cursor is unreadable', async () => {
      await createAdminFixture({ title: `${marker} A` });

      const titles = await loadAdminTitles({
        searchTerm: marker,
        after: 'not a cursor',
      });

      expect(titles).toEqual([`${marker} A`]);
    });
  });

  describe('adminUnregisterPlatform', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    // The row the admin list shows for a service instance.
    const loadListedPlatform = async (serviceInstanceId: ServiceInstanceId) =>
      (
        await RegistrationApp.loadAdminRegisteredPlatforms({
          first: 1,
          searchTerm: serviceInstanceId,
        })
      ).edges[0]?.node;

    it('should set the status to inactive, tell the organization admins and send telemetry', async () => {
      // Given
      const configuration = await createAdminFixture({
        title: 'To unregister',
      });
      const sendMailSpy = vi.spyOn(MailService, 'sendMail').mockResolvedValue();
      const telemetrySpy = vi
        .spyOn(TelemetryApp, 'sendTelemetryEvent')
        .mockResolvedValue();
      const logSpy = vi.spyOn(logApp, 'info');

      // When
      await RegistrationApp.adminUnregisterPlatform(
        configuration.service_instance_id
      );

      // Then
      const stored = await TestHelper.platformConfiguration.load({
        service_instance_id: configuration.service_instance_id,
      });
      expect(stored?.status).toBe(PlatformConfigurationStatus.Inactive);
      expect(sendMailSpy).toHaveBeenCalledWith({
        to: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.ADMIN_ORGA.EMAIL,
        template: 'platform_unregistered',
        params: expect.objectContaining({
          platformIdentifier: PlatformIdentifier.Opencti,
        }),
      });
      expect(telemetrySpy).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          event_type: TelemetryEventType.UNREGISTER,
          organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          user_id: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID,
          platform_id: configuration.platform_id,
        })
      );
      expect(logSpy).toHaveBeenCalledWith(
        'Platform unregistered by a platform admin',
        expect.objectContaining({
          adminId: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID,
          serviceInstanceId: configuration.service_instance_id,
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        })
      );
    });

    it('should unregister, mail the other admins and send telemetry when a mail fails', async () => {
      // Given
      const configuration = await createAdminFixture({
        title: 'Mail failure',
      });
      const sendMailSpy = vi
        .spyOn(MailService, 'sendMail')
        .mockImplementation(async ({ to }) => {
          if (
            to === TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.ADMIN_ORGA.EMAIL
          ) {
            throw new Error('SMTP down');
          }
        });
      const telemetrySpy = vi
        .spyOn(TelemetryApp, 'sendTelemetryEvent')
        .mockResolvedValue();
      const errorSpy = vi.spyOn(logApp, 'error');

      // When
      await RegistrationApp.adminUnregisterPlatform(
        configuration.service_instance_id
      );

      // Then
      const stored = await TestHelper.platformConfiguration.load({
        service_instance_id: configuration.service_instance_id,
      });
      expect(stored?.status).toBe(PlatformConfigurationStatus.Inactive);
      const recipients = sendMailSpy.mock.calls.map(([mail]) => mail.to);
      expect(recipients).toContain(
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.ADMIN_ORGA.EMAIL
      );
      expect(recipients.length).toBeGreaterThan(1);
      expect(errorSpy).toHaveBeenCalledExactlyOnceWith(
        'Unable to send the platform unregistered mail',
        expect.objectContaining({
          userId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.ADMIN_ORGA.ID,
          serviceInstanceId: configuration.service_instance_id,
        })
      );
      expect(telemetrySpy).toHaveBeenCalledOnce();
    });

    it('should unregister on behalf of the owner the list shows when the platform has several subscriptions', async () => {
      // Given an older subscription of another organization, created first
      const serviceInstance = await TestHelper.serviceInstance.create({
        service_definition_id: SERVICES.DEFINITIONS.OPENCTI_REGISTRATION.ID,
      });
      await TestHelper.subscription.create({
        organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        service_instance_id: serviceInstance.id,
        start_date: new Date('2024-01-01'),
      });
      await TestHelper.subscription.create({
        organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        service_instance_id: serviceInstance.id,
        start_date: new Date(),
      });
      const configuration = await TestHelper.platformConfiguration.create({
        service_instance_id: serviceInstance.id,
        platform_title: 'Several subscriptions',
      });
      vi.spyOn(MailService, 'sendMail').mockResolvedValue();
      const telemetrySpy = vi
        .spyOn(TelemetryApp, 'sendTelemetryEvent')
        .mockResolvedValue();
      const listed = await loadListedPlatform(
        configuration.service_instance_id
      );

      // When
      await RegistrationApp.adminUnregisterPlatform(
        configuration.service_instance_id
      );

      // Then
      expect(listed?.organization?.id).toBe(
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
      );
      expect(telemetrySpy).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        })
      );
    });

    it('should unregister a platform without owner organization, mail nobody and send no telemetry', async () => {
      // Given the list shows a registration with no subscription, without its organization
      const serviceInstance = await TestHelper.serviceInstance.create({
        service_definition_id: SERVICES.DEFINITIONS.OPENCTI_REGISTRATION.ID,
      });
      const configuration = await TestHelper.platformConfiguration.create({
        service_instance_id: serviceInstance.id,
        platform_title: 'Without owner',
      });
      const sendMailSpy = vi.spyOn(MailService, 'sendMail').mockResolvedValue();
      const telemetrySpy = vi
        .spyOn(TelemetryApp, 'sendTelemetryEvent')
        .mockResolvedValue();
      const listed = await loadListedPlatform(
        configuration.service_instance_id
      );

      // When
      await RegistrationApp.adminUnregisterPlatform(
        configuration.service_instance_id
      );

      // Then
      expect(listed?.organization).toBeNull();
      const stored = await TestHelper.platformConfiguration.load({
        service_instance_id: configuration.service_instance_id,
      });
      expect(stored?.status).toBe(PlatformConfigurationStatus.Inactive);
      expect(sendMailSpy).not.toHaveBeenCalled();
      expect(telemetrySpy).not.toHaveBeenCalled();
    });

    it('should refuse a registration the admin list hides, and leave it active', async () => {
      // Given a registration of a disabled service instance
      const configuration = await createAdminFixture({
        title: 'Disabled instance',
        creationStatus: ServiceInstanceCreationStatus.Disabled,
      });
      const sendMailSpy = vi.spyOn(MailService, 'sendMail').mockResolvedValue();

      // When
      const call = RegistrationApp.adminUnregisterPlatform(
        configuration.service_instance_id
      );

      // Then
      await expect(call).rejects.toThrow(ErrorCode.PlatformNotRegistered);
      const stored = await TestHelper.platformConfiguration.load({
        service_instance_id: configuration.service_instance_id,
      });
      expect(stored?.status).toBe(PlatformConfigurationStatus.Active);
      expect(sendMailSpy).not.toHaveBeenCalled();
    });

    it('should do nothing on an unregistered registration', async () => {
      // Given
      const configuration = await createAdminFixture({
        title: 'Already unregistered',
        status: PlatformConfigurationStatus.Inactive,
      });
      await TestHelper.platformConfiguration.update(
        { service_instance_id: configuration.service_instance_id },
        { unregistered_at: new Date() }
      );
      const sendMailSpy = vi.spyOn(MailService, 'sendMail').mockResolvedValue();
      const telemetrySpy = vi
        .spyOn(TelemetryApp, 'sendTelemetryEvent')
        .mockResolvedValue();

      // When
      await RegistrationApp.adminUnregisterPlatform(
        configuration.service_instance_id
      );

      // Then
      const stored = await TestHelper.platformConfiguration.load({
        service_instance_id: configuration.service_instance_id,
      });
      expect(stored?.status).toBe(PlatformConfigurationStatus.Inactive);
      expect(sendMailSpy).not.toHaveBeenCalled();
      expect(telemetrySpy).not.toHaveBeenCalled();
    });

    describe('trial', () => {
      afterEach(async () => {
        await TestHelper.deploymentRequest.delete({
          user_requester_id:
            TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID,
        });
      });

      it.each([
        {
          name: 'a trial contract',
          contract: PlatformContract.Trial,
          deploymentType: undefined,
          expected: true,
        },
        {
          name: 'an EE contract linked to a trial deployment request',
          contract: PlatformContract.Ee,
          deploymentType: DeploymentRequestDeploymentType.Trial,
          expected: true,
        },
        {
          name: 'an EE contract linked to a bundle deployment request',
          contract: PlatformContract.Ee,
          deploymentType: DeploymentRequestDeploymentType.Bundle,
          expected: false,
        },
      ])(
        'should flag $name as a trial in the admin list: $expected',
        async ({ contract, deploymentType, expected }) => {
          // Given
          const title = `Trial flag ${uuidv4()}`;
          const configuration = await createAdminFixture({ title, contract });
          if (deploymentType) {
            await TestHelper.deploymentRequest.create({
              service_instance_id: configuration.service_instance_id,
              organization_requester_id:
                TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
              user_requester_id:
                TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID,
              type: deploymentType,
            });
          }

          // When
          const connection = await RegistrationApp.loadAdminRegisteredPlatforms(
            { first: 10, searchTerm: title }
          );

          // Then the list flags exactly the registrations the unregister refuses
          expect(connection.edges.map(({ node }) => node.is_trial)).toEqual([
            expected,
          ]);
        }
      );

      it('should refuse to unregister a registration whose contract is a trial', async () => {
        // Given
        const configuration = await createAdminFixture({
          title: 'Trial contract',
          contract: PlatformContract.Trial,
        });
        const sendMailSpy = vi
          .spyOn(MailService, 'sendMail')
          .mockResolvedValue();
        const telemetrySpy = vi
          .spyOn(TelemetryApp, 'sendTelemetryEvent')
          .mockResolvedValue();

        // When
        const call = RegistrationApp.adminUnregisterPlatform(
          configuration.service_instance_id
        );

        // Then
        await expect(call).rejects.toThrow(
          ForbiddenErrorCode.TrialPlatformCannotBeUnregistered
        );
        const stored = await TestHelper.platformConfiguration.load({
          service_instance_id: configuration.service_instance_id,
        });
        expect(stored).toMatchObject({
          status: PlatformConfigurationStatus.Active,
          platform_contract: PlatformContract.Trial,
        });
        expect(sendMailSpy).not.toHaveBeenCalled();
        expect(telemetrySpy).not.toHaveBeenCalled();
      });

      it('should refuse to unregister a registration linked to a trial deployment request, whatever its contract', async () => {
        // Given
        const configuration = await createAdminFixture({
          title: 'Trial deployment request',
          contract: PlatformContract.Ee,
        });
        await TestHelper.deploymentRequest.create({
          service_instance_id: configuration.service_instance_id,
          organization_requester_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          user_requester_id:
            TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID,
          type: DeploymentRequestDeploymentType.Trial,
        });
        const sendMailSpy = vi
          .spyOn(MailService, 'sendMail')
          .mockResolvedValue();
        const telemetrySpy = vi
          .spyOn(TelemetryApp, 'sendTelemetryEvent')
          .mockResolvedValue();

        // When
        const call = RegistrationApp.adminUnregisterPlatform(
          configuration.service_instance_id
        );

        // Then
        await expect(call).rejects.toThrow(
          ForbiddenErrorCode.TrialPlatformCannotBeUnregistered
        );
        const stored = await TestHelper.platformConfiguration.load({
          service_instance_id: configuration.service_instance_id,
        });
        expect(stored).toMatchObject({
          status: PlatformConfigurationStatus.Active,
          platform_contract: PlatformContract.Ee,
        });
        expect(sendMailSpy).not.toHaveBeenCalled();
        expect(telemetrySpy).not.toHaveBeenCalled();
      });

      it('should unregister a non trial registration linked to a non trial deployment request', async () => {
        // Given
        const configuration = await createAdminFixture({
          title: 'Bundle deployment request',
          contract: PlatformContract.Ee,
        });
        await TestHelper.deploymentRequest.create({
          service_instance_id: configuration.service_instance_id,
          organization_requester_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          user_requester_id:
            TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID,
          type: DeploymentRequestDeploymentType.Bundle,
        });
        vi.spyOn(MailService, 'sendMail').mockResolvedValue();
        const telemetrySpy = vi
          .spyOn(TelemetryApp, 'sendTelemetryEvent')
          .mockResolvedValue();

        // When
        await RegistrationApp.adminUnregisterPlatform(
          configuration.service_instance_id
        );

        // Then
        const stored = await TestHelper.platformConfiguration.load({
          service_instance_id: configuration.service_instance_id,
        });
        expect(stored?.status).toBe(PlatformConfigurationStatus.Inactive);
        expect(telemetrySpy).toHaveBeenCalledOnce();
      });

      it('should do nothing on an unregistered trial registration', async () => {
        // Given
        const configuration = await createAdminFixture({
          title: 'Inactive trial',
          status: PlatformConfigurationStatus.Inactive,
          contract: PlatformContract.Trial,
        });
        await TestHelper.platformConfiguration.update(
          { service_instance_id: configuration.service_instance_id },
          { unregistered_at: new Date() }
        );
        const sendMailSpy = vi
          .spyOn(MailService, 'sendMail')
          .mockResolvedValue();
        const telemetrySpy = vi
          .spyOn(TelemetryApp, 'sendTelemetryEvent')
          .mockResolvedValue();

        // When
        await RegistrationApp.adminUnregisterPlatform(
          configuration.service_instance_id
        );

        // Then
        const stored = await TestHelper.platformConfiguration.load({
          service_instance_id: configuration.service_instance_id,
        });
        expect(stored?.status).toBe(PlatformConfigurationStatus.Inactive);
        expect(sendMailSpy).not.toHaveBeenCalled();
        expect(telemetrySpy).not.toHaveBeenCalled();
      });
    });

    it('should throw when the service instance has no registration', async () => {
      const call = RegistrationApp.adminUnregisterPlatform(
        uuidv4() as ServiceInstanceId
      );

      await expect(call).rejects.toThrow(ErrorCode.PlatformNotRegistered);
    });
  });
});
