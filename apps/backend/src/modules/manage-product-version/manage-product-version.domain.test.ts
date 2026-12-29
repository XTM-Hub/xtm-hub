import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import { FiligranProduct } from '../../__generated__/resolvers-types';
import { ManifestFragmentHelper } from '../shareable-resource/manifest-fragment/manifest-fragment.helper';
import { ManageProductVersionDomain } from './manage-product-version.domain';

describe('manageProductVersionDomain', () => {
  describe('registerProductVersion', () => {
    // The migrations pre-register the OpenCTI 6.x and 7.x versions.
    beforeEach(async () => {
      await TestHelper.productVersion.delete({});
    });

    afterEach(async () => {
      await TestHelper.productVersion.delete({});
    });

    it('should insert a new registered product version when none exists yet', async () => {
      await ManageProductVersionDomain.registerProductVersion({
        product: FiligranProduct.Opencti,
        version: '6.4.0',
        version_padded:
          ManifestFragmentHelper.validateAndFormatManifestVersion('6.4.0'),
      });

      const rows = await TestHelper.productVersion.loadAll({
        product: FiligranProduct.Opencti,
      });
      expect(rows).toHaveLength(1);
      expect(rows[0]!.version).toBe('6.4.0');
    });

    it('should not create a duplicate row when the same product/version is registered twice', async () => {
      await ManageProductVersionDomain.registerProductVersion({
        product: FiligranProduct.Opencti,
        version: '6.4.0',
        version_padded:
          ManifestFragmentHelper.validateAndFormatManifestVersion('6.4.0'),
      });
      await ManageProductVersionDomain.registerProductVersion({
        product: FiligranProduct.Opencti,
        version: '6.4.0',
        version_padded:
          ManifestFragmentHelper.validateAndFormatManifestVersion('6.4.0'),
      });

      const rows = await TestHelper.productVersion.loadAll({
        product: FiligranProduct.Opencti,
        version: '6.4.0',
      });
      expect(rows).toHaveLength(1);
    });
  });

  describe('loadRegisteredProductVersions', () => {
    // The migrations pre-register the OpenCTI 6.x and 7.x versions.
    beforeEach(async () => {
      await TestHelper.productVersion.delete({});
    });

    afterEach(async () => {
      await TestHelper.productVersion.delete({});
    });

    it('should return an empty array when the requested product has no registered versions', async () => {
      const result =
        await ManageProductVersionDomain.loadRegisteredProductVersions(
          FiligranProduct.Opencti
        );
      expect(result).toEqual([]);
    });

    it('should only return versions matching the requested product when a filter is provided', async () => {
      await TestHelper.productVersion.create({
        product: FiligranProduct.Opencti,
        version: '6.4.0',
        version_padded:
          ManifestFragmentHelper.validateAndFormatManifestVersion('6.4.0'),
      });
      await TestHelper.productVersion.create({
        product: FiligranProduct.Openaev,
        version: '1.0.0',
        version_padded:
          ManifestFragmentHelper.validateAndFormatManifestVersion('1.0.0'),
      });

      const result =
        await ManageProductVersionDomain.loadRegisteredProductVersions(
          FiligranProduct.Opencti
        );

      expect(result).toHaveLength(1);
      expect(result[0]!.product).toBe(FiligranProduct.Opencti);
    });

    it('should order results by version_padded descending, most recent first', async () => {
      await TestHelper.productVersion.create({
        product: FiligranProduct.Opencti,
        version: '6.4.0',
        version_padded:
          ManifestFragmentHelper.validateAndFormatManifestVersion('6.4.0'),
      });
      await TestHelper.productVersion.create({
        product: FiligranProduct.Opencti,
        version: '6.5.0',
        version_padded:
          ManifestFragmentHelper.validateAndFormatManifestVersion('6.5.0'),
      });

      const result =
        await ManageProductVersionDomain.loadRegisteredProductVersions(
          FiligranProduct.Opencti
        );

      expect(result.map((row) => row.version)).toEqual(['6.5.0', '6.4.0']);
    });

    it('should return every matching version when no limit is provided (REST endpoints contract)', async () => {
      for (const version of [
        '6.1.0',
        '6.2.0',
        '6.3.0',
        '6.4.0',
        '6.5.0',
        '6.6.0',
      ]) {
        await TestHelper.productVersion.create({
          product: FiligranProduct.Opencti,
          version,
          version_padded:
            ManifestFragmentHelper.validateAndFormatManifestVersion(version),
        });
      }

      const result =
        await ManageProductVersionDomain.loadRegisteredProductVersions(
          FiligranProduct.Opencti
        );

      expect(result).toHaveLength(6);
    });

    it('should cap the results to the given limit, most recent first', async () => {
      for (const version of [
        '6.1.0',
        '6.2.0',
        '6.3.0',
        '6.4.0',
        '6.5.0',
        '6.6.0',
      ]) {
        await TestHelper.productVersion.create({
          product: FiligranProduct.Opencti,
          version,
          version_padded:
            ManifestFragmentHelper.validateAndFormatManifestVersion(version),
        });
      }

      const result =
        await ManageProductVersionDomain.loadRegisteredProductVersions(
          FiligranProduct.Opencti,
          { limit: 5 }
        );

      expect(result.map((row) => row.version)).toEqual([
        '6.6.0',
        '6.5.0',
        '6.4.0',
        '6.3.0',
        '6.2.0',
      ]);
    });

    it('should only return versions matching the search term, case-insensitively', async () => {
      await TestHelper.productVersion.create({
        product: FiligranProduct.Opencti,
        version: '6.4.0-lts.1',
        version_padded:
          ManifestFragmentHelper.validateAndFormatManifestVersion(
            '6.4.0-lts.1'
          ),
      });
      await TestHelper.productVersion.create({
        product: FiligranProduct.Opencti,
        version: '7.0.0',
        version_padded:
          ManifestFragmentHelper.validateAndFormatManifestVersion('7.0.0'),
      });

      const result =
        await ManageProductVersionDomain.loadRegisteredProductVersions(
          FiligranProduct.Opencti,
          { search: 'LTS' }
        );

      expect(result.map((row) => row.version)).toEqual(['6.4.0-lts.1']);
    });

    it('should return every version when the search term is empty', async () => {
      await TestHelper.productVersion.create({
        product: FiligranProduct.Opencti,
        version: '6.4.0',
        version_padded:
          ManifestFragmentHelper.validateAndFormatManifestVersion('6.4.0'),
      });

      const result =
        await ManageProductVersionDomain.loadRegisteredProductVersions(
          FiligranProduct.Opencti,
          { search: '' }
        );

      expect(result.map((row) => row.version)).toEqual(['6.4.0']);
    });
  });
  describe('loading the versions of a product to attach to a share', () => {
    const UNTIL = new Date('2026-12-10T10:00:00.000Z');

    // Inserted out of version order, and the hotfix is created after 7.261208.0 with a lower version
    beforeEach(async () => {
      await TestHelper.productVersion.delete({});
      for (const [product, version, created_at] of [
        [FiligranProduct.Opencti, '7.261205.0', '2026-12-05T10:00:00.000Z'],
        [FiligranProduct.Opencti, '7.261211.0', '2026-12-11T10:00:00.000Z'],
        [FiligranProduct.Opencti, '7.261201.1', '2026-12-09T10:00:00.000Z'],
        [FiligranProduct.Opencti, '7.261208.0', '2026-12-08T10:00:00.000Z'],
        [FiligranProduct.Opencti, '7.261201.0', '2026-12-01T10:00:00.000Z'],
        [FiligranProduct.Openaev, '3.261206.0', '2026-12-06T10:00:00.000Z'],
      ] as const) {
        await TestHelper.productVersion.create({
          product,
          version,
          created_at: new Date(created_at),
        });
      }
    });

    afterEach(async () => {
      await TestHelper.productVersion.delete({});
    });

    it('should load the versions of the product created after a date and up to another, the highest version first', async () => {
      // When
      const result =
        await ManageProductVersionDomain.loadProductVersionsCreatedBetween(
          FiligranProduct.Opencti,
          { after: new Date('2026-12-01T10:00:00.000Z'), until: UNTIL }
        );

      // Then
      expect(result.map((row) => row.version)).toEqual([
        '7.261208.0',
        '7.261205.0',
        '7.261201.1',
      ]);
    });

    it('should load the versions of the product after a version and up to a date, the highest version first', async () => {
      // When
      const result =
        await ManageProductVersionDomain.loadProductVersionsAfterVersion(
          FiligranProduct.Opencti,
          {
            afterVersionPadded:
              ManifestFragmentHelper.validateAndFormatManifestVersion(
                '7.261201.0'
              ),
            until: UNTIL,
          }
        );

      // Then
      expect(result.map((row) => row.version)).toEqual([
        '7.261208.0',
        '7.261205.0',
        '7.261201.1',
      ]);
    });
  });
});
