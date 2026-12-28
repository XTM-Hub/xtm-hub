import { toGlobalId } from 'graphql-relay/node/node.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TestHelper, type Cleanup } from '../../../tests/helper/test.helper';
import { TEST_ORGANIZATIONS } from '../../../tests/tests.const';
import {
  FeatureFlag,
  FiligranProduct,
  NewsFeedItemType,
  ProductReleaseStatus,
  ServiceRestriction,
  Timeline,
} from '../../__generated__/resolvers-types';
import portalConfig from '../../config';
import { EpicId } from '../../model/kanel/public/Epic';
import {
  ADMIN_UUID,
  XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID,
} from '../../portal.const';
import { PgBossProducer } from '../../thirdparty/pgboss/producer';
import {
  BadRequestErrorCode,
  ForbiddenErrorCode,
  NotFoundErrorCode,
  UnauthenticatedErrorCode,
} from '../../utils/error/error.code';
import * as FeatureFlagUtil from '../../utils/feature-flag.util';
import { ProductReleaseApp } from './product-release.app';
import {
  ProductReleaseFirstShareBaselineVersion,
  ProductReleaseProducts,
} from './product-release.const';
import { ProductReleaseDomain } from './product-release.domain';

const DRAFT_PRODUCT_RELEASE = '{ draftProductRelease { id } }';
const CREATE_PRODUCT_RELEASE = 'mutation { createProductRelease { title } }';
const UPDATE_PRODUCT_RELEASE_SECTION = `mutation ($id: ID!, $description: String!, $epicIds: [ID!]!) {
  updateProductReleaseSection(id: $id, description: $description, epicIds: $epicIds) { description }
}`;
const UPDATE_PRODUCT_RELEASE_MARKETING = `mutation ($id: ID!, $title: String!, $description: String!) {
  updateProductReleaseMarketing(id: $id, title: $title, description: $description) { title }
}`;
const PUBLISH_PRODUCT_RELEASE = `mutation ($id: ID!, $title: String!, $description: String!) {
  publishProductRelease(id: $id, title: $title, description: $description) { title }
}`;
const UPLOAD_PRODUCT_RELEASE_SECTION_IMAGE = `mutation ($id: ID!, $document: Upload!) {
  uploadProductReleaseSectionImage(id: $id, document: $document)
}`;
const UPLOAD_PRODUCT_RELEASE_MARKETING_IMAGE = `mutation ($id: ID!, $document: Upload!) {
  uploadProductReleaseMarketingImage(id: $id, document: $document)
}`;
const IMAGE_URL =
  '/productRelease/images/RG9jdW1lbnQ6NWYwYzFhMmItM2M0ZC00ZTVmLThhNmItN2M4ZDllMGYxYTJi';
const SHARE_PRODUCT_RELEASE_SECTION = `mutation ($id: ID!) {
  shareProductReleaseSection(id: $id) { product }
}`;
const SECTION_DESCRIPTION = '<p>What is new</p>';
const BASELINE_VERSION = '7.261101.0';
const UNKNOWN_SECTION_ID = '0f1e2d3c-4b5a-4987-8a6b-5c4d3e2f1a0b';
const UNKNOWN_RELEASE_ID = '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';
const MARKETING_TITLE = 'December release';
const MARKETING_DESCRIPTION = '## What is new';
const MARKETING_SHARED_AT = new Date('2026-12-10T10:00:00.000Z');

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

// Every MANAGE_* capability against every product section: only the capability of the product writes its section
const SECTION_WRITER_MATRIX = [
  ...PRODUCT_MANAGER_CAPABILITIES.map(({ capability }) => capability),
  ServiceRestriction.ManageMarketing,
].flatMap((capability) =>
  ProductReleaseProducts.map((product) => ({
    capability,
    product,
    allowed: PRODUCT_MANAGER_CAPABILITIES.some(
      (manager) =>
        manager.capability === capability && manager.product === product
    ),
  }))
);

const buildScene = async ({ sharedAt }: { sharedAt?: Date } = {}) => {
  const scene = await TestHelper.releasesScene.create();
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
          shared_at: sharedAt,
        })
      );
    }
    return {
      ...scene,
      draft,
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

const spyOnDraft = () =>
  vi.spyOn(ProductReleaseDomain, 'loadDraftProductRelease');

const baselines = { ...ProductReleaseFirstShareBaselineVersion };

beforeEach(() => {
  for (const product of ProductReleaseProducts) {
    ProductReleaseFirstShareBaselineVersion[product] = BASELINE_VERSION;
  }
  vi.spyOn(PgBossProducer, 'send').mockResolvedValue('job-id');
  vi.spyOn(FeatureFlagUtil, 'isFeatureEnabled').mockImplementation(
    (flag) => flag === FeatureFlag.ProductRelease
  );
});

afterEach(() => {
  Object.assign(ProductReleaseFirstShareBaselineVersion, baselines);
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

  it.each(TestHelper.releasesScene.manageCapabilities)(
    'should answer the draft when the member holds %s',
    async (capability) => {
      // Given
      const scene = await givenScene();
      const userId = await TestHelper.releasesScene.createMember(
        scene,
        capability
      );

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
    const userId = await TestHelper.releasesScene.createMember(
      scene,
      ServiceRestriction.Access
    );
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

const buildCreationScene = async () => {
  const scene = await TestHelper.releasesScene.create();
  scene.onCleanup(() =>
    TestHelper.productRelease.delete({ status: ProductReleaseStatus.Draft })
  );
  return scene;
};

const buildShareScene = async () => {
  const scene = await TestHelper.releasesScene.create();
  try {
    const epicIds: EpicId[] = [];
    const draft = await TestHelper.productRelease.create({
      status: ProductReleaseStatus.Draft,
    });
    // The release goes first, with its sections and their links: an epic stays restricted while a section links it
    const deleteReleaseAndEpics = async () => {
      await TestHelper.productRelease.delete({ id: draft.id });
      for (const id of epicIds.splice(0)) {
        await TestHelper.epic.delete({ id });
      }
    };
    scene.onCleanup(deleteReleaseAndEpics);
    const sections = [];
    for (const product of ProductReleaseProducts) {
      const section = await TestHelper.productReleaseSection.create({
        product_release_id: draft.id,
        product,
        description: SECTION_DESCRIPTION,
      });
      const epic = await TestHelper.epic.create({
        products: [product],
        timeline: Timeline.Now,
        uploader_id: ADMIN_UUID,
      });
      epicIds.push(epic!.id);
      await TestHelper.productReleaseSectionEpic.create({
        product_release_section_id: section.id,
        epic_id: epic!.id,
      });
      sections.push(section);
    }
    return { ...scene, sections, deleteReleaseAndEpics };
  } catch (error) {
    await scene.cleanup();
    throw error;
  }
};

const updateVariablesOf = (id: string) => ({
  id,
  description: SECTION_DESCRIPTION,
  epicIds: [],
});

const marketingVariablesOf = (id: string) => ({
  id,
  title: MARKETING_TITLE,
  description: MARKETING_DESCRIPTION,
});

const MARKETING_OPERATIONS = [
  {
    name: 'updateProductReleaseMarketing',
    operation: UPDATE_PRODUCT_RELEASE_MARKETING,
    guarded: () => vi.spyOn(ProductReleaseApp, 'updateMarketing'),
  },
  {
    name: 'publishProductRelease',
    operation: PUBLISH_PRODUCT_RELEASE,
    guarded: () => vi.spyOn(ProductReleaseApp, 'publishProductRelease'),
  },
] as const;

describe('createProductRelease mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: CREATE_PRODUCT_RELEASE,
    guarded: () => vi.spyOn(ProductReleaseDomain, 'insertDraftProductRelease'),
    expected: TestHelper.releasesScene.refusedOutsideTheService,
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
    expected: TestHelper.releasesScene.refusedOutsideTheService,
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

describe('shareProductReleaseSection mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: SHARE_PRODUCT_RELEASE_SECTION,
    guarded: () => vi.spyOn(ProductReleaseApp, 'shareSection'),
    expected: TestHelper.releasesScene.refusedOutsideTheService,
    prepare: async () => {
      const scene = await buildShareScene();
      return {
        variables: { id: sectionOf(scene, FiligranProduct.Opencti).id },
        expectedData: {
          shareProductReleaseSection: { product: FiligranProduct.Opencti },
        },
        cleanup: scene.cleanup,
      };
    },
  });
});

describe('shareProductReleaseSection mutation as a member of the releases service', () => {
  const executeAsUser = TestHelper.useGraphqlAsUser();
  const cleanups: Cleanup[] = [];

  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse()) {
      await cleanup();
    }
  });

  const shareAsHolderOf = async (
    capability: (typeof TestHelper.releasesScene.manageCapabilities)[number],
    product: FiligranProduct
  ) => {
    const scene = await buildShareScene();
    cleanups.push(scene.cleanup);
    const userId = await TestHelper.releasesScene.createMember(
      scene,
      capability
    );
    // Sharing makes the member the updater of the epics: they go before the member does
    scene.onCleanup(scene.deleteReleaseAndEpics);
    return executeAsUser(userId, SHARE_PRODUCT_RELEASE_SECTION, {
      id: sectionOf(scene, product).id,
    });
  };

  it.each(SECTION_WRITER_MATRIX.filter(({ allowed }) => allowed))(
    'should share the $product section when the member holds $capability',
    async ({ capability, product }) => {
      // When
      const { data, errors } = await shareAsHolderOf(capability, product);

      // Then
      expect(errors).toBeUndefined();
      expect(data).toMatchObject({ shareProductReleaseSection: { product } });
    }
  );

  it.each(SECTION_WRITER_MATRIX.filter(({ allowed }) => !allowed))(
    'should refuse to share the $product section with MISSING_CAPABILITY_ON_SERVICE when the member holds $capability',
    async ({ capability, product }) => {
      // Given
      const guarded = vi.spyOn(ProductReleaseApp, 'shareSection');

      // When
      const { errors } = await shareAsHolderOf(capability, product);

      // Then
      expect(errors?.[0]?.message).toBe(
        ForbiddenErrorCode.MissingCapabilityOnService
      );
      expect(guarded).not.toHaveBeenCalled();
    }
  );
});

describe('shareProductReleaseSection mutation as a platform admin', () => {
  const executeAs = TestHelper.useGraphqlAs();
  const cleanups: Cleanup[] = [];

  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse()) {
      await cleanup();
    }
  });

  it.each(ProductReleaseProducts)(
    'should share the %s section',
    async (product) => {
      // Given
      const scene = await buildShareScene();
      cleanups.push(scene.cleanup);

      // When
      const { data, errors } = await executeAs(
        'platformAdmin',
        SHARE_PRODUCT_RELEASE_SECTION,
        { id: sectionOf(scene, product).id }
      );

      // Then
      expect(errors).toBeUndefined();
      expect(data).toMatchObject({ shareProductReleaseSection: { product } });
    }
  );

  it('should refuse with PRODUCT_RELEASE_SECTION_SHARED when the section is already shared', async () => {
    // Given
    const scene = await buildShareScene();
    cleanups.push(scene.cleanup);
    const variables = { id: sectionOf(scene, FiligranProduct.Opencti).id };
    await executeAs('platformAdmin', SHARE_PRODUCT_RELEASE_SECTION, variables);

    // When
    const { errors } = await executeAs(
      'platformAdmin',
      SHARE_PRODUCT_RELEASE_SECTION,
      variables
    );

    // Then
    expect(errors?.[0]?.message).toBe(
      BadRequestErrorCode.ProductReleaseSectionShared
    );
  });

  it.each([
    { label: 'unknown', id: UNKNOWN_SECTION_ID },
    { label: 'not a uuid', id: 'not-a-uuid' },
  ])(
    'should refuse with NOT_FOUND when the section id is $label',
    async ({ id }) => {
      // Given
      const guarded = vi.spyOn(ProductReleaseApp, 'shareSection');

      // When
      const { errors } = await executeAs(
        'platformAdmin',
        SHARE_PRODUCT_RELEASE_SECTION,
        { id }
      );

      // Then
      expect(errors?.[0]?.message).toBe(NotFoundErrorCode.NotFound);
      expect(guarded).not.toHaveBeenCalled();
    }
  );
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

  it.each(PRODUCT_MANAGER_CAPABILITIES)(
    'should create the draft when the member holds $capability',
    async ({ capability }) => {
      // Given
      const scene = track(await buildCreationScene());
      const userId = await TestHelper.releasesScene.createMember(
        scene,
        capability
      );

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
    const userId = await TestHelper.releasesScene.createMember(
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
      const userId = await TestHelper.releasesScene.createMember(
        scene,
        capability
      );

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
      const userId = await TestHelper.releasesScene.createMember(
        scene,
        capability
      );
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

  it.each(MARKETING_OPERATIONS)(
    'should answer $name when the member holds MANAGE_MARKETING',
    async ({ name, operation }) => {
      // Given
      vi.spyOn(PgBossProducer, 'send').mockResolvedValue('job-id');
      const scene = track(await buildScene({ sharedAt: MARKETING_SHARED_AT }));
      const userId = await TestHelper.releasesScene.createMember(
        scene,
        ServiceRestriction.ManageMarketing
      );

      // When
      const { data, errors } = await executeAsUser(
        userId,
        operation,
        marketingVariablesOf(scene.draft.id)
      );

      // Then
      expect(errors).toBeUndefined();
      expect(data).toMatchObject({ [name]: { title: MARKETING_TITLE } });
    }
  );

  it.each(
    MARKETING_OPERATIONS.map((marketingOperation) => ({
      ...marketingOperation,
      capability: ServiceRestriction.ManageOpencti,
    }))
  )(
    'should refuse $name with MISSING_CAPABILITY_ON_SERVICE when the member holds $capability',
    async ({ operation, guarded, capability }) => {
      // Given
      const scene = track(await buildScene({ sharedAt: MARKETING_SHARED_AT }));
      const userId = await TestHelper.releasesScene.createMember(
        scene,
        capability
      );
      const spy = guarded();

      // When
      const { errors } = await executeAsUser(
        userId,
        operation,
        marketingVariablesOf(scene.draft.id)
      );

      // Then
      expect(errors?.[0]?.message).toBe(
        ForbiddenErrorCode.MissingCapabilityOnService
      );
      expect(spy).not.toHaveBeenCalled();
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

describe('updateProductReleaseMarketing mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: UPDATE_PRODUCT_RELEASE_MARKETING,
    guarded: () => vi.spyOn(ProductReleaseApp, 'updateMarketing'),
    expected: TestHelper.releasesScene.refusedOutsideTheService,
    prepare: async () => {
      const scene = await buildScene({ sharedAt: MARKETING_SHARED_AT });
      return {
        variables: marketingVariablesOf(scene.draft.id),
        expectedData: {
          updateProductReleaseMarketing: { title: MARKETING_TITLE },
        },
        cleanup: scene.cleanup,
      };
    },
  });
});

describe('publishProductRelease mutation', () => {
  beforeEach(() => {
    vi.spyOn(PgBossProducer, 'send').mockResolvedValue('job-id');
  });

  afterEach(async () => {
    await TestHelper.newsFeed.deleteItem({
      type: NewsFeedItemType.ProductRelease,
    });
  });

  TestHelper.expectAccessMatrix({
    operation: PUBLISH_PRODUCT_RELEASE,
    guarded: () => vi.spyOn(ProductReleaseApp, 'publishProductRelease'),
    expected: TestHelper.releasesScene.refusedOutsideTheService,
    prepare: async () => {
      const scene = await buildScene({ sharedAt: MARKETING_SHARED_AT });
      return {
        variables: marketingVariablesOf(scene.draft.id),
        expectedData: { publishProductRelease: { title: MARKETING_TITLE } },
        cleanup: scene.cleanup,
      };
    },
  });
});

const givenUploadVariables = async (id: string) => {
  const { default: Upload } = await import('graphql-upload/Upload.mjs');
  const document = new Upload();
  document.resolve({
    filename: 'diagram.png',
    mimetype: 'image/png',
    encoding: '7bit',
    createReadStream: () => {
      throw new Error('The image is not read');
    },
  });
  return { id, document };
};

describe('uploadProductReleaseSectionImage mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: UPLOAD_PRODUCT_RELEASE_SECTION_IMAGE,
    guarded: () =>
      vi
        .spyOn(ProductReleaseApp, 'uploadSectionImage')
        .mockResolvedValue(IMAGE_URL),
    expected: TestHelper.releasesScene.refusedOutsideTheService,
    prepare: async () => {
      const scene = await buildScene();
      return {
        variables: await givenUploadVariables(
          sectionOf(scene, FiligranProduct.Opencti).id
        ),
        expectedData: { uploadProductReleaseSectionImage: IMAGE_URL },
        cleanup: scene.cleanup,
      };
    },
  });
});

describe('uploadProductReleaseMarketingImage mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: UPLOAD_PRODUCT_RELEASE_MARKETING_IMAGE,
    guarded: () =>
      vi
        .spyOn(ProductReleaseApp, 'uploadMarketingImage')
        .mockResolvedValue(IMAGE_URL),
    expected: TestHelper.releasesScene.refusedOutsideTheService,
    prepare: async () => {
      const scene = await buildScene({ sharedAt: MARKETING_SHARED_AT });
      return {
        variables: await givenUploadVariables(scene.draft.id),
        expectedData: { uploadProductReleaseMarketingImage: IMAGE_URL },
        cleanup: scene.cleanup,
      };
    },
  });
});

describe('release image uploads as a member of the releases service', () => {
  const executeAsUser = TestHelper.useGraphqlAsUser();
  const cleanups: Cleanup[] = [];

  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse()) {
      await cleanup();
    }
  });

  it('should upload an image when the member manages the product of the section', async () => {
    // Given
    vi.spyOn(ProductReleaseApp, 'uploadSectionImage').mockResolvedValue(
      IMAGE_URL
    );
    const scene = await buildScene();
    cleanups.push(scene.cleanup);
    const userId = await TestHelper.releasesScene.createMember(
      scene,
      ServiceRestriction.ManageOpencti
    );

    // When
    const { data, errors } = await executeAsUser(
      userId,
      UPLOAD_PRODUCT_RELEASE_SECTION_IMAGE,
      await givenUploadVariables(sectionOf(scene, FiligranProduct.Opencti).id)
    );

    // Then
    expect(errors).toBeUndefined();
    expect(data).toEqual({ uploadProductReleaseSectionImage: IMAGE_URL });
  });

  it('should upload an image to the release when the member holds MANAGE_MARKETING', async () => {
    // Given
    vi.spyOn(ProductReleaseApp, 'uploadMarketingImage').mockResolvedValue(
      IMAGE_URL
    );
    const scene = await buildScene({ sharedAt: MARKETING_SHARED_AT });
    cleanups.push(scene.cleanup);
    const userId = await TestHelper.releasesScene.createMember(
      scene,
      ServiceRestriction.ManageMarketing
    );

    // When
    const { data, errors } = await executeAsUser(
      userId,
      UPLOAD_PRODUCT_RELEASE_MARKETING_IMAGE,
      await givenUploadVariables(scene.draft.id)
    );

    // Then
    expect(errors).toBeUndefined();
    expect(data).toEqual({ uploadProductReleaseMarketingImage: IMAGE_URL });
  });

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
    'should refuse to upload to the OpenCTI section with MISSING_CAPABILITY_ON_SERVICE when the member holds $label',
    async ({ capability }) => {
      // Given
      const scene = await buildScene();
      cleanups.push(scene.cleanup);
      const userId = await TestHelper.releasesScene.createMember(
        scene,
        capability
      );
      const guarded = vi.spyOn(ProductReleaseApp, 'uploadSectionImage');

      // When
      const { errors } = await executeAsUser(
        userId,
        UPLOAD_PRODUCT_RELEASE_SECTION_IMAGE,
        await givenUploadVariables(sectionOf(scene, FiligranProduct.Opencti).id)
      );

      // Then
      expect(errors?.[0]?.message).toBe(
        ForbiddenErrorCode.MissingCapabilityOnService
      );
      expect(guarded).not.toHaveBeenCalled();
    }
  );

  it('should refuse to upload to the release with MISSING_CAPABILITY_ON_SERVICE when the member holds a product capability', async () => {
    // Given
    const scene = await buildScene({ sharedAt: MARKETING_SHARED_AT });
    cleanups.push(scene.cleanup);
    const userId = await TestHelper.releasesScene.createMember(
      scene,
      ServiceRestriction.ManageOpencti
    );
    const guarded = vi.spyOn(ProductReleaseApp, 'uploadMarketingImage');

    // When
    const { errors } = await executeAsUser(
      userId,
      UPLOAD_PRODUCT_RELEASE_MARKETING_IMAGE,
      await givenUploadVariables(scene.draft.id)
    );

    // Then
    expect(errors?.[0]?.message).toBe(
      ForbiddenErrorCode.MissingCapabilityOnService
    );
    expect(guarded).not.toHaveBeenCalled();
  });
});

describe('release marketing operations as a platform admin', () => {
  const executeAs = TestHelper.useGraphqlAs();

  it.each(
    MARKETING_OPERATIONS.map((marketingOperation) => ({
      ...marketingOperation,
      label: 'not a uuid',
      id: 'not-a-uuid',
    }))
  )(
    'should refuse $name with INVALID_IDENTIFIER when the release id is $label',
    async ({ operation, guarded, id }) => {
      // Given
      const spy = guarded();

      // When
      const { errors } = await executeAs(
        'platformAdmin',
        operation,
        marketingVariablesOf(id)
      );

      // Then
      expect(errors?.[0]?.message).toBe(BadRequestErrorCode.InvalidIdentifier);
      expect(spy).not.toHaveBeenCalled();
    }
  );
});

describe('new product release operations when PRODUCT_RELEASE is disabled', () => {
  const executeAs = TestHelper.useGraphqlAs();

  it.each([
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
    ...MARKETING_OPERATIONS.map(({ operation, guarded }) => ({
      operation,
      variables: marketingVariablesOf(UNKNOWN_RELEASE_ID),
      guarded,
    })),
    {
      operation: SHARE_PRODUCT_RELEASE_SECTION,
      variables: { id: UNKNOWN_SECTION_ID },
      guarded: () => vi.spyOn(ProductReleaseApp, 'shareSection'),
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

describe('release image uploads when PRODUCT_RELEASE is disabled', () => {
  const executeAs = TestHelper.useGraphqlAs();

  it.each([
    {
      operation: UPLOAD_PRODUCT_RELEASE_SECTION_IMAGE,
      id: UNKNOWN_SECTION_ID,
      guarded: () => vi.spyOn(ProductReleaseApp, 'uploadSectionImage'),
    },
    {
      operation: UPLOAD_PRODUCT_RELEASE_MARKETING_IMAGE,
      id: UNKNOWN_RELEASE_ID,
      guarded: () => vi.spyOn(ProductReleaseApp, 'uploadMarketingImage'),
    },
  ])(
    'should refuse $operation with NOT_FOUND when the caller is a platform admin',
    async ({ operation, id, guarded }) => {
      // Given
      vi.spyOn(FeatureFlagUtil, 'isFeatureEnabled').mockReturnValue(false);
      const spy = guarded();

      // When
      const { errors } = await executeAs(
        'platformAdmin',
        operation,
        await givenUploadVariables(id)
      );

      // Then
      expect(errors?.[0]?.message).toBe(NotFoundErrorCode.NotFound);
      expect(spy).not.toHaveBeenCalled();
    }
  );
});

const PRODUCT_RELEASES = `{
  productReleases(first: 10) { edges { node { id } } }
}`;

const PUBLISHED_AT = new Date('2026-12-20T10:00:00.000Z');

// A scene of the releases service the organization does not subscribe to
const buildUnsubscribedScene = () => {
  const cleanups: Cleanup[] = [];
  return {
    onCleanup: (run: Cleanup) => cleanups.push(run),
    cleanup: async () => {
      for (const run of cleanups.splice(0).reverse()) {
        await run();
      }
    },
  };
};

const buildPublishedScene = async ({ subscribed = true } = {}) => {
  const scene = subscribed
    ? await TestHelper.releasesScene.create()
    : buildUnsubscribedScene();
  try {
    const published = await TestHelper.productRelease.create({
      status: ProductReleaseStatus.Published,
      external_published_at: PUBLISHED_AT,
    });
    scene.onCleanup(() =>
      TestHelper.productRelease.delete({ id: published.id })
    );
    return {
      ...scene,
      published,
      publishedExpectedData: {
        productReleases: {
          edges: [{ node: { id: toGlobalId('ProductRelease', published.id) } }],
        },
      },
    };
  } catch (error) {
    await scene.cleanup();
    throw error;
  }
};

const setReleasesServicePublic = (scene: {
  onCleanup: (run: Cleanup) => number;
}) =>
  TestHelper.serviceInstance
    .update({ id: XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID }, { public: true })
    .then(() =>
      scene.onCleanup(() =>
        TestHelper.serviceInstance.update(
          { id: XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID },
          { public: false }
        )
      )
    );

const spyOnPublished = () =>
  vi.spyOn(ProductReleaseDomain, 'loadPublishedProductReleases');

describe('productReleases query while the service is hidden and the organization subscribes to it', () => {
  TestHelper.expectAccessMatrix({
    operation: PRODUCT_RELEASES,
    guarded: spyOnPublished,
    expected: {
      anonymous: UnauthenticatedErrorCode.Unauthenticated,
      filigranMember: 'allowed',
      'filigranMember.token': 'allowed',
      secondOrgaAdmin: NotFoundErrorCode.NotFound,
      'secondOrgaAdmin.token': NotFoundErrorCode.NotFound,
      platformAdmin: 'allowed',
      ...TestHelper.expectedAccess.MACHINES_REFUSED,
      otherPortalCapabilitiesHolder: 'allowed',
      otherOrganizationCapabilitiesHolder: 'allowed',
    },
    prepare: async () => {
      const scene = await buildPublishedScene();
      return {
        variables: {},
        expectedData: scene.publishedExpectedData,
        cleanup: scene.cleanup,
      };
    },
  });
});

describe('productReleases query while the service is hidden and nobody subscribes to it', () => {
  TestHelper.expectAccessMatrix({
    operation: PRODUCT_RELEASES,
    guarded: spyOnPublished,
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
      const scene = await buildPublishedScene({ subscribed: false });
      return {
        variables: {},
        expectedData: scene.publishedExpectedData,
        cleanup: scene.cleanup,
      };
    },
  });
});

describe('productReleases query once the service is public', () => {
  TestHelper.expectAccessMatrix({
    operation: PRODUCT_RELEASES,
    guarded: spyOnPublished,
    expected: TestHelper.expectedAccess.PUBLIC,
    prepare: async () => {
      const scene = await buildPublishedScene();
      try {
        await setReleasesServicePublic(scene);
      } catch (error) {
        await scene.cleanup();
        throw error;
      }
      return {
        variables: {},
        expectedData: scene.publishedExpectedData,
        cleanup: scene.cleanup,
      };
    },
  });
});

describe('productReleases query as a member of the hidden releases service', () => {
  const executeAsUser = TestHelper.useGraphqlAsUser();
  const cleanups: Cleanup[] = [];

  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse()) {
      await cleanup();
    }
  });

  it('should answer the published releases when the member holds no capability on the service', async () => {
    // Given
    const scene = await buildPublishedScene();
    cleanups.push(scene.cleanup);
    const { user } = await TestHelper.user.insertInOrganization(
      TEST_ORGANIZATIONS.FILIGRAN.ID
    );
    scene.onCleanup(async () => {
      await TestHelper.user_Organization.delete({ user_id: user.id });
      await TestHelper.user.delete({ id: user.id });
    });

    // When
    const { data, errors } = await executeAsUser(user.id, PRODUCT_RELEASES, {});

    // Then
    expect(errors).toBeUndefined();
    expect(data).toMatchObject(scene.publishedExpectedData);
  });
});

describe('productReleases query when PRODUCT_RELEASE is disabled', () => {
  const executeAs = TestHelper.useGraphqlAs();
  const cleanups: Cleanup[] = [];

  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse()) {
      await cleanup();
    }
  });

  it.each(['platformAdmin', 'anonymous'] as const)(
    'should refuse with NOT_FOUND when the caller is %s, even on a public service',
    async (persona) => {
      // Given
      vi.spyOn(FeatureFlagUtil, 'isFeatureEnabled').mockReturnValue(false);
      const scene = await buildScene();
      cleanups.push(scene.cleanup);
      await setReleasesServicePublic(scene);
      const guarded = spyOnPublished();

      // When
      const { errors } = await executeAs(persona, PRODUCT_RELEASES, {});

      // Then
      expect(errors?.[0]?.message).toBe(NotFoundErrorCode.NotFound);
      expect(guarded).not.toHaveBeenCalled();
    }
  );
});

const PRODUCT_RELEASE_TEAMS_CHANNELS =
  '{ productReleaseTeamsChannels { product url } }';
const OPENCTI_CHANNEL_URL =
  'https://teams.microsoft.com/l/channel/19%3Aopencti%40thread.tacv2/channel?groupId=opencti-group';

const channels = portalConfig.product_release_teams_channels;
const initialChannels = { ...channels };

// Only OpenCTI is configured, whatever the local config defines for the other products
const configureOpenctiChannel = () => {
  beforeEach(() => {
    for (const product of ProductReleaseProducts) {
      channels[product] = { channel_id: '', group_id: '' };
    }
    channels[FiligranProduct.Opencti] = {
      channel_id: '19:opencti@thread.tacv2',
      group_id: 'opencti-group',
    };
  });
  afterEach(() => {
    Object.assign(channels, initialChannels);
  });
};

const teamsChannelsData = {
  productReleaseTeamsChannels: ProductReleaseProducts.map((product) => ({
    product,
    url: product === FiligranProduct.Opencti ? OPENCTI_CHANNEL_URL : null,
  })),
};

describe('productReleaseTeamsChannels query', () => {
  configureOpenctiChannel();

  TestHelper.expectAccessMatrix({
    operation: PRODUCT_RELEASE_TEAMS_CHANNELS,
    guarded: () => vi.spyOn(ProductReleaseApp, 'loadTeamsChannels'),
    expected: TestHelper.releasesScene.refusedOutsideTheService,
    prepare: async () => {
      const scene = await TestHelper.releasesScene.create();
      return {
        variables: {},
        expectedData: teamsChannelsData,
        cleanup: scene.cleanup,
      };
    },
  });
});

// The access matrix grants a persona the generic ACCESS and MANAGE_ACCESS only: the MANAGE_* capabilities of the
// releases service are specific to it, so its members are built here
describe('productReleaseTeamsChannels query as a member of the releases service', () => {
  const executeAsUser = TestHelper.useGraphqlAsUser();
  const cleanups: Cleanup[] = [];
  configureOpenctiChannel();

  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse()) {
      await cleanup();
    }
  });

  it.each(TestHelper.releasesScene.manageCapabilities)(
    'should answer the channels when the member holds %s',
    async (capability) => {
      // Given
      const scene = await TestHelper.releasesScene.create();
      cleanups.push(scene.cleanup);
      const userId = await TestHelper.releasesScene.createMember(
        scene,
        capability
      );

      // When
      const { data, errors } = await executeAsUser(
        userId,
        PRODUCT_RELEASE_TEAMS_CHANNELS,
        {}
      );

      // Then
      expect(errors).toBeUndefined();
      expect(data).toMatchObject(teamsChannelsData);
    }
  );

  it('should refuse with MISSING_CAPABILITY_ON_SERVICE when the member holds only ACCESS', async () => {
    // Given
    const guarded = vi.spyOn(ProductReleaseApp, 'loadTeamsChannels');
    const scene = await TestHelper.releasesScene.create();
    cleanups.push(scene.cleanup);
    const userId = await TestHelper.releasesScene.createMember(
      scene,
      ServiceRestriction.Access
    );

    // When
    const { errors } = await executeAsUser(
      userId,
      PRODUCT_RELEASE_TEAMS_CHANNELS,
      {}
    );

    // Then
    expect(errors?.[0]?.message).toBe(
      ForbiddenErrorCode.MissingCapabilityOnService
    );
    expect(guarded).not.toHaveBeenCalled();
  });
});
