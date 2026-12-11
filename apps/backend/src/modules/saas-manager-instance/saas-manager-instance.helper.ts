import {
  SaasPlatformContractEnd,
  SaasPlatformHealth,
  SaasPlatformHealthIssue,
  SaasPlatformHubConnection,
  SaasPlatformQuickFilter,
  SaasProduct,
  type SaasPlatformContractEndRangeInput,
  type SaasPlatformStorage,
  type SaasPlatformStorageUsage,
} from '../../__generated__/resolvers-types';
import { BadRequestErrorCode } from '../../utils/error/error.code';
import {
  percentToRatio,
  toFiniteNumber,
  toIsoDate,
  toUtcDay,
} from '../../utils/format';
import { isRecord } from '../../utils/typescript';
import { IsoDayOrDateTime } from './saas-manager-instance.schema';

// Every product the Hub knows: the values the product filter and facet count.
export const SAAS_PRODUCTS: readonly SaasProduct[] = Object.values(SaasProduct);

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// The availability the contract commits to, as a ratio (1 is 100 %).
export const SAAS_PLATFORM_SLA_TARGET = 0.9998;

// Rated on the availability as displayed, a percent with two decimals: 99.975 % shows as 99.98 % and meets the target.
const SAAS_PLATFORM_SLA_RATIO_SCALE = 10_000;

// Above this share of its capacity, in percent, a storage needs room soon.
const SAAS_PLATFORM_STORAGE_USAGE_HIGH_PERCENT = 80;

const parseStorageUsage = (usage: unknown): SaasPlatformStorageUsage | null => {
  if (!isRecord(usage)) {
    return null;
  }
  return {
    percent: toFiniteNumber(usage.percent),
    used: toFiniteNumber(usage.used),
    limit: toFiniteNumber(usage.limit),
  };
};

// The storage of a platform as SaaS Manager sends it, each usage null when it is not an object.
export const parseSaasPlatformStorage = (
  storage: unknown
): SaasPlatformStorage | null => {
  if (!isRecord(storage)) {
    return null;
  }
  return {
    es_used_size: parseStorageUsage(storage.es_used_size),
    s3_used_size: parseStorageUsage(storage.s3_used_size),
    postgres_used_size: parseStorageUsage(storage.postgres_used_size),
  };
};

/*
 * The measures as the list shows them: the availability as a ratio, only from a number; the percent of a storage, only
 * with a positive limit; the database on PostgreSQL, on Elasticsearch without it. The orderings of the list read them
 * in SQL the same way, from the data (dataNumberAt and storagePercentOf of saas-manager-instance.domain.ts): a change
 * of how a measure is read must be made in both. The ordering tests of saas-manager-instance.domain.test.ts check that
 * they order on what the board shows.
 */

// A percent of a capacity that is not positive means nothing: the usage keeps no percent.
const withPositiveLimit = (
  usage: SaasPlatformStorageUsage | null | undefined
): SaasPlatformStorageUsage | null =>
  usage
    ? { ...usage, percent: (usage.limit ?? 0) > 0 ? usage.percent : null }
    : null;

// The storage of a platform as the list shows and rates it: a percent only with a positive limit.
export const parseSaasPlatformListedStorage = (
  storage: unknown
): SaasPlatformStorage | null => {
  const parsed = parseSaasPlatformStorage(storage);
  return parsed
    ? {
        es_used_size: withPositiveLimit(parsed.es_used_size),
        s3_used_size: withPositiveLimit(parsed.s3_used_size),
        postgres_used_size: withPositiveLimit(parsed.postgres_used_size),
      }
    : null;
};

// SaaS Manager sends the availability as a percent, the Hub serves it as a ratio, as for the SLA of a platform.
export const parseSaasPlatformAvailability = (
  slaPercent: unknown
): number | null => {
  const percent = toFiniteNumber(slaPercent);
  return percent === null ? null : percentToRatio(percent);
};

// A platform with PostgreSQL stores its data there and only indexes it in Elasticsearch; one without stores it in
// Elasticsearch.
const getDatabaseUsage = (
  storage: SaasPlatformStorage | null
): SaasPlatformStorageUsage | null =>
  storage?.postgres_used_size ?? storage?.es_used_size ?? null;

const isSlaMissed = (availability: number): boolean =>
  Math.round(availability * SAAS_PLATFORM_SLA_RATIO_SCALE) <
  Math.round(SAAS_PLATFORM_SLA_TARGET * SAAS_PLATFORM_SLA_RATIO_SCALE);

const isStorageUsageHigh = (percent: number): boolean =>
  percent > SAAS_PLATFORM_STORAGE_USAGE_HIGH_PERCENT;

// The measures the health of a platform rates, as the list shows them; null without the measure.
interface SaasPlatformHealthMeasures {
  availability: number | null;
  databaseUsagePercent: number | null;
  fileStorageUsagePercent: number | null;
}

/**
 * The issues the most severe first: a missed SLA already breaks the contract, a full storage only will. Null without any
 * measure, as the platform cannot then be told healthy; empty when it is healthy.
 */
const rateSaasPlatformHealth = ({
  availability,
  databaseUsagePercent,
  fileStorageUsagePercent,
}: SaasPlatformHealthMeasures): SaasPlatformHealthIssue[] | null => {
  const measures: {
    issue: SaasPlatformHealthIssue;
    value: number | null;
    hasIssue: (value: number) => boolean;
  }[] = [
    {
      issue: SaasPlatformHealthIssue.Availability,
      value: availability,
      hasIssue: isSlaMissed,
    },
    {
      issue: SaasPlatformHealthIssue.Database,
      value: databaseUsagePercent,
      hasIssue: isStorageUsageHigh,
    },
    {
      issue: SaasPlatformHealthIssue.FileStorage,
      value: fileStorageUsagePercent,
      hasIssue: isStorageUsageHigh,
    },
  ];
  if (measures.every(({ value }) => value === null)) {
    return null;
  }
  return measures.flatMap(({ issue, value, hasIssue }) =>
    value !== null && hasIssue(value) ? [issue] : []
  );
};

// What the list filters an instance on and orders it by end date on, read from its data once, when SaaS Manager pushes
// it.
export interface SaasManagerInstanceListedValues {
  // The instant of the end date, as contract_status reads it with Date.parse; null without a date.
  end_at: Date | null;
  health_issues: SaasPlatformHealthIssue[] | null;
}

/**
 * The values the list filters an instance on and orders it by end date on, read from its data as the board reads it to
 * show it (parseSaasPlatform of product-information.helper.ts), which reads the health issues stored here.
 */
export const readSaasManagerInstanceListedValues = (
  data: unknown
): SaasManagerInstanceListedValues => {
  const fields = isRecord(data) ? data : {};
  const storage = parseSaasPlatformListedStorage(fields.storage);
  const endAt = toIsoDate(fields.end_date);
  return {
    end_at: endAt === null ? null : new Date(endAt),
    health_issues: rateSaasPlatformHealth({
      availability: parseSaasPlatformAvailability(fields.sla_cmtd),
      databaseUsagePercent: getDatabaseUsage(storage)?.percent ?? null,
      fileStorageUsagePercent: storage?.s3_used_size?.percent ?? null,
    }),
  };
};

// Past this age, SaaS Manager has stopped pushing the instance: the Hub serves metrics it no longer updates.
const SAAS_MANAGER_INSTANCE_STALE_AFTER_MS = 12 * 60 * 60 * 1000;

export const isSaasManagerInstanceStale = (
  generatedAt: Date,
  now: Date
): boolean =>
  now.getTime() - generatedAt.getTime() > SAAS_MANAGER_INSTANCE_STALE_AFTER_MS;

const isSaasProduct = (value: string): value is SaasProduct =>
  SAAS_PRODUCTS.some((product) => product === value);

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

// What a quick filter keeps: the platforms matching any of these health issues, end date ranges or hub connections.
export interface SaasManagerInstanceQuickFilterCriteria {
  health: SaasPlatformHealth[];
  endDateRanges: SaasManagerInstanceEndDateRange[];
  hubConnections: SaasPlatformHubConnection[];
}

// Every quick filter, in the order of the tiles.
export const SAAS_PLATFORM_QUICK_FILTERS: readonly SaasPlatformQuickFilter[] =
  Object.values(SaasPlatformQuickFilter);

// The contract ends of the renewal tiles: ended included.
const toRenewalEndDateRanges = (
  now: Date
): SaasManagerInstanceEndDateRange[] => [
  toSaasPlatformEndDateRange(SaasPlatformContractEnd.Under_90Days, now),
  toSaasPlatformEndDateRange(SaasPlatformContractEnd.Ended, now),
];

const STORAGE_HEALTHS = [
  SaasPlatformHealth.Database,
  SaasPlatformHealth.FileStorage,
];

// What each quick filter keeps at now. The thresholds are those the health issues are stored with.
export const toSaasPlatformQuickFilterCriteria = (
  quickFilter: SaasPlatformQuickFilter,
  now: Date
): SaasManagerInstanceQuickFilterCriteria => {
  const none: SaasManagerInstanceQuickFilterCriteria = {
    health: [],
    endDateRanges: [],
    hubConnections: [],
  };
  switch (quickFilter) {
    case SaasPlatformQuickFilter.NeedsAttention:
      return {
        ...none,
        health: [SaasPlatformHealth.Availability, ...STORAGE_HEALTHS],
        endDateRanges: toRenewalEndDateRanges(now),
      };
    case SaasPlatformQuickFilter.RenewalsUnder_90Days:
      return { ...none, endDateRanges: toRenewalEndDateRanges(now) };
    case SaasPlatformQuickFilter.StorageOver_80Percent:
      return { ...none, health: STORAGE_HEALTHS };
    case SaasPlatformQuickFilter.SlaBelowTarget:
      return { ...none, health: [SaasPlatformHealth.Availability] };
    case SaasPlatformQuickFilter.NotConnectedToHub:
      return {
        ...none,
        hubConnections: [SaasPlatformHubConnection.NotConnected],
      };
  }
};

// The criteria of every quick filter at now.
export const toSaasPlatformQuickFilterCriteriaOfEach = (
  now: Date
): Record<SaasPlatformQuickFilter, SaasManagerInstanceQuickFilterCriteria> =>
  Object.fromEntries(
    SAAS_PLATFORM_QUICK_FILTERS.map((quickFilter) => [
      quickFilter,
      toSaasPlatformQuickFilterCriteria(quickFilter, now),
    ])
  ) as Record<SaasPlatformQuickFilter, SaasManagerInstanceQuickFilterCriteria>;
