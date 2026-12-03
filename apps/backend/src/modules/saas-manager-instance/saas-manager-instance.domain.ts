import type { Knex } from 'knex';
import { db, dbConnections, dbRaw } from '../../../knexfile';
import {
  type FacetBucket,
  OrderingMode,
  SaasManagerInstanceFacets,
  SaasPlatformHealth,
  SaasPlatformHealthIssue,
  SaasPlatformHubConnection,
  SaasPlatformOrdering,
  SaasPlatformPlan,
  SaasPlatformQuickFilter,
  SaasProduct,
} from '../../__generated__/resolvers-types';
import type SaasManagerInstance from '../../model/kanel/public/SaasManagerInstance';
import type {
  SaasManagerInstanceId,
  SaasManagerInstanceInitializer,
} from '../../model/kanel/public/SaasManagerInstance';
import { escapeLikePattern } from '../../utils/format';
import {
  selectConnectedSaasPlatformIds,
  selectSaasPlatformIdsByOwnerOrganizationLike,
  selectShownSaasOwnerOrganizationName,
} from '../registration/registration.domain';
import {
  SAAS_PLATFORM_QUICK_FILTERS,
  SAAS_PRODUCTS,
  type SaasManagerInstanceContractEndRange,
  type SaasManagerInstanceEndDateRange,
  type SaasManagerInstanceQuickFilterCriteria,
} from './saas-manager-instance.helper';
import { IN_SERVICE_STATUS_FAMILY } from './saas-manager-instance.schema';

const TABLE = 'SaasManagerInstance';

// The columns of the row a search matches, besides the organization of the Hub that owns the platform.
const SEARCH_COLUMNS = ['customer_name', 'customer_techname'];

// The term is matched as %term% over every search column and the owner organization: a longer one cannot match more,
// it only costs more.
export const SAAS_MANAGER_INSTANCE_SEARCH_TERM_MAX_LENGTH = 100;

// A row to write: its JSON serialized.
export type SaasManagerInstanceRow = Omit<
  SaasManagerInstanceInitializer,
  'data' | 'metrics'
> & { data: string; metrics: string | null };

export interface SaasManagerInstanceFilters {
  searchTerm?: string | null;
  // Each filter keeps the instances that match any of its values; null or empty, it keeps every instance.
  products?: readonly SaasProduct[] | null;
  plans?: SaasPlatformPlan[] | null;
  endDateRanges?: SaasManagerInstanceEndDateRange[] | null;
  hubConnections?: SaasPlatformHubConnection[] | null;
  health?: SaasPlatformHealth[] | null;
  // The tile: keeps the instances matching any of its health issues, end date ranges or hub connections, besides the
  // search and the filters.
  quickFilter?: SaasManagerInstanceQuickFilterCriteria | null;
}

export interface SaasManagerInstancePagination extends SaasManagerInstanceFilters {
  first: number;
  after?: string | null;
  orderBy: SaasPlatformOrdering;
  orderMode: OrderingMode;
}

// The plan names that are sizes, from the smallest: the plans the list filters on.
const PLAN_SIZES: SaasPlatformPlan[] = [
  SaasPlatformPlan.S,
  SaasPlatformPlan.M,
  SaasPlatformPlan.L,
  SaasPlatformPlan.Xl,
];

// The plan as a size, whatever its case: what the list filters, orders and counts on.
const planSizeOf = () => dbRaw('UPPER(??)', [`${TABLE}.plan_name`]);

// Compared as instants to the end date as the board reads it (end_at): each bound is bound as an ISO string and cast to
// timestamptz. An instance without an end date is in no range.
const isEndDateIn = ({ from, to }: SaasManagerInstanceEndDateRange) => {
  const bounds: { operator: '>=' | '>' | '<=' | '<'; at: string }[] = [
    ...(from
      ? [{ operator: from.included ? '>=' : '>', at: from.at } as const]
      : []),
    ...(to ? [{ operator: to.included ? '<=' : '<', at: to.at } as const] : []),
  ];
  return dbRaw(
    `(${bounds.map(({ operator }) => `?? ${operator} ?::timestamptz`).join(' AND ')})`,
    bounds.flatMap(({ at }) => [`${TABLE}.end_at`, at])
  );
};

const HUB_CONNECTIONS: SaasPlatformHubConnection[] = Object.values(
  SaasPlatformHubConnection
);

// Whether the board links the instance to its metrics, as its registered_platform shows it.
const isHubConnection = (hubConnection: SaasPlatformHubConnection) =>
  dbRaw(
    hubConnection === SaasPlatformHubConnection.Connected
      ? '?? IN ?'
      : '?? NOT IN ?',
    [`${TABLE}.id`, selectConnectedSaasPlatformIds()]
  );

const HEALTHS: SaasPlatformHealth[] = Object.values(SaasPlatformHealth);

// The issue each health of the filter keeps, besides healthy: named alike, but mapped so that a renamed value fails to
// compile rather than to match.
const HEALTH_ISSUES: Record<
  Exclude<SaasPlatformHealth, SaasPlatformHealth.Healthy>,
  SaasPlatformHealthIssue
> = {
  [SaasPlatformHealth.Availability]: SaasPlatformHealthIssue.Availability,
  [SaasPlatformHealth.Database]: SaasPlatformHealthIssue.Database,
  [SaasPlatformHealth.FileStorage]: SaasPlatformHealthIssue.FileStorage,
};

/**
 * The instance has the health, as its health_issues shows it: the issue among them, or none for healthy. Without any
 * measure, its health_issues is NULL, which is neither.
 */
const isHealth = (health: SaasPlatformHealth): Knex.Raw =>
  health === SaasPlatformHealth.Healthy
    ? dbRaw('cardinality(??) = 0', [`${TABLE}.health_issues`])
    : dbRaw('? = ANY(??)', [HEALTH_ISSUES[health], `${TABLE}.health_issues`]);

// The instance matches any of the health issues, end date ranges or hub connections of a quick filter.
const isQuickFilter = ({
  health,
  endDateRanges,
  hubConnections,
}: SaasManagerInstanceQuickFilterCriteria): Knex.Raw => {
  const matches = [
    ...health.map(isHealth),
    ...endDateRanges.map(isEndDateIn),
    ...hubConnections.map(isHubConnection),
  ];
  return matches.length > 0
    ? dbRaw(`(${matches.map(() => '?').join(' OR ')})`, matches)
    : dbRaw('FALSE');
};

/*
 * The measures the Database, FileStorage and Availability orderings sort on, read from the data as the board reads them
 * to show them (parseSaasPlatformListedStorage and parseSaasPlatformAvailability of saas-manager-instance.helper.ts): a
 * change of how a measure is read must be made in both. The ordering tests of saas-manager-instance.domain.test.ts
 * check that the list orders on what the board shows.
 */

// The number at the path of the data, as toFiniteNumber reads it: null for anything else.
const dataNumberAt = (...path: string[]): Knex.Raw =>
  dbRaw(
    "CASE WHEN jsonb_typeof(?? #> ?::text[]) = 'number' THEN (?? #>> ?::text[])::numeric END",
    [`${TABLE}.data`, `{${path}}`, `${TABLE}.data`, `{${path}}`]
  );

type StorageUsageKey = 'es_used_size' | 's3_used_size' | 'postgres_used_size';

// The percent of a storage, only with a positive limit.
const storagePercentOf = (usage: StorageUsageKey): Knex.Raw =>
  dbRaw('CASE WHEN ? > 0 THEN ? END', [
    dataNumberAt('storage', usage, 'limit'),
    dataNumberAt('storage', usage, 'percent'),
  ]);

// The database on PostgreSQL when the platform has it, on Elasticsearch otherwise.
const databasePercentOf = (): Knex.Raw =>
  dbRaw(
    "CASE WHEN jsonb_typeof(?? #> '{storage,postgres_used_size}') = 'object' THEN ? ELSE ? END",
    [
      `${TABLE}.data`,
      storagePercentOf('postgres_used_size'),
      storagePercentOf('es_used_size'),
    ]
  );

// What each ordering sorts on, in that order: the value its column of the board shows, NULL without it.
const SORT_VALUES: Record<
  SaasPlatformOrdering,
  () => (Knex.Raw | Knex.QueryBuilder)[]
> = {
  [SaasPlatformOrdering.CustomerName]: () => [
    dbRaw('??', [`${TABLE}.customer_name`]),
  ],
  [SaasPlatformOrdering.Organization]: () => [
    selectShownSaasOwnerOrganizationName(`${TABLE}.id`),
  ],
  [SaasPlatformOrdering.Product]: () => [dbRaw('??', [`${TABLE}.product`])],
  // The plans named as a size by size, then the others by name.
  [SaasPlatformOrdering.Plan]: () => [
    dbRaw(
      `CASE ? ${PLAN_SIZES.map((_, rank) => `WHEN ? THEN ${rank}`).join(' ')} END`,
      [planSizeOf(), ...PLAN_SIZES]
    ),
    dbRaw('??', [`${TABLE}.plan_name`]),
  ],
  [SaasPlatformOrdering.EndDate]: () => [dbRaw('??', [`${TABLE}.end_at`])],
  // The measures the health rates, as the board shows them. The availability is ordered on its percent, as on the
  // ratio the board shows.
  [SaasPlatformOrdering.Database]: () => [databasePercentOf()],
  [SaasPlatformOrdering.FileStorage]: () => [storagePercentOf('s3_used_size')],
  [SaasPlatformOrdering.Availability]: () => [dataNumberAt('sla_cmtd')],
};

// The instances in service the search and every filter keep. The list and its facets read them from here only.
const selectInServiceInstances = ({
  searchTerm,
  products,
  plans,
  endDateRanges,
  hubConnections,
  health,
  quickFilter,
}: SaasManagerInstanceFilters) => {
  const query = db<SaasManagerInstance>(TABLE).where({
    status_family: IN_SERVICE_STATUS_FAMILY,
  });
  if (products && products.length > 0) {
    query.whereIn(`${TABLE}.product`, [...new Set(products)]);
  }
  if (plans && plans.length > 0) {
    // Deduplicated, the list holds at most every size.
    const sizes = [...new Set(plans)];
    query.whereRaw(`? IN (${sizes.map(() => '?').join(', ')})`, [
      planSizeOf(),
      ...sizes,
    ]);
  }
  if (endDateRanges && endDateRanges.length > 0) {
    query.where((inAnyRange) => {
      endDateRanges.forEach((range) => inAnyRange.orWhere(isEndDateIn(range)));
    });
  }
  const connections = new Set(hubConnections);
  // Every connection is every instance.
  if (connections.size > 0 && connections.size < HUB_CONNECTIONS.length) {
    query.where((inAnyConnection) => {
      connections.forEach((hubConnection) =>
        inAnyConnection.orWhere(isHubConnection(hubConnection))
      );
    });
  }
  if (health && health.length > 0) {
    query.where((inAnyHealth) => {
      new Set(health).forEach((value) => inAnyHealth.orWhere(isHealth(value)));
    });
  }
  if (quickFilter) {
    query.where(isQuickFilter(quickFilter));
  }
  const cappedSearchTerm = searchTerm?.slice(
    0,
    SAAS_MANAGER_INSTANCE_SEARCH_TERM_MAX_LENGTH
  );
  if (cappedSearchTerm) {
    // The term is literal: its % and _ match themselves.
    const pattern = `%${escapeLikePattern(cappedSearchTerm)}%`;
    query.where((search) => {
      SEARCH_COLUMNS.forEach((column) =>
        search.orWhereILike(`${TABLE}.${column}`, pattern)
      );
      search.orWhereIn(
        `${TABLE}.id`,
        selectSaasPlatformIdsByOwnerOrganizationLike(pattern)
      );
    });
  }
  return query;
};

/**
 * The values some instance has, in no order. Each bucket is rebuilt from its value and count: a row db() reads also
 * carries the __typename of its table (postProcessResponse of knexfile.ts), which is not the one of a FacetBucket.
 */
const toFacetBuckets = (counts: FacetBucket[]): FacetBucket[] =>
  counts
    .filter(({ count }) => count > 0)
    .map(({ value, count }) => ({ value, count }));

// A value of a facet, with what an instance must match to be counted in it.
interface FacetPredicate {
  value: string;
  matches: Knex.Raw;
}

/**
 * How many of the instances the query keeps match each predicate, in one row: an instance is counted in every value it
 * matches, so the values may overlap.
 */
const countInstancesMatchingEach = async (
  query: ReturnType<typeof selectInServiceInstances>,
  predicates: FacetPredicate[]
): Promise<FacetBucket[]> => {
  if (predicates.length === 0) {
    return [];
  }
  const counts = await query.first<Partial<Record<string, number>> | undefined>(
    predicates.map(({ value, matches }) =>
      dbRaw('(COUNT(*) FILTER (WHERE ?))::int as ??', [matches, value])
    )
  );
  return toFacetBuckets(
    predicates.map(({ value }) => ({ value, count: counts?.[value] ?? 0 }))
  );
};

export const SaasManagerInstanceDomain = {
  /**
   * One statement per call, so two calls on the same instance cannot interleave: the row generated last wins, and an
   * instance sent without metrics keeps the stored ones. Returns the ids written.
   */
  upsertInstances: async (
    instances: SaasManagerInstanceRow[]
  ): Promise<SaasManagerInstanceId[]> => {
    if (instances.length === 0) {
      return [];
    }
    const written: Pick<SaasManagerInstance, 'id'>[] =
      await db<SaasManagerInstanceRow>(TABLE)
        .insert(instances)
        .onConflict('id')
        .merge({
          data: dbRaw('excluded.data'),
          metrics: dbRaw('COALESCE(excluded.metrics, ??)', [
            `${TABLE}.metrics`,
          ]),
          customer_name: dbRaw('excluded.customer_name'),
          customer_techname: dbRaw('excluded.customer_techname'),
          plan_name: dbRaw('excluded.plan_name'),
          status_family: dbRaw('excluded.status_family'),
          upgrade_group: dbRaw('excluded.upgrade_group'),
          product: dbRaw('excluded.product'),
          hostname: dbRaw('excluded.hostname'),
          generated_at: dbRaw('excluded.generated_at'),
          end_at: dbRaw('excluded.end_at'),
          health_issues: dbRaw('excluded.health_issues'),
        })
        .where(`${TABLE}.generated_at`, '<=', dbRaw('excluded.generated_at'))
        .returning('id');
    return written.map(({ id }) => id);
  },

  // Returns the number of instances deleted, from the rows: the count del() answers does not survive postProcessResponse.
  deleteInstancesGeneratedBefore: async (before: Date): Promise<number> => {
    const deleted: Pick<SaasManagerInstance, 'id'>[] =
      await db<SaasManagerInstance>(TABLE)
        .where('generated_at', '<', before)
        .del('id');
    return deleted.length;
  },

  loadInstance: async (
    id: SaasManagerInstanceId
  ): Promise<
    Pick<SaasManagerInstance, 'data' | 'metrics' | 'generated_at'> | undefined
  > =>
    db<SaasManagerInstance>(TABLE)
      .where({ id })
      .first<
        | Pick<SaasManagerInstance, 'data' | 'metrics' | 'generated_at'>
        | undefined
      >('data', 'metrics', 'generated_at'),

  /**
   * The instances in service, paged as the other lists of the Hub. Only their list row is read, with the health issues
   * the filter and the facet read: their metrics are too heavy to load a page with.
   */
  loadInServiceInstances: async ({
    first,
    after,
    orderBy,
    orderMode,
    ...filters
  }: SaasManagerInstancePagination) => {
    const query = selectInServiceInstances(filters);

    const totalCountQuery = query
      .clone()
      .count<{ totalCount: string }[]>('id as totalCount')
      .first();

    // Without the value, last in either direction; the id keeps the pages stable.
    SORT_VALUES[orderBy]().forEach((value) =>
      query.orderByRaw(`? ${orderMode} NULLS LAST`, [value])
    );
    const offset = after ? Number(atob(after)) : 0;
    const rowsQuery = query
      .orderBy(`${TABLE}.id`, 'asc')
      .offset(offset)
      .limit(first)
      .select<
        Pick<
          SaasManagerInstance,
          'id' | 'data' | 'customer_name' | 'health_issues' | 'generated_at'
        >[]
      >('id', 'data', 'customer_name', 'health_issues', 'generated_at');

    const [rows, counted] = await Promise.all([rowsQuery, totalCountQuery]);
    return dbConnections(
      rows,
      after ?? undefined,
      first,
      Number(counted?.totalCount ?? 0)
    );
  },

  /**
   * How many instances in service each value of a filter keeps: each facet applies the search and the other filters,
   * with its own replaced by every value it counts. One query per facet, run together.
   */
  loadInServiceFacets: async (
    filters: SaasManagerInstanceFilters,
    contractEndRanges: SaasManagerInstanceContractEndRange[]
  ): Promise<SaasManagerInstanceFacets> => {
    const productsQuery = selectInServiceInstances({
      ...filters,
      products: SAAS_PRODUCTS,
    })
      .groupBy(`${TABLE}.product`)
      .select<FacetBucket[]>(
        `${TABLE}.product as value`,
        dbRaw('COUNT(*)::int as count')
      );
    const plansQuery = selectInServiceInstances({
      ...filters,
      plans: PLAN_SIZES,
    })
      .groupBy(planSizeOf())
      .select<FacetBucket[]>(
        dbRaw('? as value', [planSizeOf()]),
        dbRaw('COUNT(*)::int as count')
      );
    // The contract ends overlap: each counted on its own end dates.
    const contractEndsQuery = countInstancesMatchingEach(
      selectInServiceInstances({ ...filters, endDateRanges: null }),
      contractEndRanges.map(({ value, range }) => ({
        value,
        matches: isEndDateIn(range),
      }))
    );
    const hubConnectionsQuery = countInstancesMatchingEach(
      selectInServiceInstances({ ...filters, hubConnections: null }),
      HUB_CONNECTIONS.map((hubConnection) => ({
        value: hubConnection,
        matches: isHubConnection(hubConnection),
      }))
    );
    // The issues overlap: each counted on its own.
    const healthQuery = countInstancesMatchingEach(
      selectInServiceInstances({ ...filters, health: null }),
      HEALTHS.map((value) => ({ value, matches: isHealth(value) }))
    );

    const [products, plans, contract_ends, hub_connections, health] =
      await Promise.all([
        productsQuery,
        plansQuery,
        contractEndsQuery,
        hubConnectionsQuery,
        healthQuery,
      ]);
    return {
      products: toFacetBuckets(products),
      plans: toFacetBuckets(plans),
      contract_ends,
      hub_connections,
      health,
    };
  },

  /**
   * How many instances in service each quick filter keeps, in one query: neither the search nor a filter applies. The
   * quick filters overlap.
   */
  loadInServiceQuickFilterCounts: (
    criteriaByQuickFilter: Record<
      SaasPlatformQuickFilter,
      SaasManagerInstanceQuickFilterCriteria
    >
  ): Promise<FacetBucket[]> =>
    countInstancesMatchingEach(
      selectInServiceInstances({}),
      SAAS_PLATFORM_QUICK_FILTERS.map((value) => ({
        value,
        matches: isQuickFilter(criteriaByQuickFilter[value]),
      }))
    ),
};
