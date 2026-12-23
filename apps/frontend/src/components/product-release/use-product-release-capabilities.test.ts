import { testRenderHook } from '@/utils/test/test-render';
import {
  ServiceRestriction,
  useServiceUserCapabilitiesQuery,
} from '@graphql/generated';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  makeServiceCapabilities,
  PLATFORM_ADMIN,
  SERVICE_INSTANCE,
} from './product-release.fixtures';
import { useProductReleaseCapabilities } from './use-product-release-capabilities';

vi.mock('@graphql/generated', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@graphql/generated')>()),
  useServiceUserCapabilitiesQuery: vi.fn(),
}));

describe('useProductReleaseCapabilities', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    {
      role: 'manages OpenCTI',
      restrictions: [ServiceRestriction.ManageOpencti],
      me: {},
      expected: [ServiceRestriction.ManageOpencti],
    },
    {
      role: 'manages the marketing only',
      restrictions: [ServiceRestriction.ManageMarketing],
      me: {},
      expected: [],
    },
    {
      role: 'is a platform admin',
      restrictions: [],
      me: PLATFORM_ADMIN,
      expected: [
        ServiceRestriction.ManageOpencti,
        ServiceRestriction.ManageOpenaev,
        ServiceRestriction.ManageXtmhub,
        ServiceRestriction.ManageXtmone,
      ],
    },
  ])(
    'should give the user the manage capabilities $expected when the user $role',
    ({ restrictions, me, expected }) => {
      // Given
      vi.mocked(useServiceUserCapabilitiesQuery).mockReturnValue({
        data: makeServiceCapabilities(restrictions),
      } as ReturnType<typeof useServiceUserCapabilitiesQuery>);

      // When
      const { result } = testRenderHook(
        () => useProductReleaseCapabilities(SERVICE_INSTANCE),
        { me }
      );

      // Then
      expect([...result.current.manageCapabilities]).toEqual(expected);
    }
  );

  it.each([
    {
      role: 'manages the marketing',
      restrictions: [ServiceRestriction.ManageMarketing],
      expected: true,
    },
    {
      role: 'manages a product only',
      restrictions: [ServiceRestriction.ManageOpencti],
      expected: false,
    },
  ])(
    'should report whether the user manages the marketing as $expected when the user $role',
    ({ restrictions, expected }) => {
      // Given
      vi.mocked(useServiceUserCapabilitiesQuery).mockReturnValue({
        data: makeServiceCapabilities(restrictions),
      } as ReturnType<typeof useServiceUserCapabilitiesQuery>);

      // When
      const { result } = testRenderHook(() =>
        useProductReleaseCapabilities(SERVICE_INSTANCE)
      );

      // Then
      expect(result.current.managesMarketing).toBe(expected);
    }
  );
});
