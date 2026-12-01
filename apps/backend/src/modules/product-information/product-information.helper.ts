import {
  MetricType,
  SaasPlatform,
  SaasPlatformConnection,
  SaasPlatformContractStatus,
  SaasPlatformDailySla,
  SaasPlatformData,
  SaasPlatformHealthIssue,
  SaasPlatformMetadata,
  SaasPlatformMetricPoint,
  SaasPlatformMetrics,
  SaasPlatformMetricSeries,
  SaasPlatformMetricsPeriod,
  SaasPlatformMonthlySla,
  SaasPlatformResolution,
  SaasPlatformSla,
  SaasPlatformStorage,
  SaasPlatformStorageUsage,
  SaasProduct,
} from '../../__generated__/resolvers-types';
import type { SaasManagerInstanceId } from '../../model/kanel/public/SaasManagerInstance';
import { ServiceInstanceId } from '../../model/kanel/public/ServiceInstance';
import { logApp } from '../../utils/app-logger.util';
import {
  percentToRatio,
  toFiniteNumber,
  toIsoDate,
  toUtcDayStart,
  toUtcMonthStart,
} from '../../utils/format';
import { isRecord, readNonEmptyString } from '../../utils/typescript';
import {
  SaasManagerInstanceDomain,
  type SaasManagerInstancePagination,
} from '../saas-manager-instance/saas-manager-instance.domain';
import {
  isSaasManagerInstanceStale,
  SAAS_PLATFORM_CONTRACT_ENDING_SOON_DAYS,
  SAAS_PLATFORM_SLA_RATIO_SCALE,
  SAAS_PLATFORM_SLA_TARGET,
  SAAS_PLATFORM_STORAGE_USAGE_HIGH_PERCENT,
  toSaasPlatformEndDateRanges,
  toSaasProduct,
  type SaasPlatformContractEndFilter,
} from '../saas-manager-instance/saas-manager-instance.helper';

// The SaaS Manager pushes the metrics of some numbers of days back from now: each period reads the smallest one that
// covers its first SLA month from its midnight, at most 32, 95 and 187 days back, and shows only its own days.
const SAAS_PLATFORM_METRICS_PERIODS: Record<
  SaasPlatformMetricsPeriod,
  { days: number; includeMetrics: number; slaMonths: number }
> = {
  // We send back more days than displayed to fix the case where a month is 31days and we are the last day of the month
  [SaasPlatformMetricsPeriod.Last_30Days]: {
    days: 30,
    includeMetrics: 32,
    slaMonths: 1,
  },
  [SaasPlatformMetricsPeriod.Last_90Days]: {
    days: 90,
    includeMetrics: 95,
    slaMonths: 3,
  },
  [SaasPlatformMetricsPeriod.Last_180Days]: {
    days: 180,
    includeMetrics: 187,
    slaMonths: 6,
  },
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const METRIC_TYPES: ReadonlySet<string> = new Set(Object.values(MetricType));

const isMetricType = (value: unknown): value is MetricType =>
  typeof value === 'string' && METRIC_TYPES.has(value);

const RESOLUTIONS: ReadonlySet<string> = new Set(
  Object.values(SaasPlatformResolution)
);

const isResolution = (value: unknown): value is SaasPlatformResolution =>
  typeof value === 'string' && RESOLUTIONS.has(value);

const readMetadataDate = (
  body: Record<string, unknown>,
  key: 'start_date' | 'end_date'
): string | null => {
  const value = readNonEmptyString(body, key);
  if (value === null) {
    return null;
  }
  const date = toIsoDate(value);
  if (date === null) {
    logApp.warn('The SaaS Manager pushed an unparseable platform date', {
      field: key,
    });
  }
  return date;
};

const parseMetricPoint = (point: unknown): SaasPlatformMetricPoint[] => {
  if (!isRecord(point)) {
    return [];
  }
  // The SaaS Manager sends t and v: the Hub exposes them as timestamp and value.
  const timestamp = toIsoDate(point.t);
  if (timestamp === null) {
    return [];
  }
  return [{ timestamp, value: toFiniteNumber(point.v) }];
};

const parseMetricSeries = (series: unknown): SaasPlatformMetricSeries[] => {
  // GraphQL rejects a value outside the enum, so a metric type the Hub does not know yet is left out.
  if (!isRecord(series) || !isMetricType(series.metric_type)) {
    return [];
  }
  return [
    {
      metric_type: series.metric_type,
      points: Array.isArray(series.points)
        ? series.points.flatMap(parseMetricPoint)
        : [],
    },
  ];
};

const parseSaasPlatformMetrics = (
  metrics: unknown
): SaasPlatformMetrics | null => {
  if (!isRecord(metrics)) {
    return null;
  }
  const start = toIsoDate(metrics.start);
  const end = toIsoDate(metrics.end);
  const resolution = metrics.resolution;
  // GraphQL rejects a value outside the enum: without a known resolution, the points cannot be read.
  if (start === null || end === null || !isResolution(resolution)) {
    logApp.warn('The SaaS Manager pushed incomplete platform metrics');
    return null;
  }
  return {
    start,
    end,
    resolution,
    series: Array.isArray(metrics.series)
      ? metrics.series.flatMap(parseMetricSeries)
      : [],
  };
};

// The SaaS Manager sends more days than the period to cover its first SLA month: the metrics keep only the period.
const trimSaasPlatformMetrics = (
  metrics: SaasPlatformMetrics | null,
  periodStart: number
): SaasPlatformMetrics | null => {
  if (!metrics) {
    return null;
  }
  return {
    ...metrics,
    start: new Date(
      Math.max(Date.parse(metrics.start), periodStart)
    ).toISOString(),
    series: metrics.series.map((series) => ({
      ...series,
      points: series.points.filter(
        ({ timestamp }) => Date.parse(timestamp) >= periodStart
      ),
    })),
  };
};

interface SaasPlatformSlaGrid {
  // Midnight UTC on the first day of the oldest month, as a timestamp.
  firstMonth: number;
  now: Date;
}

interface AvailabilityTotal {
  sum: number;
  count: number;
}

const addToTotal = (
  totals: Map<number, AvailabilityTotal>,
  key: number,
  value: number
) => {
  const total = totals.get(key) ?? { sum: 0, count: 0 };
  totals.set(key, { sum: total.sum + value, count: total.count + 1 });
};

const toMeanAvailability = (total: AvailabilityTotal | undefined) =>
  total ? total.sum / total.count : null;

// The contract measures the availability per calendar month: the grid runs from firstMonth to the current month,
// counted to date, whatever part of it the metrics cover.
const parseSaasPlatformSla = (
  metrics: SaasPlatformMetrics | null,
  { firstMonth, now }: SaasPlatformSlaGrid
): SaasPlatformSla | null => {
  if (!metrics) {
    return null;
  }
  const points = metrics.series.find(
    ({ metric_type }) => metric_type === MetricType.SlaAvailability
  )?.points;
  if (!points) {
    return null;
  }

  const gridEnd = toUtcMonthStart(now, 1);
  const monthTotals = new Map<number, AvailabilityTotal>();
  const dayTotals = new Map<number, AvailabilityTotal>();
  for (const { timestamp, value } of points) {
    const date = new Date(timestamp);
    const time = date.getTime();
    if (typeof value !== 'number' || time < firstMonth || time >= gridEnd) {
      continue;
    }
    addToTotal(monthTotals, toUtcMonthStart(date), value);
    addToTotal(dayTotals, toUtcDayStart(date), value);
  }

  const months: SaasPlatformMonthlySla[] = [];
  for (let month = firstMonth; month < gridEnd;) {
    const nextMonth = toUtcMonthStart(new Date(month), 1);
    const days: SaasPlatformDailySla[] = [];
    // UTC has no daylight saving time: every day lasts exactly MS_PER_DAY.
    for (let day = month; day < nextMonth; day += MS_PER_DAY) {
      days.push({
        day: new Date(day).toISOString(),
        availability: toMeanAvailability(dayTotals.get(day)),
      });
    }
    months.push({
      month: new Date(month).toISOString(),
      availability: toMeanAvailability(monthTotals.get(month)),
      days,
    });
    month = nextMonth;
  }
  return { target: SAAS_PLATFORM_SLA_TARGET, months };
};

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

const parseSaasPlatformStorage = (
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

const parseSaasPlatformMetadata = (
  fields: Record<string, unknown>
): SaasPlatformMetadata => ({
  hostname: readNonEmptyString(fields, 'hostname'),
  plan: readNonEmptyString(fields, 'plan'),
  start_date: readMetadataDate(fields, 'start_date'),
  end_date: readMetadataDate(fields, 'end_date'),
  region: readNonEmptyString(fields, 'region'),
});

const parseSaasPlatformData = (
  body: unknown,
  periodStart: number,
  slaGrid: SaasPlatformSlaGrid
): SaasPlatformData => {
  const fields: Record<string, unknown> =
    typeof body === 'object' && body !== null ? { ...body } : {};
  const metrics = parseSaasPlatformMetrics(fields.metrics);

  return {
    metadata: parseSaasPlatformMetadata(fields),
    metrics: trimSaasPlatformMetrics(metrics, periodStart),
    storage: parseSaasPlatformStorage(fields.storage),
    sla: parseSaasPlatformSla(metrics, slaGrid),
  };
};

const isSlaMissed = (availability: number): boolean =>
  Math.round(availability * SAAS_PLATFORM_SLA_RATIO_SCALE) <
  Math.round(SAAS_PLATFORM_SLA_TARGET * SAAS_PLATFORM_SLA_RATIO_SCALE);

// A platform with PostgreSQL stores its data there and only indexes it in Elasticsearch; one without stores it in Elasticsearch.
const getDatabaseUsage = (
  storage: SaasPlatformStorage | null
): SaasPlatformStorageUsage | null =>
  storage?.postgres_used_size ?? storage?.es_used_size ?? null;

const isStorageUsageHigh = (percent: number): boolean =>
  percent > SAAS_PLATFORM_STORAGE_USAGE_HIGH_PERCENT;

/**
 * The issues the most severe first: a missed SLA already breaks the contract, a full storage only will. The health
 * filter and facet rate the platforms in SQL with the fragments of saas-manager-instance.domain.ts (hasHealthIssue,
 * isHealthy), on the data as parseSaasPlatform reads it: a change of these rules, or of how the measures are read,
 * must be made there too. The parity test of product-information.helper.test.ts checks both agree.
 */
const parseSaasPlatformHealthIssues = (
  availability: number | null,
  storage: SaasPlatformStorage | null
): SaasPlatformHealthIssue[] | null => {
  const measures: {
    issue: SaasPlatformHealthIssue;
    value: number | null | undefined;
    hasIssue: (value: number) => boolean;
  }[] = [
    {
      issue: SaasPlatformHealthIssue.Availability,
      value: availability,
      hasIssue: isSlaMissed,
    },
    {
      issue: SaasPlatformHealthIssue.Database,
      value: getDatabaseUsage(storage)?.percent,
      hasIssue: isStorageUsageHigh,
    },
    {
      issue: SaasPlatformHealthIssue.FileStorage,
      value: storage?.s3_used_size?.percent,
      hasIssue: isStorageUsageHigh,
    },
  ];
  // Without any measure, the platform cannot be told healthy.
  if (measures.every(({ value }) => typeof value !== 'number')) {
    return null;
  }
  return measures.flatMap(({ issue, value, hasIssue }) =>
    typeof value === 'number' && hasIssue(value) ? [issue] : []
  );
};

/**
 * Counted in started days, as the board shows them: a contract that ends in 89.5 days has 90 days left. The contract-end
 * filter and facet keep the end dates of each contract end by the same count (toSaasPlatformEndDateRange of
 * saas-manager-instance.helper.ts), compared in SQL to the end date read as Date.parse does (endDateOf of
 * saas-manager-instance.domain.ts): a change of this count, or of how the end date is read, must be made there too. The
 * parity test of product-information.helper.test.ts checks both agree.
 */
const parseSaasPlatformContractStatus = (
  endDate: string | null,
  now: Date
): SaasPlatformContractStatus | null => {
  if (endDate === null) {
    return null;
  }
  const daysLeft = Math.ceil(
    (Date.parse(endDate) - now.getTime()) / MS_PER_DAY
  );
  if (daysLeft <= 0) {
    return SaasPlatformContractStatus.Ended;
  }
  return daysLeft < SAAS_PLATFORM_CONTRACT_ENDING_SOON_DAYS
    ? SaasPlatformContractStatus.EndingSoon
    : SaasPlatformContractStatus.Active;
};

// The SaaS Manager does not guarantee the case of its product codes: GraphQL rejects a value outside the enum.
const readSaasProduct = (
  platform: Record<string, unknown>
): SaasProduct | null => {
  const product = readNonEmptyString(platform, 'product');
  const code = toSaasProduct(product);
  if (product !== null && code === null) {
    logApp.warn('The SaaS Manager pushed an unknown product', { product });
  }
  return code;
};

// Null for a platform that cannot be read, left out of its page. The customer is its name, which the list orders on:
// the row only carries its techname.
const parseSaasPlatform = (
  platform: unknown,
  customerName: string,
  now: Date
): SaasPlatform | null => {
  if (!isRecord(platform)) {
    return null;
  }
  // Without an id, the platform cannot be told apart from the others.
  const id = readNonEmptyString(platform, 'id');
  if (id === null) {
    return null;
  }
  // The SaaS Manager lists the availability as a percentage, the Hub serves it as a ratio, as for the SLA of a platform.
  const slaPercent = toFiniteNumber(platform.sla_cmtd);
  const availability = slaPercent === null ? null : percentToRatio(slaPercent);
  const storage = parseSaasPlatformStorage(platform.storage);
  for (const usage of [
    storage?.es_used_size,
    storage?.s3_used_size,
    storage?.postgres_used_size,
  ]) {
    if (usage && (usage.limit ?? 0) <= 0) {
      usage.percent = null;
    }
  }
  const metadata = parseSaasPlatformMetadata(platform);
  return {
    id,
    status: readNonEmptyString(platform, 'status'),
    product: readSaasProduct(platform),
    customer: customerName,
    commercial_model: readNonEmptyString(platform, 'commercial_model'),
    sla_cmtd: availability,
    metadata,
    storage,
    health_issues: parseSaasPlatformHealthIssues(availability, storage),
    contract_status: parseSaasPlatformContractStatus(metadata.end_date, now),
  };
};

// The platforms list as GraphQL asks for it: the contract ends are read at the time of the page.
export type SaasPlatformsPagination = Omit<
  SaasManagerInstancePagination,
  'endDateRanges'
> &
  SaasPlatformContractEndFilter;

export const ProductInformationHelper = {
  loadSaasPlatformData: async (
    serviceInstanceId: ServiceInstanceId,
    platformId: string,
    metricsPeriod: SaasPlatformMetricsPeriod
  ): Promise<SaasPlatformData | null> => {
    const { days, includeMetrics, slaMonths } =
      SAAS_PLATFORM_METRICS_PERIODS[metricsPeriod];
    const instance = await SaasManagerInstanceDomain.loadInstance(
      platformId as SaasManagerInstanceId
    );
    if (!instance) {
      logApp.warn('The SaaS Manager has not pushed the platform', {
        serviceInstanceId,
        platformId,
      });
      return null;
    }
    const now = new Date();
    if (isSaasManagerInstanceStale(instance.generated_at, now)) {
      logApp.error('The SaaS Manager has stopped pushing the platform', {
        serviceInstanceId,
        platformId,
        generatedAt: instance.generated_at.toISOString(),
      });
    }
    const metrics = isRecord(instance.metrics)
      ? (instance.metrics[String(includeMetrics)] ?? null)
      : null;
    return parseSaasPlatformData(
      { ...(isRecord(instance.data) ? instance.data : {}), metrics },
      now.getTime() - days * MS_PER_DAY,
      { firstMonth: toUtcMonthStart(now, 1 - slaMonths), now }
    );
  },

  loadSaasPlatforms: async ({
    contractEnds,
    contractEndRange,
    ...pagination
  }: SaasPlatformsPagination): Promise<SaasPlatformConnection> => {
    // One now for the filter and the contract status, so that a platform kept as ended is shown ended.
    const now = new Date();
    const connection = await SaasManagerInstanceDomain.loadInServiceInstances({
      ...pagination,
      endDateRanges: toSaasPlatformEndDateRanges(
        { contractEnds, contractEndRange },
        now
      ),
    });
    const staleGeneratedAts = connection.edges
      .map(({ node }) => node.generated_at)
      .filter((generatedAt) => isSaasManagerInstanceStale(generatedAt, now));
    // Once per page, not per platform: a SaaS Manager that stops pushing leaves every platform stale.
    if (staleGeneratedAts.length > 0) {
      logApp.error('The SaaS Manager has stopped pushing listed platforms', {
        stale: staleGeneratedAts.length,
        oldestGeneratedAt: new Date(
          Math.min(...staleGeneratedAts.map((date) => date.getTime()))
        ).toISOString(),
      });
    }
    return {
      ...connection,
      edges: connection.edges.flatMap(({ cursor, node }) => {
        const platform = parseSaasPlatform(node.data, node.customer_name, now);
        return platform ? [{ cursor, node: platform }] : [];
      }),
    };
  },
};
