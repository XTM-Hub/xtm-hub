import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import {
  FiligranProduct,
  ProductReleaseStatus,
} from '../../__generated__/resolvers-types';
import { ProductReleaseId } from '../../model/kanel/public/ProductRelease';
import { ProductVersionId } from '../../model/kanel/public/ProductVersion';
import { ProductReleaseDataLoader } from './product-release.dataloader';
import { ProductReleaseDomain } from './product-release.domain';

const createdReleaseIds: ProductReleaseId[] = [];
const createdVersionIds: ProductVersionId[] = [];

afterEach(async () => {
  vi.restoreAllMocks();
  for (const id of createdReleaseIds.splice(0)) {
    await TestHelper.productRelease.delete({ id });
  }
  for (const id of createdVersionIds.splice(0)) {
    await TestHelper.productVersion.delete({ id });
  }
});

const givenRelease = async (status: ProductReleaseStatus) => {
  const release = await TestHelper.productRelease.create({
    status,
    external_published_at:
      status === ProductReleaseStatus.Published
        ? new Date('2026-12-10T10:00:00.000Z')
        : null,
  });
  createdReleaseIds.push(release.id);
  return release;
};

describe('productReleaseDataLoader', () => {
  it('should group the sections by release in one query and answer an empty list for a release without section', async () => {
    // Given
    const withSections = await givenRelease(ProductReleaseStatus.Published);
    const withoutSection = await givenRelease(ProductReleaseStatus.Draft);
    const openctiSection = await TestHelper.productReleaseSection.create({
      product_release_id: withSections.id,
      product: FiligranProduct.Opencti,
      description: 'What is new in OpenCTI',
    });
    // Not a release product, so it comes last: neither the insertion order nor the alphabetical order gives the
    // expected order
    const opencrqSection = await TestHelper.productReleaseSection.create({
      product_release_id: withSections.id,
      product: FiligranProduct.Opencrq,
    });
    const openaevSection = await TestHelper.productReleaseSection.create({
      product_release_id: withSections.id,
      product: FiligranProduct.Openaev,
    });
    const loadSections = vi.spyOn(
      ProductReleaseDomain,
      'loadSectionsByReleaseIds'
    );
    const { sectionsByProductReleaseIdLoader } =
      ProductReleaseDataLoader.create();

    // When
    const [sections, noSections] = await Promise.all([
      sectionsByProductReleaseIdLoader.load(withSections.id),
      sectionsByProductReleaseIdLoader.load(withoutSection.id),
    ]);

    // Then
    expect(loadSections).toHaveBeenCalledTimes(1);
    expect(sections).toMatchObject([
      {
        id: openctiSection.id,
        product: FiligranProduct.Opencti,
        description: 'What is new in OpenCTI',
      },
      {
        id: openaevSection.id,
        product: FiligranProduct.Openaev,
      },
      { id: opencrqSection.id, product: FiligranProduct.Opencrq },
    ]);
    expect(noSections).toEqual([]);
  });

  it('should answer the latest version of each section in one query, null without version', async () => {
    // Given
    const release = await givenRelease(ProductReleaseStatus.Published);
    const openctiSection = await TestHelper.productReleaseSection.create({
      product_release_id: release.id,
      product: FiligranProduct.Opencti,
    });
    const openaevSection = await TestHelper.productReleaseSection.create({
      product_release_id: release.id,
      product: FiligranProduct.Openaev,
    });
    const older = await TestHelper.productVersion.create({
      product: FiligranProduct.Opencti,
      version: '91.9.2',
    });
    const newer = await TestHelper.productVersion.create({
      product: FiligranProduct.Opencti,
      version: '91.10.1',
    });
    createdVersionIds.push(older.id, newer.id);
    for (const { id } of [older, newer]) {
      await TestHelper.productReleaseSectionProductVersion.create({
        section_id: openctiSection.id,
        product_version_id: id,
      });
    }
    const loadVersions = vi.spyOn(
      ProductReleaseDomain,
      'loadLatestVersionsBySectionIds'
    );
    const { latestVersionBySectionIdLoader } =
      ProductReleaseDataLoader.create();

    // When
    const [openctiVersion, openaevVersion] = await Promise.all([
      latestVersionBySectionIdLoader.load(openctiSection.id),
      latestVersionBySectionIdLoader.load(openaevSection.id),
    ]);

    // Then
    expect(loadVersions).toHaveBeenCalledTimes(1);
    expect(openctiVersion).toBe('91.10.1');
    expect(openaevVersion).toBeNull();
  });
});
