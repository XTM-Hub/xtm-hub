import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../../../tests/helper/test.helper';
import {
  FiligranProduct,
  ServiceRestriction,
} from '../../../../__generated__/resolvers-types';
import { ProductReleaseProduct } from '../../../../modules/product-release/product-release.const';
import { AuthHelper } from '../../../../modules/security-management/capability/auth.helper';
import { XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID } from '../../../../portal.const';
import {
  ForbiddenErrorCode,
  NotFoundErrorCode,
} from '../../../../utils/error/error.code';
import { productReleaseSectionWriterGuard } from './product-release-section.guard';

const { ORGANIZATION_ID, USER_ID, buildUserPrincipal } =
  TestHelper.guardFixtures;

const buildMember = () =>
  buildUserPrincipal({ memberships: { [ORGANIZATION_ID]: [] } });

const buildGuard = (product: ProductReleaseProduct | undefined) =>
  productReleaseSectionWriterGuard<object>({
    serviceInstance: () => XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID,
    product: async () => product,
  });

const givenHeldCapabilities = (capabilities: string[]) =>
  vi.spyOn(AuthHelper, 'loadCapabilitiesByServiceId').mockResolvedValue({
    capabilities,
    is_member: true,
  });

afterEach(() => {
  vi.restoreAllMocks();
});

describe('productReleaseSectionWriterGuard', () => {
  it('should refuse with NOT_FOUND without querying when the source gives no section', async () => {
    // Given
    const load = vi.spyOn(AuthHelper, 'loadCapabilitiesByServiceId');

    // When
    const result = await buildGuard(undefined).check(buildMember(), {});

    // Then
    expect(result).toEqual({
      allowed: false,
      code: NotFoundErrorCode.NotFound,
    });
    expect(load).not.toHaveBeenCalled();
  });

  it('should refuse with NOT_FOUND a BYPASS user when the source gives no section', async () => {
    // When
    const result = await buildGuard(undefined).check(
      buildUserPrincipal({ isBypassUser: true }),
      {}
    );

    // Then
    expect(result).toEqual({
      allowed: false,
      code: NotFoundErrorCode.NotFound,
    });
  });

  it('should allow a BYPASS user on a section of any product', async () => {
    // When
    const result = await buildGuard(FiligranProduct.Xtmone).check(
      buildUserPrincipal({ isBypassUser: true }),
      {}
    );

    // Then
    expect(result).toEqual({ allowed: true, checked: { kind: 'admin' } });
  });

  it.each([
    {
      product: FiligranProduct.Opencti,
      capability: ServiceRestriction.ManageOpencti,
    },
    {
      product: FiligranProduct.Openaev,
      capability: ServiceRestriction.ManageOpenaev,
    },
    {
      product: FiligranProduct.Xtmhub,
      capability: ServiceRestriction.ManageXtmhub,
    },
    {
      product: FiligranProduct.Xtmone,
      capability: ServiceRestriction.ManageXtmone,
    },
  ])(
    'should allow a member holding $capability on a $product section, checked on the releases service',
    async ({ product, capability }) => {
      // Given
      const load = givenHeldCapabilities([capability]);

      // When
      const result = await buildGuard(product).check(buildMember(), {});

      // Then
      expect(result).toEqual({
        allowed: true,
        checked: {
          kind: 'serviceInstance',
          serviceInstanceId: XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID,
          organizationId: ORGANIZATION_ID,
        },
      });
      expect(load).toHaveBeenCalledExactlyOnceWith(
        { id: USER_ID, selected_organization_id: ORGANIZATION_ID },
        XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID
      );
    }
  );

  it.each([
    { label: 'the capability of another product', held: ['MANAGE_OPENAEV'] },
    { label: 'the marketing capability', held: ['MANAGE_MARKETING'] },
  ])(
    'should refuse with MISSING_CAPABILITY_ON_SERVICE a member holding $label on an OpenCTI section',
    async ({ held }) => {
      // Given
      givenHeldCapabilities(held);

      // When
      const result = await buildGuard(FiligranProduct.Opencti).check(
        buildMember(),
        {}
      );

      // Then
      expect(result).toEqual({
        allowed: false,
        code: ForbiddenErrorCode.MissingCapabilityOnService,
      });
    }
  );
});
