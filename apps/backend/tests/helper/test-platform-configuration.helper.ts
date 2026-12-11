import { v4 as uuidv4 } from 'uuid';
import { expect } from 'vitest';
import { db } from '../../knexfile';
import {
  PlatformConfigurationStatus,
  PlatformContract,
} from '../../src/__generated__/resolvers-types';
import PlatformConfigurationModel, {
  PlatformConfigurationMutator,
} from '../../src/model/kanel/public/PlatformConfiguration';
import ServiceInstance, {
  ServiceInstanceId,
} from '../../src/model/kanel/public/ServiceInstance';
import Subscription from '../../src/model/kanel/public/Subscription';
import { PlatformConfigurationInput } from '../../src/modules/registration/registration.domain';
import { contextRegistererUserSecondOrga } from '../tests.const';

export const mockPlatformConfig: Partial<PlatformConfigurationInput> = {
  registerer_id: contextRegistererUserSecondOrga.user.id,
  platform_title: 'Test Platform',
  platform_url: 'https://test.com',
  platform_contract: PlatformContract.Ee,
  platform_version: '1.0.0',
  last_connectivity_check: new Date(),
};

export const TestPlatformConfigurationHelper = {
  platformConfiguration: {
    create: async (
      data?: Partial<PlatformConfigurationModel>
    ): Promise<PlatformConfigurationModel> => {
      const [platformConfiguration] = await db<PlatformConfigurationModel>(
        'PlatformConfiguration'
      )
        .insert({
          ...mockPlatformConfig,
          service_instance_id: uuidv4() as ServiceInstanceId,
          platform_id: uuidv4(),
          token: uuidv4(),
          status: PlatformConfigurationStatus.Active,
          tenant_id: null,
          tenant_name: null,
          ...data,
        })
        .returning('*');
      expect(platformConfiguration).toBeDefined();
      return platformConfiguration!;
    },
    update: async (
      field: PlatformConfigurationMutator,
      data: PlatformConfigurationMutator
    ) => {
      await db<PlatformConfigurationModel>('PlatformConfiguration')
        .where(field)
        .update(data);
    },
    delete: async (field: PlatformConfigurationMutator) => {
      await db<PlatformConfigurationModel>('PlatformConfiguration')
        .where(field)
        .del();
    },
    load: async (
      field: PlatformConfigurationMutator
    ): Promise<PlatformConfigurationModel | undefined> => {
      return db<PlatformConfigurationModel>('PlatformConfiguration')
        .where(field)
        .select('*')
        .first();
    },
    loadMany: async (
      field: PlatformConfigurationMutator
    ): Promise<PlatformConfigurationModel[]> =>
      db<PlatformConfigurationModel[]>('PlatformConfiguration')
        .where(field)
        .select('*'),
    // Deletes what registerPlatform created for a platform: its registrations, their subscriptions and service
    // instances.
    deleteRegistrationsOfPlatform: async (platformId: string) => {
      const registrations: Pick<
        PlatformConfigurationModel,
        'service_instance_id'
      >[] = await db<PlatformConfigurationModel>('PlatformConfiguration')
        .where('platform_id', '=', platformId)
        .select('service_instance_id');
      const serviceInstanceIds = registrations.map(
        ({ service_instance_id }) => service_instance_id
      );
      await db<PlatformConfigurationModel>('PlatformConfiguration')
        .whereIn('service_instance_id', serviceInstanceIds)
        .del();
      await db<Subscription>('Subscription')
        .whereIn('service_instance_id', serviceInstanceIds)
        .del();
      await db<ServiceInstance>('ServiceInstance')
        .whereIn('id', serviceInstanceIds)
        .del();
    },
  },
};
