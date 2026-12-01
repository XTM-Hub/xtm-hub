import { SaasProduct } from '../../__generated__/resolvers-types';

const SAAS_PRODUCTS: ReadonlySet<string> = new Set(Object.values(SaasProduct));

// The health of a platform, rated by the board (product-information.helper.ts) and by the filter (the domain) alike.
// The availability the contract commits to, as a ratio (1 is 100 %).
export const SAAS_PLATFORM_SLA_TARGET = 0.9998;

// Rated on the availability as displayed, a percent with two decimals: 99.975 % shows as 99.98 % and meets the target.
export const SAAS_PLATFORM_SLA_RATIO_SCALE = 10_000;

// Above this share of its capacity, in percent, a storage needs room soon.
export const SAAS_PLATFORM_STORAGE_USAGE_HIGH_PERCENT = 80;

// Past this age, SaaS Manager has stopped pushing the instance: the Hub serves metrics it no longer updates.
const SAAS_MANAGER_INSTANCE_STALE_AFTER_MS = 12 * 60 * 60 * 1000;

export const isSaasManagerInstanceStale = (
  generatedAt: Date,
  now: Date
): boolean =>
  now.getTime() - generatedAt.getTime() > SAAS_MANAGER_INSTANCE_STALE_AFTER_MS;

const isSaasProduct = (value: string): value is SaasProduct =>
  SAAS_PRODUCTS.has(value);

/**
 * The product of the Hub SaaS Manager names, whatever its case; null for a product the Hub does not know, which GraphQL
 * would reject.
 */
export const toSaasProduct = (product: string | null): SaasProduct | null => {
  const code = product?.toUpperCase() ?? null;
  return code !== null && isSaasProduct(code) ? code : null;
};
