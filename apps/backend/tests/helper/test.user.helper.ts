import { v4 as uuidv4 } from 'uuid';
import { expect } from 'vitest';
import { db } from '../../knexfile';
import { ServiceRestriction } from '../../src/__generated__/resolvers-types';
import CapabilityPortal, {
  CapabilityPortalMutator,
} from '../../src/model/kanel/public/CapabilityPortal';
import { GenericServiceCapabilityId } from '../../src/model/kanel/public/GenericServiceCapability';
import { OrganizationId } from '../../src/model/kanel/public/Organization';
import RolePortal, {
  RolePortalId,
  RolePortalMutator,
} from '../../src/model/kanel/public/RolePortal';
import RolePortalCapabilityPortal, {
  RolePortalCapabilityPortalMutator,
} from '../../src/model/kanel/public/RolePortalCapabilityPortal';
import SSOGroupRolePortal, {
  SSOGroupRolePortalMutator,
  SSOGroupRolePortalRolePortal,
  SSOGroupRolePortalSSOGroup,
} from '../../src/model/kanel/public/SSOGroupRolePortal';
import ServiceCapability from '../../src/model/kanel/public/ServiceCapability';
import { SubscriptionId } from '../../src/model/kanel/public/Subscription';
import SubscriptionCapability, {
  SubscriptionCapabilityId,
} from '../../src/model/kanel/public/SubscriptionCapability';
import User, { UserId, UserMutator } from '../../src/model/kanel/public/User';
import UserOrganization, {
  UserOrganizationInitializer,
  UserOrganizationMutator,
} from '../../src/model/kanel/public/UserOrganization';
import UserOrganizationCapability, {
  UserOrganizationCapabilityMutator,
} from '../../src/model/kanel/public/UserOrganizationCapability';
import UserOrganizationPending, {
  UserOrganizationPendingMutator,
} from '../../src/model/kanel/public/UserOrganizationPending';
import UserRolePortal, {
  UserRolePortalMutator,
} from '../../src/model/kanel/public/UserRolePortal';
import UserService, {
  UserServiceId,
  UserServiceMutator,
} from '../../src/model/kanel/public/UserService';
import UserServiceCapability, {
  UserServiceCapabilityId,
  UserServiceCapabilityMutator,
} from '../../src/model/kanel/public/UserServiceCapability';
import { GenericServiceCapabilityIds } from '../../src/modules/security-management/service-capability/generic-service-capability.const';
import { TEST_ORGANIZATIONS } from '../tests.const';

export const TestUserHelper = {
  user_Service: {
    load: async (
      field: UserServiceMutator
    ): Promise<UserService | undefined> => {
      return db<UserService>('User_Service').where(field).select('*').first();
    },
    loadAll: async (field: UserServiceMutator): Promise<UserService[]> => {
      return db<UserService[]>('User_Service').where(field).select('*');
    },
    create: async (
      data?: Partial<UserService>
    ): Promise<UserService | undefined> => {
      const [userService] = await db<UserService>('User_Service')
        .insert({
          id: uuidv4() as UserServiceId,
          ...data,
        })
        .returning('*');
      return userService;
    },
    // The capabilities are deleted with the row
    createWithGenericCapabilities: async ({
      user_id,
      subscription_id,
      capabilities,
    }: {
      user_id: UserId;
      subscription_id: SubscriptionId;
      capabilities: GenericServiceCapabilityIds[];
    }): Promise<UserService> => {
      const [userService] = await db<UserService>('User_Service')
        .insert({ id: uuidv4() as UserServiceId, user_id, subscription_id })
        .returning('*');
      if (!userService) {
        throw new Error('The user service was not created');
      }
      // An empty insert makes knex throw
      if (capabilities.length > 0) {
        await db<UserServiceCapability>('UserService_Capability').insert(
          capabilities.map((capability) => ({
            id: uuidv4() as UserServiceCapabilityId,
            user_service_id: userService.id,
            generic_service_capability_id:
              capability as unknown as GenericServiceCapabilityId,
          }))
        );
      }
      return userService;
    },
    createWithServiceCapabilities: async ({
      user_id,
      subscription_id,
      capabilityNames,
    }: {
      user_id: UserId;
      subscription_id: SubscriptionId;
      capabilityNames: ServiceRestriction[];
    }): Promise<UserService> => {
      const serviceCapabilities = await db<ServiceCapability>(
        'Service_Capability'
      )
        .join(
          'ServiceInstance',
          'ServiceInstance.service_definition_id',
          'Service_Capability.service_definition_id'
        )
        .join(
          'Subscription',
          'Subscription.service_instance_id',
          'ServiceInstance.id'
        )
        .where('Subscription.id', subscription_id)
        .whereIn('Service_Capability.name', capabilityNames)
        .select('Service_Capability.*');
      if (serviceCapabilities.length !== capabilityNames.length) {
        throw new Error(
          'A capability is not defined on the service of the subscription'
        );
      }
      const [userService] = await db<UserService>('User_Service')
        .insert({ id: uuidv4() as UserServiceId, user_id, subscription_id })
        .returning('*');
      if (!userService) {
        throw new Error('The user service was not created');
      }
      for (const serviceCapability of serviceCapabilities) {
        const [subscriptionCapability] = await db<SubscriptionCapability>(
          'Subscription_Capability'
        )
          .insert({
            id: uuidv4() as SubscriptionCapabilityId,
            subscription_id,
            service_capability_id: serviceCapability.id,
          })
          .returning('*');
        if (!subscriptionCapability) {
          throw new Error('The subscription capability was not created');
        }
        await db<UserServiceCapability>('UserService_Capability').insert({
          id: uuidv4() as UserServiceCapabilityId,
          user_service_id: userService.id,
          subscription_capability_id: subscriptionCapability.id,
        });
      }
      return userService;
    },
    delete: async (field: UserServiceMutator) => {
      await db<UserService>('User_Service').where(field).del();
    },
  },
  user_ServiceCapability: {
    create: async (
      data?: UserServiceCapabilityMutator
    ): Promise<UserServiceCapability | undefined> => {
      const [userService] = await db<UserServiceCapability>(
        'UserService_Capability'
      )
        .insert({
          id: uuidv4() as UserServiceCapabilityId,
          ...data,
        })
        .returning('*');
      return userService;
    },
    load: async (
      field: UserServiceCapabilityMutator
    ): Promise<UserServiceCapability> => {
      return db<UserServiceCapability>('UserService_Capability')
        .where(field)
        .first();
    },
    loadAll: async (
      field: UserServiceCapabilityMutator
    ): Promise<UserServiceCapability[]> => {
      return db<UserServiceCapability[]>('UserService_Capability').where(field);
    },
    delete: async (field: UserServiceCapabilityMutator) => {
      await db<UserServiceCapability>('UserService_Capability')
        .where(field)
        .del();
    },
  },
  user_RolePortal: {
    create: async (
      data: UserRolePortalMutator
    ): Promise<UserRolePortal | undefined> => {
      const [userRolePortal] = await db<UserRolePortal>('User_RolePortal')
        .insert(data)
        .returning('*');
      return userRolePortal;
    },
    delete: async (field: UserRolePortalMutator) => {
      await db<UserRolePortal>('User_RolePortal').where(field).del();
    },
    load: async (field: UserRolePortalMutator): Promise<UserRolePortal> => {
      return db<UserRolePortal>('User_RolePortal').where(field).first();
    },
    loadAll: async (
      field: UserRolePortalMutator
    ): Promise<UserRolePortal[]> => {
      return db<UserRolePortal>('User_RolePortal').where(field);
    },
  },
  user_Organization: {
    create: async (data: UserOrganizationInitializer) => {
      const [userOrg] = await db<UserOrganization>('User_Organization')
        .insert(data)
        .returning('*');
      return userOrg;
    },
    delete: async (field: UserOrganizationMutator) => {
      await db<UserOrganization>('User_Organization').where(field).del();
    },
    load: async (field: UserOrganizationMutator): Promise<UserOrganization> => {
      return db<UserOrganization>('User_Organization').where(field).first();
    },
  },
  user_OrganizationCapability: {
    create: async (
      data: Partial<UserOrganizationCapability> & {
        user_organization_id: UserOrganizationCapability['user_organization_id'];
        name: string;
      }
    ): Promise<UserOrganizationCapability | undefined> => {
      const [userOrganizationCapability] = await db<UserOrganizationCapability>(
        'UserOrganization_Capability'
      )
        .insert(data)
        .returning('*');
      return userOrganizationCapability;
    },
    loadAll: async (
      field: UserOrganizationCapabilityMutator
    ): Promise<UserOrganizationCapability[]> => {
      return db<UserOrganizationCapability[]>(
        'UserOrganization_Capability'
      ).where(field);
    },
    delete: async (field: UserOrganizationCapabilityMutator) => {
      await db<UserOrganizationCapability>('UserOrganization_Capability')
        .where(field)
        .del();
    },
  },
  user_OrganizationPending: {
    create: async (data: UserOrganizationPendingMutator) => {
      await db<UserOrganizationPending>('User_Organization_Pending').insert(
        data
      );
    },
    delete: async (field: UserOrganizationPendingMutator) => {
      await db<UserOrganizationPending>('User_Organization_Pending')
        .where(field)
        .del();
    },
    loadAll: async (
      field: UserOrganizationPendingMutator
    ): Promise<UserOrganizationPending[]> => {
      return db<UserOrganizationPending[]>('User_Organization_Pending')
        .where(field)
        .select('*');
    },
    linkUsersToOrganization: async (
      users: User[],
      organizationId: OrganizationId
    ): Promise<void> => {
      const promises = users.map(async (user) => {
        await db<UserOrganizationPending>('User_Organization_Pending').insert({
          organization_id: organizationId,
          user_id: user!.id,
        });
      });

      await Promise.all(promises);
    },
  },
  user: {
    delete: async (field: UserMutator) => {
      await db<User>('User').where(field).del();
    },
    load: async (field: UserMutator): Promise<User> => {
      return db<User>('User').where(field).first();
    },
    loadAll: async (field: UserMutator): Promise<User[]> => {
      return db<User[]>('User').where(field);
    },
    create: async (data: UserMutator) => {
      const [user] = await db<User>('User').insert(data).returning('*');
      return user;
    },
    update: async (field: UserMutator, data: UserMutator) => {
      await db<User>('User').where(field).update(data);
    },
    insert: async (fields: UserMutator = {}): Promise<User> => {
      // eslint-disable-next-line no-restricted-syntax
      const [createdUser] = await db<User>('User')
        .insert({
          id: uuidv4() as UserId,
          salt: 'Fleur de sel',
          password: 'Le mot de passe',
          selected_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
          ...fields,
        })
        .returning('*');

      expect(createdUser).toBeDefined();

      return createdUser!;
    },
    insertInOrganization: async (
      organizationId: OrganizationId,
      fields: UserMutator = {}
    ) => {
      const user = await TestUserHelper.user.insert({
        email: `user-${uuidv4()}@filigran.io`,
        ...fields,
      });
      const userOrganization = await TestUserHelper.user_Organization.create({
        user_id: user.id,
        organization_id: organizationId,
      });
      return { user, userOrganization: userOrganization! };
    },
    insertWithPendingOrganization: async (
      fields: UserMutator,
      organizationId: OrganizationId
    ): Promise<User> => {
      const user = await TestUserHelper.user.insert(fields);
      await TestUserHelper.user_OrganizationPending.create({
        user_id: user.id,
        organization_id: organizationId,
      });
      return user;
    },
  },
  rolePortal: {
    create: async (data: RolePortalMutator) => {
      const rolePortalId = uuidv4() as unknown as RolePortalId;
      const [userRolePortal] = await db<RolePortal>('RolePortal')
        .insert({
          id: rolePortalId,
          name: `TEST-ADMIN-${rolePortalId}`.toUpperCase(),
          ...data,
        })
        .returning('*');
      return userRolePortal;
    },
    load: async (field: RolePortalMutator): Promise<RolePortal> => {
      return db<RolePortal>('RolePortal').where(field).first();
    },
    delete: async (field: RolePortalMutator) => {
      await db<RolePortal>('RolePortal').where(field).del();
    },
  },
  ssoGroup_RolePortal: {
    create: async (data: {
      SSOGroup: string;
      RolePortal: string;
    }): Promise<SSOGroupRolePortal | undefined> => {
      const [ssoGroupRolePortal] = await db<SSOGroupRolePortal>(
        'SSOGroup_RolePortal'
      )
        .insert({
          SSOGroup: data.SSOGroup as SSOGroupRolePortalSSOGroup,
          RolePortal: data.RolePortal as SSOGroupRolePortalRolePortal,
        })
        .returning('*');
      return ssoGroupRolePortal;
    },
    delete: async (field: { SSOGroup?: string; RolePortal?: string }) => {
      await db<SSOGroupRolePortal>('SSOGroup_RolePortal')
        .where(field as SSOGroupRolePortalMutator)
        .del();
    },
  },
  capabilityPortal: {
    loadAll: async (
      field: CapabilityPortalMutator = {}
    ): Promise<CapabilityPortal[]> => {
      return db<CapabilityPortal>('CapabilityPortal').where(field);
    },
  },
  rolePortal_CapabilityPortal: {
    create: async (
      data: RolePortalCapabilityPortalMutator
    ): Promise<RolePortalCapabilityPortal | undefined> => {
      const [rolePortalCapabilityPortal] = await db<RolePortalCapabilityPortal>(
        'RolePortal_CapabilityPortal'
      )
        .insert(data)
        .returning('*');
      return rolePortalCapabilityPortal;
    },
    delete: async (field: RolePortalCapabilityPortalMutator) => {
      await db<RolePortalCapabilityPortal>('RolePortal_CapabilityPortal')
        .where(field)
        .del();
    },
    loadAll: async (
      field: RolePortalCapabilityPortalMutator
    ): Promise<RolePortalCapabilityPortal[]> => {
      return db<RolePortalCapabilityPortal>(
        'RolePortal_CapabilityPortal'
      ).where(field);
    },
  },
};
