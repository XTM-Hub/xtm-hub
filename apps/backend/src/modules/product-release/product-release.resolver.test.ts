import { toGlobalId } from 'graphql-relay/node/node.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import {
  FeatureFlag,
  FiligranProduct,
  ProductReleaseStatus,
} from '../../__generated__/resolvers-types';
import { EpicId } from '../../model/kanel/public/Epic';
import { ProductReleaseId } from '../../model/kanel/public/ProductRelease';
import { ADMIN_UUID } from '../../portal.const';
import * as FeatureFlagUtil from '../../utils/feature-flag.util';

const SECTION_DESCRIPTION = 'What is new in OpenCTI';

const createdReleaseIds: ProductReleaseId[] = [];
const createdEpicIds: EpicId[] = [];

afterEach(async () => {
  vi.restoreAllMocks();
  for (const id of createdReleaseIds.splice(0)) {
    await TestHelper.productRelease.delete({ id });
  }
  for (const id of createdEpicIds.splice(0)) {
    await TestHelper.epic.delete({ id });
  }
});

const givenDraftSection = async () => {
  vi.spyOn(FeatureFlagUtil, 'isFeatureEnabled').mockImplementation(
    (flag) => flag === FeatureFlag.ProductRelease
  );
  const draft = await TestHelper.productRelease.create({
    status: ProductReleaseStatus.Draft,
  });
  createdReleaseIds.push(draft.id);
  return TestHelper.productReleaseSection.create({
    product_release_id: draft.id,
    product: FiligranProduct.Opencti,
  });
};

const givenOpenctiEpic = async () => {
  const epic = await TestHelper.epic.create({
    uploader_id: ADMIN_UUID,
    products: [FiligranProduct.Opencti],
  });
  if (!epic) {
    throw new Error('The epic was not created');
  }
  createdEpicIds.push(epic.id);
  return epic;
};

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

describe('productReleaseSection epics field', () => {
  const executeAs = TestHelper.useGraphqlAs();

  it('should answer the linked epics as Epic global ids when a platform admin reads the draft', async () => {
    // Given
    const section = await givenDraftSection();
    const epic = await givenOpenctiEpic();
    await TestHelper.productReleaseSectionEpic.create({
      product_release_section_id: section.id,
      epic_id: epic.id,
    });

    // When
    const { data } = await executeAs(
      'platformAdmin',
      '{ draftProductRelease { sections { epics { id } } } }',
      {}
    );

    // Then
    expect(data).toMatchObject({
      draftProductRelease: {
        sections: [{ epics: [{ id: toGlobalId('Epic', epic.id) }] }],
      },
    });
  });
});

describe('updateProductReleaseSection mutation', () => {
  const executeAs = TestHelper.useGraphqlAs();

  it('should link the epics sent as Epic global ids when a platform admin updates a section', async () => {
    // Given
    const section = await givenDraftSection();
    const epic = await givenOpenctiEpic();

    // When
    await executeAs(
      'platformAdmin',
      `mutation ($id: ID!, $description: String!, $epicIds: [ID!]!) {
        updateProductReleaseSection(id: $id, description: $description, epicIds: $epicIds) { id }
      }`,
      {
        id: section.id,
        description: SECTION_DESCRIPTION,
        epicIds: [toGlobalId('Epic', epic.id)],
      }
    );

    // Then
    const links = await TestHelper.productReleaseSectionEpic.loadAll({
      product_release_section_id: section.id,
    });
    expect(links).toMatchObject([{ epic_id: epic.id }]);
  });
});
