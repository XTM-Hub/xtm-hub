import { afterEach, describe, expect, it } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import {
  FiligranProduct,
  ProductReleaseStatus,
  Timeline,
} from '../../__generated__/resolvers-types';
import { EpicId, EpicMutator } from '../../model/kanel/public/Epic';
import { ProductReleaseId } from '../../model/kanel/public/ProductRelease';
import { ADMIN_UUID } from '../../portal.const';
import { ProductReleaseProducts } from './product-release.const';
import { ProductReleaseDomain } from './product-release.domain';

const EXTERNAL_PUBLISHED_AT = new Date('2026-12-20T10:00:00.000Z');

const createdReleaseIds: ProductReleaseId[] = [];
const createdEpicIds: EpicId[] = [];

const givenEpic = async (data: EpicMutator) => {
  const epic = await TestHelper.epic.create({
    uploader_id: ADMIN_UUID,
    ...data,
  });
  if (!epic) {
    throw new Error('The epic was not created');
  }
  createdEpicIds.push(epic.id);
  return epic;
};

const givenRelease = async (status: ProductReleaseStatus) => {
  const release = await TestHelper.productRelease.create({
    status,
    external_published_at:
      status === ProductReleaseStatus.Published ? EXTERNAL_PUBLISHED_AT : null,
  });
  createdReleaseIds.push(release.id);
  return release;
};

afterEach(async () => {
  for (const id of createdReleaseIds.splice(0)) {
    await TestHelper.productRelease.delete({ id });
  }
  for (const id of createdEpicIds.splice(0)) {
    await TestHelper.epic.delete({ id });
  }
});

describe('loadDraftProductRelease', () => {
  it('should return undefined when only a published release exists', async () => {
    // Given
    await givenRelease(ProductReleaseStatus.Published);

    // When
    const result = await ProductReleaseDomain.loadDraftProductRelease();

    // Then
    expect(result).toBeUndefined();
  });
});

describe('single draft index', () => {
  const UNIQUE_VIOLATION = '23505';

  it('should refuse a second draft', async () => {
    // Given
    await givenRelease(ProductReleaseStatus.Draft);

    // When
    const secondDraft = givenRelease(ProductReleaseStatus.Draft);

    // Then
    await expect(secondDraft).rejects.toMatchObject({
      code: UNIQUE_VIOLATION,
    });
  });

  it('should accept a second published release', async () => {
    // Given
    await givenRelease(ProductReleaseStatus.Published);

    // When
    const secondPublished = await givenRelease(ProductReleaseStatus.Published);

    // Then
    expect(secondPublished).toMatchObject({
      status: ProductReleaseStatus.Published,
    });
  });
});

describe('published date check', () => {
  const CHECK_VIOLATION = '23514';

  it('should refuse a published release without its external publication date', async () => {
    // When
    const release = TestHelper.productRelease.create({
      status: ProductReleaseStatus.Published,
      external_published_at: null,
    });

    // Then
    await expect(release).rejects.toMatchObject({ code: CHECK_VIOLATION });
  });
});

describe('loadSectionsByReleaseId', () => {
  it('should return only the sections of the release when another release has sections too', async () => {
    // Given
    const release = await givenRelease(ProductReleaseStatus.Draft);
    const otherRelease = await givenRelease(ProductReleaseStatus.Published);
    await TestHelper.productReleaseSection.create({
      product_release_id: release.id,
      product: FiligranProduct.Openaev,
    });
    await TestHelper.productReleaseSection.create({
      product_release_id: otherRelease.id,
      product: FiligranProduct.Opencti,
    });

    // When
    const result = await ProductReleaseDomain.loadSectionsByReleaseId(
      release.id
    );

    // Then
    expect(result).toMatchObject([
      {
        product_release_id: release.id,
        product: FiligranProduct.Openaev,
      },
    ]);
  });
  it('should return the sections in the display order when they were created in another order', async () => {
    // Given
    const release = await givenRelease(ProductReleaseStatus.Draft);
    for (const product of [...ProductReleaseProducts].reverse()) {
      await TestHelper.productReleaseSection.create({
        product_release_id: release.id,
        product,
      });
    }

    // When
    const result = await ProductReleaseDomain.loadSectionsByReleaseId(
      release.id
    );

    // Then
    expect(result.map(({ product }) => product)).toEqual([
      FiligranProduct.Xtmone,
      FiligranProduct.Opencti,
      FiligranProduct.Openaev,
      FiligranProduct.Xtmhub,
    ]);
  });
});

describe('loadSelectableEpics', () => {
  it('should return only the active unfinished epics of the product when inactive, finished and other product epics exist', async () => {
    // Given
    const selectable = await givenEpic({
      products: [FiligranProduct.Openaev, FiligranProduct.Opencti],
      timeline: Timeline.Next,
    });
    const hidden = [
      await givenEpic({ products: [FiligranProduct.Opencti], active: false }),
      await givenEpic({
        products: [FiligranProduct.Opencti],
        timeline: Timeline.Finished,
      }),
      await givenEpic({ products: [FiligranProduct.Openaev] }),
    ];
    const createdIds = [selectable.id, ...hidden.map(({ id }) => id)];

    // When
    const result = await ProductReleaseDomain.loadSelectableEpics(
      FiligranProduct.Opencti
    );

    // Then
    expect(
      result.map(({ id }) => id).filter((id) => createdIds.includes(id))
    ).toEqual([selectable.id]);
  });
});

describe('loadSectionEpics', () => {
  it('should return every epic linked to the section, inactive and finished included, when another section has links too', async () => {
    // Given
    const release = await givenRelease(ProductReleaseStatus.Draft);
    const section = await TestHelper.productReleaseSection.create({
      product_release_id: release.id,
      product: FiligranProduct.Opencti,
    });
    const otherSection = await TestHelper.productReleaseSection.create({
      product_release_id: release.id,
      product: FiligranProduct.Openaev,
    });
    const linked = await givenEpic({ products: [FiligranProduct.Opencti] });
    const inactive = await givenEpic({
      products: [FiligranProduct.Opencti],
      active: false,
    });
    const finished = await givenEpic({
      products: [FiligranProduct.Opencti],
      timeline: Timeline.Finished,
    });
    const linkedElsewhere = await givenEpic({
      products: [FiligranProduct.Opencti, FiligranProduct.Openaev],
    });
    for (const epic of [linked, inactive, finished]) {
      await TestHelper.productReleaseSectionEpic.create({
        product_release_section_id: section.id,
        epic_id: epic.id,
      });
    }
    await TestHelper.productReleaseSectionEpic.create({
      product_release_section_id: otherSection.id,
      epic_id: linkedElsewhere.id,
    });

    // When
    const result = await ProductReleaseDomain.loadSectionEpics(section.id);

    // Then
    expect(result.map(({ id }) => id).sort()).toEqual(
      [linked.id, inactive.id, finished.id].sort()
    );
  });
});
