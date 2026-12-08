import {
  MutationAddUsersToBundleGroupsArgs,
  MutationRemoveUsersFromBundleGroupsArgs,
  MutationResolvers,
  MutationUpdateBundleUserGroupsArgs,
  MutationUpdateServiceGroupsArgs,
  QueryBundleProductsArgs,
  QueryBundleUserServiceGroupsArgs,
  QueryResolvers,
  QueryServiceGroupsArgs,
  Resolvers,
} from '../../../__generated__/resolvers-types';
import { ServiceGroupId } from '../../../model/kanel/public/ServiceGroup';
import { Guarded } from '../../../security/guarded/guarded.decorator';
import {
  orgGuard,
  selectedOrganization,
} from '../../../security/guarded/guards/organization.guard';
import { belongTo } from '../../../security/guarded/ownership';
import { mapToGraphQLError } from '../../../utils/error/error.mapping';
import { createRelayIdScalar } from '../../../utils/scalar.util';
import { PLATFORM_REGISTRATION_CAPABILITIES } from '../deployment.const';
import { ServiceGroupApp } from './service-group.app';

class ServiceGroupQueries {
  // A platform admin passes whatever the organization capabilities, on any subscribed service instance
  @Guarded(
    orgGuard<QueryServiceGroupsArgs>({
      organization: selectedOrganization,
      capabilities: PLATFORM_REGISTRATION_CAPABILITIES,
    }).targets(
      belongTo('ServiceInstance', ({ serviceInstanceId }) => [
        serviceInstanceId,
      ])
    )
  )
  static readonly serviceGroups: NonNullable<QueryResolvers['serviceGroups']> =
    async (_, { serviceInstanceId }) => {
      try {
        return await ServiceGroupApp.loadGroups({
          serviceInstanceId,
        });
      } catch (error) {
        throw mapToGraphQLError(error);
      }
    };

  @Guarded(
    orgGuard<QueryBundleUserServiceGroupsArgs>({
      organization: selectedOrganization,
      capabilities: PLATFORM_REGISTRATION_CAPABILITIES,
    }).targets(
      belongTo('ServiceInstance', ({ serviceInstanceId }) => [
        serviceInstanceId,
      ])
    )
  )
  static readonly bundleUserServiceGroups: NonNullable<
    QueryResolvers['bundleUserServiceGroups']
  > = async (_, { serviceInstanceId }) => {
    try {
      return await ServiceGroupApp.loadBundleUserServiceGroups(
        serviceInstanceId
      );
    } catch (error) {
      throw mapToGraphQLError(error);
    }
  };

  @Guarded(
    orgGuard<QueryBundleProductsArgs>({
      organization: selectedOrganization,
      capabilities: PLATFORM_REGISTRATION_CAPABILITIES,
    }).targets(
      belongTo('ServiceInstance', ({ serviceInstanceId }) => [
        serviceInstanceId,
      ])
    )
  )
  static readonly bundleProducts: NonNullable<
    QueryResolvers['bundleProducts']
  > = async (_, { serviceInstanceId }) => {
    try {
      return await ServiceGroupApp.loadBundleProducts(serviceInstanceId);
    } catch (error) {
      throw mapToGraphQLError(error);
    }
  };
}

class ServiceGroupMutations {
  @Guarded(
    orgGuard<MutationUpdateServiceGroupsArgs>({
      organization: selectedOrganization,
      capabilities: PLATFORM_REGISTRATION_CAPABILITIES,
    }).targets(
      belongTo('ServiceGroup', ({ input }) => input.groups.map(({ id }) => id)),
      belongTo('User', ({ input }) =>
        input.groups.flatMap(({ userIds }) => userIds)
      )
    )
  )
  static readonly updateServiceGroups: NonNullable<
    MutationResolvers['updateServiceGroups']
  > = async (_, { input }) => {
    try {
      const parsedInput = input.groups.map((group) => {
        return {
          id: group.id,
          userIds: group.userIds,
        };
      });
      return await ServiceGroupApp.updateGroups(parsedInput);
    } catch (error) {
      throw mapToGraphQLError(error);
    }
  };

  @Guarded(
    orgGuard<MutationAddUsersToBundleGroupsArgs>({
      organization: selectedOrganization,
      capabilities: PLATFORM_REGISTRATION_CAPABILITIES,
    }).targets(
      belongTo('ServiceInstance', ({ serviceInstanceId }) => [
        serviceInstanceId,
      ]),
      belongTo('User', ({ input }) => input.userIds)
    )
  )
  static readonly addUsersToBundleGroups: NonNullable<
    MutationResolvers['addUsersToBundleGroups']
  > = async (_, { serviceInstanceId, input }) => {
    try {
      return await ServiceGroupApp.addUsersToBundleGroups(
        serviceInstanceId,
        input
      );
    } catch (error) {
      throw mapToGraphQLError(error);
    }
  };

  @Guarded(
    orgGuard<MutationRemoveUsersFromBundleGroupsArgs>({
      organization: selectedOrganization,
      capabilities: PLATFORM_REGISTRATION_CAPABILITIES,
    }).targets(
      belongTo('ServiceInstance', ({ serviceInstanceId }) => [
        serviceInstanceId,
      ]),
      belongTo('User', ({ userIds }) => userIds)
    )
  )
  static readonly removeUsersFromBundleGroups: NonNullable<
    MutationResolvers['removeUsersFromBundleGroups']
  > = async (_, { serviceInstanceId, userIds }) => {
    try {
      return await ServiceGroupApp.removeUsersFromBundleGroups(
        serviceInstanceId,
        userIds
      );
    } catch (error) {
      throw mapToGraphQLError(error);
    }
  };

  @Guarded(
    orgGuard<MutationUpdateBundleUserGroupsArgs>({
      organization: selectedOrganization,
      capabilities: PLATFORM_REGISTRATION_CAPABILITIES,
    }).targets(
      belongTo('ServiceInstance', ({ serviceInstanceId }) => [
        serviceInstanceId,
      ]),
      belongTo('User', ({ input }) => input.userIds)
    )
  )
  static readonly updateBundleUserGroups: NonNullable<
    MutationResolvers['updateBundleUserGroups']
  > = async (_, { serviceInstanceId, input }) => {
    try {
      return await ServiceGroupApp.updateBundleUserGroups(
        serviceInstanceId,
        input
      );
    } catch (error) {
      throw mapToGraphQLError(error);
    }
  };
}

const resolvers: Resolvers = {
  ServiceGroupId: createRelayIdScalar<ServiceGroupId>('ServiceGroup'),
  ServiceGroup: {
    users: ({ id }) => ServiceGroupApp.loadGroupUsers(id as ServiceGroupId),
  },
  Query: { ...ServiceGroupQueries },
  Mutation: { ...ServiceGroupMutations },
};

export default resolvers;
