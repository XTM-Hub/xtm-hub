import { db, dbConnections, dbRaw } from '../../../knexfile';
import {
  FacetBucket,
  OrderingMode,
  SaasManagerInstanceFacets,
  SaasPlatformHubConnection,
  SaasPlatformOrdering,
  SaasPlatformPlan,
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
} from '../registration/registration.domain';
import { IN_SERVICE_STATUS_FAMILY } from './saas-manager-instance.schema';

const TABLE = 'SaasManagerInstance';

// The columns of the row a search matches, besides the organization of the Hub that owns the platform.
const SEARCH_COLUMNS = ['customer_name', 'customer_techname'];

// A row to write: its JSON serialized, its end date as a day (YYYY-MM-DD).
export type SaasManagerInstanceRow = Omit<
  SaasManagerInstanceInitializer,
  'data' | 'metrics' | 'end_date'
> & { data: string; metrics: string | null; end_date: string | null };

export interface SaasManagerInstanceFilters {
  searchTerm?: string | null;
  // Each filter keeps the instances that match any of its values; null or empty, it keeps every instance.
  products?: SaasProduct[] | null;
  plans?: SaasPlatformPlan[] | null;
  endDateRanges?: SaasManagerInstanceEndDateRange[] | null;
  hubConnections?: SaasPlatformHubConnection[] | null;
}

export interface SaasManagerInstancePagination extends SaasManagerInstanceFilters {
  first: number;
  after?: string | null;
  orderBy: SaasPlatformOrdering;
  orderMode: OrderingMode;
}

// UTC days, as YYYY-MM-DD, both included, at least one: a bound left out does not limit the end date. An instance
// without an end date is never in a range.
export type SaasManagerInstanceEndDateRange =
  { from: string; to?: string } | { from?: string; to: string };

// The contract ends the facets count, each with the days of its end dates.
export interface SaasManagerInstanceContractEndRange {
  value: string;
  range: SaasManagerInstanceEndDateRange;
}

// The plan names that are sizes, from the smallest: the plans the list filters on.
const PLAN_SIZES: SaasPlatformPlan[] = [
  SaasPlatformPlan.S,
  SaasPlatformPlan.M,
  SaasPlatformPlan.L,
  SaasPlatformPlan.Xl,
];

const SAAS_PRODUCTS: SaasProduct[] = Object.values(SaasProduct);

// The plan as a size, whatever its case: what the list filters, orders and counts on.
const planSizeOf = () => dbRaw('UPPER(??)', [`${TABLE}.plan_name`]);

// Compared as dates: the days are bound as text, read without any time zone. NULL is in no range.
const isEndDateIn = ({ from, to }: SaasManagerInstanceEndDateRange) => {
  const bounds: { operator: '>=' | '<='; day: string }[] = [
    ...(from ? [{ operator: '>=' as const, day: from }] : []),
    ...(to ? [{ operator: '<=' as const, day: to }] : []),
  ];
  return dbRaw(
    `(${bounds.map(({ operator }) => `?? ${operator} ?`).join(' AND ')})`,
    bounds.flatMap(({ day }) => [`${TABLE}.end_date`, day])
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

// The instances in service the search and every filter keep. The list and its facets read them from here only.
const selectInServiceInstances = ({
  searchTerm,
  products,
  plans,
  endDateRanges,
  hubConnections,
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
  if (searchTerm) {
    // The term is literal: its % and _ match themselves.
    const pattern = `%${escapeLikePattern(searchTerm)}%`;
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

const compareValues = (first: string, second: string): number => {
  if (first === second) {
    return 0;
  }
  return first < second ? -1 : 1;
};

// The values some instance has, the most frequent first, then by value, as the document facets.
const toFacetBuckets = (counts: FacetBucket[]): FacetBucket[] =>
  counts
    .filter(({ count }) => count > 0)
    .map(({ value, count }) => ({ value, count }))
    .sort(
      (first, second) =>
        second.count - first.count || compareValues(first.value, second.value)
    );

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
          end_date: dbRaw('excluded.end_date'),
          generated_at: dbRaw('excluded.generated_at'),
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
   * The instances in service, paged as the other lists of the Hub. Only their list row is read: their metrics are too
   * heavy to load a page with.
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

    if (orderBy === SaasPlatformOrdering.Plan) {
      // The plans named as a size are ordered by size, before the others, in either direction.
      query.orderByRaw(
        `CASE ? ${PLAN_SIZES.map((_, rank) => `WHEN ? THEN ${rank}`).join(' ')} END ${orderMode} NULLS LAST`,
        [planSizeOf(), ...PLAN_SIZES]
      );
    }
    const offset = after ? Number(atob(after)) : 0;
    const rowsQuery = query
      .orderBy([
        {
          column: orderBy === SaasPlatformOrdering.Plan ? 'plan_name' : orderBy,
          order: orderMode,
          nulls: 'last',
        },
        { column: 'id', order: 'asc' },
      ])
      .offset(offset)
      .limit(first)
      .select<
        Pick<
          SaasManagerInstance,
          'id' | 'data' | 'customer_name' | 'generated_at'
        >[]
      >('id', 'data', 'customer_name', 'generated_at');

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
    // The contract ends overlap: one row, each counted on its own days.
    const contractEndsQuery = selectInServiceInstances({
      ...filters,
      endDateRanges: null,
    }).first<Partial<Record<string, number>> | undefined>(
      contractEndRanges.map(({ value, range }) =>
        dbRaw('(COUNT(*) FILTER (WHERE ?))::int as ??', [
          isEndDateIn(range),
          value,
        ])
      )
    );

    const hubConnectionsQuery = selectInServiceInstances({
      ...filters,
      hubConnections: null,
    }).first<Partial<Record<string, number>> | undefined>(
      HUB_CONNECTIONS.map((hubConnection) =>
        dbRaw('(COUNT(*) FILTER (WHERE ?))::int as ??', [
          isHubConnection(hubConnection),
          hubConnection,
        ])
      )
    );

    const [products, plans, contractEnds, hubConnections] = await Promise.all([
      productsQuery,
      plansQuery,
      contractEndsQuery,
      hubConnectionsQuery,
    ]);
    return {
      products: toFacetBuckets(products),
      plans: toFacetBuckets(plans),
      contract_ends: toFacetBuckets(
        contractEndRanges.map(({ value }) => ({
          value,
          count: contractEnds?.[value] ?? 0,
        }))
      ),
      hub_connections: toFacetBuckets(
        HUB_CONNECTIONS.map((hubConnection) => ({
          value: hubConnection,
          count: hubConnections?.[hubConnection] ?? 0,
        }))
      ),
    };
  },
};
