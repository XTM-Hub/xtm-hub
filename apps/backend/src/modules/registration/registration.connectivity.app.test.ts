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
  requestContextRegistererUserSecondOrga,
  requestContextSimpleUserFiligran2,
  TEST_ORGANIZATIONS,
} from '../../../tests/tests.const';
import {
  CommercialModel,
  NewsFeedItemType,
  PlatformConfigurationStatus,
  PlatformContract,
  PlatformIdentifier,
  PlatformRegistrationConnectivityStatus,
} from '../../__generated__/resolvers-types';
import { requestContext } from '../../context/request.context';
import { logApp } from '../../utils/app-logger.util';
import {
  BadRequestErrorCode,
  ErrorCode,
  UnauthenticatedErrorCode,
} from '../../utils/error/error.code';
import { RequiredPlatformVersions } from '../../utils/required-platform-version';
import { NewsFeedApp } from '../news-feed/news-feed.app';
import { NewsFeedDomain } from '../news-feed/news-feed.domain';
import { OrganizationDomain } from '../organization-management/organization/organization.domain';
import { PlatformConfigurationDomain } from './platform-configuration/platform-configuration.domain';
import { RegistrationApp } from './registration.app';
import { RegistrationConnectivityApp } from './registration.connectivity.app';
import { RegistrationDomain } from './registration.domain';
import { RegistrationEnrollKeyApp } from './registration.enroll-key.app';

const HOUR_IN_MS = 60 * 60 * 1000;

const registerOpenaevTenant = async (platformId: string, tenantId: string) => {
  const { token } = await RegistrationApp.registerPlatform({
    organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
    platform: {
      id: platformId,
      url: `http://example.com/${tenantId}`,
      contract: PlatformContract.Ee,
      title: 'Fake title',
      version: '2.4.0',
      tenantId,
      tenantName: `Tenant ${tenantId}`,
    },
    identifier: PlatformIdentifier.Openaev,
  });
  return token;
};

const loadTenantConfiguration = (platformId: string, tenantId: string) =>
  PlatformConfigurationDomain.loadConfigurationByPlatform(platformId, {
    tenantId,
  });

// Moves the last successful refresh of a tenant back in time, as if its instance had stopped refreshing it.
const ageLastConnectivityCheck = async (
  platformId: string,
  tenantId: string,
  hours: number
) => {
  const config = await loadTenantConfiguration(platformId, tenantId);
  await PlatformConfigurationDomain.updateConfiguration(
    config!.service_instance_id,
    { last_connectivity_check: new Date(Date.now() - hours * HOUR_IN_MS) }
  );
};

const refreshAllTenants = (
  platformId: string,
  tenants: { tenantId: string; token: string }[]
) =>
  RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusAllTenants(
    {
      platformId,
      platformVersion: '2.4.0',
      platformIdentifier: PlatformIdentifier.Openaev,
      tenants: tenants.map(({ tenantId, token }) => ({
        tenantId,
        tenantName: `Tenant ${tenantId}`,
        token,
        url: `http://example.com/${tenantId}`,
      })),
    }
  );

describe('registration connectivity app', () => {
  beforeEach(() => {
    requestContext.set(requestContextRegistererUserSecondOrga);
  });

  afterAll(async () => {
    vi.useRealTimers();
  });

  describe('refreshPlatformRegistrationConnectivityStatus', () => {
    let pushedInstanceIds: string[] = [];

    afterEach(async () => {
      await TestHelper.saasManagerInstance.delete(pushedInstanceIds);
      pushedInstanceIds = [];
    });

    it('should throw an error when version is not formatted as a semantic version', async () => {
      const call =
        RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatus(
          {
            platformId: uuidv4(),
            token: uuidv4(),
            platformVersion: '9.Y.Z',
          }
        );

      await expect(call).rejects.toThrow(ErrorCode.InvalidPlatformVersion);
    });

    it('should throw TENANT_ID_MANDATORY when no tenantId is provided but the platform version requires one', async () => {
      const call =
        RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatus(
          {
            platformId: uuidv4(),
            token: uuidv4(),
            platformVersion: '2.4.0',
            platformIdentifier: PlatformIdentifier.Openaev,
          }
        );

      await expect(call).rejects.toThrow(BadRequestErrorCode.TenantIdMandatory);
    });

    it('should return inactive when platform is not registered but identifier is not provided', async () => {
      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatus(
          {
            platformId: uuidv4(),
            token: uuidv4(),
            platformVersion: '7.0.0',
          }
        );

      expect(result.status).toBe(
        PlatformRegistrationConnectivityStatus.Inactive
      );
    });

    it('should return not found when platform is not registered and has version below compatibility version', async () => {
      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatus(
          {
            platformId: uuidv4(),
            token: uuidv4(),
            platformVersion: '7.0.0',
            platformIdentifier: PlatformIdentifier.Opencti,
          }
        );

      expect(result.status).toBe(
        PlatformRegistrationConnectivityStatus.NotFound
      );
    });

    it('should return inactive when platform is not registered and has version above compatibility version', async () => {
      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatus(
          {
            platformId: uuidv4(),
            token: uuidv4(),
            platformVersion: '6.0.0',
          }
        );

      expect(result.status).toBe(
        PlatformRegistrationConnectivityStatus.Inactive
      );
    });

    it('should return not found when an XTM One platform is not registered', async () => {
      // Given
      const platformId = uuidv4();

      // When
      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatus(
          {
            platformId,
            token: uuidv4(),
            platformVersion: '1.0.0',
            platformIdentifier: PlatformIdentifier.Xtmone,
          }
        );

      // Then
      expect(result.status).toBe(
        PlatformRegistrationConnectivityStatus.NotFound
      );
    });

    it('should return active when an XTM One platform is registered', async () => {
      // Given
      const platformId = uuidv4();
      const { token } = await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: {
          id: platformId,
          url: 'http://xtmone.example.com',
          contract: PlatformContract.Ee,
          title: 'XTM One',
          version: '1.0.0',
        },
        identifier: PlatformIdentifier.Xtmone,
      });

      // When
      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatus(
          {
            platformId,
            token,
            platformVersion: '1.0.1',
            platformIdentifier: PlatformIdentifier.Xtmone,
          }
        );

      // Then
      expect(result.status).toBe(PlatformRegistrationConnectivityStatus.Active);
    });

    it('should return the stored commercial model when the platform is registered', async () => {
      // Given
      const platformId = uuidv4();
      const { token } = await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: {
          id: platformId,
          url: 'http://example.com',
          contract: PlatformContract.Ee,
          title: 'Fake title',
          version: '6.7.18',
        },
        identifier: PlatformIdentifier.Opencti,
      });
      const config =
        await PlatformConfigurationDomain.loadConfigurationByPlatform(
          platformId
        );
      await PlatformConfigurationDomain.updateConfiguration(
        config!.service_instance_id,
        { commercial_model: CommercialModel.Saas }
      );

      // When
      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatus(
          {
            platformId,
            token,
            platformVersion: '6.7.18',
            platformIdentifier: PlatformIdentifier.Opencti,
          }
        );

      // Then
      expect(result).toEqual({
        status: PlatformRegistrationConnectivityStatus.Active,
        commercialModel: CommercialModel.Saas,
        organizationName: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
      });
    });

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
      'should return the commercial model of a platform stored as OTHER as %s',
      async (_, pushedCommercialModel, expectedCommercialModel) => {
        // Given
        const platformId = uuidv4();
        const { token } = await RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: {
            id: platformId,
            url: 'http://example.com',
            contract: PlatformContract.Ee,
            title: 'Fake title',
            version: '6.7.18',
          },
          identifier: PlatformIdentifier.Opencti,
        });
        pushedInstanceIds.push(
          await TestHelper.saasManagerInstance.create({
            id: platformId,
            data: { commercial_model: pushedCommercialModel },
          })
        );

        // When
        const result =
          await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatus(
            {
              platformId,
              token,
              platformVersion: '6.7.18',
              platformIdentifier: PlatformIdentifier.Opencti,
            }
          );

        // Then
        expect(result.commercialModel).toBe(expectedCommercialModel);
      }
    );

    it('should return no commercial model when the platform is not registered', async () => {
      // When
      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatus(
          {
            platformId: uuidv4(),
            token: uuidv4(),
            platformVersion: '7.0.0',
            platformIdentifier: PlatformIdentifier.Opencti,
          }
        );

      // Then
      expect(result).toEqual({
        status: PlatformRegistrationConnectivityStatus.NotFound,
        commercialModel: null,
        organizationName: null,
      });
    });

    it('should return the name of the organization the platform is registered in, not the one of the caller', async () => {
      // Given
      const platformId = uuidv4();
      const { token } = await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: {
          id: platformId,
          url: 'http://example.com',
          contract: PlatformContract.Ee,
          title: 'Fake title',
          version: '6.7.18',
        },
        identifier: PlatformIdentifier.Opencti,
      });
      requestContext.set(requestContextSimpleUserFiligran2);

      // When
      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatus(
          {
            platformId,
            token,
            platformVersion: '6.7.18',
            platformIdentifier: PlatformIdentifier.Opencti,
          }
        );

      // Then
      expect(result.organizationName).toBe(
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME
      );
    });

    it('should return active when platform is registered and update version', async () => {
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

      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatus(
          {
            platformId,
            token,
            platformVersion: '6.7.18',
          }
        );

      const getPlatforms = await RegistrationApp.loadRegisteredPlatforms({
        identifier: PlatformIdentifier.Opencti,
      });
      const currentPlatform = getPlatforms.find(
        (registeredPlatform) => platformId === registeredPlatform.platform_id
      );
      expect(currentPlatform?.version).toBe('6.7.18');
      expect(result.status).toBe(PlatformRegistrationConnectivityStatus.Active);
    });

    describe('when the organization lookup fails', () => {
      afterEach(() => {
        vi.restoreAllMocks();
      });

      it('should refresh the platform and return no organization name', async () => {
        // Given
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
        vi.spyOn(
          RegistrationDomain,
          'loadPlatformOwnerOrganizationsByServiceInstanceIds'
        ).mockRejectedValue(new Error('database unavailable'));
        const logError = vi
          .spyOn(logApp, 'error')
          .mockImplementation(() => logApp);

        // When
        const result =
          await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatus(
            { platformId, token, platformVersion: '6.7.18' }
          );

        // Then
        expect(result).toMatchObject({
          status: PlatformRegistrationConnectivityStatus.Active,
          organizationName: null,
        });
        const configuration =
          await PlatformConfigurationDomain.loadConfigurationByPlatform(
            platformId
          );
        expect(configuration?.platform_version).toBe('6.7.18');
        expect(logError).toHaveBeenCalledWith(
          'Failed to load the organizations of the refreshed platform',
          expect.objectContaining({ platformId })
        );
      });
    });

    it.each([
      [PlatformContract.Ee, PlatformContract.Ce, PlatformContract.Ee],
      [PlatformContract.Ce, PlatformContract.Ee, PlatformContract.Ce],
      [PlatformContract.Ce, PlatformContract.Ce, undefined],
      [PlatformContract.Trial, PlatformContract.Trial, PlatformContract.Ee],
    ])(
      'should store the %s contract when a platform registered as %s refreshes with %s',
      async (expectedContract, registeredContract, refreshedContract) => {
        // Given
        const platformId = uuidv4();
        const platformVersion = '6.7.18';
        const { token } = await RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: {
            id: platformId,
            url: 'http://example.com',
            contract: registeredContract,
            title: 'Fake title',
            version: platformVersion,
          },
          identifier: PlatformIdentifier.Opencti,
        });

        // When
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatus(
          {
            platformId,
            token,
            platformVersion,
            platformContract: refreshedContract,
          }
        );

        // Then
        const config =
          await PlatformConfigurationDomain.loadConfigurationByPlatform(
            platformId
          );
        expect(config?.platform_contract).toBe(expectedContract);
      }
    );
  });

  describe('refreshPlatformRegistrationConnectivityStatusSingleTenant', () => {
    it('should throw an error when version is not formatted as a semantic version', async () => {
      const call =
        RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusSingleTenant(
          {
            platformId: uuidv4(),
            token: uuidv4(),
            platformVersion: '9.Y.Z',
            url: 'http://example.com/tenant',
            tenantId: uuidv4(),
            tenantName: 'My tenant',
            platformIdentifier: PlatformIdentifier.Openaev,
          }
        );

      await expect(call).rejects.toThrow(ErrorCode.InvalidPlatformVersion);
    });

    it('should return active when platform is registered with tenant_id and correct tenant_id is provided', async () => {
      const platformId = uuidv4();
      const tenantId = uuidv4();
      const tenantName = 'My tenant';
      const { token } = await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: {
          id: platformId,
          url: 'http://example.com/tenant',
          contract: PlatformContract.Ee,
          title: 'Fake title',
          version: '1.0.0',
          tenantId,
          tenantName,
        },
        identifier: PlatformIdentifier.Openaev,
      });

      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusSingleTenant(
          {
            platformId,
            token,
            platformVersion: '6.7.18',
            url: 'http://example.com/tenant',
            tenantId,
            tenantName,
            platformIdentifier: PlatformIdentifier.Openaev,
          }
        );

      expect(result.status).toBe(PlatformRegistrationConnectivityStatus.Active);
    });

    it('should return the stored commercial model of the refreshed tenant', async () => {
      // Given
      const platformId = uuidv4();
      const tenantId = uuidv4();
      const token = await registerOpenaevTenant(platformId, tenantId);
      const config = await loadTenantConfiguration(platformId, tenantId);
      await PlatformConfigurationDomain.updateConfiguration(
        config!.service_instance_id,
        { commercial_model: CommercialModel.Saas }
      );

      // When
      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusSingleTenant(
          {
            platformId,
            token,
            platformVersion: '2.4.0',
            url: `http://example.com/${tenantId}`,
            tenantId,
            tenantName: `Tenant ${tenantId}`,
            platformIdentifier: PlatformIdentifier.Openaev,
          }
        );

      // Then
      expect(result).toEqual({
        status: PlatformRegistrationConnectivityStatus.Active,
        commercialModel: CommercialModel.Saas,
        organizationName: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
      });
    });

    describe('when the organization lookup fails', () => {
      afterEach(() => {
        vi.restoreAllMocks();
      });

      it('should refresh the tenant and return no organization name', async () => {
        // Given
        const platformId = uuidv4();
        const tenantId = uuidv4();
        const token = await registerOpenaevTenant(platformId, tenantId);
        vi.spyOn(
          RegistrationDomain,
          'loadPlatformOwnerOrganizationsByServiceInstanceIds'
        ).mockRejectedValue(new Error('database unavailable'));
        const logError = vi
          .spyOn(logApp, 'error')
          .mockImplementation(() => logApp);

        // When
        const result =
          await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusSingleTenant(
            {
              platformId,
              token,
              platformVersion: '2.5.0',
              url: `http://example.com/${tenantId}`,
              tenantId,
              tenantName: `Tenant ${tenantId}`,
              platformIdentifier: PlatformIdentifier.Openaev,
            }
          );

        // Then
        expect(result).toEqual({
          status: PlatformRegistrationConnectivityStatus.Active,
          commercialModel: CommercialModel.Other,
          organizationName: null,
        });
        const configuration = await loadTenantConfiguration(
          platformId,
          tenantId
        );
        expect(configuration?.platform_version).toBe('2.5.0');
        expect(logError).toHaveBeenCalledWith(
          'Failed to load the organizations of the refreshed platform',
          expect.objectContaining({ platformId })
        );
      });
    });

    it('should only record the check of an unregistered tenant, never what it sends', async () => {
      // Given
      const platformId = uuidv4();
      const tenantId = uuidv4();
      const token = await registerOpenaevTenant(platformId, tenantId);
      await ageLastConnectivityCheck(platformId, tenantId, 1);
      const registered = await loadTenantConfiguration(platformId, tenantId);
      await PlatformConfigurationDomain.deactivateConfiguration(
        registered!.service_instance_id,
        { explicit: true }
      );

      // When
      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusSingleTenant(
          {
            platformId,
            token,
            platformVersion: '2.5.0',
            url: 'http://example.com/elsewhere',
            tenantId,
            tenantName: 'Renamed tenant',
            platformIdentifier: PlatformIdentifier.Openaev,
            platformContract: PlatformContract.Ce,
          }
        );

      // Then
      expect(result.status).toBe(
        PlatformRegistrationConnectivityStatus.Inactive
      );
      const stored = await loadTenantConfiguration(platformId, tenantId);
      expect(stored).toMatchObject({
        status: PlatformConfigurationStatus.Inactive,
        platform_version: registered!.platform_version,
        platform_url: registered!.platform_url,
        tenant_name: registered!.tenant_name,
        platform_contract: registered!.platform_contract,
      });
      expect(stored!.last_connectivity_check!.getTime()).toBeGreaterThan(
        registered!.last_connectivity_check!.getTime()
      );
    });

    it('should return no commercial model when the tenant is not registered', async () => {
      // When
      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusSingleTenant(
          {
            platformId: uuidv4(),
            token: uuidv4(),
            platformVersion: '2.4.0',
            url: 'http://example.com/tenant',
            tenantId: uuidv4(),
            tenantName: 'My tenant',
            platformIdentifier: PlatformIdentifier.Openaev,
          }
        );

      // Then
      expect(result.commercialModel).toBeNull();
    });

    it('should update the url in the configuration when url changes', async () => {
      const platformId = uuidv4();
      const tenantId = uuidv4();
      const tenantName = 'My tenant';
      const { token } = await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: {
          id: platformId,
          url: 'http://example.com',
          contract: PlatformContract.Ee,
          title: 'Fake title',
          version: '1.0.0',
          tenantId,
          tenantName,
        },
        identifier: PlatformIdentifier.Openaev,
      });

      const newUrl = 'http://example.com/tenantId';
      await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusSingleTenant(
        {
          platformId,
          token,
          platformVersion: '6.7.18',
          url: newUrl,
          tenantId,
          tenantName,
          platformIdentifier: PlatformIdentifier.Openaev,
        }
      );

      const config =
        await PlatformConfigurationDomain.loadConfigurationByPlatform(
          platformId,
          { tenantId }
        );
      expect(config?.platform_url).toBe(newUrl);
    });

    it('should update the tenant_name in the configuration when tenant_name changes', async () => {
      const platformId = uuidv4();
      const tenantId = uuidv4();
      const { token } = await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: {
          id: platformId,
          url: 'http://example.com',
          contract: PlatformContract.Ee,
          title: 'Fake title',
          version: '1.0.0',
          tenantId,
          tenantName: 'Old tenant name',
        },
        identifier: PlatformIdentifier.Openaev,
      });

      const updatedTenantName = 'Updated tenant name';
      await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusSingleTenant(
        {
          platformId,
          token,
          platformVersion: '1.0.0',
          url: 'http://example.com',
          tenantId,
          tenantName: updatedTenantName,
          platformIdentifier: PlatformIdentifier.Openaev,
        }
      );

      const config =
        await PlatformConfigurationDomain.loadConfigurationByPlatform(
          platformId,
          { tenantId }
        );
      expect(config?.tenant_name).toBe(updatedTenantName);
    });

    it('should return not found when platform is registered with tenant_id but wrong tenant_id is provided', async () => {
      const platformId = uuidv4();
      const tenantId = uuidv4();
      const { token } = await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: {
          id: platformId,
          url: 'http://example.com/tenantId',
          contract: PlatformContract.Ee,
          title: 'Fake title',
          version: '1.0.0',
          tenantId,
          tenantName: 'My tenant',
        },
        identifier: PlatformIdentifier.Openaev,
      });

      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusSingleTenant(
          {
            platformId,
            token,
            platformVersion: '6.7.18',
            url: 'http://example.com/tenantId',
            tenantId: uuidv4(),
            tenantName: 'Other tenant',
            platformIdentifier: PlatformIdentifier.Openaev,
          }
        );

      expect(result.status).toBe(
        PlatformRegistrationConnectivityStatus.NotFound
      );
    });

    it('should return active and update config with tenantId when a legacy platform (registered without tenantId on an old version) upgrades to a version that requires it', async () => {
      const platformId = uuidv4();
      const tenantId = uuidv4();
      const tenantName = 'My tenant';
      const { token } = await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: {
          id: platformId,
          url: 'http://example.com',
          contract: PlatformContract.Ee,
          title: 'Fake title',
          version: '1.0.0',
        },
        identifier: PlatformIdentifier.Openaev,
      });

      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusSingleTenant(
          {
            platformId,
            token,
            platformVersion: '2.4.0',
            url: 'http://example.com/tenantId',
            tenantId,
            tenantName,
            platformIdentifier: PlatformIdentifier.Openaev,
          }
        );

      expect(result.status).toBe(PlatformRegistrationConnectivityStatus.Active);
      const updatedConfig =
        await PlatformConfigurationDomain.loadConfigurationByPlatform(
          platformId,
          { tenantId }
        );
      expect(updatedConfig).toMatchObject({
        tenant_id: tenantId,
        tenant_name: tenantName,
      });
    });

    it('should answer inactive, not not found, when an unregistered legacy platform upgrades to a version that requires a tenant', async () => {
      // Given OpenAEV deletes its registration on NOT_FOUND, and keeps it on INACTIVE
      const platformId = uuidv4();
      const tenantId = uuidv4();
      const { token } = await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: {
          id: platformId,
          url: 'http://example.com',
          contract: PlatformContract.Ee,
          title: 'Fake title',
          version: '1.0.0',
        },
        identifier: PlatformIdentifier.Openaev,
      });
      const legacyConfig =
        await PlatformConfigurationDomain.loadConfigurationByPlatform(
          platformId
        );
      await PlatformConfigurationDomain.updateConfiguration(
        legacyConfig!.service_instance_id,
        { status: PlatformConfigurationStatus.Inactive }
      );

      // When
      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusSingleTenant(
          {
            platformId,
            token,
            platformVersion: '2.4.0',
            url: 'http://example.com/tenantId',
            tenantId,
            tenantName: 'My tenant',
            platformIdentifier: PlatformIdentifier.Openaev,
          }
        );

      // Then
      expect(result.status).toBe(
        PlatformRegistrationConnectivityStatus.Inactive
      );
      const config =
        await PlatformConfigurationDomain.loadConfigurationByPlatform(
          platformId
        );
      expect(config?.status).toBe(PlatformConfigurationStatus.Inactive);
    });

    it('should not attach a tenant id to an OpenCTI registration, whatever platform identifier the request sends', async () => {
      // Given
      const platformId = uuidv4();
      const { token } = await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: {
          id: platformId,
          url: 'http://example.com',
          contract: PlatformContract.Ee,
          title: 'Fake title',
          version: '6.8.0',
        },
        identifier: PlatformIdentifier.Opencti,
      });

      // When
      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusSingleTenant(
          {
            platformId,
            token,
            platformVersion: '6.8.0',
            url: 'http://other.example.com',
            tenantId: uuidv4(),
            tenantName: 'Injected tenant',
            platformIdentifier: PlatformIdentifier.Opencti,
          }
        );

      // Then
      expect(result.status).not.toBe(
        PlatformRegistrationConnectivityStatus.Active
      );
      const config =
        await PlatformConfigurationDomain.loadConfigurationByPlatform(
          platformId
        );
      expect(config).toMatchObject({
        tenant_id: null,
        platform_url: 'http://example.com',
      });
    });

    it.each(['not a url', 'javascript:alert(1)', 'file:///etc/passwd'])(
      'should keep the stored url when the refresh sends the invalid url %s',
      async (invalidUrl) => {
        // Given
        const platformId = uuidv4();
        const tenantId = uuidv4();
        const tenantName = 'My tenant';
        const { token } = await RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: {
            id: platformId,
            url: 'http://example.com/tenant',
            contract: PlatformContract.Ee,
            title: 'Fake title',
            version: '2.4.0',
            tenantId,
            tenantName,
          },
          identifier: PlatformIdentifier.Openaev,
        });

        // When
        const result =
          await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusSingleTenant(
            {
              platformId,
              token,
              platformVersion: '2.4.0',
              url: invalidUrl,
              tenantId,
              tenantName,
              platformIdentifier: PlatformIdentifier.Openaev,
            }
          );

        // Then
        expect(result.status).toBe(
          PlatformRegistrationConnectivityStatus.Active
        );
        const config =
          await PlatformConfigurationDomain.loadConfigurationByPlatform(
            platformId,
            { tenantId }
          );
        expect(config?.platform_url).toBe('http://example.com/tenant');
      }
    );

    it('should update the contract of the refreshed tenant only when the platform sends a new contract', async () => {
      // Given
      const platformId = uuidv4();
      const refreshedTenantId = uuidv4();
      const otherTenantId = uuidv4();
      const refreshedTenantName = 'Refreshed tenant';
      const refreshedTenantUrl = 'http://example.com/refreshed';
      const { token } = await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: {
          id: platformId,
          url: refreshedTenantUrl,
          contract: PlatformContract.Ce,
          title: 'Fake title',
          version: '1.0.0',
          tenantId: refreshedTenantId,
          tenantName: refreshedTenantName,
        },
        identifier: PlatformIdentifier.Openaev,
      });
      await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: {
          id: platformId,
          url: 'http://example.com/other',
          contract: PlatformContract.Ce,
          title: 'Fake title',
          version: '1.0.0',
          tenantId: otherTenantId,
          tenantName: 'Other tenant',
        },
        identifier: PlatformIdentifier.Openaev,
      });

      // When
      await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusSingleTenant(
        {
          platformId,
          token,
          platformVersion: '1.0.0',
          url: refreshedTenantUrl,
          tenantId: refreshedTenantId,
          tenantName: refreshedTenantName,
          platformIdentifier: PlatformIdentifier.Openaev,
          platformContract: PlatformContract.Ee,
        }
      );

      // Then
      const [refreshedConfig, otherConfig] = await Promise.all([
        PlatformConfigurationDomain.loadConfigurationByPlatform(platformId, {
          tenantId: refreshedTenantId,
        }),
        PlatformConfigurationDomain.loadConfigurationByPlatform(platformId, {
          tenantId: otherTenantId,
        }),
      ]);
      expect({
        refreshed: refreshedConfig?.platform_contract,
        other: otherConfig?.platform_contract,
      }).toEqual({
        refreshed: PlatformContract.Ee,
        other: PlatformContract.Ce,
      });
    });

    it('should not attach a non-UUID tenant id to a legacy platform that upgrades to a version that requires one', async () => {
      // Given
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
        identifier: PlatformIdentifier.Openaev,
      });

      // When
      await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusSingleTenant(
        {
          platformId,
          token,
          platformVersion: '2.4.0',
          url: 'http://example.com/tenantId',
          tenantId: 'not-a-uuid',
          tenantName: 'My tenant',
          platformIdentifier: PlatformIdentifier.Openaev,
        }
      );

      // Then
      const config =
        await PlatformConfigurationDomain.loadConfigurationByPlatform(
          platformId
        );
      expect(config).toMatchObject({ tenant_id: null, tenant_name: null });
    });
  });

  describe('refreshPlatformRegistrationConnectivityStatusAllTenants', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('should return inactive for all tenants when version is not formatted as a semantic version', async () => {
      const tenantId = uuidv4();
      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusAllTenants(
          {
            platformId: uuidv4(),
            platformVersion: '9.Y.Z',
            platformIdentifier: PlatformIdentifier.Openaev,
            tenants: [
              {
                tenantId,
                tenantName: 'My tenant',
                token: uuidv4(),
                url: 'http://example.com/tenant1',
              },
            ],
          }
        );

      expect(result.statuses).toHaveLength(1);
      expect(result.statuses[0]).toEqual({
        tenantId,
        status: PlatformRegistrationConnectivityStatus.Inactive,
        commercialModel: null,
        organizationName: null,
      });
    });

    it('should return statuses for each tenant', async () => {
      const platformId = uuidv4();
      const tenantId1 = uuidv4();
      const tenantId2 = uuidv4();
      const tenantName1 = 'Tenant One';
      const tenantName2 = 'Tenant Two';

      const { token: token1 } = await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: {
          id: platformId,
          url: 'http://example.com/tenantId1',
          contract: PlatformContract.Ee,
          title: 'Fake title',
          version: '1.0.0',
          tenantId: tenantId1,
          tenantName: tenantName1,
        },
        identifier: PlatformIdentifier.Openaev,
      });

      const { token: token2 } = await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: {
          id: platformId,
          url: 'http://example.com/tenantId2',
          contract: PlatformContract.Ee,
          title: 'Fake title',
          version: '1.0.0',
          tenantId: tenantId2,
          tenantName: tenantName2,
        },
        identifier: PlatformIdentifier.Openaev,
      });

      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusAllTenants(
          {
            platformId,
            platformVersion: '6.7.18',
            platformIdentifier: PlatformIdentifier.Openaev,
            tenants: [
              {
                tenantId: tenantId1,
                tenantName: tenantName1,
                token: token1,
                url: 'http://example.com/tenant1',
              },
              {
                tenantId: tenantId2,
                tenantName: tenantName2,
                token: token2,
                url: 'http://example.com/tenant2',
              },
            ],
          }
        );

      expect(result.statuses).toHaveLength(2);
      expect(result.statuses).toEqual(
        expect.arrayContaining([
          {
            tenantId: tenantId1,
            status: PlatformRegistrationConnectivityStatus.Active,
            commercialModel: CommercialModel.Other,
            organizationName: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
          },
          {
            tenantId: tenantId2,
            status: PlatformRegistrationConnectivityStatus.Active,
            commercialModel: CommercialModel.Other,
            organizationName: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
          },
        ])
      );
    });

    it('should return not found for a tenant with wrong token', async () => {
      const platformId = uuidv4();
      const tenantId = uuidv4();

      await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: {
          id: platformId,
          url: 'http://example.com',
          contract: PlatformContract.Ee,
          title: 'Fake title',
          version: '1.0.0',
          tenantId,
          tenantName: 'My tenant',
        },
        identifier: PlatformIdentifier.Openaev,
      });

      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusAllTenants(
          {
            platformId,
            platformVersion: '6.7.18',
            platformIdentifier: PlatformIdentifier.Openaev,
            tenants: [
              {
                tenantId,
                tenantName: 'My tenant',
                token: uuidv4(),
                url: 'http://example.com/tenant',
              },
            ],
          }
        );

      expect(result.statuses).toHaveLength(1);
      expect(result.statuses).toEqual([
        {
          tenantId,
          status: PlatformRegistrationConnectivityStatus.NotFound,
          commercialModel: null,
          organizationName: null,
        },
      ]);
    });

    it('should load the organizations of every refreshed tenant in a single query', async () => {
      // Given
      const platformId = uuidv4();
      const tenantIds = [uuidv4(), uuidv4(), uuidv4()];
      const tokens = await Promise.all(
        tenantIds.map((tenantId) => registerOpenaevTenant(platformId, tenantId))
      );
      const ownerOrganizationsSpy = vi.spyOn(
        RegistrationDomain,
        'loadPlatformOwnerOrganizationsByServiceInstanceIds'
      );

      // When
      const result = await refreshAllTenants(
        platformId,
        tenantIds.map((tenantId, index) => ({
          tenantId,
          token: tokens[index]!,
        }))
      );

      // Then
      expect(ownerOrganizationsSpy).toHaveBeenCalledTimes(1);
      expect(ownerOrganizationsSpy.mock.calls[0]![0]).toHaveLength(3);
      expect(result.statuses.map((s) => s.organizationName)).toEqual([
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
      ]);
    });

    it('should keep the tenant statuses without organization names when the organization lookup fails', async () => {
      // Given
      const platformId = uuidv4();
      const tenantId = uuidv4();
      const token = await registerOpenaevTenant(platformId, tenantId);
      vi.spyOn(
        RegistrationDomain,
        'loadPlatformOwnerOrganizationsByServiceInstanceIds'
      ).mockRejectedValue(new Error('database unavailable'));
      vi.spyOn(logApp, 'error').mockImplementation(() => logApp);

      // When
      const result = await refreshAllTenants(platformId, [{ tenantId, token }]);

      // Then
      expect(result.statuses).toEqual([
        {
          tenantId,
          status: PlatformRegistrationConnectivityStatus.Active,
          commercialModel: CommercialModel.Other,
          organizationName: null,
        },
      ]);
    });

    it('should return the stored commercial model of each refreshed tenant', async () => {
      // Given
      const platformId = uuidv4();
      const saasTenantId = uuidv4();
      const otherTenantId = uuidv4();
      const saasToken = await registerOpenaevTenant(platformId, saasTenantId);
      const otherToken = await registerOpenaevTenant(platformId, otherTenantId);
      const saasConfig = await loadTenantConfiguration(
        platformId,
        saasTenantId
      );
      await PlatformConfigurationDomain.updateConfiguration(
        saasConfig!.service_instance_id,
        { commercial_model: CommercialModel.Saas }
      );

      // When
      const result = await refreshAllTenants(platformId, [
        { tenantId: saasTenantId, token: saasToken },
        { tenantId: otherTenantId, token: otherToken },
      ]);

      // Then
      expect(result.statuses).toEqual(
        expect.arrayContaining([
          {
            tenantId: saasTenantId,
            status: PlatformRegistrationConnectivityStatus.Active,
            commercialModel: CommercialModel.Saas,
            organizationName: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
          },
          {
            tenantId: otherTenantId,
            status: PlatformRegistrationConnectivityStatus.Active,
            commercialModel: CommercialModel.Other,
            organizationName: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
          },
        ])
      );
    });

    it('should return empty statuses when no tenants are provided', async () => {
      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusAllTenants(
          {
            platformId: uuidv4(),
            platformVersion: '6.7.18',
            platformIdentifier: PlatformIdentifier.Openaev,
            tenants: [],
          }
        );

      expect(result.statuses).toHaveLength(0);
    });

    it('should return inactive for a failed tenant and active for a successful one', async () => {
      const platformId = uuidv4();
      const tenantId = uuidv4();

      const { token } = await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: {
          id: platformId,
          url: 'http://example.com',
          contract: PlatformContract.Ee,
          title: 'Fake title',
          version: '1.0.0',
          tenantId,
          tenantName: 'My tenant',
        },
        identifier: PlatformIdentifier.Openaev,
      });

      const failingTenantId = uuidv4();

      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusAllTenants(
          {
            platformId,
            platformVersion: '6.7.18',
            platformIdentifier: PlatformIdentifier.Openaev,
            tenants: [
              {
                tenantId,
                tenantName: 'My tenant',
                token,
                url: 'http://example.com/tenant1',
              },
              {
                tenantId: failingTenantId,
                tenantName: 'Failing tenant',
                token: uuidv4(),
                url: 'http://example.com/tenant2',
              },
            ],
          }
        );

      expect(result.statuses).toHaveLength(2);
      expect(result.statuses).toEqual(
        expect.arrayContaining([
          {
            tenantId,
            status: PlatformRegistrationConnectivityStatus.Active,
            commercialModel: CommercialModel.Other,
            organizationName: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
          },
          {
            tenantId: failingTenantId,
            status: PlatformRegistrationConnectivityStatus.NotFound,
            commercialModel: null,
            organizationName: null,
          },
        ])
      );
    });

    it('should deactivate tenants with the same platformId that were not provided in the call', async () => {
      const platformId = uuidv4();
      const tenantId1 = uuidv4();
      const tenantId2 = uuidv4();

      const { token: token1 } = await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: {
          id: platformId,
          url: 'http://example.com/tenantId1',
          contract: PlatformContract.Ee,
          title: 'Fake title',
          version: '1.0.0',
          tenantId: tenantId1,
          tenantName: 'Tenant One',
        },
        identifier: PlatformIdentifier.Openaev,
      });

      await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: {
          id: platformId,
          url: 'http://example.com/tenantId2',
          contract: PlatformContract.Ee,
          title: 'Fake title',
          version: '1.0.0',
          tenantId: tenantId2,
          tenantName: 'Tenant Two',
        },
        identifier: PlatformIdentifier.Openaev,
      });
      await ageLastConnectivityCheck(platformId, tenantId2, 4);

      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusAllTenants(
          {
            platformId,
            platformVersion: '6.7.18',
            platformIdentifier: PlatformIdentifier.Openaev,
            tenants: [
              {
                tenantId: tenantId1,
                tenantName: 'Tenant One',
                token: token1,
                url: 'http://example.com/tenantId1',
              },
            ],
          }
        );

      expect(result.statuses).toHaveLength(1);
      expect(result.statuses[0]).toEqual({
        tenantId: tenantId1,
        status: PlatformRegistrationConnectivityStatus.Active,
        commercialModel: CommercialModel.Other,
        organizationName: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
      });

      const staleConfig =
        await PlatformConfigurationDomain.loadConfigurationByPlatform(
          platformId,
          { tenantId: tenantId2 }
        );
      expect(staleConfig?.status).toBe(PlatformConfigurationStatus.Inactive);
    });

    it('should deactivate nothing when the call lists no tenant', async () => {
      // Given
      const platformId = uuidv4();
      const tenantId = uuidv4();
      await registerOpenaevTenant(platformId, tenantId);
      await ageLastConnectivityCheck(platformId, tenantId, 4);

      // When
      await refreshAllTenants(platformId, []);

      // Then
      const config = await loadTenantConfiguration(platformId, tenantId);
      expect(config?.status).toBe(PlatformConfigurationStatus.Active);
    });

    it('should deactivate nothing when one submitted tenant token is invalid', async () => {
      // Given
      const platformId = uuidv4();
      const listedTenantId = uuidv4();
      const omittedTenantId = uuidv4();
      const listedToken = await registerOpenaevTenant(
        platformId,
        listedTenantId
      );
      await registerOpenaevTenant(platformId, omittedTenantId);
      await ageLastConnectivityCheck(platformId, omittedTenantId, 4);

      // When
      await refreshAllTenants(platformId, [
        { tenantId: listedTenantId, token: listedToken },
        { tenantId: uuidv4(), token: uuidv4() },
      ]);

      // Then
      const config = await loadTenantConfiguration(platformId, omittedTenantId);
      expect(config?.status).toBe(PlatformConfigurationStatus.Active);
    });

    it('should deactivate nothing when the only submitted tenant is unregistered', async () => {
      // Given
      const platformId = uuidv4();
      const unregisteredTenantId = uuidv4();
      const omittedTenantId = uuidv4();
      const unregisteredToken = await registerOpenaevTenant(
        platformId,
        unregisteredTenantId
      );
      await registerOpenaevTenant(platformId, omittedTenantId);
      const unregistered = await loadTenantConfiguration(
        platformId,
        unregisteredTenantId
      );
      await PlatformConfigurationDomain.updateConfiguration(
        unregistered!.service_instance_id,
        { status: PlatformConfigurationStatus.Inactive }
      );
      await ageLastConnectivityCheck(platformId, omittedTenantId, 4);

      // When
      const result = await refreshAllTenants(platformId, [
        { tenantId: unregisteredTenantId, token: unregisteredToken },
      ]);

      // Then
      expect(result.statuses).toEqual([
        {
          tenantId: unregisteredTenantId,
          status: PlatformRegistrationConnectivityStatus.Inactive,
          commercialModel: CommercialModel.Other,
          organizationName: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
        },
      ]);
      const omitted = await loadTenantConfiguration(
        platformId,
        omittedTenantId
      );
      expect(omitted?.status).toBe(PlatformConfigurationStatus.Active);
    });

    it('should deactivate an omitted tenant when an unregistered tenant is submitted with an active one', async () => {
      // Given the platform still sends the token of a tenant unregistered on the Hub
      const platformId = uuidv4();
      const unregisteredTenantId = uuidv4();
      const activeTenantId = uuidv4();
      const omittedTenantId = uuidv4();
      const unregisteredToken = await registerOpenaevTenant(
        platformId,
        unregisteredTenantId
      );
      const activeToken = await registerOpenaevTenant(
        platformId,
        activeTenantId
      );
      await registerOpenaevTenant(platformId, omittedTenantId);
      const unregistered = await loadTenantConfiguration(
        platformId,
        unregisteredTenantId
      );
      await PlatformConfigurationDomain.updateConfiguration(
        unregistered!.service_instance_id,
        { status: PlatformConfigurationStatus.Inactive }
      );
      await ageLastConnectivityCheck(platformId, omittedTenantId, 4);

      // When
      await refreshAllTenants(platformId, [
        { tenantId: unregisteredTenantId, token: unregisteredToken },
        { tenantId: activeTenantId, token: activeToken },
      ]);

      // Then
      const omitted = await loadTenantConfiguration(
        platformId,
        omittedTenantId
      );
      expect(omitted?.status).toBe(PlatformConfigurationStatus.Inactive);
    });

    it('should keep an omitted tenant active when its instance refreshed it within the silence threshold', async () => {
      // Given
      const platformId = uuidv4();
      const listedTenantId = uuidv4();
      const omittedTenantId = uuidv4();
      const listedToken = await registerOpenaevTenant(
        platformId,
        listedTenantId
      );
      await registerOpenaevTenant(platformId, omittedTenantId);
      await ageLastConnectivityCheck(platformId, omittedTenantId, 2);

      // When
      await refreshAllTenants(platformId, [
        { tenantId: listedTenantId, token: listedToken },
      ]);

      // Then
      const config = await loadTenantConfiguration(platformId, omittedTenantId);
      expect(config?.status).toBe(PlatformConfigurationStatus.Active);
    });

    it('should keep an omitted tenant inactive when a later refresh lists it again', async () => {
      // Given
      const platformId = uuidv4();
      const listedTenantId = uuidv4();
      const omittedTenantId = uuidv4();
      const listedToken = await registerOpenaevTenant(
        platformId,
        listedTenantId
      );
      const omittedToken = await registerOpenaevTenant(
        platformId,
        omittedTenantId
      );
      await ageLastConnectivityCheck(platformId, omittedTenantId, 4);
      await refreshAllTenants(platformId, [
        { tenantId: listedTenantId, token: listedToken },
      ]);

      // When
      const result = await refreshAllTenants(platformId, [
        { tenantId: listedTenantId, token: listedToken },
        { tenantId: omittedTenantId, token: omittedToken },
      ]);

      // Then
      expect(result.statuses).toEqual(
        expect.arrayContaining([
          {
            tenantId: omittedTenantId,
            status: PlatformRegistrationConnectivityStatus.Inactive,
            commercialModel: CommercialModel.Other,
            organizationName: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
          },
        ])
      );
      const config = await loadTenantConfiguration(platformId, omittedTenantId);
      expect(config?.status).toBe(PlatformConfigurationStatus.Inactive);
    });

    it('should update the contract of every refreshed tenant when the platform sends a new contract', async () => {
      // Given
      const platformId = uuidv4();
      const tenants = [
        {
          tenantId: uuidv4(),
          tenantName: 'Tenant One',
          url: 'http://example.com/tenantId1',
        },
        {
          tenantId: uuidv4(),
          tenantName: 'Tenant Two',
          url: 'http://example.com/tenantId2',
        },
      ];
      const tenantsWithTokens = [];
      for (const tenant of tenants) {
        const { token } = await RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: {
            id: platformId,
            url: tenant.url,
            contract: PlatformContract.Ce,
            title: 'Fake title',
            version: '1.0.0',
            tenantId: tenant.tenantId,
            tenantName: tenant.tenantName,
          },
          identifier: PlatformIdentifier.Openaev,
        });
        tenantsWithTokens.push({ ...tenant, token });
      }

      // When
      await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusAllTenants(
        {
          platformId,
          platformVersion: '1.0.0',
          platformIdentifier: PlatformIdentifier.Openaev,
          platformContract: PlatformContract.Ee,
          tenants: tenantsWithTokens,
        }
      );

      // Then
      const configs = await Promise.all(
        tenants.map(({ tenantId }) =>
          PlatformConfigurationDomain.loadConfigurationByPlatform(platformId, {
            tenantId,
          })
        )
      );
      expect(configs.map((config) => config?.platform_contract)).toEqual([
        PlatformContract.Ee,
        PlatformContract.Ee,
      ]);
    });
  });

  describe('blogpost backfill when the platform version changes', () => {
    const BLOGPOST_REQUIRED_VERSION = '7.260901.0';
    const BELOW_VERSION = '7.260831.0';
    const ABOVE_VERSION = '7.260902.0';
    const originalBlogpostSupport =
      RequiredPlatformVersions.NewsFeedBlogpostSupport;
    let registrationBackfillSpy: MockInstance;
    let versionBackfillSpy: MockInstance;

    beforeEach(() => {
      RequiredPlatformVersions.NewsFeedBlogpostSupport = {
        [PlatformIdentifier.Opencti]: BLOGPOST_REQUIRED_VERSION,
        [PlatformIdentifier.Openaev]: null,
        [PlatformIdentifier.Xtmone]: null,
      };
      registrationBackfillSpy = vi.spyOn(
        NewsFeedApp,
        'backfillBlogpostsForPlatform'
      );
      versionBackfillSpy = vi.spyOn(
        NewsFeedApp,
        'backfillBlogpostsOnVersionChange'
      );
    });

    afterEach(async () => {
      vi.restoreAllMocks();
      RequiredPlatformVersions.NewsFeedBlogpostSupport =
        originalBlogpostSupport;
      await TestHelper.newsFeed.deleteItem();
    });

    // The backfills are fire and forget: waits for the ones that were started
    const waitForBackfills = (spy: MockInstance) =>
      Promise.all(spy.mock.results.map((result) => result.value));

    // Registers an OpenCTI platform, then creates the blogposts once the registration backfill is over: only the
    // backfill of the version change can provision them
    const registerPlatformThenCreateBlogposts = async (
      registeredVersion: string
    ) => {
      const platformId = uuidv4();
      const { token } = await RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: {
          id: platformId,
          url: 'http://example.com',
          contract: PlatformContract.Ee,
          title: 'Fake title',
          version: registeredVersion,
        },
        identifier: PlatformIdentifier.Opencti,
      });
      await waitForBackfills(registrationBackfillSpy);
      const blogposts = await Promise.all(
        [1, 2].map((number) =>
          TestHelper.newsFeed.createItem({
            title: `Blogpost ${number}`,
            type: NewsFeedItemType.BlogPost,
            platform_identifier: PlatformIdentifier.Opencti,
            creation_date: new Date(Date.now() - number * 24 * 60 * 60 * 1000),
          })
        )
      );
      return {
        platformId,
        token,
        blogpostIds: blogposts.map(({ id }) => id).sort(),
      };
    };

    const loadProvisionedItemIds = async (platformId: string) =>
      (await TestHelper.newsFeed.loadProvisioned({ platform_id: platformId }))
        .map((row) => row.news_feed_item_id)
        .sort();

    it.each`
      description                     | registeredVersion            | refreshedVersion             | expectedBackfill
      ${'below to above'}             | ${BELOW_VERSION}             | ${ABOVE_VERSION}             | ${true}
      ${'below to equal'}             | ${BELOW_VERSION}             | ${BLOGPOST_REQUIRED_VERSION} | ${true}
      ${'above to above'}             | ${BLOGPOST_REQUIRED_VERSION} | ${ABOVE_VERSION}             | ${false}
      ${'above to below (downgrade)'} | ${ABOVE_VERSION}             | ${BELOW_VERSION}             | ${false}
      ${'below to below'}             | ${'7.260801.0'}              | ${BELOW_VERSION}             | ${false}
    `(
      'should provision the blogposts: $expectedBackfill when the version goes $description',
      async ({ registeredVersion, refreshedVersion, expectedBackfill }) => {
        // Given
        const { platformId, token, blogpostIds } =
          await registerPlatformThenCreateBlogposts(registeredVersion);

        // When
        const result =
          await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatus(
            {
              platformId,
              token,
              platformVersion: refreshedVersion,
              platformIdentifier: PlatformIdentifier.Opencti,
            }
          );
        await waitForBackfills(versionBackfillSpy);

        // Then
        expect(result.status).toBe(
          PlatformRegistrationConnectivityStatus.Active
        );
        expect(await loadProvisionedItemIds(platformId)).toEqual(
          expectedBackfill ? blogpostIds : []
        );
      }
    );

    it('should resolve the platform identifier from the service definition when the refresh does not give it', async () => {
      // Given
      const { platformId, token, blogpostIds } =
        await registerPlatformThenCreateBlogposts(BELOW_VERSION);

      // When
      await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatus(
        {
          platformId,
          token,
          platformVersion: ABOVE_VERSION,
        }
      );
      await waitForBackfills(versionBackfillSpy);

      // Then
      expect(await loadProvisionedItemIds(platformId)).toEqual(blogpostIds);
    });

    it('should not backfill when the version does not change', async () => {
      // Given
      const { platformId, token } =
        await registerPlatformThenCreateBlogposts(ABOVE_VERSION);

      // When
      await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatus(
        {
          platformId,
          token,
          platformVersion: ABOVE_VERSION,
          platformIdentifier: PlatformIdentifier.Opencti,
        }
      );

      // Then
      expect(versionBackfillSpy).not.toHaveBeenCalled();
      expect(await loadProvisionedItemIds(platformId)).toEqual([]);
    });

    it('should not backfill an unregistered platform', async () => {
      // Given
      const { platformId, token } =
        await registerPlatformThenCreateBlogposts(BELOW_VERSION);
      const configuration =
        await PlatformConfigurationDomain.loadConfigurationByPlatform(
          platformId
        );
      await PlatformConfigurationDomain.updateConfiguration(
        configuration!.service_instance_id,
        { status: PlatformConfigurationStatus.Inactive }
      );

      // When
      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatus(
          {
            platformId,
            token,
            platformVersion: ABOVE_VERSION,
            platformIdentifier: PlatformIdentifier.Opencti,
          }
        );

      // Then
      expect(result.status).toBe(
        PlatformRegistrationConnectivityStatus.Inactive
      );
      expect(versionBackfillSpy).not.toHaveBeenCalled();
      expect(await loadProvisionedItemIds(platformId)).toEqual([]);
    });

    it('should refresh the connectivity when the backfill fails', async () => {
      // Given
      const { platformId, token } =
        await registerPlatformThenCreateBlogposts(BELOW_VERSION);
      vi.spyOn(
        NewsFeedDomain,
        'provisionLatestBlogpostsToPlatform'
      ).mockRejectedValue(new Error('database unavailable'));
      vi.spyOn(logApp, 'error').mockImplementation(() => logApp);

      // When
      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatus(
          {
            platformId,
            token,
            platformVersion: ABOVE_VERSION,
            platformIdentifier: PlatformIdentifier.Opencti,
          }
        );
      await waitForBackfills(versionBackfillSpy);

      // Then
      expect(result.status).toBe(PlatformRegistrationConnectivityStatus.Active);
      const configuration =
        await PlatformConfigurationDomain.loadConfigurationByPlatform(
          platformId
        );
      expect(configuration).toMatchObject({
        platform_id: platformId,
        platform_version: ABOVE_VERSION,
      });
      expect(await loadProvisionedItemIds(platformId)).toEqual([]);
    });
  });

  describe('signed refresh', () => {
    const keys: Awaited<ReturnType<typeof TestHelper.platformKey.create>>[] =
      [];

    afterEach(async () => {
      vi.restoreAllMocks();
      await TestHelper.platformAssertionJti.deleteAll(
        keys.flatMap(({ signedJtis }) => signedJtis)
      );
      keys.length = 0;
    });

    // What the resolver hands the app for a request signed with this assertion.
    const authenticate = (
      assertion: string,
      scope: Parameters<
        typeof RegistrationConnectivityApp.authenticateSignedRefresh
      >[1]
    ) =>
      RegistrationConnectivityApp.authenticateSignedRefresh(
        { headers: TestHelper.keyedPlatformCaller.assertionHeaders(assertion) },
        scope
      );

    const createKey = async (
      options: Parameters<typeof TestHelper.platformKey.create>[0]
    ) => {
      const key = await TestHelper.platformKey.create(options);
      keys.push(key);
      return key;
    };

    // Registers an OpenAEV tenant with a token, then trades the token for a key as the platform does.
    const registerKeyedOpenaevTenant = async (
      platformId: string,
      tenantId: string
    ) => {
      const token = await registerOpenaevTenant(platformId, tenantId);
      const key = await createKey({
        platformId,
        tenantId,
        identifier: PlatformIdentifier.Openaev,
      });
      await RegistrationEnrollKeyApp.enrollPlatformKey({
        input: {
          platformId,
          tenants: [
            {
              tenantId,
              token,
              publicKey: key.publicJwk,
              assertion: await key.sign(),
            },
          ],
        },
        credentials: {},
      });
      return { token, key };
    };

    const refreshSignedTenant = async (
      key: Awaited<ReturnType<typeof createKey>>,
      platformId: string,
      tenantId: string,
      assertion?: string
    ) =>
      RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusSingleTenant(
        {
          platformId,
          platformVersion: '2.5.0',
          url: `http://example.com/${tenantId}/new`,
          tenantId,
          tenantName: `Tenant ${tenantId} renamed`,
          platformIdentifier: PlatformIdentifier.Openaev,
        },
        await authenticate(assertion ?? (await key.sign()), {
          platformId,
          platformVersion: '2.5.0',
          tenantIds: [tenantId],
        })
      );

    const refreshSignedInstance = async (
      key: Awaited<ReturnType<typeof createKey>>,
      platformId: string,
      tenants: { tenantId: string; token?: string }[]
    ) =>
      RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusAllTenants(
        {
          platformId,
          platformVersion: '2.5.0',
          platformIdentifier: PlatformIdentifier.Openaev,
          tenants: tenants.map(({ tenantId, token }) => ({
            tenantId,
            tenantName: `Tenant ${tenantId}`,
            url: `http://example.com/${tenantId}`,
            token,
          })),
        },
        await authenticate(await key.sign(), {
          platformId,
          platformVersion: '2.5.0',
          tenantIds: tenants.map(({ tenantId }) => tenantId),
        })
      );

    it('should refresh the registration of a platform that enrolled its key, which has no token any more', async () => {
      // Given
      const platformId = uuidv4();
      const token = (
        await RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: {
            id: platformId,
            url: 'http://example.com',
            contract: PlatformContract.Ee,
            title: 'Fake title',
            version: '6.0.0',
          },
          identifier: PlatformIdentifier.Opencti,
        })
      ).token;
      const key = await createKey({ platformId });
      await RegistrationEnrollKeyApp.enrollPlatformKey({
        input: { publicKey: key.publicJwk },
        credentials: { platformId, token, assertion: await key.sign() },
      });

      // When
      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatus(
          {
            platformId,
            platformVersion: '6.1.0',
            platformIdentifier: PlatformIdentifier.Opencti,
          },
          await authenticate(await key.sign(), {
            platformId,
            platformVersion: '6.1.0',
          })
        );

      // Then
      expect(result).toEqual({
        status: PlatformRegistrationConnectivityStatus.Active,
        commercialModel: CommercialModel.Other,
        organizationName: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
      });
      expect(
        await PlatformConfigurationDomain.loadConfigurationByPlatform(
          platformId
        )
      ).toMatchObject({ token: null, platform_version: '6.1.0' });
    });

    it('should refuse the token a platform traded for its key, so it knows to sign', async () => {
      // Given
      const platformId = uuidv4();
      const tenantId = uuidv4();
      const { token } = await registerKeyedOpenaevTenant(platformId, tenantId);

      // When
      const call =
        RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusSingleTenant(
          {
            platformId,
            token,
            platformVersion: '2.5.0',
            url: 'http://example.com',
            tenantId,
            tenantName: 'Tenant',
            platformIdentifier: PlatformIdentifier.Openaev,
          }
        );

      // Then
      await expect(call).rejects.toThrow(
        UnauthenticatedErrorCode.PlatformTokenRefused
      );
    });

    it('should refresh the tenant whose key signed a single-tenant refresh', async () => {
      // Given
      const platformId = uuidv4();
      const tenantId = uuidv4();
      const { key } = await registerKeyedOpenaevTenant(platformId, tenantId);

      // When
      const result = await refreshSignedTenant(key, platformId, tenantId);

      // Then
      expect(result.status).toBe(PlatformRegistrationConnectivityStatus.Active);
      expect(await loadTenantConfiguration(platformId, tenantId)).toMatchObject(
        {
          platform_version: '2.5.0',
          platform_url: `http://example.com/${tenantId}/new`,
          tenant_name: `Tenant ${tenantId} renamed`,
        }
      );
    });

    it('should refuse a single-tenant refresh signed with the key of another tenant', async () => {
      // Given
      const platformId = uuidv4();
      const tenantId = uuidv4();
      const otherTenantId = uuidv4();
      const { key } = await registerKeyedOpenaevTenant(platformId, tenantId);
      await registerOpenaevTenant(platformId, otherTenantId);

      // When
      const call = refreshSignedTenant(key, platformId, otherTenantId);

      // Then
      await expect(call).rejects.toThrow(
        UnauthenticatedErrorCode.PlatformAssertionInvalid
      );
      expect(
        await loadTenantConfiguration(platformId, otherTenantId)
      ).toMatchObject({ platform_version: '2.4.0' });
    });

    it('should refuse a replayed signed refresh', async () => {
      // Given
      const platformId = uuidv4();
      const tenantId = uuidv4();
      const { key } = await registerKeyedOpenaevTenant(platformId, tenantId);
      const assertion = await key.sign();
      await refreshSignedTenant(key, platformId, tenantId, assertion);

      // When
      const call = refreshSignedTenant(key, platformId, tenantId, assertion);

      // Then
      await expect(call).rejects.toThrow(
        UnauthenticatedErrorCode.PlatformAssertionInvalid
      );
    });

    it('should refresh the signing tenant through a one-entry signed all-tenants refresh', async () => {
      // Given
      const platformId = uuidv4();
      const tenantId = uuidv4();
      const { key } = await registerKeyedOpenaevTenant(platformId, tenantId);

      // When
      const result = await refreshSignedInstance(key, platformId, [
        { tenantId },
      ]);

      // Then
      expect(result.statuses).toEqual([
        expect.objectContaining({
          tenantId,
          status: PlatformRegistrationConnectivityStatus.Active,
        }),
      ]);
      expect(await loadTenantConfiguration(platformId, tenantId)).toMatchObject(
        { platform_version: '2.5.0' }
      );
    });

    it('should refresh only the signing tenant through the signature, every other listed tenant through its own token', async () => {
      // Given
      const platformId = uuidv4();
      const signerTenantId = uuidv4();
      const tokenTenantId = uuidv4();
      const tokenlessTenantId = uuidv4();
      const { key } = await registerKeyedOpenaevTenant(
        platformId,
        signerTenantId
      );
      const token = await registerOpenaevTenant(platformId, tokenTenantId);
      await registerOpenaevTenant(platformId, tokenlessTenantId);

      // When
      const result = await refreshSignedInstance(key, platformId, [
        { tenantId: signerTenantId },
        { tenantId: tokenTenantId, token },
        { tenantId: tokenlessTenantId },
      ]);

      // Then
      expect(result.statuses).toEqual([
        expect.objectContaining({
          tenantId: signerTenantId,
          status: PlatformRegistrationConnectivityStatus.Active,
        }),
        expect.objectContaining({
          tenantId: tokenTenantId,
          status: PlatformRegistrationConnectivityStatus.Active,
        }),
        expect.objectContaining({
          tenantId: tokenlessTenantId,
          status: PlatformRegistrationConnectivityStatus.NotFound,
        }),
      ]);
      expect(
        await loadTenantConfiguration(platformId, tokenlessTenantId)
      ).toMatchObject({ platform_version: '2.4.0' });
    });

    it('should leave the other tenants active after a signed all-tenants refresh that omits them', async () => {
      // Given: a tenant its instance stopped refreshing hours ago, which a token call would unregister
      const platformId = uuidv4();
      const signerTenantId = uuidv4();
      const omittedTenantId = uuidv4();
      const { key } = await registerKeyedOpenaevTenant(
        platformId,
        signerTenantId
      );
      await registerOpenaevTenant(platformId, omittedTenantId);
      await ageLastConnectivityCheck(platformId, omittedTenantId, 4);

      // When
      await refreshSignedInstance(key, platformId, [
        { tenantId: signerTenantId },
      ]);

      // Then
      expect(
        await loadTenantConfiguration(platformId, omittedTenantId)
      ).toMatchObject({ status: PlatformConfigurationStatus.Active });
    });

    // The Hub deactivates a registration it stopped hearing from, and keeps its key: the only credential it can come
    // back with.
    const deactivateTenant = async (platformId: string, tenantId: string) => {
      const config = await loadTenantConfiguration(platformId, tenantId);
      await PlatformConfigurationDomain.deactivateConfiguration(
        config!.service_instance_id,
        { explicit: false }
      );
    };

    it('should answer inactive to a signed refresh of a tenant the Hub deactivated, and record nothing it sends', async () => {
      // Given
      const platformId = uuidv4();
      const tenantId = uuidv4();
      const { key } = await registerKeyedOpenaevTenant(platformId, tenantId);
      await deactivateTenant(platformId, tenantId);

      // When
      const result = await refreshSignedTenant(key, platformId, tenantId);

      // Then
      expect(result).toEqual({
        status: PlatformRegistrationConnectivityStatus.Inactive,
        commercialModel: CommercialModel.Other,
        organizationName: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
      });
      expect(await loadTenantConfiguration(platformId, tenantId)).toMatchObject(
        {
          status: PlatformConfigurationStatus.Inactive,
          platform_version: '2.4.0',
          platform_url: `http://example.com/${tenantId}`,
        }
      );
    });

    it('should answer inactive for the signing tenant of a signed all-tenants refresh the Hub deactivated', async () => {
      // Given
      const platformId = uuidv4();
      const signerTenantId = uuidv4();
      const tokenTenantId = uuidv4();
      const { key } = await registerKeyedOpenaevTenant(
        platformId,
        signerTenantId
      );
      const token = await registerOpenaevTenant(platformId, tokenTenantId);
      await deactivateTenant(platformId, signerTenantId);

      // When
      const result = await refreshSignedInstance(key, platformId, [
        { tenantId: signerTenantId },
        { tenantId: tokenTenantId, token },
      ]);

      // Then
      expect(result.statuses).toEqual([
        expect.objectContaining({
          tenantId: signerTenantId,
          status: PlatformRegistrationConnectivityStatus.Inactive,
        }),
        expect.objectContaining({
          tenantId: tokenTenantId,
          status: PlatformRegistrationConnectivityStatus.Active,
        }),
      ]);
    });

    it('should refuse an all-tenants refresh that sends the token a tenant traded for its key, so it knows to sign', async () => {
      // Given
      const platformId = uuidv4();
      const keyedTenantId = uuidv4();
      const tokenTenantId = uuidv4();
      const { token: tradedToken } = await registerKeyedOpenaevTenant(
        platformId,
        keyedTenantId
      );
      const token = await registerOpenaevTenant(platformId, tokenTenantId);

      // When
      const call = refreshAllTenants(platformId, [
        { tenantId: keyedTenantId, token: tradedToken },
        { tenantId: tokenTenantId, token },
      ]);

      // Then
      await expect(call).rejects.toThrow(
        UnauthenticatedErrorCode.PlatformTokenRefused
      );
    });

    it('should refresh by its token a registration without a subscribed organization, as before', async () => {
      // Given
      const platformId = uuidv4();
      const tenantId = uuidv4();
      const token = await registerOpenaevTenant(platformId, tenantId);
      vi.spyOn(
        OrganizationDomain,
        'loadOrganizationSubscribedToServiceInstance'
      ).mockResolvedValue(undefined);

      // When
      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusSingleTenant(
          {
            platformId,
            token,
            platformVersion: '2.5.0',
            url: `http://example.com/${tenantId}`,
            tenantId,
            tenantName: `Tenant ${tenantId}`,
            platformIdentifier: PlatformIdentifier.Openaev,
          }
        );

      // Then
      expect(result.status).toBe(PlatformRegistrationConnectivityStatus.Active);
    });

    it('should answer not found, not a refused token, for the unknown token of a tenant still on its token beside an enrolled one', async () => {
      // Given
      const platformId = uuidv4();
      const keyedTenantId = uuidv4();
      const tokenTenantId = uuidv4();
      await registerKeyedOpenaevTenant(platformId, keyedTenantId);
      await registerOpenaevTenant(platformId, tokenTenantId);

      // When
      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusSingleTenant(
          {
            platformId,
            token: uuidv4(),
            platformVersion: '2.5.0',
            url: 'http://example.com',
            tenantId: tokenTenantId,
            tenantName: 'Tenant',
            platformIdentifier: PlatformIdentifier.Openaev,
          }
        );

      // Then
      expect(result.status).toBe(
        PlatformRegistrationConnectivityStatus.NotFound
      );
    });

    it('should refuse a signed all-tenants refresh that does not list the signing tenant', async () => {
      // Given
      const platformId = uuidv4();
      const signerTenantId = uuidv4();
      const otherTenantId = uuidv4();
      const { key } = await registerKeyedOpenaevTenant(
        platformId,
        signerTenantId
      );
      await registerOpenaevTenant(platformId, otherTenantId);

      // When
      const call = authenticate(await key.sign(), {
        platformId,
        platformVersion: '2.5.0',
        tenantIds: [otherTenantId],
      });

      // Then
      await expect(call).rejects.toThrow(
        UnauthenticatedErrorCode.PlatformAssertionInvalid
      );
    });

    it('should refuse an invalid version before it consumes the assertion', async () => {
      // Given
      const platformId = uuidv4();
      const tenantId = uuidv4();
      const { key } = await registerKeyedOpenaevTenant(platformId, tenantId);
      const assertion = await key.sign();

      // When
      const call = authenticate(assertion, {
        platformId,
        platformVersion: 'not-a-version',
        tenantIds: [tenantId],
      });

      // Then
      await expect(call).rejects.toThrow(ErrorCode.InvalidPlatformVersion);
      const result = await refreshSignedTenant(
        key,
        platformId,
        tenantId,
        assertion
      );
      expect(result.status).toBe(PlatformRegistrationConnectivityStatus.Active);
    });

    it('should answer an unsigned refresh without a token as for an unknown platform', async () => {
      // Given
      const platformId = uuidv4();
      const tenantId = uuidv4();
      await registerOpenaevTenant(platformId, tenantId);

      // When
      const result =
        await RegistrationConnectivityApp.refreshPlatformRegistrationConnectivityStatusSingleTenant(
          {
            platformId,
            platformVersion: '2.5.0',
            url: 'http://example.com',
            tenantId,
            tenantName: 'Tenant',
            platformIdentifier: PlatformIdentifier.Openaev,
          },
          await RegistrationConnectivityApp.authenticateSignedRefresh(
            { headers: {} },
            { platformId, platformVersion: '2.5.0', tenantIds: [tenantId] }
          )
        );

      // Then
      expect(result.status).toBe(
        PlatformRegistrationConnectivityStatus.NotFound
      );
    });
  });
});
