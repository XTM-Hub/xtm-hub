import { describe, expect, it } from 'vitest';
import { ProductReleaseStatus } from '../../__generated__/resolvers-types';
import { ProductReleaseApp } from './product-release.app';

const CREATED_AT = new Date('2026-12-01T10:00:00.000Z');
const EXTERNAL_PUBLISHED_AT = new Date('2026-12-20T10:00:00.000Z');

describe('getDate', () => {
  it.each([
    {
      status: ProductReleaseStatus.Draft,
      label: 'creation date',
      expected: CREATED_AT,
    },
    {
      status: ProductReleaseStatus.Published,
      label: 'external publication date',
      expected: EXTERNAL_PUBLISHED_AT,
    },
  ])(
    'should return the $label when the release is $status',
    ({ status, expected }) => {
      // Given
      const productRelease = {
        status,
        created_at: CREATED_AT,
        external_published_at: EXTERNAL_PUBLISHED_AT,
      };

      // When
      const result = ProductReleaseApp.getDate(productRelease);

      // Then
      expect(result).toEqual(expected);
    }
  );
});
