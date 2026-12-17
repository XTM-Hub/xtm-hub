import { ServiceRestriction } from '../../src/__generated__/resolvers-types';
import { UserId } from '../../src/model/kanel/public/User';
import { GenericServiceCapabilityIds } from '../../src/modules/security-management/service-capability/generic-service-capability.const';
import { XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID } from '../../src/portal.const';
import {
  NotFoundErrorCode,
  UnauthenticatedErrorCode,
} from '../../src/utils/error/error.code';
import { TEST_ORGANIZATIONS } from '../tests.const';
import { TestAccessMatrixHelper } from './test.access-matrix.helper';
import { TestServiceHelper } from './test.service.helper';
import { TestUserHelper } from './test.user.helper';

export type Cleanup = () => Promise<void>;

const MANAGE_CAPABILITIES = [
  ServiceRestriction.ManageOpencti,
  ServiceRestriction.ManageOpenaev,
  ServiceRestriction.ManageXtmhub,
  ServiceRestriction.ManageXtmone,
  ServiceRestriction.ManageMarketing,
] as const;

const REFUSED_OUTSIDE_THE_RELEASES_SERVICE = {
  anonymous: UnauthenticatedErrorCode.Unauthenticated,
  filigranMember: NotFoundErrorCode.NotFound,
  'filigranMember.token': NotFoundErrorCode.NotFound,
  secondOrgaAdmin: NotFoundErrorCode.NotFound,
  'secondOrgaAdmin.token': NotFoundErrorCode.NotFound,
  platformAdmin: 'allowed',
  ...TestAccessMatrixHelper.expectedAccess.MACHINES_REFUSED,
  otherPortalCapabilitiesHolder: NotFoundErrorCode.NotFound,
  otherOrganizationCapabilitiesHolder: NotFoundErrorCode.NotFound,
} as const;

const createReleasesScene = async () => {
  const cleanups: Cleanup[] = [];
  const cleanup = async () => {
    for (const run of cleanups.splice(0).reverse()) {
      await run();
    }
  };
  try {
    const subscription = await TestServiceHelper.subscription.create({
      organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
      service_instance_id: XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID,
    });
    cleanups.push(async () => {
      await TestUserHelper.user_Service.delete({
        subscription_id: subscription.id,
      });
      await TestServiceHelper.subscriptionCapability.delete({
        subscription_id: subscription.id,
      });
      await TestServiceHelper.subscription.delete({ id: subscription.id });
    });
    return {
      subscription,
      onCleanup: (run: Cleanup) => cleanups.push(run),
      cleanup,
    };
  } catch (error) {
    await cleanup();
    throw error;
  }
};

type ReleasesScene = Awaited<ReturnType<typeof createReleasesScene>>;

const createReleasesMember = async (
  scene: ReleasesScene,
  capability: (typeof MANAGE_CAPABILITIES)[number] | ServiceRestriction.Access
): Promise<UserId> => {
  const { user } = await TestUserHelper.user.insertInOrganization(
    TEST_ORGANIZATIONS.FILIGRAN.ID
  );
  scene.onCleanup(async () => {
    await TestUserHelper.user_Service.delete({ user_id: user.id });
    await TestUserHelper.user_Organization.delete({ user_id: user.id });
    await TestUserHelper.user.delete({ id: user.id });
  });
  if (capability === ServiceRestriction.Access) {
    await TestUserHelper.user_Service.createWithGenericCapabilities({
      user_id: user.id,
      subscription_id: scene.subscription.id,
      capabilities: [GenericServiceCapabilityIds.AccessId],
    });
    return user.id;
  }
  await TestUserHelper.user_Service.createWithServiceCapabilities({
    user_id: user.id,
    subscription_id: scene.subscription.id,
    capabilityNames: [capability],
  });
  return user.id;
};

export const TestReleasesSceneHelper = {
  releasesScene: {
    manageCapabilities: MANAGE_CAPABILITIES,
    refusedOutsideTheService: REFUSED_OUTSIDE_THE_RELEASES_SERVICE,
    create: createReleasesScene,
    createMember: createReleasesMember,
  },
};
