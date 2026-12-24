import {
  FiligranProduct,
  ServiceDefinitionIdentifier,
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

// The last version already announced before the Hub existed, per product: the first share attaches the versions
// released after it. null attaches none.
export const ProductReleaseFirstShareBaselineVersion: Record<
  ProductReleaseProduct,
  string | null
> = {
  [FiligranProduct.Opencti]: null,
  [FiligranProduct.Openaev]: null,
  [FiligranProduct.Xtmhub]: null,
  [FiligranProduct.Xtmone]: null,
};

export const ProductReleaseSectionDescriptionMaxLength = 60_000;

export const ProductReleaseTitleMaxLength = 160;

export const ProductReleaseDescriptionMaxLength = 60_000;

export const PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE = 'product_release_image';

export const PRODUCT_RELEASE_IMAGE_PATH = '/productRelease/images';

export const PRODUCT_RELEASE_REDIRECT_PATH = `/redirect/${ServiceDefinitionIdentifier.XtmPlatformReleases}`;

export const ProductReleaseImageMaxBytes = 5 * 1024 * 1024;

export const ProductReleaseImageExtensions: Readonly<Record<string, string>> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
};
