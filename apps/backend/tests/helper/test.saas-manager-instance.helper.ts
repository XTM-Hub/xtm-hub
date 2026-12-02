import { v4 as uuidv4 } from 'uuid';
import { db } from '../../knexfile';
import {
  CommercialModel,
  PlatformConfigurationStatus,
  ServiceInstanceCreationStatus,
  type FacetBucket,
  type SaasManagerInstanceFacets,
} from '../../src/__generated__/resolvers-types';
import SaasManagerInstance, {
  SaasManagerInstanceId,
} from '../../src/model/kanel/public/SaasManagerInstance';
import type { ServiceDefinitionId } from '../../src/model/kanel/public/ServiceDefinition';
import type { ServiceInstanceId } from '../../src/model/kanel/public/ServiceInstance';
import type { SaasManagerInstanceRow } from '../../src/modules/saas-manager-instance/saas-manager-instance.domain';
import { readSaasManagerInstanceListedValues } from '../../src/modules/saas-manager-instance/saas-manager-instance.helper';
import { IN_SERVICE_STATUS_FAMILY } from '../../src/modules/saas-manager-instance/saas-manager-instance.schema';
import { SERVICES } from '../tests.const';
import { TestPlatformConfigurationHelper } from './test-platform-configuration.helper';
import { TestServiceHelper } from './test.service.helper';

interface SaasManagerInstanceFixture {
  id?: string;
  data?: Record<string, unknown>;
  metrics?: Record<string, unknown> | null;
  customer_name?: string;
  customer_techname?: string | null;
  hostname?: string | null;
  product?: string | null;
  status_family?: string | null;
  generated_at?: Date;
}

interface SaasManagerInstanceRegistration {
  platformId: string;
  status?: PlatformConfigurationStatus;
  commercialModel?: CommercialModel;
  creationStatus?: ServiceInstanceCreationStatus;
  serviceDefinitionId?: ServiceDefinitionId;
  lastConnectivityCheck?: Date | null;
}

// The count of each value of a facet, keyed by value.
const toCounts = (buckets: FacetBucket[]): Record<string, number> =>
  Object.fromEntries(buckets.map(({ value, count }) => [value, count]));

export const TestSaasManagerInstanceHelper = {
  saasManagerInstance: {
    // An instance in service, its data carrying its id; its plan and the values the list filters and orders on read
    // from its data, as the push stores them.
    create: async ({
      id = uuidv4(),
      data = {},
      metrics = null,
      customer_name = 'test-customer',
      customer_techname = null,
      hostname = null,
      product = null,
      status_family = IN_SERVICE_STATUS_FAMILY,
      generated_at = new Date(),
    }: SaasManagerInstanceFixture = {}): Promise<SaasManagerInstanceId> => {
      const stored = { id, ...data };
      await db<SaasManagerInstanceRow>('SaasManagerInstance').insert({
        id: id as SaasManagerInstanceId,
        data: JSON.stringify(stored),
        metrics: metrics === null ? null : JSON.stringify(metrics),
        customer_name,
        customer_techname,
        hostname,
        product,
        plan_name: typeof data.plan === 'string' ? data.plan : 'test-plan',
        status_family,
        generated_at,
        ...readSaasManagerInstanceListedValues(stored),
      });
      return id as SaasManagerInstanceId;
    },
    load: async (id: string): Promise<SaasManagerInstance | undefined> =>
      db<SaasManagerInstance>('SaasManagerInstance')
        .where({ id: id as SaasManagerInstanceId })
        .first(),
    delete: async (ids: string[]) => {
      await db<SaasManagerInstance>('SaasManagerInstance')
        .whereIn('id', ids)
        .del();
    },
    // A registration of the instance in the Hub, an active SaaS one of OpenCTI on a ready service instance by default.
    register: async ({
      platformId,
      status = PlatformConfigurationStatus.Active,
      commercialModel = CommercialModel.Saas,
      creationStatus = ServiceInstanceCreationStatus.Ready,
      serviceDefinitionId = SERVICES.DEFINITIONS.OPENCTI_REGISTRATION.ID,
      lastConnectivityCheck = new Date(),
    }: SaasManagerInstanceRegistration): Promise<ServiceInstanceId> => {
      const serviceInstanceId = uuidv4() as ServiceInstanceId;
      await TestServiceHelper.serviceInstance.create({
        id: serviceInstanceId,
        creation_status: creationStatus,
        service_definition_id: serviceDefinitionId,
      });
      await TestPlatformConfigurationHelper.platformConfiguration.create({
        service_instance_id: serviceInstanceId,
        platform_id: platformId,
        status,
        commercial_model: commercialModel,
        last_connectivity_check: lastConnectivityCheck,
      });
      return serviceInstanceId;
    },
    // The count of each value of every facet, keyed by value: the facets give their values in no order.
    facetCounts: (facets: SaasManagerInstanceFacets) => ({
      products: toCounts(facets.products),
      plans: toCounts(facets.plans),
      contract_ends: toCounts(facets.contract_ends),
      hub_connections: toCounts(facets.hub_connections),
      health: toCounts(facets.health),
    }),
    // The registrations, once their subscriptions are deleted.
    unregister: async (serviceInstanceIds: ServiceInstanceId[]) => {
      for (const id of serviceInstanceIds) {
        await TestPlatformConfigurationHelper.platformConfiguration.delete({
          service_instance_id: id,
        });
        await TestServiceHelper.serviceInstance.delete({ id });
      }
    },
  },
};
