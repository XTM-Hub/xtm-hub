import { toGlobalId } from 'graphql-relay/node/node.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import { TEST_ORGANIZATIONS } from '../../../tests/tests.const';
import {
  FeatureFlag,
  ProductReleaseStatus,
  ServiceRestriction,
} from '../../__generated__/resolvers-types';
import { UserId } from '../../model/kanel/public/User';
import { XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID } from '../../portal.const';
import {
  ForbiddenErrorCode,
  NotFoundErrorCode,
  UnauthenticatedErrorCode,
} from '../../utils/error/error.code';
import * as FeatureFlagUtil from '../../utils/feature-flag.util';
import { GenericServiceCapabilityIds } from '../security-management/service-capability/generic-service-capability.const';
import { ProductReleaseDomain } from './product-release.domain';

type Cleanup = () => Promise<void>;

const DRAFT_PRODUCT_RELEASE = '{ draftProductRelease { id } }';

const MANAGE_CAPABILITIES = [
  ServiceRestriction.ManageOpencti,
  ServiceRestriction.ManageOpenaev,
  ServiceRestriction.ManageXtmhub,
  ServiceRestriction.ManageXtmone,
  ServiceRestriction.ManageMarketing,
] as const;

const buildScene = async () => {
  const cleanups: Cleanup[] = [];
  const cleanup = async () => {
    for (const run of cleanups.splice(0).reverse()) {
      await run();
    }
  };
  try {
    const subscription = await TestHelper.subscription.create({
      organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
      service_instance_id: XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID,
    });
    cleanups.push(async () => {
      await TestHelper.user_Service.delete({
        subscription_id: subscription.id,
      });
      await TestHelper.subscriptionCapability.delete({
        subscription_id: subscription.id,
      });
      await TestHelper.subscription.delete({ id: subscription.id });
    });
    const draft = await TestHelper.productRelease.create({
      status: ProductReleaseStatus.Draft,
    });
    cleanups.push(() => TestHelper.productRelease.delete({ id: draft.id }));
    return {
      subscription,
      expectedData: {
        draftProductRelease: { id: toGlobalId('ProductRelease', draft.id) },
      },
      onCleanup: (run: Cleanup) => cleanups.push(run),
      cleanup,
    };
  } catch (error) {
    await cleanup();
    throw error;
  }
};

const givenReleasesUser = async (
  scene: Awaited<ReturnType<typeof buildScene>>,
  capability: (typeof MANAGE_CAPABILITIES)[number] | ServiceRestriction.Access
): Promise<UserId> => {
  const { user } = await TestHelper.user.insertInOrganization(
    TEST_ORGANIZATIONS.FILIGRAN.ID
  );
  scene.onCleanup(async () => {
    await TestHelper.user_Service.delete({ user_id: user.id });
    await TestHelper.user_Organization.delete({ user_id: user.id });
    await TestHelper.user.delete({ id: user.id });
  });
  if (capability === ServiceRestriction.Access) {
    await TestHelper.user_Service.createWithGenericCapabilities({
      user_id: user.id,
      subscription_id: scene.subscription.id,
      capabilities: [GenericServiceCapabilityIds.AccessId],
    });
    return user.id;
  }
  await TestHelper.user_Service.createWithServiceCapabilities({
    user_id: user.id,
    subscription_id: scene.subscription.id,
    capabilityNames: [capability],
  });
  return user.id;
};

const spyOnDraft = () =>
  vi.spyOn(ProductReleaseDomain, 'loadDraftProductRelease');

beforeEach(() => {
  vi.spyOn(FeatureFlagUtil, 'isFeatureEnabled').mockImplementation(
    (flag) => flag === FeatureFlag.ProductRelease
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('draftProductRelease query', () => {
  TestHelper.expectAccessMatrix({
    operation: DRAFT_PRODUCT_RELEASE,
    guarded: spyOnDraft,
    expected: {
      anonymous: UnauthenticatedErrorCode.Unauthenticated,
      filigranMember: NotFoundErrorCode.NotFound,
      'filigranMember.token': NotFoundErrorCode.NotFound,
      secondOrgaAdmin: NotFoundErrorCode.NotFound,
      'secondOrgaAdmin.token': NotFoundErrorCode.NotFound,
      platformAdmin: 'allowed',
      ...TestHelper.expectedAccess.MACHINES_REFUSED,
      otherPortalCapabilitiesHolder: NotFoundErrorCode.NotFound,
      otherOrganizationCapabilitiesHolder: NotFoundErrorCode.NotFound,
    },
    prepare: async () => {
      const scene = await buildScene();
      return {
        variables: {},
        expectedData: scene.expectedData,
        cleanup: scene.cleanup,
      };
    },
  });
});

describe('draftProductRelease query as a member of the releases service', () => {
  const executeAsUser = TestHelper.useGraphqlAsUser();
  const cleanups: Cleanup[] = [];

  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse()) {
      await cleanup();
    }
  });

  const givenScene = async () => {
    const scene = await buildScene();
    cleanups.push(scene.cleanup);
    return scene;
  };

  it.each(MANAGE_CAPABILITIES)(
    'should answer the draft when the member holds %s',
    async (capability) => {
      // Given
      const scene = await givenScene();
      const userId = await givenReleasesUser(scene, capability);

      // When
      const { data, errors } = await executeAsUser(
        userId,
        DRAFT_PRODUCT_RELEASE,
        {}
      );

      // Then
      expect(errors).toBeUndefined();
      expect(data).toMatchObject(scene.expectedData);
    }
  );

  it('should refuse with MISSING_CAPABILITY_ON_SERVICE when the member holds only ACCESS', async () => {
    // Given
    const scene = await givenScene();
    const userId = await givenReleasesUser(scene, ServiceRestriction.Access);
    const guarded = spyOnDraft();

    // When
    const { errors } = await executeAsUser(userId, DRAFT_PRODUCT_RELEASE, {});

    // Then
    expect(errors?.[0]?.message).toBe(
      ForbiddenErrorCode.MissingCapabilityOnService
    );
    expect(guarded).not.toHaveBeenCalled();
  });
});

describe('draftProductRelease query when PRODUCT_RELEASE is disabled', () => {
  const executeAs = TestHelper.useGraphqlAs();

  it('should refuse with NOT_FOUND when the caller is a platform admin', async () => {
    // Given
    vi.spyOn(FeatureFlagUtil, 'isFeatureEnabled').mockReturnValue(false);
    const guarded = spyOnDraft();

    // When
    const { errors } = await executeAs(
      'platformAdmin',
      DRAFT_PRODUCT_RELEASE,
      {}
    );

    // Then
    expect(errors?.[0]?.message).toBe(NotFoundErrorCode.NotFound);
    expect(guarded).not.toHaveBeenCalled();
  });
});
