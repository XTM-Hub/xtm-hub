import {
  FiligranProduct,
  ServiceRestriction,
} from '../../__generated__/resolvers-types';
import { toNonEmpty } from '../../utils/typescript';

export const ProductReleaseManageCapability = {
  [FiligranProduct.Xtmone]: ServiceRestriction.ManageXtmone,
  [FiligranProduct.Opencti]: ServiceRestriction.ManageOpencti,
  [FiligranProduct.Openaev]: ServiceRestriction.ManageOpenaev,
  [FiligranProduct.Xtmhub]: ServiceRestriction.ManageXtmhub,
} as const satisfies Partial<Record<FiligranProduct, ServiceRestriction>>;

export type ProductReleaseProduct = keyof typeof ProductReleaseManageCapability;

const isProductReleaseProduct = (key: string): key is ProductReleaseProduct =>
  Object.hasOwn(ProductReleaseManageCapability, key);

export const ProductReleaseProducts: readonly ProductReleaseProduct[] =
  Object.keys(ProductReleaseManageCapability).filter(isProductReleaseProduct);

export const ProductReleaseWriteCapabilities = toNonEmpty(
  Object.values(ProductReleaseManageCapability)
);

export const ProductReleaseReadCapabilities = [
  ...ProductReleaseWriteCapabilities,
  ServiceRestriction.ManageMarketing,
] as const;

export const ProductReleaseSectionDescriptionMaxLength = 60_000;

export const ProductReleaseTitleMaxLength = 160;

export const ProductReleaseDescriptionMaxLength = 60_000;

export const PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE = 'product_release_image';

export const PRODUCT_RELEASE_IMAGE_PATH = '/productRelease/images';
