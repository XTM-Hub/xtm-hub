import {
  FiligranProduct,
  ServiceRestriction,
} from '../../__generated__/resolvers-types';

export const ProductReleaseProducts = [
  FiligranProduct.Xtmone,
  FiligranProduct.Opencti,
  FiligranProduct.Openaev,
  FiligranProduct.Xtmhub,
] as const;

export type ProductReleaseProduct = (typeof ProductReleaseProducts)[number];

export const ProductReleaseManageCapability: Record<
  ProductReleaseProduct,
  ServiceRestriction
> = {
  [FiligranProduct.Opencti]: ServiceRestriction.ManageOpencti,
  [FiligranProduct.Openaev]: ServiceRestriction.ManageOpenaev,
  [FiligranProduct.Xtmhub]: ServiceRestriction.ManageXtmhub,
  [FiligranProduct.Xtmone]: ServiceRestriction.ManageXtmone,
};

export const ProductReleaseWriteCapabilities = [
  ServiceRestriction.ManageOpencti,
  ServiceRestriction.ManageOpenaev,
  ServiceRestriction.ManageXtmhub,
  ServiceRestriction.ManageXtmone,
] as const;

export const ProductReleaseReadCapabilities = [
  ...ProductReleaseWriteCapabilities,
  ServiceRestriction.ManageMarketing,
] as const;

export const ProductReleaseSectionDescriptionMaxLength = 60_000;
