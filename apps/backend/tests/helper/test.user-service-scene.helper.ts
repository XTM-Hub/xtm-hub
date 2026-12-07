import { v4 as uuidv4 } from 'uuid';
import {
  OrganizationCapability,
  ServiceRestriction,
} from '../../src/__generated__/resolvers-types';
import { ServiceInstanceId } from '../../src/model/kanel/public/ServiceInstance';
import Subscription, {
  SubscriptionId,
} from '../../src/model/kanel/public/Subscription';
import { UserId } from '../../src/model/kanel/public/User';
import UserService from '../../src/model/kanel/public/UserService';
import { GenericServiceCapabilityIds } from '../../src/modules/security-management/service-capability/generic-service-capability.const';
import {
  ForbiddenErrorCode,
  NotFoundErrorCode,
  UnauthenticatedErrorCode,
} from '../../src/utils/error/error.code';
import { TEST_ORGANIZATIONS } from '../tests.const';
import {
  type AccessMatrixCapabilities,
  type Persona,
  TestAccessMatrixHelper,
} from './test.access-matrix.helper';
import { TestServiceHelper } from './test.service.helper';
import { TestUserHelper } from './test.user.helper';

const { AccessId } = GenericServiceCapabilityIds;

const grant = (
  user_id: UserId,
  subscription_id: SubscriptionId,
  ...capabilities: GenericServiceCapabilityIds[]
): Promise<UserService> =>
  TestUserHelper.user_Service.createWithGenericCapabilities({
    user_id,
    subscription_id,
    capabilities,
  });

const deleteSubscription = async (subscription: Subscription) => {
  await TestUserHelper.user_Service.delete({
    subscription_id: subscription.id,
  });
  await TestServiceHelper.subscription.delete({ id: subscription.id });
};

type Cleanup = () => Promise<void>;

// Runs the cleanups in reverse order, also when a step of the setup fails, so that nothing is left behind
const withCleanup = async <T extends object>(
  build: (onCleanup: (cleanup: Cleanup) => void) => Promise<T>
): Promise<T & { cleanup: Cleanup }> => {
  const cleanups: Cleanup[] = [];
  const cleanup = async () => {
    for (const run of cleanups.splice(0).reverse()) {
      await run();
    }
  };
  try {
    return { ...(await build((run) => cleanups.push(run))), cleanup };
  } catch (error) {
    await cleanup();
    throw error;
  }
};

const createServiceAndSubscription = async (
  onCleanup: (cleanup: Cleanup) => void
) => {
  const serviceInstance = await TestServiceHelper.serviceInstance.create({
    name: `user-service-scene-${uuidv4()}`,
  });
  onCleanup(() =>
    TestServiceHelper.serviceInstance.delete({ id: serviceInstance.id })
  );
  const subscription = await TestServiceHelper.subscription.create({
    organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
    service_instance_id: serviceInstance.id,
  });
  onCleanup(() => deleteSubscription(subscription));
  return { serviceInstance, subscription };
};

// What the operations that manage the user services of a service instance accept, and what each persona gets
const MANAGE_USER_SERVICES_CAPABILITIES: AccessMatrixCapabilities = {
  organization: [OrganizationCapability.ManageSubscription],
  service: [ServiceRestriction.ManageAccess],
};

const MANAGE_USER_SERVICES = {
  anonymous: UnauthenticatedErrorCode.Unauthenticated,
  filigranMember: ForbiddenErrorCode.MissingCapabilityOnOrganization,
  secondOrgaAdmin: NotFoundErrorCode.NotFound,
  'secondOrgaAdmin.token': NotFoundErrorCode.NotFound,
  platformAdmin: 'allowed',
  system: UnauthenticatedErrorCode.Unauthenticated,
  platform: UnauthenticatedErrorCode.Unauthenticated,
  'platform.assertion': UnauthenticatedErrorCode.Unauthenticated,
  'platform.refusedAssertion': UnauthenticatedErrorCode.Unauthenticated,
  otherPortalCapabilitiesHolder:
    ForbiddenErrorCode.MissingCapabilityOnOrganization,
  otherOrganizationCapabilitiesHolder:
    ForbiddenErrorCode.MissingCapabilityOnOrganization,
  serviceStranger: ForbiddenErrorCode.MissingCapabilityOnOrganization,
  otherServiceCapabilitiesHolder:
    ForbiddenErrorCode.MissingCapabilityOnOrganization,
  'holds:organization:MANAGE_SUBSCRIPTION': 'allowed',
  'holds:organization:MANAGE_SUBSCRIPTION.token': 'allowed',
  'holds:service:MANAGE_ACCESS': 'allowed',
  'holds:service:MANAGE_ACCESS.token': 'allowed',
} as const;

export const TestUserServiceSceneHelper = {
  userServiceScene: {
    manageCapabilities: MANAGE_USER_SERVICES_CAPABILITIES,
    manageExpected: MANAGE_USER_SERVICES,

    // Call inside a describe: runs an operation as a persona on the service instance the variables name
    useGraphqlAsManager: () => {
      const execute = TestAccessMatrixHelper.useGraphqlAs({
        capabilities: MANAGE_USER_SERVICES_CAPABILITIES,
      });
      return (
        persona: Persona,
        operation: string,
        variables: { instanceId: ServiceInstanceId }
      ) =>
        execute(persona, operation, variables, {
          serviceInstanceId: variables.instanceId,
        });
    },

    // A service the Filigran organization subscribes to, where a user created for the scene, a member of Filigran, has
    // a user service to edit or delete. The access of the personas is granted by the access matrix
    create: () =>
      withCleanup(async (onCleanup) => {
        const { user } = await TestUserHelper.user.insertInOrganization(
          TEST_ORGANIZATIONS.FILIGRAN.ID
        );
        onCleanup(async () => {
          await TestUserHelper.user_Organization.delete({ user_id: user.id });
          await TestUserHelper.user.delete({ id: user.id });
        });
        const { serviceInstance, subscription } =
          await createServiceAndSubscription(onCleanup);
        const target = await grant(user.id, subscription.id, AccessId);
        return { serviceInstance, subscription, target, targetUserId: user.id };
      }),

    // The second organization subscribes to the service instance and has a user service on it
    createOtherOrganizationRow: (instanceId: ServiceInstanceId) =>
      withCleanup(async (onCleanup) => {
        const subscription = await TestServiceHelper.subscription.create({
          organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          service_instance_id: instanceId,
        });
        onCleanup(() => deleteSubscription(subscription));
        const userService = await grant(
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.SIMPLE.ID,
          subscription.id,
          AccessId
        );
        return { subscription, userService };
      }),

    // The Filigran organization subscribes to another service instance and has a user service on it for the user
    createOtherInstanceRow: (userId: UserId) =>
      withCleanup(async (onCleanup) => {
        const serviceInstance = await TestServiceHelper.serviceInstance.create({
          name: `user-service-scene-other-${uuidv4()}`,
        });
        onCleanup(() =>
          TestServiceHelper.serviceInstance.delete({ id: serviceInstance.id })
        );
        const subscription = await TestServiceHelper.subscription.create({
          organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
          service_instance_id: serviceInstance.id,
        });
        onCleanup(() => deleteSubscription(subscription));
        const userService = await grant(userId, subscription.id, AccessId);
        return { serviceInstance, subscription, userService };
      }),
  },
};
