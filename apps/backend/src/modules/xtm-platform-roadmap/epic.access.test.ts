import { toGlobalId } from 'graphql-relay/node/node.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TestHelper, type Cleanup } from '../../../tests/helper/test.helper';
import {
  FeatureFlag,
  FiligranProduct,
} from '../../__generated__/resolvers-types';
import { ADMIN_UUID } from '../../portal.const';
import { NotFoundErrorCode } from '../../utils/error/error.code';
import * as FeatureFlagUtil from '../../utils/feature-flag.util';
import { EpicDomain } from './epic.domain';

const ACTIVE_UNFINISHED_EPICS =
  'query ($product: FiligranProduct!) { activeUnfinishedEpics(product: $product) { id } }';

const buildEpicsScene = async () => {
  const scene = await TestHelper.releasesScene.create();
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
        activeUnfinishedEpics: [{ id: toGlobalId('Epic', epic.id) }],
      },
    };
  } catch (error) {
    await scene.cleanup();
    throw error;
  }
};

const spyOnActiveUnfinishedEpics = () =>
  vi.spyOn(EpicDomain, 'loadActiveUnfinishedEpics');

beforeEach(() => {
  vi.spyOn(FeatureFlagUtil, 'isFeatureEnabled').mockImplementation(
    (flag) => flag === FeatureFlag.ProductRelease
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('activeUnfinishedEpics query', () => {
  TestHelper.expectAccessMatrix({
    operation: ACTIVE_UNFINISHED_EPICS,
    guarded: spyOnActiveUnfinishedEpics,
    expected: TestHelper.releasesScene.refusedOutsideTheService,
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

describe('activeUnfinishedEpics query as a member of the releases service', () => {
  const executeAsUser = TestHelper.useGraphqlAsUser();
  const cleanups: Cleanup[] = [];

  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse()) {
      await cleanup();
    }
  });

  it.each(TestHelper.releasesScene.manageCapabilities)(
    'should answer the epics of a product when the member holds %s',
    async (capability) => {
      // Given
      const scene = await buildEpicsScene();
      cleanups.push(scene.cleanup);
      const userId = await TestHelper.releasesScene.createMember(
        scene,
        capability
      );

      // When
      const { data, errors } = await executeAsUser(
        userId,
        ACTIVE_UNFINISHED_EPICS,
        scene.variables
      );

      // Then
      expect(errors).toBeUndefined();
      expect(data).toMatchObject(scene.expectedData);
    }
  );
});

describe('activeUnfinishedEpics query when PRODUCT_RELEASE is disabled', () => {
  const executeAs = TestHelper.useGraphqlAs();

  it('should refuse with NOT_FOUND when the caller is a platform admin', async () => {
    // Given
    vi.spyOn(FeatureFlagUtil, 'isFeatureEnabled').mockReturnValue(false);
    const guarded = spyOnActiveUnfinishedEpics();

    // When
    const { errors } = await executeAs(
      'platformAdmin',
      ACTIVE_UNFINISHED_EPICS,
      {
        product: FiligranProduct.Opencti,
      }
    );

    // Then
    expect(errors?.[0]?.message).toBe(NotFoundErrorCode.NotFound);
    expect(guarded).not.toHaveBeenCalled();
  });
});
