import { toGlobalId } from 'graphql-relay/node/node.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import { TEST_ORGANIZATIONS } from '../../../tests/tests.const';
import {
  FeatureFlag,
  FiligranProduct,
  ProductReleaseStatus,
  ServiceRestriction,
} from '../../__generated__/resolvers-types';
import { UserId } from '../../model/kanel/public/User';
import {
  ADMIN_UUID,
  XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID,
} from '../../portal.const';
import {
  ForbiddenErrorCode,
  NotFoundErrorCode,
  UnauthenticatedErrorCode,
} from '../../utils/error/error.code';
import * as FeatureFlagUtil from '../../utils/feature-flag.util';
import { GenericServiceCapabilityIds } from '../security-management/service-capability/generic-service-capability.const';
import { ProductReleaseApp } from './product-release.app';
import { ProductReleaseProducts } from './product-release.const';
import { ProductReleaseDomain } from './product-release.domain';

type Cleanup = () => Promise<void>;

const DRAFT_PRODUCT_RELEASE = '{ draftProductRelease { id } }';
const PRODUCT_RELEASE_EPICS =
  'query ($product: FiligranProduct!) { productReleaseEpics(product: $product) { id } }';
const CREATE_PRODUCT_RELEASE = 'mutation { createProductRelease { title } }';
const UPDATE_PRODUCT_RELEASE_SECTION = `mutation ($id: ID!, $description: String!, $epicIds: [ID!]!) {
  updateProductReleaseSection(id: $id, description: $description, epicIds: $epicIds) { description }
}`;
const SECTION_DESCRIPTION = '<p>What is new</p>';
const UNKNOWN_SECTION_ID = '0f1e2d3c-4b5a-4987-8a6b-5c4d3e2f1a0b';

const PRODUCT_MANAGER_CAPABILITIES = [
  {
    product: FiligranProduct.Opencti,
    capability: ServiceRestriction.ManageOpencti,
  },
  {
    product: FiligranProduct.Openaev,
    capability: ServiceRestriction.ManageOpenaev,
  },
  {
    product: FiligranProduct.Xtmhub,
    capability: ServiceRestriction.ManageXtmhub,
  },
  {
    product: FiligranProduct.Xtmone,
    capability: ServiceRestriction.ManageXtmone,
  },
] as const;

const MANAGE_CAPABILITIES = [
  ServiceRestriction.ManageOpencti,
  ServiceRestriction.ManageOpenaev,
  ServiceRestriction.ManageXtmhub,
  ServiceRestriction.ManageXtmone,
  ServiceRestriction.ManageMarketing,
] as const;

const buildReleasesScene = async () => {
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

type ReleasesScene = Awaited<ReturnType<typeof buildReleasesScene>>;

const buildScene = async () => {
  const scene = await buildReleasesScene();
  try {
    const draft = await TestHelper.productRelease.create({
      status: ProductReleaseStatus.Draft,
    });
    scene.onCleanup(() => TestHelper.productRelease.delete({ id: draft.id }));
    const sections = [];
    for (const product of ProductReleaseProducts) {
      sections.push(
        await TestHelper.productReleaseSection.create({
          product_release_id: draft.id,
          product,
        })
      );
    }
    return {
      ...scene,
      sections,
      expectedData: {
        draftProductRelease: { id: toGlobalId('ProductRelease', draft.id) },
      },
    };
  } catch (error) {
    await scene.cleanup();
    throw error;
  }
};

const sectionOf = (
  scene: Awaited<ReturnType<typeof buildScene>>,
  product: FiligranProduct
) => {
  const section = scene.sections.find(
    (candidate) => candidate.product === product
  );
  if (!section) {
    throw new Error(`The scene has no ${product} section`);
  }
  return section;
};

const givenReleasesUser = async (
  scene: ReleasesScene,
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

const REFUSED_OUTSIDE_THE_RELEASES_SERVICE = {
  anonymous: UnauthenticatedErrorCode.Unauthenticated,
  filigranMember: NotFoundErrorCode.NotFound,
  'filigranMember.token': NotFoundErrorCode.NotFound,
  secondOrgaAdmin: NotFoundErrorCode.NotFound,
  'secondOrgaAdmin.token': NotFoundErrorCode.NotFound,
  platformAdmin: 'allowed',
  ...TestHelper.expectedAccess.MACHINES_REFUSED,
  otherPortalCapabilitiesHolder: NotFoundErrorCode.NotFound,
  otherOrganizationCapabilitiesHolder: NotFoundErrorCode.NotFound,
} as const;

const buildEpicsScene = async () => {
  const scene = await buildReleasesScene();
  try {
    const epic = await TestHelper.epic.create({
      uploader_id: ADMIN_UUID,
      products: [FiligranProduct.Xtmone],
    });
    if (!epic) {
      throw new Error('The epic was not created');
    }
    scene.onCleanup(() => TestHelper.epic.delete({ id: epic.id }));
    return {
      ...scene,
      variables: { product: FiligranProduct.Xtmone },
      expectedData: {
        productReleaseEpics: [{ id: toGlobalId('Epic', epic.id) }],
      },
    };
  } catch (error) {
    await scene.cleanup();
    throw error;
  }
};

const buildCreationScene = async () => {
  const scene = await buildReleasesScene();
  scene.onCleanup(() =>
    TestHelper.productRelease.delete({ status: ProductReleaseStatus.Draft })
  );
  return scene;
};

const updateVariablesOf = (id: string) => ({
  id,
  description: SECTION_DESCRIPTION,
  epicIds: [],
});

describe('productReleaseEpics query', () => {
  TestHelper.expectAccessMatrix({
    operation: PRODUCT_RELEASE_EPICS,
    guarded: () => vi.spyOn(ProductReleaseDomain, 'loadSelectableEpics'),
    expected: REFUSED_OUTSIDE_THE_RELEASES_SERVICE,
    prepare: async () => {
      const scene = await buildEpicsScene();
      return {
        variables: scene.variables,
        expectedData: scene.expectedData,
        cleanup: scene.cleanup,
      };
    },
  });
});

describe('createProductRelease mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: CREATE_PRODUCT_RELEASE,
    guarded: () => vi.spyOn(ProductReleaseDomain, 'insertDraftProductRelease'),
    expected: REFUSED_OUTSIDE_THE_RELEASES_SERVICE,
    prepare: async () => {
      const scene = await buildCreationScene();
      return {
        variables: {},
        expectedData: { createProductRelease: { title: null } },
        cleanup: scene.cleanup,
      };
    },
  });
});

describe('updateProductReleaseSection mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: UPDATE_PRODUCT_RELEASE_SECTION,
    guarded: () => vi.spyOn(ProductReleaseApp, 'updateSection'),
    expected: REFUSED_OUTSIDE_THE_RELEASES_SERVICE,
    prepare: async () => {
      const scene = await buildScene();
      return {
        variables: updateVariablesOf(
          sectionOf(scene, FiligranProduct.Opencti).id
        ),
        expectedData: {
          updateProductReleaseSection: { description: SECTION_DESCRIPTION },
        },
        cleanup: scene.cleanup,
      };
    },
  });
});

describe('product release operations as a member of the releases service', () => {
  const executeAsUser = TestHelper.useGraphqlAsUser();
  const cleanups: Cleanup[] = [];

  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse()) {
      await cleanup();
    }
  });

  const track = <Scene extends { cleanup: Cleanup }>(scene: Scene) => {
    cleanups.push(scene.cleanup);
    return scene;
  };

  it.each(MANAGE_CAPABILITIES)(
    'should answer the epics of a product when the member holds %s',
    async (capability) => {
      // Given
      const scene = track(await buildEpicsScene());
      const userId = await givenReleasesUser(scene, capability);

      // When
      const { data, errors } = await executeAsUser(
        userId,
        PRODUCT_RELEASE_EPICS,
        scene.variables
      );

      // Then
      expect(errors).toBeUndefined();
      expect(data).toMatchObject(scene.expectedData);
    }
  );

  it.each(PRODUCT_MANAGER_CAPABILITIES)(
    'should create the draft when the member holds $capability',
    async ({ capability }) => {
      // Given
      const scene = track(await buildCreationScene());
      const userId = await givenReleasesUser(scene, capability);

      // When
      const { data, errors } = await executeAsUser(
        userId,
        CREATE_PRODUCT_RELEASE,
        {}
      );

      // Then
      expect(errors).toBeUndefined();
      expect(data).toMatchObject({ createProductRelease: { title: null } });
    }
  );

  it('should refuse to create the draft with MISSING_CAPABILITY_ON_SERVICE when the member holds MANAGE_MARKETING', async () => {
    // Given
    const scene = track(await buildCreationScene());
    const userId = await givenReleasesUser(
      scene,
      ServiceRestriction.ManageMarketing
    );
    const guarded = vi.spyOn(ProductReleaseDomain, 'insertDraftProductRelease');

    // When
    const { errors } = await executeAsUser(userId, CREATE_PRODUCT_RELEASE, {});

    // Then
    expect(errors?.[0]?.message).toBe(
      ForbiddenErrorCode.MissingCapabilityOnService
    );
    expect(guarded).not.toHaveBeenCalled();
  });

  it.each(PRODUCT_MANAGER_CAPABILITIES)(
    'should update the $product section when the member holds $capability',
    async ({ product, capability }) => {
      // Given
      const scene = track(await buildScene());
      const userId = await givenReleasesUser(scene, capability);

      // When
      const { data, errors } = await executeAsUser(
        userId,
        UPDATE_PRODUCT_RELEASE_SECTION,
        updateVariablesOf(sectionOf(scene, product).id)
      );

      // Then
      expect(errors).toBeUndefined();
      expect(data).toMatchObject({
        updateProductReleaseSection: { description: SECTION_DESCRIPTION },
      });
    }
  );

  it.each([
    {
      label: 'the capability of another product',
      capability: ServiceRestriction.ManageOpenaev,
    },
    {
      label: 'MANAGE_MARKETING',
      capability: ServiceRestriction.ManageMarketing,
    },
  ] as const)(
    'should refuse to update the OpenCTI section with MISSING_CAPABILITY_ON_SERVICE when the member holds $label',
    async ({ capability }) => {
      // Given
      const scene = track(await buildScene());
      const userId = await givenReleasesUser(scene, capability);
      const guarded = vi.spyOn(ProductReleaseApp, 'updateSection');

      // When
      const { errors } = await executeAsUser(
        userId,
        UPDATE_PRODUCT_RELEASE_SECTION,
        updateVariablesOf(sectionOf(scene, FiligranProduct.Opencti).id)
      );

      // Then
      expect(errors?.[0]?.message).toBe(
        ForbiddenErrorCode.MissingCapabilityOnService
      );
      expect(guarded).not.toHaveBeenCalled();
    }
  );
});

describe('updateProductReleaseSection mutation as a platform admin', () => {
  const executeAs = TestHelper.useGraphqlAs();
  const cleanups: Cleanup[] = [];

  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse()) {
      await cleanup();
    }
  });

  it.each(ProductReleaseProducts)(
    'should update the %s section',
    async (product) => {
      // Given
      const scene = await buildScene();
      cleanups.push(scene.cleanup);

      // When
      const { data, errors } = await executeAs(
        'platformAdmin',
        UPDATE_PRODUCT_RELEASE_SECTION,
        updateVariablesOf(sectionOf(scene, product).id)
      );

      // Then
      expect(errors).toBeUndefined();
      expect(data).toMatchObject({
        updateProductReleaseSection: { description: SECTION_DESCRIPTION },
      });
    }
  );

  it.each([
    { label: 'unknown', id: UNKNOWN_SECTION_ID },
    { label: 'not a uuid', id: 'not-a-uuid' },
  ])(
    'should refuse with NOT_FOUND when the section id is $label',
    async ({ id }) => {
      // Given
      const guarded = vi.spyOn(ProductReleaseApp, 'updateSection');

      // When
      const { errors } = await executeAs(
        'platformAdmin',
        UPDATE_PRODUCT_RELEASE_SECTION,
        updateVariablesOf(id)
      );

      // Then
      expect(errors?.[0]?.message).toBe(NotFoundErrorCode.NotFound);
      expect(guarded).not.toHaveBeenCalled();
    }
  );
});

describe('new product release operations when PRODUCT_RELEASE is disabled', () => {
  const executeAs = TestHelper.useGraphqlAs();

  it.each([
    {
      operation: PRODUCT_RELEASE_EPICS,
      variables: { product: FiligranProduct.Opencti },
      guarded: () => vi.spyOn(ProductReleaseDomain, 'loadSelectableEpics'),
    },
    {
      operation: CREATE_PRODUCT_RELEASE,
      variables: {},
      guarded: () =>
        vi.spyOn(ProductReleaseDomain, 'insertDraftProductRelease'),
    },
    {
      operation: UPDATE_PRODUCT_RELEASE_SECTION,
      variables: updateVariablesOf(UNKNOWN_SECTION_ID),
      guarded: () => vi.spyOn(ProductReleaseApp, 'updateSection'),
    },
  ])(
    'should refuse $operation with NOT_FOUND when the caller is a platform admin',
    async ({ operation, variables, guarded }) => {
      // Given
      vi.spyOn(FeatureFlagUtil, 'isFeatureEnabled').mockReturnValue(false);
      const spy = guarded();

      // When
      const { errors } = await executeAs('platformAdmin', operation, variables);

      // Then
      expect(errors?.[0]?.message).toBe(NotFoundErrorCode.NotFound);
      expect(spy).not.toHaveBeenCalled();
    }
  );
});
