import {
  SaasPlatformContractEnd,
  SaasProduct,
  type SaasPlatformContractEndRangeInput,
} from '../../__generated__/resolvers-types';
import { BadRequestErrorCode } from '../../utils/error/error.code';
import { toUtcDay } from '../../utils/format';
import { IsoDayOrDateTime } from './saas-manager-instance.schema';

const SAAS_PRODUCTS: ReadonlySet<string> = new Set(Object.values(SaasProduct));

const MS_PER_DAY = 24 * 60 * 60 * 1000;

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

// Under this many days left, the renewal of the contract is due: the contract_status of the board is ending_soon.
export const SAAS_PLATFORM_CONTRACT_ENDING_SOON_DAYS = 90;

// The days left each contract end keeps a contract under, as contract_status counts them.
const SAAS_PLATFORM_CONTRACT_END_DAYS: Record<
  Exclude<SaasPlatformContractEnd, SaasPlatformContractEnd.Ended>,
  number
> = {
  [SaasPlatformContractEnd.Under_30Days]: 30,
  [SaasPlatformContractEnd.Under_60Days]: 60,
  [SaasPlatformContractEnd.Under_90Days]:
    SAAS_PLATFORM_CONTRACT_ENDING_SOON_DAYS,
};

// A bound of the end dates a range keeps: an instant, as an ISO string in UTC, and whether the end date equal to it is
// in the range.
export interface SaasManagerInstanceEndDateBound {
  at: string;
  included: boolean;
}

// The end dates after from and before to, at least one bound: a bound left out does not limit the end date. Compared
// as instants, as contract_status reads them. An instance without an end date is never in a range.
export type SaasManagerInstanceEndDateRange =
  | {
      from: SaasManagerInstanceEndDateBound;
      to?: SaasManagerInstanceEndDateBound;
    }
  | {
      from?: SaasManagerInstanceEndDateBound;
      to: SaasManagerInstanceEndDateBound;
    };

// The contract ends the facets count, each with the end dates it keeps.
export interface SaasManagerInstanceContractEndRange {
  value: string;
  range: SaasManagerInstanceEndDateRange;
}

/**
 * The end dates a contract end keeps at now, as parseSaasPlatformContractStatus (product-information.helper.ts) counts
 * the started days left, ceil((end - now) / day): a contract has ended when its end is now or before, and has less than
 * N started days left when its end is after now and at most N - 1 days after it.
 */
export const toSaasPlatformEndDateRange = (
  contractEnd: SaasPlatformContractEnd,
  now: Date
): SaasManagerInstanceEndDateRange => {
  const nowBound = now.toISOString();
  if (contractEnd === SaasPlatformContractEnd.Ended) {
    return { to: { at: nowBound, included: true } };
  }
  const daysLeft = SAAS_PLATFORM_CONTRACT_END_DAYS[contractEnd] - 1;
  return {
    from: { at: nowBound, included: false },
    to: {
      at: new Date(now.getTime() + daysLeft * MS_PER_DAY).toISOString(),
      included: true,
    },
  };
};

// The facet value of the platforms within the days of contractEndRange.
export const SAAS_PLATFORM_CUSTOM_CONTRACT_END = 'custom';

const refuseContractEndRange = (): never => {
  throw new Error(BadRequestErrorCode.InvalidSaasPlatformContractEndRange);
};

// The UTC day of a bound, YYYY-MM-DD; undefined without one.
const readContractEndRangeBound = (bound: unknown): string | undefined => {
  if (bound === null || bound === undefined) {
    return undefined;
  }
  const parsed = IsoDayOrDateTime.safeParse(bound);
  return (
    (parsed.success ? toUtcDay(parsed.data) : null) ?? refuseContractEndRange()
  );
};

// Midnight UTC of a day, shifted by dayOffset days, as an ISO string.
const toMidnight = (day: string, dayOffset = 0): string =>
  new Date(Date.parse(day) + dayOffset * MS_PER_DAY).toISOString();

/**
 * The end dates of a custom range: from the midnight UTC of its from day, up to the midnight UTC after its to day,
 * excluded, so that both days are whole. Refused without any bound, with a bound that is not a date, or with from
 * after to.
 */
export const toSaasPlatformCustomEndDateRange = ({
  from,
  to,
}: SaasPlatformContractEndRangeInput): SaasManagerInstanceEndDateRange => {
  const fromDay = readContractEndRangeBound(from);
  const toDay = readContractEndRangeBound(to);
  if (fromDay !== undefined && toDay !== undefined && fromDay > toDay) {
    return refuseContractEndRange();
  }
  const fromBound =
    fromDay === undefined
      ? undefined
      : { at: toMidnight(fromDay), included: true };
  const toBound =
    toDay === undefined
      ? undefined
      : { at: toMidnight(toDay, 1), included: false };
  if (fromBound && toBound) {
    return { from: fromBound, to: toBound };
  }
  if (fromBound) {
    return { from: fromBound };
  }
  return toBound ? { to: toBound } : refuseContractEndRange();
};

// The filter on the contract end, as the list and its facets take it
export interface SaasPlatformContractEndFilter {
  contractEnds?: SaasPlatformContractEnd[] | null;
  contractEndRange?: SaasPlatformContractEndRangeInput | null;
}

// The end dates the filter keeps, any of them: those of each contract end at now, and the custom range; none, unfiltered.
export const toSaasPlatformEndDateRanges = (
  { contractEnds, contractEndRange }: SaasPlatformContractEndFilter,
  now: Date
): SaasManagerInstanceEndDateRange[] | undefined => {
  const ranges = [
    ...[...new Set(contractEnds ?? [])].map((contractEnd) =>
      toSaasPlatformEndDateRange(contractEnd, now)
    ),
    ...(contractEndRange
      ? [toSaasPlatformCustomEndDateRange(contractEndRange)]
      : []),
  ];
  return ranges.length > 0 ? ranges : undefined;
};

// What the contract-end facet counts: every contract end at now, and custom with a custom range.
export const toSaasPlatformContractEndBuckets = (
  contractEndRange: SaasPlatformContractEndRangeInput | null | undefined,
  now: Date
): SaasManagerInstanceContractEndRange[] => [
  ...Object.values(SaasPlatformContractEnd).map((contractEnd) => ({
    value: contractEnd,
    range: toSaasPlatformEndDateRange(contractEnd, now),
  })),
  ...(contractEndRange
    ? [
        {
          value: SAAS_PLATFORM_CUSTOM_CONTRACT_END,
          range: toSaasPlatformCustomEndDateRange(contractEndRange),
        },
      ]
    : []),
];
