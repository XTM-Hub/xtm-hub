import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../../tests/helper/test.helper';
import { FeatureFlag } from '../../../__generated__/resolvers-types';
import { NotFoundErrorCode } from '../../../utils/error/error.code';
import * as FeatureFlagUtil from '../../../utils/feature-flag.util';
import { featureFlagGuard } from './feature-flag.guard';

const { buildUserPrincipal } = TestHelper.guardFixtures;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('featureFlagGuard', () => {
  it.each([
    {
      outcome: 'allow',
      label: 'its flag is enabled',
      enabledFlags: [FeatureFlag.ProductRelease],
      expected: { allowed: true },
    },
    {
      outcome: 'refuse with NOT_FOUND',
      label: 'only another flag is enabled',
      enabledFlags: [FeatureFlag.Dummy],
      expected: { allowed: false, code: NotFoundErrorCode.NotFound },
    },
  ])('should $outcome when $label', ({ enabledFlags, expected }) => {
    // Given
    vi.spyOn(FeatureFlagUtil, 'isFeatureEnabled').mockImplementation((flag) =>
      enabledFlags.includes(flag)
    );

    // When
    const result = featureFlagGuard(FeatureFlag.ProductRelease).check(
      buildUserPrincipal(),
      undefined
    );

    // Then
    expect(result).toEqual(expected);
  });
});
