import { afterEach, describe, expect, it } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import {
  FiligranProduct,
  ProductReleaseStatus,
} from '../../__generated__/resolvers-types';
import { ProductReleaseId } from '../../model/kanel/public/ProductRelease';
import { ProductReleaseDomain } from './product-release.domain';

const EXTERNAL_PUBLISHED_AT = new Date('2026-12-20T10:00:00.000Z');

const createdReleaseIds: ProductReleaseId[] = [];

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
});
