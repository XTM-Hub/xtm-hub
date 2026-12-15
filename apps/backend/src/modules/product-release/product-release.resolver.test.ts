import { toGlobalId } from 'graphql-relay/node/node.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import {
  FeatureFlag,
  FiligranProduct,
  ProductReleaseStatus,
} from '../../__generated__/resolvers-types';
import { ProductReleaseId } from '../../model/kanel/public/ProductRelease';
import * as FeatureFlagUtil from '../../utils/feature-flag.util';

const SECTION_DESCRIPTION = 'What is new in OpenCTI';

const createdReleaseIds: ProductReleaseId[] = [];

afterEach(async () => {
  vi.restoreAllMocks();
  for (const id of createdReleaseIds.splice(0)) {
    await TestHelper.productRelease.delete({ id });
  }
});

describe('draftProductRelease fields', () => {
  const executeAs = TestHelper.useGraphqlAs();

  it('should answer the sections of the draft when a platform admin reads it', async () => {
    // Given
    vi.spyOn(FeatureFlagUtil, 'isFeatureEnabled').mockImplementation(
      (flag) => flag === FeatureFlag.ProductRelease
    );
    const draft = await TestHelper.productRelease.create({
      status: ProductReleaseStatus.Draft,
    });
    createdReleaseIds.push(draft.id);
    const section = await TestHelper.productReleaseSection.create({
      product_release_id: draft.id,
      product: FiligranProduct.Opencti,
      description: SECTION_DESCRIPTION,
    });

    // When
    const { data } = await executeAs(
      'platformAdmin',
      '{ draftProductRelease { sections { id product description shared_at } } }',
      {}
    );

    // Then
    expect(data).toMatchObject({
      draftProductRelease: {
        sections: [
          {
            id: toGlobalId('ProductReleaseSection', section.id),
            product: FiligranProduct.Opencti,
            description: SECTION_DESCRIPTION,
            shared_at: null,
          },
        ],
      },
    });
  });
});
