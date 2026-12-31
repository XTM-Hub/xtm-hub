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
import portalConfig from '../../config';
import { esDbClient } from '../../thirdparty/elasticsearch/client';
import { PgBossProducer } from '../../thirdparty/pgboss/producer';
import { TELEMETRY_QUEUES } from '../../thirdparty/pgboss/telemetry.jobs';
import { logApp } from '../../utils/app-logger.util';
import { ErrorCode } from '../../utils/error/error.code';
import { UserServiceCapabilityHelper } from '../security-management/user-service-capability/user-service-capability.helper';
import { loadInstanceIdentity } from './telemetry-snapshot.domain';
import { resetHubIdentityCacheForTests, TelemetryApp } from './telemetry.app';
import {
  TelemetryEventService,
  TelemetryEventServiceType,
  TelemetryNewsFeedItemType,
  TelemetryOrganizationType,
  TelemetrySource,
  TelemetryTargetProduct,
} from './telemetry.const';
import {
  LoginEvent,
  SubscribeEvent,
  TelemetryEventType,
} from './telemetry.types';

import { toGlobalId } from 'graphql-relay/node/node.js';
import { TestHelper } from '../../../tests/helper/test.helper';
import {
  contextSimpleUserFiligran2,
  // eslint-disable-next-line no-restricted-imports
  requestContextAdminUser,
  SERVICES,
  TEST_ORGANIZATIONS,
} from '../../../tests/tests.const';
import {
  DocumentStatus,
  NewsFeedItemType,
  NewsFeedRedirectInput,
  NewsFeedUtmContent,
  OneClickDeployInput,
  PlatformConfigurationStatus,
  PlatformIdentifier,
  ServiceDefinitionIdentifier,
  ServiceRestriction,
} from '../../__generated__/resolvers-types';
import { requestContext } from '../../context/request.context';
import type { DocumentId } from '../../model/kanel/public/Document';
import type { OrganizationId } from '../../model/kanel/public/Organization';
import type { ServiceDefinitionId } from '../../model/kanel/public/ServiceDefinition';
import type { ServiceInstanceId } from '../../model/kanel/public/ServiceInstance';
import { DocumentUploadsHelper } from '../document/document.uploads.helper';
import { OrganizationDomain } from '../organization-management/organization/organization.domain';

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

// The event pipeline stamps the durable hub instance identity on every
// event; pin it so assertions do not depend on the test database contents.
vi.mock('./telemetry-snapshot.domain', async (importOriginal) => {
  const mod =
    await importOriginal<typeof import('./telemetry-snapshot.domain')>();
  return {
    ...mod,
    loadInstanceIdentity: vi.fn().mockResolvedValue({
      instanceId: 'test-hub-instance-id',
      instanceCreation: '2026-01-01T00:00:00.000Z',
    }),
  };
});

// Mock the ES Client
vi.mock('@elastic/elasticsearch', () => ({
  Client: vi.fn(),
}));

const mockWriteResponse = {
  _id: 'mock-id',
  _index: 'mock-index',
  _version: 1,
  result: 'created' as never,
  _shards: { total: 1, successful: 1, failed: 0 },
  _seq_no: 0,
  _primary_term: 1,
};

describe('telemetryApp', () => {
  const minioFileMock = {
    minioName: 'minioFile',
    mimeType: 'mimeType',
    fileName: 'csvfilename',
  };

  beforeEach(async () => {
    vi.spyOn(DocumentUploadsHelper, 'processUploads').mockResolvedValue([
      minioFileMock,
    ]);
    await TestHelper.document.delete({});
  });

  describe('sendOneClickDeployEvent', () => {
    const FILIGRAN_USER_ID = TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID;
    const registeredServiceInstanceIds: ServiceInstanceId[] = [];

    const registerPlatform = async ({
      organizationId = TEST_ORGANIZATIONS.FILIGRAN.ID,
      platformId = '916121bf-d246-4a43-8522-24be19537b91',
      tenantId = null,
      platformVersion = '1.0.0',
      serviceDefinitionId = SERVICES.DEFINITIONS.OPENCTI_REGISTRATION.ID,
      status = PlatformConfigurationStatus.Active,
    }: {
      organizationId?: OrganizationId;
      platformId?: string;
      tenantId?: string | null;
      platformVersion?: string | null;
      serviceDefinitionId?: ServiceDefinitionId;
      status?: PlatformConfigurationStatus;
    } = {}) => {
      const serviceInstance = await TestHelper.serviceInstance.create({
        name: 'Platform',
        public: false,
        service_definition_id: serviceDefinitionId,
      });
      registeredServiceInstanceIds.push(serviceInstance.id);
      await TestHelper.subscription.create({
        organization_id: organizationId,
        service_instance_id: serviceInstance.id,
      });
      await TestHelper.platformConfiguration.create({
        service_instance_id: serviceInstance.id,
        platform_id: platformId,
        platform_version: platformVersion,
        tenant_id: tenantId,
        status,
      });
      return serviceInstance.id;
    };

    const oneClickInput = (
      platformServiceInstanceId: ServiceInstanceId,
      resourceId: DocumentId,
      overrides: Partial<OneClickDeployInput> = {}
    ): OneClickDeployInput => ({
      platform_identifier: PlatformIdentifier.Opencti,
      service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
      resource_id: resourceId,
      resource_title: 'CsvFeed Title',
      platform_service_instance_id: toGlobalId(
        'RegisteredPlatform',
        platformServiceInstanceId
      ),
      ...overrides,
    });

    afterEach(async () => {
      await TestHelper.oneClickDeployment.deleteAll();
      for (const serviceInstanceId of registeredServiceInstanceIds.splice(0)) {
        await TestHelper.platformConfiguration.delete({
          service_instance_id: serviceInstanceId,
        });
        await TestHelper.subscription.delete({
          service_instance_id: serviceInstanceId,
        });
        await TestHelper.serviceInstance.delete({ id: serviceInstanceId });
      }
    });

    it('should send a OneClickDeployEvent with version and with tenant_id', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(Date.UTC(2025, 1, 3, 13, 12, 15)));
      const platform_id = '916121bf-d246-4a43-8522-24be19537b91';
      const platformServiceInstanceId = await registerPlatform({
        platformId: platform_id,
        tenantId: 'c4a88438-abf8-4a76-8594-6df800434865',
      });
      const document = await TestHelper.document.createWholeDocument({});
      const documentId = document.id;
      const telemetrySpy = vi
        .spyOn(TelemetryApp, 'sendTelemetryEvent')
        .mockResolvedValue();

      await TelemetryApp.sendOneClickDeployEvent({
        userId: FILIGRAN_USER_ID,
        input: oneClickInput(platformServiceInstanceId, documentId),
      });

      expect(telemetrySpy).toHaveBeenCalledExactlyOnceWith({
        '@timestamp': '2025-02-03T13:12:15.000Z',
        event_type: TelemetryEventType.ONE_CLICK_DEPLOY,
        organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        organization_name: 'Filigran',
        organization_type: TelemetryOrganizationType.PROFESSIONAL,
        source: TelemetrySource.XTMHUB,
        user_id: FILIGRAN_USER_ID,
        service: TelemetryEventService.INTEGRATIONS_LIBRARY,
        service_type: TelemetryEventServiceType.CSV_FEEDS,
        resource_id: documentId,
        resource_title: 'myCsvFeed',
        platform_id: platform_id,
        platform_version: '1.0.0',
        target_product: TelemetryTargetProduct.OPEN_CTI,
        tenant_id: 'c4a88438-abf8-4a76-8594-6df800434865',
      });

      const [deployment] = await TestHelper.oneClickDeployment.loadAll({
        resource_id: documentId,
      });
      expect(deployment).toMatchObject({
        platform_id,
        tenant_id: 'c4a88438-abf8-4a76-8594-6df800434865',
        user_id: FILIGRAN_USER_ID,
      });
    });

    it('should send a OneClickDeployEvent without version and without tenant_id', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(Date.UTC(2025, 1, 3, 13, 12, 15)));
      const platformId = '916121bf-d246-4a43-8522-24be19537b91';
      const platformServiceInstanceId = await registerPlatform({
        platformId,
        platformVersion: null,
      });
      const document = await TestHelper.document.createWholeDocument({});
      const telemetrySpy = vi
        .spyOn(TelemetryApp, 'sendTelemetryEvent')
        .mockResolvedValue();

      await TelemetryApp.sendOneClickDeployEvent({
        userId: FILIGRAN_USER_ID,
        input: oneClickInput(platformServiceInstanceId, document.id),
      });

      expect(telemetrySpy).toHaveBeenCalledExactlyOnceWith({
        '@timestamp': '2025-02-03T13:12:15.000Z',
        event_type: TelemetryEventType.ONE_CLICK_DEPLOY,
        organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        organization_name: 'Filigran',
        organization_type: TelemetryOrganizationType.PROFESSIONAL,
        source: TelemetrySource.XTMHUB,
        user_id: FILIGRAN_USER_ID,
        service: TelemetryEventService.INTEGRATIONS_LIBRARY,
        service_type: TelemetryEventServiceType.CSV_FEEDS,
        resource_id: document.id,
        resource_title: 'myCsvFeed',
        platform_id: platformId,
        platform_version: undefined,
        tenant_id: undefined,
        target_product: TelemetryTargetProduct.OPEN_CTI,
      });
    });

    it('should use the name of the document as title, not the one of the input', async () => {
      const platformServiceInstanceId = await registerPlatform();
      const document = await TestHelper.document.createWholeDocument({
        name: 'Real Document Name',
      });
      const telemetrySpy = vi
        .spyOn(TelemetryApp, 'sendTelemetryEvent')
        .mockResolvedValue();

      await TelemetryApp.sendOneClickDeployEvent({
        userId: FILIGRAN_USER_ID,
        input: oneClickInput(platformServiceInstanceId, document.id, {
          resource_title: 'Forged Title',
        }),
      });

      expect(telemetrySpy.mock.calls[0]![0]).toMatchObject({
        resource_id: document.id,
        resource_title: 'Real Document Name',
      });
      const [deployment] = await TestHelper.oneClickDeployment.loadAll({
        resource_id: document.id,
      });
      expect(deployment).toMatchObject({ resource_id: document.id });
    });

    it('should send a OneClickDeployEvent connectors with version', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(Date.UTC(2025, 1, 3, 13, 12, 15)));
      const platform_id = '916121bf-d246-4a43-8522-24be19537b91';
      const platformServiceInstanceId = await registerPlatform({
        platformId: platform_id,
      });
      const document = await TestHelper.document.createWholeDocument({});
      const telemetrySpy = vi
        .spyOn(TelemetryApp, 'sendTelemetryEvent')
        .mockResolvedValue();

      await TelemetryApp.sendOneClickDeployEvent({
        userId: FILIGRAN_USER_ID,
        input: oneClickInput(platformServiceInstanceId, document.id, {
          resource_title: 'Connector Title',
        }),
      });

      expect(telemetrySpy).toHaveBeenCalledExactlyOnceWith({
        '@timestamp': '2025-02-03T13:12:15.000Z',
        event_type: TelemetryEventType.ONE_CLICK_DEPLOY,
        organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        organization_name: 'Filigran',
        organization_type: TelemetryOrganizationType.PROFESSIONAL,
        source: TelemetrySource.XTMHUB,
        user_id: FILIGRAN_USER_ID,
        service: TelemetryEventService.INTEGRATIONS_LIBRARY,
        service_type: TelemetryEventServiceType.CSV_FEEDS,
        resource_id: document.id,
        resource_title: 'myCsvFeed',
        platform_id: platform_id,
        platform_version: '1.0.0',
        target_product: TelemetryTargetProduct.OPEN_CTI,
      });
    });

    describe('when the platform cannot be used', () => {
      const expectRefused = async (
        input: OneClickDeployInput,
        telemetrySpy: MockInstance
      ) => {
        await expect(
          TelemetryApp.sendOneClickDeployEvent({
            userId: FILIGRAN_USER_ID,
            input,
          })
        ).rejects.toThrow(ErrorCode.PlatformConfigurationNotFound);
        expect(telemetrySpy).not.toHaveBeenCalled();
        expect(
          await TestHelper.oneClickDeployment.loadAll({
            resource_id: input.resource_id,
          })
        ).toEqual([]);
      };

      it('should refuse a platform identifier that contradicts the registration and record nothing', async () => {
        const platformServiceInstanceId = await registerPlatform();
        const document = await TestHelper.document.createWholeDocument({});
        const telemetrySpy = vi
          .spyOn(TelemetryApp, 'sendTelemetryEvent')
          .mockResolvedValue();

        await expectRefused(
          oneClickInput(platformServiceInstanceId, document.id, {
            platform_identifier: PlatformIdentifier.Openaev,
          }),
          telemetrySpy
        );
      });

      it('should refuse an inactive registration and record nothing', async () => {
        const platformServiceInstanceId = await registerPlatform({
          status: PlatformConfigurationStatus.Inactive,
        });
        const document = await TestHelper.document.createWholeDocument({});
        const telemetrySpy = vi
          .spyOn(TelemetryApp, 'sendTelemetryEvent')
          .mockResolvedValue();

        await expectRefused(
          oneClickInput(platformServiceInstanceId, document.id),
          telemetrySpy
        );
      });
    });

    describe('when the resource cannot be used', () => {
      const expectResourceRefused = async (
        resourceId: DocumentId,
        platformServiceInstanceId: ServiceInstanceId
      ) => {
        const telemetrySpy = vi
          .spyOn(TelemetryApp, 'sendTelemetryEvent')
          .mockResolvedValue();

        await expect(
          TelemetryApp.sendOneClickDeployEvent({
            userId: FILIGRAN_USER_ID,
            input: oneClickInput(platformServiceInstanceId, resourceId),
          })
        ).rejects.toThrow(ErrorCode.DocumentNotFound);
        expect(telemetrySpy).not.toHaveBeenCalled();
        expect(
          await TestHelper.oneClickDeployment.loadAll({
            resource_id: resourceId,
          })
        ).toEqual([]);
      };

      it('should refuse a resource of another service instance and record nothing', async () => {
        const platformServiceInstanceId = await registerPlatform();
        const document = await TestHelper.document.create({
          service_instance_id: SERVICES.INSTANCES.CUSTOM_VIEWS.ID,
        });

        await expectResourceRefused(document.id, platformServiceInstanceId);
      });

      it('should refuse an unknown resource and record nothing', async () => {
        const platformServiceInstanceId = await registerPlatform();

        await expectResourceRefused(
          uuidv4() as DocumentId,
          platformServiceInstanceId
        );
      });
    });

    describe('when the user is a platform admin', () => {
      it('should accept a platform of another organization to a platform admin', async () => {
        requestContext.set(requestContextAdminUser);
        const platformServiceInstanceId = await registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        });
        const document = await TestHelper.document.createWholeDocument({});
        const telemetrySpy = vi
          .spyOn(TelemetryApp, 'sendTelemetryEvent')
          .mockResolvedValue();

        await TelemetryApp.sendOneClickDeployEvent({
          userId: FILIGRAN_USER_ID,
          input: oneClickInput(platformServiceInstanceId, document.id),
        });

        expect(telemetrySpy).toHaveBeenCalledOnce();
        const [deployment] = await TestHelper.oneClickDeployment.loadAll({
          resource_id: document.id,
        });
        expect(deployment).toMatchObject({ resource_id: document.id });
      });
    });

    describe.each([
      ['draft', DocumentStatus.Draft],
      ['in validation', DocumentStatus.InValidation],
    ])('when the document is %s', (_, status) => {
      // Created as a draft, then moved in the database: the in validation creation notifies through pg-boss
      const createUnpublishedDocument = async (status: DocumentStatus) => {
        const document = await TestHelper.document.createWholeDocument({
          status: DocumentStatus.Draft,
        });
        await TestHelper.document.update({ id: document.id }, { status });
        return document;
      };

      it('should refuse it to a user who cannot upload on the service and record nothing', async () => {
        const platformServiceInstanceId = await registerPlatform();
        const document = await createUnpublishedDocument(status);
        const telemetrySpy = vi
          .spyOn(TelemetryApp, 'sendTelemetryEvent')
          .mockResolvedValue();

        await expect(
          TelemetryApp.sendOneClickDeployEvent({
            userId: FILIGRAN_USER_ID,
            input: oneClickInput(platformServiceInstanceId, document.id),
          })
        ).rejects.toThrow(ErrorCode.DocumentNotFound);
        expect(telemetrySpy).not.toHaveBeenCalled();
        expect(
          await TestHelper.oneClickDeployment.loadAll({
            resource_id: document.id,
          })
        ).toEqual([]);
      });

      it('should accept it for a user who can upload on the service', async () => {
        vi.spyOn(
          UserServiceCapabilityHelper,
          'loadCapabilities'
        ).mockResolvedValue([ServiceRestriction.Upload]);
        const platformServiceInstanceId = await registerPlatform();
        const document = await createUnpublishedDocument(status);
        const telemetrySpy = vi
          .spyOn(TelemetryApp, 'sendTelemetryEvent')
          .mockResolvedValue();

        await TelemetryApp.sendOneClickDeployEvent({
          userId: FILIGRAN_USER_ID,
          input: oneClickInput(platformServiceInstanceId, document.id),
        });

        expect(telemetrySpy).toHaveBeenCalledOnce();
      });

      it('should accept it for a platform admin', async () => {
        requestContext.set(requestContextAdminUser);
        const platformServiceInstanceId = await registerPlatform();
        const document = await createUnpublishedDocument(status);
        const telemetrySpy = vi
          .spyOn(TelemetryApp, 'sendTelemetryEvent')
          .mockResolvedValue();

        await TelemetryApp.sendOneClickDeployEvent({
          userId: FILIGRAN_USER_ID,
          input: oneClickInput(platformServiceInstanceId, document.id),
        });

        expect(telemetrySpy).toHaveBeenCalledOnce();
      });
    });

    describe('when the service of the resource is not subscribed by the organization', () => {
      const serviceInstanceIds: ServiceInstanceId[] = [];

      const createCatalogDocument = async (isPublic: boolean) => {
        const serviceInstance = await TestHelper.serviceInstance.create({
          name: `catalog-${uuidv4()}`,
          public: isPublic,
          service_definition_id: SERVICES.DEFINITIONS.OPENCTI_INTEGRATIONS.ID,
        });
        serviceInstanceIds.push(serviceInstance.id);
        const document = await TestHelper.document.create({
          service_instance_id: serviceInstance.id,
        });
        return { serviceInstance, document };
      };

      afterEach(async () => {
        for (const id of serviceInstanceIds.splice(0)) {
          await TestHelper.document.delete({ service_instance_id: id });
          await TestHelper.serviceInstance.delete({ id });
        }
      });

      it('should accept a resource of a public service', async () => {
        const platformServiceInstanceId = await registerPlatform();
        const { serviceInstance, document } = await createCatalogDocument(true);
        const telemetrySpy = vi
          .spyOn(TelemetryApp, 'sendTelemetryEvent')
          .mockResolvedValue();

        await TelemetryApp.sendOneClickDeployEvent({
          userId: FILIGRAN_USER_ID,
          input: oneClickInput(platformServiceInstanceId, document.id, {
            service_instance_id: serviceInstance.id,
          }),
        });

        expect(telemetrySpy).toHaveBeenCalledOnce();
        expect(telemetrySpy.mock.calls[0]![0]).toMatchObject({
          resource_id: document.id,
        });
        const [deployment] = await TestHelper.oneClickDeployment.loadAll({
          resource_id: document.id,
        });
        expect(deployment).toMatchObject({ resource_id: document.id });
      });

      it('should refuse a resource of a private service to a regular user and record nothing', async () => {
        const platformServiceInstanceId = await registerPlatform();
        const { serviceInstance, document } =
          await createCatalogDocument(false);
        const telemetrySpy = vi
          .spyOn(TelemetryApp, 'sendTelemetryEvent')
          .mockResolvedValue();

        await expect(
          TelemetryApp.sendOneClickDeployEvent({
            userId: FILIGRAN_USER_ID,
            input: oneClickInput(platformServiceInstanceId, document.id, {
              service_instance_id: serviceInstance.id,
            }),
          })
        ).rejects.toThrow(ErrorCode.DocumentNotFound);
        expect(telemetrySpy).not.toHaveBeenCalled();
        expect(
          await TestHelper.oneClickDeployment.loadAll({
            resource_id: document.id,
          })
        ).toEqual([]);
      });

      it('should refuse a resource of a private service to a platform admin like to a regular user and record nothing', async () => {
        requestContext.set(requestContextAdminUser);
        const platformServiceInstanceId = await registerPlatform();
        const { serviceInstance, document } =
          await createCatalogDocument(false);
        const telemetrySpy = vi
          .spyOn(TelemetryApp, 'sendTelemetryEvent')
          .mockResolvedValue();

        await expect(
          TelemetryApp.sendOneClickDeployEvent({
            userId: FILIGRAN_USER_ID,
            input: oneClickInput(platformServiceInstanceId, document.id, {
              service_instance_id: serviceInstance.id,
            }),
          })
        ).rejects.toThrow(ErrorCode.DocumentNotFound);
        expect(telemetrySpy).not.toHaveBeenCalled();
      });
    });
  });

  describe('sendTelemetryEvent', () => {
    let realConfigGet: typeof config.get;

    beforeAll(() => {
      realConfigGet = vi
        .mocked(config.get)
        .getMockImplementation() as typeof config.get;
    });
    let pgBossSendSpy: MockInstance;
    let indexSpy: MockInstance;
    let logSpy: MockInstance;

    const loginEvent: LoginEvent = {
      event_type: TelemetryEventType.LOGIN,
      organization_id: 'fakeOrgId',
      organization_name: 'fakeOrgName',
      organization_type: TelemetryOrganizationType.PROFESSIONAL,
      user_id: 'fakeUserId',
      '@timestamp': new Date().toISOString(),
      source: TelemetrySource.XTMHUB,
    };

    const subscribeEvent: SubscribeEvent = {
      event_type: TelemetryEventType.SUBSCRIBE,
      organization_id: 'fakeOrgId',
      organization_name: 'fakeOrgName',
      organization_type: TelemetryOrganizationType.PROFESSIONAL,
      user_id: 'fakeUserId',
      '@timestamp': new Date().toISOString(),
      source: TelemetrySource.XTMHUB,
      service: TelemetryEventService.INTEGRATIONS_LIBRARY,
    };

    // sendTelemetryEvent stamps the hub identity before enqueueing/indexing.
    const hubIdentity = {
      hub_instance_id: 'test-hub-instance-id',
      hub_environment: portalConfig.environment,
    };
    const enrichedLoginEvent = { ...loginEvent, ...hubIdentity };
    const enrichedSubscribeEvent = { ...subscribeEvent, ...hubIdentity };

    describe('when queue processing is disabled', () => {
      beforeEach(() => {
        indexSpy = vi
          .spyOn(esDbClient, 'index')
          .mockResolvedValue(mockWriteResponse);
        pgBossSendSpy = vi
          .spyOn(PgBossProducer, 'send')
          .mockResolvedValue('job-id');
        vi.mocked(config.get).mockImplementation((key: string) => {
          if (key === 'telemetry_use_queue_processing') return false;
          if (key === 'telemetry_queued_event_types') return [];
          return realConfigGet(key);
        });
      });

      it('should send directly to Elasticsearch', async () => {
        await TelemetryApp.sendTelemetryEvent(loginEvent);

        expect(indexSpy).toHaveBeenCalledExactlyOnceWith({
          index: 'telemetry',
          document: enrichedLoginEvent,
        });
        expect(pgBossSendSpy).not.toHaveBeenCalled();
      });

      it('should not throw if there is an error but log an error', async () => {
        indexSpy.mockRejectedValue(new Error('Connection failed'));
        const logErrorSpy = vi.spyOn(logApp, 'error');

        await TelemetryApp.sendTelemetryEvent(loginEvent);
        await Promise.resolve();
        expect(logErrorSpy).toHaveBeenCalledOnce();
        expect(pgBossSendSpy).not.toHaveBeenCalled();
      });
    });

    describe('when queue processing is enabled with empty event types list', () => {
      beforeEach(() => {
        indexSpy = vi
          .spyOn(esDbClient, 'index')
          .mockResolvedValue(mockWriteResponse);
        pgBossSendSpy = vi
          .spyOn(PgBossProducer, 'send')
          .mockResolvedValue('job-id');
        logSpy = vi.spyOn(logApp, 'error');
        vi.mocked(config.get).mockImplementation((key: string) => {
          if (key === 'telemetry_use_queue_processing') return true;
          if (key === 'telemetry_queued_event_types') return [];
          return realConfigGet(key);
        });
      });

      it('should enqueue all events via PgBossProducer', async () => {
        await TelemetryApp.sendTelemetryEvent(loginEvent);

        expect(pgBossSendSpy).toHaveBeenCalledExactlyOnceWith(
          TELEMETRY_QUEUES.EVENTS,
          { event: enrichedLoginEvent }
        );
        expect(indexSpy).not.toHaveBeenCalled();
      });

      it('should enqueue any event type when list is empty', async () => {
        await TelemetryApp.sendTelemetryEvent(subscribeEvent);

        expect(pgBossSendSpy).toHaveBeenCalledExactlyOnceWith(
          TELEMETRY_QUEUES.EVENTS,
          { event: enrichedSubscribeEvent }
        );
        expect(indexSpy).not.toHaveBeenCalled();
      });

      it('should log error when PgBossProducer.send fails', async () => {
        const sendError = new Error('PgBoss connection lost');
        pgBossSendSpy.mockRejectedValue(sendError);

        await TelemetryApp.sendTelemetryEvent(loginEvent);

        expect(logSpy).toHaveBeenCalledWith(
          'Failed to enqueue telemetry event',
          { event: enrichedLoginEvent, error: sendError }
        );
        expect(indexSpy).not.toHaveBeenCalled();
      });
    });

    describe('when queue processing is enabled with specific event types', () => {
      beforeEach(() => {
        indexSpy = vi
          .spyOn(esDbClient, 'index')
          .mockResolvedValue(mockWriteResponse);
        pgBossSendSpy = vi
          .spyOn(PgBossProducer, 'send')
          .mockResolvedValue('job-id');
        vi.mocked(config.get).mockImplementation((key: string) => {
          if (key === 'telemetry_use_queue_processing') return true;
          if (key === 'telemetry_queued_event_types')
            return [TelemetryEventType.LOGIN];
          return realConfigGet(key);
        });
      });

      it('should enqueue events whose type is in the list', async () => {
        await TelemetryApp.sendTelemetryEvent(loginEvent);

        expect(pgBossSendSpy).toHaveBeenCalledExactlyOnceWith(
          TELEMETRY_QUEUES.EVENTS,
          { event: enrichedLoginEvent }
        );
        expect(indexSpy).not.toHaveBeenCalled();
      });

      it('should send directly to ES for events not in the list', async () => {
        await TelemetryApp.sendTelemetryEvent(subscribeEvent);

        expect(indexSpy).toHaveBeenCalledExactlyOnceWith({
          index: 'telemetry',
          document: enrichedSubscribeEvent,
        });
        expect(pgBossSendSpy).not.toHaveBeenCalled();
      });
    });

    describe('hub identity stamping', () => {
      const identityLoadError = new Error('database is down');

      beforeEach(() => {
        resetHubIdentityCacheForTests();
        indexSpy = vi
          .spyOn(esDbClient, 'index')
          .mockResolvedValue(mockWriteResponse);
        pgBossSendSpy = vi
          .spyOn(PgBossProducer, 'send')
          .mockResolvedValue('job-id');
        vi.mocked(config.get).mockImplementation((key: string) => {
          if (key === 'telemetry_use_queue_processing') return false;
          if (key === 'telemetry_queued_event_types') return [];
          return realConfigGet(key);
        });
      });

      afterEach(() => {
        vi.mocked(loadInstanceIdentity).mockResolvedValue({
          instanceId: 'test-hub-instance-id',
          instanceCreation: '2026-01-01T00:00:00.000Z',
        });
        resetHubIdentityCacheForTests();
      });

      it('should load the identity once and reuse it for subsequent events', async () => {
        await TelemetryApp.sendTelemetryEvent(loginEvent);
        await TelemetryApp.sendTelemetryEvent(subscribeEvent);

        expect(loadInstanceIdentity).toHaveBeenCalledOnce();
        expect(indexSpy).toHaveBeenNthCalledWith(1, {
          index: 'telemetry',
          document: enrichedLoginEvent,
        });
        expect(indexSpy).toHaveBeenNthCalledWith(2, {
          index: 'telemetry',
          document: enrichedSubscribeEvent,
        });
      });

      it('should stamp unknown on load failure and not retry within the backoff window', async () => {
        vi.mocked(loadInstanceIdentity).mockRejectedValue(identityLoadError);
        const logErrorSpy = vi.spyOn(logApp, 'error');

        await TelemetryApp.sendTelemetryEvent(loginEvent);
        await TelemetryApp.sendTelemetryEvent(loginEvent);

        expect(loadInstanceIdentity).toHaveBeenCalledOnce();
        expect(logErrorSpy).toHaveBeenCalledExactlyOnceWith(
          'Failed to load hub instance identity for telemetry',
          { error: identityLoadError }
        );
        expect(indexSpy).toHaveBeenCalledTimes(2);
        expect(indexSpy).toHaveBeenLastCalledWith({
          index: 'telemetry',
          document: {
            ...loginEvent,
            hub_instance_id: 'unknown',
            hub_environment: portalConfig.environment,
          },
        });
      });

      it('should retry the identity load after the backoff window', async () => {
        vi.useFakeTimers();
        vi.mocked(loadInstanceIdentity).mockRejectedValueOnce(
          identityLoadError
        );

        await TelemetryApp.sendTelemetryEvent(loginEvent);
        expect(indexSpy).toHaveBeenLastCalledWith({
          index: 'telemetry',
          document: {
            ...loginEvent,
            hub_instance_id: 'unknown',
            hub_environment: portalConfig.environment,
          },
        });

        vi.advanceTimersByTime(61_000);
        await TelemetryApp.sendTelemetryEvent(loginEvent);

        expect(loadInstanceIdentity).toHaveBeenCalledTimes(2);
        expect(indexSpy).toHaveBeenLastCalledWith({
          index: 'telemetry',
          document: enrichedLoginEvent,
        });
      });
    });
  });

  describe('news feed redirect events', () => {
    const NEWS_FEED_ITEM_ID = '4f1c0d52-8b6e-4c43-9f0e-6d2a1b7c3e55';
    const PLATFORM_ID = '9b0c7a3e-1111-4a9e-8d6f-0d4f5a7c9e10';
    const RESOURCE_ID = '3e7f1a9c-2b4d-4c8e-a6f1-7d9b2e5c1a08';
    const LOGGED_IN_USER = contextSimpleUserFiligran2.user;
    const LOGGED_IN_IDENTITY = {
      user_id: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.ID,
      organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
      organization_name: TEST_ORGANIZATIONS.FILIGRAN.NAME,
      organization_type: TelemetryOrganizationType.PROFESSIONAL,
    };
    const ANONYMOUS_IDENTITY = {
      user_id: undefined,
      organization_id: undefined,
      organization_name: undefined,
      organization_type: TelemetryOrganizationType.PUBLIC,
    };

    let sendTelemetryEventSpy: MockInstance;

    beforeEach(() => {
      sendTelemetryEventSpy = vi
        .spyOn(TelemetryApp, 'sendTelemetryEvent')
        .mockResolvedValue(undefined);
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    describe('sendExternalNewsFeedRedirectEvent', () => {
      const externalRedirect = {
        newsFeedItemId: NEWS_FEED_ITEM_ID,
        newsFeedItemType: NewsFeedItemType.BlogPost,
        platformIdentifier: PlatformIdentifier.Opencti,
        destinationHost: 'filigran.io',
        platformId: PLATFORM_ID,
      };

      it('should send the event with the user and the organization when a user is logged in', async () => {
        // When
        await TelemetryApp.sendExternalNewsFeedRedirectEvent({
          user: LOGGED_IN_USER,
          ...externalRedirect,
        });

        // Then
        expect(sendTelemetryEventSpy).toHaveBeenCalledOnce();
        expect(sendTelemetryEventSpy.mock.calls[0]![0]).toMatchObject({
          event_type: TelemetryEventType.NEWS_FEED_REDIRECT,
          news_feed_item_id: NEWS_FEED_ITEM_ID,
          news_feed_item_type: TelemetryNewsFeedItemType.BLOG_POST,
          destination_host: 'filigran.io',
          platform_id: PLATFORM_ID,
          target_product: TelemetryTargetProduct.OPEN_CTI,
          ...LOGGED_IN_IDENTITY,
        });
      });

      it.each([
        [PlatformIdentifier.Opencti, TelemetryTargetProduct.OPEN_CTI],
        [PlatformIdentifier.Openaev, TelemetryTargetProduct.OPEN_AEV],
      ])(
        'should tell the product of the item apart in the event when the item belongs to %s',
        async (platformIdentifier, expectedTargetProduct) => {
          // When
          await TelemetryApp.sendExternalNewsFeedRedirectEvent({
            user: undefined,
            ...externalRedirect,
            platformIdentifier,
          });

          // Then
          expect(sendTelemetryEventSpy.mock.calls[0]![0]).toMatchObject({
            event_type: TelemetryEventType.NEWS_FEED_REDIRECT,
            news_feed_item_type: TelemetryNewsFeedItemType.BLOG_POST,
            target_product: expectedTargetProduct,
          });
        }
      );

      it('should send an anonymous event when nobody is logged in', async () => {
        // When
        await TelemetryApp.sendExternalNewsFeedRedirectEvent({
          user: undefined,
          ...externalRedirect,
        });

        // Then
        expect(sendTelemetryEventSpy).toHaveBeenCalledOnce();
        expect(sendTelemetryEventSpy.mock.calls[0]![0]).toMatchObject({
          event_type: TelemetryEventType.NEWS_FEED_REDIRECT,
          news_feed_item_id: NEWS_FEED_ITEM_ID,
          ...ANONYMOUS_IDENTITY,
        });
      });

      it.each([
        ['not a uuid', 'not-a-uuid'],
        ['empty', ''],
        ['a script', '<script>alert(1)</script>'],
        ['repeated', [PLATFORM_ID, PLATFORM_ID]],
        ['missing', undefined],
      ])(
        'should not set the platform_id of the event when it is %s',
        async (_description, platformId) => {
          // When
          await TelemetryApp.sendExternalNewsFeedRedirectEvent({
            user: undefined,
            ...externalRedirect,
            platformId,
          });

          // Then
          expect(sendTelemetryEventSpy.mock.calls[0]![0]).toMatchObject({
            news_feed_item_id: NEWS_FEED_ITEM_ID,
            platform_id: undefined,
          });
        }
      );

      it('should keep the user but no organization when the organization cannot be loaded', async () => {
        // Given
        vi.spyOn(logApp, 'error').mockImplementation(() => undefined);
        vi.spyOn(OrganizationDomain, 'loadOrganizationBy').mockRejectedValue(
          new Error('database down')
        );

        // When
        await TelemetryApp.sendExternalNewsFeedRedirectEvent({
          user: LOGGED_IN_USER,
          ...externalRedirect,
        });

        // Then
        expect(sendTelemetryEventSpy.mock.calls[0]![0]).toMatchObject({
          user_id: LOGGED_IN_IDENTITY.user_id,
          organization_id: undefined,
          organization_type: TelemetryOrganizationType.PUBLIC,
        });
      });
    });

    describe('sendResourceNewsFeedRedirectEvent', () => {
      let publicServiceInstanceId: ServiceInstanceId;
      let privateServiceInstanceId: ServiceInstanceId;
      let resourceId: DocumentId;
      let resourceRedirect: NewsFeedRedirectInput;

      beforeEach(async () => {
        // The service of the item is public: no subscription needed to reach its documents
        const publicServiceInstance = await TestHelper.serviceInstance.create({
          public: true,
          service_definition_id: SERVICES.DEFINITIONS.OPENCTI_INTEGRATIONS.ID,
        });
        const privateServiceInstance = await TestHelper.serviceInstance.create({
          public: false,
        });
        publicServiceInstanceId = publicServiceInstance.id;
        privateServiceInstanceId = privateServiceInstance.id;
        const document = await TestHelper.document.create({
          service_instance_id: publicServiceInstanceId,
        });
        resourceId = document.id;
        resourceRedirect = {
          service_identifier:
            ServiceDefinitionIdentifier.OpenctiCustomDashboards,
          resource_id: resourceId,
          platform_id: PLATFORM_ID,
          platform_identifier: PlatformIdentifier.Opencti,
          utm_content: NewsFeedUtmContent.CustomDashboard,
        };
      });

      afterEach(async () => {
        await TestHelper.document.delete({
          service_instance_id: publicServiceInstanceId,
        });
        await TestHelper.document.delete({
          service_instance_id: privateServiceInstanceId,
        });
        await TestHelper.serviceInstance.delete({
          id: publicServiceInstanceId,
        });
        await TestHelper.serviceInstance.delete({
          id: privateServiceInstanceId,
        });
      });

      it('should drop an unknown resource without error and send no event', async () => {
        await expect(
          TelemetryApp.sendResourceNewsFeedRedirectEvent({
            user: LOGGED_IN_USER,
            input: {
              ...resourceRedirect,
              resource_id: RESOURCE_ID as DocumentId,
            },
          })
        ).resolves.toBeUndefined();
        expect(sendTelemetryEventSpy).not.toHaveBeenCalled();
      });

      it('should drop a resource of a service the organization cannot reach without error and send no event', async () => {
        const hidden = await TestHelper.document.create({
          service_instance_id: privateServiceInstanceId,
        });

        await expect(
          TelemetryApp.sendResourceNewsFeedRedirectEvent({
            user: LOGGED_IN_USER,
            input: { ...resourceRedirect, resource_id: hidden.id },
          })
        ).resolves.toBeUndefined();
        expect(sendTelemetryEventSpy).not.toHaveBeenCalled();
      });

      it('should drop a resource of a service the organization cannot reach for a platform admin like for a regular user', async () => {
        requestContext.set(requestContextAdminUser);
        const hidden = await TestHelper.document.create({
          service_instance_id: privateServiceInstanceId,
        });

        await expect(
          TelemetryApp.sendResourceNewsFeedRedirectEvent({
            user: LOGGED_IN_USER,
            input: { ...resourceRedirect, resource_id: hidden.id },
          })
        ).resolves.toBeUndefined();
        expect(sendTelemetryEventSpy).not.toHaveBeenCalled();
      });

      it('should send the event for an accessible draft document, as the event is analytics only', async () => {
        const draft = await TestHelper.document.create({
          service_instance_id: publicServiceInstanceId,
          status: DocumentStatus.Draft,
        });

        await TelemetryApp.sendResourceNewsFeedRedirectEvent({
          user: LOGGED_IN_USER,
          input: { ...resourceRedirect, resource_id: draft.id },
        });

        expect(sendTelemetryEventSpy).toHaveBeenCalledOnce();
        expect(sendTelemetryEventSpy.mock.calls[0]![0]).toMatchObject({
          resource_id: draft.id,
        });
      });

      it('should send the event with the resource, the user and the organization', async () => {
        // When
        await TelemetryApp.sendResourceNewsFeedRedirectEvent({
          user: LOGGED_IN_USER,
          input: resourceRedirect,
        });

        // Then
        expect(sendTelemetryEventSpy).toHaveBeenCalledOnce();
        expect(sendTelemetryEventSpy.mock.calls[0]![0]).toMatchObject({
          event_type: TelemetryEventType.NEWS_FEED_REDIRECT,
          service: TelemetryEventService.CUSTOM_DASHBOARDS_LIBRARY,
          resource_id: resourceId,
          platform_id: PLATFORM_ID,
          target_product: TelemetryTargetProduct.OPEN_CTI,
          utm_content: 'custom_dashboard',
          ...LOGGED_IN_IDENTITY,
        });
        expect(sendTelemetryEventSpy.mock.calls[0]![0]).not.toHaveProperty(
          'news_feed_item_id'
        );
      });

      it('should leave the optional fields unset when they are not given', async () => {
        // When
        await TelemetryApp.sendResourceNewsFeedRedirectEvent({
          user: LOGGED_IN_USER,
          input: {
            service_identifier: ServiceDefinitionIdentifier.OpenctiPlaybooks,
          },
        });

        // Then
        const event = sendTelemetryEventSpy.mock.calls[0]![0];
        expect(event).toMatchObject({
          service: TelemetryEventService.OPENCTI_PLAYBOOKS_LIBRARY,
          resource_id: undefined,
          platform_id: undefined,
          utm_content: undefined,
        });
        // target_product is omitted, not defaulted, when the link carries no product
        expect(event).not.toHaveProperty('target_product');
      });

      it('should not set the platform_id of the event when it is not a valid platform id', async () => {
        // When
        await TelemetryApp.sendResourceNewsFeedRedirectEvent({
          user: LOGGED_IN_USER,
          input: { ...resourceRedirect, platform_id: 'not-a-uuid' },
        });

        // Then
        expect(sendTelemetryEventSpy.mock.calls[0]![0]).toMatchObject({
          resource_id: resourceId,
          platform_id: undefined,
        });
      });

      it('should ignore a service that has no telemetry mapping, without throwing nor logging an error', async () => {
        // Given
        const logErrorSpy = vi.spyOn(logApp, 'error');

        // When
        await TelemetryApp.sendResourceNewsFeedRedirectEvent({
          user: LOGGED_IN_USER,
          input: {
            ...resourceRedirect,
            service_identifier: ServiceDefinitionIdentifier.OpenctiRegistration,
          },
        });

        // Then
        expect(sendTelemetryEventSpy).not.toHaveBeenCalled();
        expect(logErrorSpy).not.toHaveBeenCalled();
      });
    });
  });

  afterEach(async () => {
    vi.useRealTimers();
  });
});
