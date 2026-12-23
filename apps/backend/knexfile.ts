import { type PageInfo } from 'graphql-relay/connection/connection';
import pkg, { type Knex } from 'knex';
import { baseConfig } from './knexconfig';
import {
  CompetitorOrdering,
  DeploymentRequestFilter,
  DeploymentRequestFilterKey,
  DeploymentRequestOrdering,
  DocumentMetadataKeyCode,
  DocumentOrdering,
  EpicOrdering,
  FeatureFlag,
  Filter,
  FilterKey,
  LogicalFilterInput,
  LogicalOperator,
  OrganizationOrdering,
  ServiceInstanceFilter,
  ServiceInstanceFilterKey,
  ServiceInstanceOrdering,
  SolutionCategoryOrdering,
  SubscriptionFilter,
  SubscriptionFilterKey,
  SubscriptionOrdering,
  UseCaseOrdering,
  UserOrdering,
  UserServiceOrdering,
} from './src/__generated__/resolvers-types';
import portalConfig from './src/config';
import { databaseContext } from './src/context/database.context';
import { DocumentHelper } from './src/modules/document/document.helper';
import { logApp } from './src/utils/app-logger.util';
import { BadRequestErrorCode } from './src/utils/error/error.code';
import { ErrorType } from './src/utils/error/error.type';
import { BadRequestError } from './src/utils/error/error.util';
import { isFeatureEnabled } from './src/utils/feature-flag.util';
import { extractId } from './src/utils/utils';
import { compareVersions, isValidVersion } from './src/utils/versioning';

type Filters =
  | Filter[]
  | DeploymentRequestFilter[]
  | ServiceInstanceFilter[]
  | SubscriptionFilter[];

export interface SecuryQueryOpts {
  [key: string]: string | number | boolean | string[] | MethodType | Filters;
}

export interface KnexQueryBuilder extends Knex.QueryBuilder {
  _queryContext?: {
    __typename: DatabaseType;
  };
}

declare module 'knex' {
  // TODO: Knex specificity, could be complicated modify the model directly
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Knex {
    interface QueryBuilder {
      asConnection<T>(): Promise<T>;

      tap(fn: (qb: this) => this): this;
    }
  }
}

type BaseDatabaseType =
  | 'User'
  | 'Epic'
  | 'Organization'
  | 'ServiceInstance'
  | 'ServiceDefinition'
  | 'User_RolePortal'
  | 'RolePortal'
  | 'CapabilityPortal'
  | 'RolePortal_CapabilityPortal'
  | 'Subscription'
  | 'Service_Price'
  | 'Service_Link'
  | 'User_Service'
  | 'Generic_Service_Capability'
  | 'Service_Capability'
  | 'Subscription_Capability'
  | 'UserService_Capability'
  | 'MalwareAnalysis'
  | 'UserService'
  | 'Document'
  | 'User_Organization'
  | 'User_Organization_Pending'
  | 'UseCase'
  | 'SolutionCategory'
  | 'Object_UseCase'
  | 'Object_SolutionCategory'
  | 'UserOrganization_Capability'
  | 'User_TransferRequest'
  | 'Document_Children'
  | 'Document_Metadata'
  | 'PlatformConfiguration'
  | 'PlatformAssertionJti'
  | 'DeploymentRequest'
  | 'DeploymentRequestQuota'
  | 'ServiceGroup'
  | 'ServiceGroup_User'
  | 'SEO_ServiceInstance'
  | 'SSOGroup_RolePortal'
  | 'Competitor'
  | 'NewsFeedItem'
  | 'NewsFeedItemMetadata'
  | 'ProvisionedNewsFeedItem'
  | 'ManifestRebuildQueue'
  | 'Manifest'
  | 'Manifest_Document'
  | 'ProductVersion'
  | 'PlatformMetadata'
  | 'OneClickDeployment'
  | 'VotingRound'
  | 'VotableFeature'
  | 'VotableFeature_UseCase'
  | 'FeatureVote'
  | 'ContentTranslation'
  | 'ContentTranslationDraft'
  | 'ApiToken'
  | 'SaasManagerInstance'
  | 'ProductRelease'
  | 'ProductReleaseSection'
  | 'ProductReleaseSection_ProductVersion'
  | 'ProductReleaseSection_Epic'
  | 'ProductRelease_Document'
  | 'ProductReleaseSection_Document';

export type DatabaseType =
  | BaseDatabaseType
  | (typeof process.env.NODE_ENV extends 'test' ? 'TestTable' : never);

export type ActionType = 'add' | 'edit' | 'delete' | 'merge' | 'invalidate';
export type MethodType = 'select' | 'insert' | 'update' | 'del';

interface Pagination {
  // The filter allow-list the keys are checked against; defaults to the queried table (see FILTER_ALLOW_LISTS)
  filterScope?: FilterScope;
  first?: number | null;
  after?: string | null;
  orderMode?: string | null;
  // A value of the ordering enum of the entity, mapped to its column by ORDER_ALLOW_LISTS: any other value is refused
  orderBy?: string | null;
  // The order allow-list `orderBy` is checked against; defaults to the queried table
  orderScope?: OrderScope;
  filters?: Filters | null;
  logicalFilters?: LogicalFilterInput | null;
  searchTerm?: string | null;
  // Text columns the caller of the query may not read, so may not search either
  unsearchableColumns?: readonly string[];
}

const knex = pkg;

pkg.QueryBuilder.extend('tap', function (fn) {
  return fn(this) || this;
});
const config: Knex.Config = {
  ...baseConfig,
  pool: { min: 2, max: 10 },
  migrations: {
    extension: 'js',
    tableName: 'migrations',
    directory: 'src/migrations',
    stub: 'src/migrations/migration.stub',
  },
  seeds: {
    extension: 'js',
    directory: portalConfig.database.seeds,
  },
  postProcessResponse: (result, queryContext) => {
    if (!queryContext?.__typename) return result;
    const __typename = queryContext.__typename;
    if (Array.isArray(result)) {
      return result.map((row) => ({ ...row, __typename }));
    } else if (result && Object.keys(result).length > 0) {
      return { ...result, __typename };
    }
    // Nothing found
    return undefined;
  },
  log: {
    warn: logApp.warn,
    error: logApp.error,
    debug: logApp.debug,
  },
};

export const database = knex(config);

export interface QueryOpts {
  unsecured?: boolean;
  first?: number | null;
  after?: string | null;
  orderMode?: string | null;
  orderBy?: string | null;
  methodType?: MethodType;
  capabilities?: string[];
  searchTerm?: string | null;
  filters?: Filters | null;
  columns?: string[];
  normalizeSearchTerm?: boolean;
}

export const dbRaw: Knex.RawBuilder = database.raw.bind(database);

export function db<T extends object>(
  type: DatabaseType
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): Knex.QueryBuilder<T, any> {
  const queryContext = database<T>(type).queryContext({
    __typename: type,
  });

  if (databaseContext.isInTransaction()) {
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    queryContext.transacting(databaseContext.getTransaction()!);
  }

  return queryContext;
}

// The cursor of a node is its 1-based position in the whole list, so the cursor of a page's last node is the offset
// of the next page.
export const encodeOffsetCursor = (position: number): string =>
  btoa(String(position));

// Anything unreadable starts from the first page.
export const decodeOffsetCursor = (cursor?: string | null): number => {
  if (!cursor) {
    return 0;
  }
  try {
    const offset = Number(atob(cursor));
    return Number.isSafeInteger(offset) && offset > 0 ? offset : 0;
  } catch {
    return 0;
  }
};

export const dbConnections = <T>(
  nodes: T[],
  offset: string | undefined,
  limit: number | undefined,
  totalCount: number
) => {
  const currentOffset = decodeOffsetCursor(offset);
  const edges: { cursor: string; node: T }[] = nodes.map((n, index) => {
    const nextIndex = index + 1;
    return {
      cursor: encodeOffsetCursor(currentOffset + nextIndex),
      node: n,
    };
  });
  const pageInfo: PageInfo = {
    startCursor: edges[0]?.cursor ?? null,
    endCursor: edges.slice(-1)[0]?.cursor ?? null,
    hasNextPage: limit !== undefined ? nodes.length >= limit : false,
    hasPreviousPage: !offset && nodes.length > 0,
  };
  return { edges, pageInfo, totalCount };
};

const searchAttributes = [
  'name',
  'file_name',
  'description',
  'short_description',
  'problem_to_solve',
  'proposed_solution',
  'expected_value',
  'email',
  'first_name',
  'last_name',
  'country',
  'title',
];

const columnInfoCache = new Map<DatabaseType, Promise<string[]>>();

const fetchColumnInfo = (type: DatabaseType): Promise<string[]> =>
  database(type)
    .columnInfo()
    .then((columnInfo) => Object.keys(columnInfo));

export const getCachedColumnInfo = (
  type: DatabaseType,
  fetchColumns: (type: DatabaseType) => Promise<string[]> = fetchColumnInfo
): Promise<string[]> => {
  const cached = columnInfoCache.get(type);
  if (cached) return cached;

  const pending = fetchColumns(type);
  pending.catch(() => columnInfoCache.delete(type));

  columnInfoCache.set(type, pending);
  return pending;
};

type JoinFn = (qb: Knex.QueryBuilder, type: DatabaseType) => void;
type WhereFn = (
  qb: Knex.QueryBuilder,
  type: DatabaseType,
  values: string[]
) => void;

type FilterHandler = {
  addJoin?: JoinFn;
  addWhere: WhereFn;
};

const createLabelFilter = (): FilterHandler => ({
  addWhere: (qb, type, values) => {
    if (!values.length) return;
    qb.whereExists(function () {
      this.select(dbRaw('1'))
        .from('Object_UseCase as ouc')
        .whereRaw('?? = ??', ['ouc.object_id', `${type}.id`])
        .whereIn('ouc.use_case_id', values.map(extractId));
    });
  },
});

const createSolutionCategoryFilter = (): FilterHandler => ({
  addWhere: (qb, type, values) => {
    if (!values.length) return;
    qb.whereExists(function () {
      this.select(dbRaw('1'))
        .from('Object_SolutionCategory as osc')
        .whereRaw('?? = ??', ['osc.object_id', `${type}.id`])
        .whereIn('osc.solution_category_id', values.map(extractId));
    });
  },
});

const createEntityTypeFilter = (): FilterHandler => ({
  addWhere: (qb, _type, values) => {
    if (!values.length) return;
    const placeholders = values.map(() => '?').join(',');
    qb.whereExists(function () {
      this.select(dbRaw('1'))
        .from('Document_Metadata')
        .whereRaw('"Document_Metadata"."document_id" = "Document"."id"')
        .andWhere(
          'Document_Metadata.key',
          '=',
          DocumentMetadataKeyCode.EntityTypes
        )
        .andWhereRaw(
          `"Document_Metadata"."value"::jsonb \\?| array[${placeholders}]::text[]`,
          values
        );
    });
  },
});

const createTagsFilter = (): FilterHandler => ({
  addWhere: (qb, _type, values) => {
    if (!values.length) return;
    const placeholders = values.map(() => '?').join(',');
    qb.whereRaw(
      `"ServiceInstance"."tags"::text[] @> array[${placeholders}]`,
      values
    );
  },
});

const createServiceDefinitionIdentifierFilter = (): FilterHandler => ({
  addJoin: (qb, type) => {
    qb.leftJoin(
      'ServiceDefinition',
      'ServiceDefinition.id',
      '=',
      `${type}.service_definition_id`
    );
  },
  addWhere: (qb, _type, values) => {
    if (!values.length) return;
    qb.whereIn('ServiceDefinition.identifier', values);
  },
});

const createProductVersionFilter = (): FilterHandler => ({
  addWhere: (qb, _type, values) => {
    if (!values.length) return;
    const lowestVersion = [...values]
      .filter(isValidVersion)
      .sort(compareVersions)[0]
      ?.replace('-lts', '');

    if (!lowestVersion) {
      return;
    }

    // Exclude documents whose compatibility version metadata is strictly greater
    // than the target. Legacy connectors (ingest-manifest pipeline) store this
    // under `product_version`; connectors ingested through the newer
    // manifest-fragment/decoupling pipeline store it under
    // `minimum_deployable_version` instead (see ingest-manifest.domain.ts and
    // manifest-fragment.domain.ts). Documents with no matching row (IS NULL
    // case) pass through automatically.
    const compatibilityVersionKey = isFeatureEnabled(
      FeatureFlag.DecouplingConnectors
    )
      ? DocumentMetadataKeyCode.MinimumDeployableVersion
      : FilterKey.ProductVersion;

    qb.whereNotExists(function () {
      this.select(dbRaw('1'))
        .from('Document_Metadata')
        .whereRaw('"Document_Metadata"."document_id" = "Document"."id"')
        .andWhere('Document_Metadata.key', '=', compatibilityVersionKey)
        .whereNotNull('Document_Metadata.value')
        .andWhereRaw(
          `string_to_array(replace("Document_Metadata"."value", '-lts', ''), '.')::int[] > string_to_array(?, '.')::int[]`,
          [lowestVersion]
        );
    });
  },
});

const NULL_FILTER_VALUE = 'null';

const createParentIdFilterHandler = (): FilterHandler => ({
  addWhere: (qb, _type, values) => {
    if (!values.includes(NULL_FILTER_VALUE)) return;
    qb.whereNull('DeploymentRequest.parent_id');
  },
});

const createMetadataFilterHandler = (key: string): FilterHandler => ({
  addWhere: (qb, _type, values) => {
    if (!values.length) return;
    qb.whereExists(function () {
      this.select(dbRaw('1'))
        .from('Document_Metadata')
        .whereRaw('"Document_Metadata"."document_id" = "Document"."id"')
        .andWhere('Document_Metadata.key', '=', key)
        .whereIn('Document_Metadata.value', values);
    });
  },
});

// `column` is written by the code of the entity it filters, never read from a request
const createColumnFilterHandler = (column: string): FilterHandler => ({
  addWhere: (qb, _type, values) => {
    if (!values.length) return;
    qb.whereIn(column, values);
  },
});

// The values are Relay global ids, the column holds the raw ids
const createIdColumnFilterHandler = (column: string): FilterHandler => ({
  addWhere: (qb, _type, values) => {
    if (!values.length) return;
    qb.whereIn(column, values.map(extractId));
  },
});

export const applyFilterJoins = (
  type: DatabaseType,
  queryContext: Knex.QueryBuilder,
  filters: Filters | undefined | null,
  scope: string = type
) => {
  if (!filters?.length) return queryContext;

  const keysSet = new Set<string>();

  for (const { key } of filters) {
    if (!key || keysSet.has(key)) continue;
    keysSet.add(key);

    const f = getFilterHandler(scope, key);
    if (f.addJoin) {
      f.addJoin(queryContext, type);
    }
  }

  return queryContext;
};

// What a request may filter on, per entity: the filter key of the request mapped to the handler that names the
// column. A key that is not listed is refused (getFilterHandler); nothing falls back to using the key as a column.
// An entity with no list refuses every filter.
// The lists of the entities that have their own filter enum are typed with it: a value added to the enum without a
// handler here fails check-ts instead of answering INVALID_FILTER_KEY at request time. The lists keyed by the shared
// FilterKey cannot be typed that way, the enum holds the keys of several entities.
const SERVICE_INSTANCE_FILTERS: Record<
  ServiceInstanceFilterKey,
  FilterHandler
> = {
  [ServiceInstanceFilterKey.Id]:
    createIdColumnFilterHandler('ServiceInstance.id'),
  [ServiceInstanceFilterKey.Tags]: createTagsFilter(),
  [ServiceInstanceFilterKey.ServiceDefinitionIdentifier]:
    createServiceDefinitionIdentifierFilter(),
  [ServiceInstanceFilterKey.Public]: createColumnFilterHandler(
    'ServiceInstance.public'
  ),
};

const SUBSCRIPTION_FILTERS: Record<SubscriptionFilterKey, FilterHandler> = {
  [SubscriptionFilterKey.OrganizationId]: createIdColumnFilterHandler(
    'Subscription.organization_id'
  ),
  [SubscriptionFilterKey.ServiceInstanceId]: createIdColumnFilterHandler(
    'Subscription.service_instance_id'
  ),
};

const DEPLOYMENT_REQUEST_FILTERS: Record<
  DeploymentRequestFilterKey,
  FilterHandler
> = {
  [DeploymentRequestFilterKey.Region]: createColumnFilterHandler(
    'DeploymentRequest.region'
  ),
  [DeploymentRequestFilterKey.Type]: createColumnFilterHandler(
    'DeploymentRequest.type'
  ),
  [DeploymentRequestFilterKey.HubStatus]: createColumnFilterHandler(
    'DeploymentRequest.hub_status'
  ),
  [DeploymentRequestFilterKey.TargetState]: createColumnFilterHandler(
    'DeploymentRequest.target_state'
  ),
  [DeploymentRequestFilterKey.ActualState]: createColumnFilterHandler(
    'DeploymentRequest.actual_state'
  ),
  [DeploymentRequestFilterKey.PlatformIdentifier]: createColumnFilterHandler(
    'DeploymentRequest.platform_identifier'
  ),
  [DeploymentRequestFilterKey.ParentId]: createParentIdFilterHandler(),
};

const FILTER_ALLOW_LISTS = {
  Document: {
    [FilterKey.Label]: createLabelFilter(),
    [FilterKey.SolutionCategory]: createSolutionCategoryFilter(),
    [FilterKey.EntityType]: createEntityTypeFilter(),
    [FilterKey.ProductVersion]: createProductVersionFilter(),
    [FilterKey.Slug]: createColumnFilterHandler('Document.slug'),
    [FilterKey.IntegrationType]: createMetadataFilterHandler(
      DocumentMetadataKeyCode.IntegrationType
    ),
    [FilterKey.ManagerSupported]: createMetadataFilterHandler(
      DocumentMetadataKeyCode.ManagerSupported
    ),
    [FilterKey.Verified]: createMetadataFilterHandler(
      DocumentMetadataKeyCode.Verified
    ),
    [FilterKey.LicenseType]: createMetadataFilterHandler(
      DocumentMetadataKeyCode.LicenseType
    ),
    [FilterKey.FeedUrl]: createMetadataFilterHandler(
      DocumentMetadataKeyCode.FeedUrl
    ),
  },
  ServiceInstance: SERVICE_INSTANCE_FILTERS,
  Subscription: SUBSCRIPTION_FILTERS,
  DeploymentRequest: DEPLOYMENT_REQUEST_FILTERS,
  // The organisations of the members listed by the `users` query (alias of loadUserConnection)
  User: {
    [FilterKey.OrganizationId]: createIdColumnFilterHandler(
      'UserOrg.organization_id'
    ),
  },
  // The organisation of the pending users listed by the `pendingUsers` query (alias of loadPendingUsers)
  PendingUser: {
    [FilterKey.OrganizationId]: createIdColumnFilterHandler(
      'UserOrgPendingFilter.organization_id'
    ),
  },
  User_Organization_Pending: {
    [FilterKey.OrganizationId]: createIdColumnFilterHandler(
      'User_Organization_Pending.organization_id'
    ),
  },
  // Set by the code of loadOrganizations, the `organizations` query takes no filter
  Organization: {
    [FilterKey.PersonalSpace]: createColumnFilterHandler(
      'Organization.personal_space'
    ),
  },
} satisfies Record<string, Record<string, FilterHandler>>;

export type FilterScope = keyof typeof FILTER_ALLOW_LISTS;

// Maps rather than the objects themselves: a key such as `constructor` must not find anything
const FILTER_HANDLERS_BY_SCOPE = new Map<string, Map<string, FilterHandler>>(
  Object.entries(FILTER_ALLOW_LISTS).map(([scope, allowList]) => [
    scope,
    new Map<string, FilterHandler>(Object.entries(allowList)),
  ])
);

// A client error that carries neither the refused value nor anything of the database
const refusedRequestError = (code: BadRequestErrorCode) => {
  const error = BadRequestError(code);
  // BadRequestError sets no code of its own, and Apollo would answer INTERNAL_SERVER_ERROR
  error.extensions = { code: ErrorType.BadRequest };
  return error;
};

// Throws before any query is built, with a client error that carries neither the key nor anything of the database
const getFilterHandler = (scope: string, key: string): FilterHandler => {
  const handler = FILTER_HANDLERS_BY_SCOPE.get(scope)?.get(key);
  if (!handler) {
    throw refusedRequestError(BadRequestErrorCode.InvalidFilterKey);
  }
  return handler;
};

// The news feed has no GraphQL ordering enum: loadPaginatedNewsFeedItems sets this value itself, the list below maps it
export const NEWS_FEED_CREATION_DATE_ORDERING = 'creation_date';

// Same for the product releases: loadPublishedProductReleases sets this value itself, the list below maps it
export const PRODUCT_RELEASE_PUBLICATION_ORDERING = 'external_published_at';

// An entry is a column, or a column with the columns that break its ties in the same direction, so that pages by offset
// neither repeat nor skip rows that share the sorted value
interface OrderColumns {
  column: string;
  tieBreak: readonly string[];
}
type OrderEntry = string | OrderColumns;

// What a request may order on, per entity: the `orderBy` of the request (a value of a GraphQL ordering enum) mapped to
// the column it sorts, qualified with its table or the alias of the query. An `orderBy` that is not listed is refused
// (getOrderColumn); nothing falls back to using the value as a column. An entity with no list refuses every `orderBy`.
const ORDER_ALLOW_LISTS = {
  Competitor: {
    [CompetitorOrdering.Name]: 'Competitor.name',
    [CompetitorOrdering.Tier]: 'Competitor.tier',
    [CompetitorOrdering.Domain]: 'Competitor.domain',
  },
  DeploymentRequest: {
    [DeploymentRequestOrdering.RequesterEmail]: 'User.email',
    [DeploymentRequestOrdering.OrganizationName]: 'Organization.name',
    [DeploymentRequestOrdering.StartDate]: 'DeploymentRequest.start_date',
    [DeploymentRequestOrdering.EndDate]: 'DeploymentRequest.end_date',
    [DeploymentRequestOrdering.HubStatus]: 'DeploymentRequest.hub_status',
    [DeploymentRequestOrdering.Region]: 'DeploymentRequest.region',
    [DeploymentRequestOrdering.Ordering]: 'DeploymentRequest.ordering',
    [DeploymentRequestOrdering.RequestDate]: 'DeploymentRequest.request_date',
    [DeploymentRequestOrdering.CancellationDate]:
      'DeploymentRequest.cancellation_date',
    [DeploymentRequestOrdering.CancellationUserEmail]: 'CancellationUser.email',
    [DeploymentRequestOrdering.CancellationReason]:
      'DeploymentRequest.cancellation_reason',
  },
  Document: {
    [DocumentOrdering.FileName]: 'Document.file_name',
    [DocumentOrdering.Description]: 'Document.description',
    [DocumentOrdering.CreatedAt]: 'Document.created_at',
    [DocumentOrdering.UpdatedAt]: 'Document.updated_at',
    [DocumentOrdering.Name]: 'Document.name',
  },
  Epic: {
    [EpicOrdering.Title]: 'Epic.title',
  },
  NewsFeedItem: {
    [NEWS_FEED_CREATION_DATE_ORDERING]: 'NewsFeedItem.creation_date',
  },
  Organization: {
    [OrganizationOrdering.Name]: 'Organization.name',
  },
  ProductRelease: {
    [PRODUCT_RELEASE_PUBLICATION_ORDERING]: {
      column: 'ProductRelease.external_published_at',
      tieBreak: ['ProductRelease.id'],
    },
  },
  ServiceInstance: {
    [ServiceInstanceOrdering.Name]: 'ServiceInstance.name',
    [ServiceInstanceOrdering.Description]: 'ServiceInstance.description',
    [ServiceInstanceOrdering.Ordering]: 'ServiceInstance.ordering',
  },
  SolutionCategory: {
    [SolutionCategoryOrdering.Name]: 'SolutionCategory.name',
  },
  // The joins that the ordering needs are made by loadSubscriptions
  Subscription: {
    [SubscriptionOrdering.OrganizationName]: 'Organization.name',
    [SubscriptionOrdering.StartDate]: 'Subscription.start_date',
    [SubscriptionOrdering.EndDate]: 'Subscription.end_date',
    [SubscriptionOrdering.ServiceName]: 'ServiceInstance.name',
    [SubscriptionOrdering.ServiceDescription]: 'ServiceDefinition.description',
    [SubscriptionOrdering.ServiceType]: 'ServiceDefinition.identifier',
    [SubscriptionOrdering.ServiceProvider]: 'ServiceDefinition.name',
  },
  UseCase: {
    [UseCaseOrdering.Name]: 'UseCase.name',
    [UseCaseOrdering.Color]: 'UseCase.color',
  },
  User: {
    [UserOrdering.Email]: 'User.email',
    [UserOrdering.FirstName]: 'User.first_name',
    [UserOrdering.LastName]: 'User.last_name',
    [UserOrdering.Disabled]: 'User.disabled',
    [UserOrdering.Country]: 'User.country',
    [UserOrdering.LastLogin]: 'User.last_login',
    [UserOrdering.InvitationDate]: 'User.invitation_date',
  },
  // Only the columns readable on a pending user
  PendingUser: {
    [UserOrdering.Email]: 'User.email',
    [UserOrdering.FirstName]: 'User.first_name',
    [UserOrdering.LastName]: 'User.last_name',
  },
  // The query of loadUserServiceBySubscription joins `User` as `user`
  User_Service: {
    [UserServiceOrdering.FirstName]: 'user.first_name',
    [UserServiceOrdering.LastName]: 'user.last_name',
    [UserServiceOrdering.Email]: 'user.email',
  },
} satisfies Record<string, Record<string, OrderEntry>>;

export type OrderScope = keyof typeof ORDER_ALLOW_LISTS;

// Maps rather than the objects themselves: a value such as `constructor` must not find anything
const ORDER_COLUMNS_BY_SCOPE = new Map<string, Map<string, OrderColumns>>(
  Object.entries(ORDER_ALLOW_LISTS).map(([scope, allowList]) => [
    scope,
    new Map<string, OrderColumns>(
      Object.entries<OrderEntry>(allowList).map(([orderBy, entry]) => [
        orderBy,
        typeof entry === 'string' ? { column: entry, tieBreak: [] } : entry,
      ])
    ),
  ])
);

// Throws before any query is built, with a client error that carries neither the value nor anything of the database
const getOrderColumn = (scope: string, orderBy: string): OrderColumns => {
  const orderColumns = ORDER_COLUMNS_BY_SCOPE.get(scope)?.get(orderBy);
  if (!orderColumns) {
    throw refusedRequestError(BadRequestErrorCode.InvalidOrderBy);
  }
  return orderColumns;
};

export const applyFilter = (
  queryContext: Knex.QueryBuilder,
  type: DatabaseType,
  filter:
    | Filter
    | DeploymentRequestFilter
    | ServiceInstanceFilter
    | SubscriptionFilter,
  scope: string = type
) => {
  if (!filter.key) return queryContext;
  const f = getFilterHandler(scope, filter.key);
  f.addWhere(queryContext, type, filter.value);
  return queryContext;
};

export const applyFilters = async (
  type: DatabaseType,
  queryContext: Knex.QueryBuilder,
  filters: Filters,
  scope: string = type
) => {
  if (!filters?.length) return queryContext;

  // Every key is checked by the joins, before any condition is added
  applyFilterJoins(type, queryContext, filters, scope);
  filters.forEach((filter) => applyFilter(queryContext, type, filter, scope));

  return queryContext;
};

export const applySearch = async <T extends object>(
  type: DatabaseType,
  queryContext = db<T>(type),
  searchTerm: string | null | undefined,
  normalizeSearchTerm: boolean = false,
  unsearchableColumns: readonly string[] = []
) => {
  const columns = await getCachedColumnInfo(type);

  const search: string[] = [];
  if (searchTerm) {
    searchAttributes.forEach((s) => {
      if (columns.includes(s) && !unsearchableColumns.includes(s)) {
        search.push(s);
      }
    });
  }

  if (search.length > 0) {
    const normalizedSearchTerm = normalizeSearchTerm
      ? DocumentHelper.normalizeDocumentName(searchTerm ?? undefined)
      : searchTerm;
    const [first, ...others] = search;
    const metaAlias = 'metaSearch';

    const shouldSearchOnDocumentMetadata = type === 'Document';

    queryContext.andWhere((qb) => {
      if (shouldSearchOnDocumentMetadata) {
        qb.orWhereExists(function () {
          this.select(dbRaw('1'))
            .from({ [metaAlias]: 'Document_Metadata' })
            .whereRaw(`"${metaAlias}"."document_id" = "Document"."id"`)
            .andWhereILike(`${metaAlias}.value`, `%${searchTerm}%`);
        });
        qb.orWhereExists(function () {
          this.select(dbRaw('1'))
            .from('Object_UseCase')
            .join('UseCase', 'UseCase.id', '=', 'Object_UseCase.use_case_id')
            .whereRaw('"Object_UseCase"."object_id" = "Document"."id"')
            .andWhereILike('UseCase.name', `%${searchTerm}%`);
        });
        qb.orWhereExists(function () {
          this.select(dbRaw('1'))
            .from('Object_SolutionCategory')
            .join(
              'SolutionCategory',
              'SolutionCategory.id',
              '=',
              'Object_SolutionCategory.solution_category_id'
            )
            .whereRaw('"Object_SolutionCategory"."object_id" = "Document"."id"')
            .andWhereILike('SolutionCategory.name', `%${searchTerm}%`);
        });
      }
      qb.orWhereILike(`${type}.${first}`, `%${normalizedSearchTerm}%`);
      others.forEach((i) =>
        qb.orWhereILike(`${type}.${i}`, `%${normalizedSearchTerm}%`)
      );
    });
  }
};

const collectLogicalFilterLeaves = (expr: LogicalFilterInput): Filter[] => {
  if (expr.leaf) {
    return [expr.leaf];
  }

  if (expr.children?.length) {
    return expr.children.flatMap(collectLogicalFilterLeaves);
  }

  return [];
};

const applyLogicalFilterJoins = (
  type: DatabaseType,
  qb: Knex.QueryBuilder,
  expr: LogicalFilterInput,
  scope: string
) => {
  const leaves = collectLogicalFilterLeaves(expr);
  const seenKeys = new Set<string>();

  for (const leaf of leaves) {
    if (!leaf.key || seenKeys.has(leaf.key)) continue;
    seenKeys.add(leaf.key);

    const filter = getFilterHandler(scope, leaf.key);
    if (filter.addJoin) {
      filter.addJoin(qb, type);
    }
  }
};

const applyLogicalFilterWhere = (
  type: DatabaseType,
  qb: Knex.QueryBuilder,
  logicalFilter: LogicalFilterInput,
  scope: string
) => {
  if (logicalFilter.leaf) {
    const filter = getFilterHandler(scope, logicalFilter.leaf.key);
    filter.addWhere(qb, type, logicalFilter.leaf.value);
    return;
  }
  if (logicalFilter.operator && logicalFilter.children?.length) {
    qb.where((groupQb) => {
      const children = logicalFilter.children ?? [];
      children.forEach((child, index) => {
        if (index === 0) {
          groupQb.where((subQb) => {
            applyLogicalFilterWhere(type, subQb, child, scope);
          });
          return;
        }

        if (logicalFilter.operator === LogicalOperator.Or) {
          groupQb.orWhere((subQb) => {
            applyLogicalFilterWhere(type, subQb, child, scope);
          });
        } else {
          groupQb.andWhere((subQb) => {
            applyLogicalFilterWhere(type, subQb, child, scope);
          });
        }
      });
    });
  }
};

export const applyLogicalFilter = (
  type: DatabaseType,
  qb: Knex.QueryBuilder,
  logicalFilter?: LogicalFilterInput,
  scope: string = type
) => {
  if (!logicalFilter) return qb;
  // Every key is checked by the joins, before any condition is added
  applyLogicalFilterJoins(type, qb, logicalFilter, scope);
  applyLogicalFilterWhere(type, qb, logicalFilter, scope);
};

export const paginate = async <T extends object, U>(
  type: DatabaseType,
  pagination: Pagination,
  opts: Partial<QueryOpts> = {},
  queryContext = db<T>(type)
) => {
  const {
    first,
    after,
    orderMode,
    orderBy,
    filters,
    logicalFilters,
    searchTerm,
    filterScope = type,
    orderScope = type,
    unsearchableColumns,
  } = pagination;
  // Checked before the query is built, like the filter keys
  // (an empty value is an orderBy, so it is refused, not read as "no ordering")
  const orderColumn =
    orderBy != null ? getOrderColumn(orderScope, orderBy) : undefined;
  const currentOffset = decodeOffsetCursor(after);
  queryContext.queryContext({
    ...queryContext.queryContext(),
    ...pagination,
    connection: true,
  });

  applyLogicalFilter(
    type,
    queryContext,
    logicalFilters ?? undefined,
    filterScope
  );

  if (filters) {
    await applyFilters(type, queryContext, filters, filterScope);
  }

  await applySearch(
    type,
    queryContext,
    searchTerm ?? undefined,
    opts.normalizeSearchTerm,
    unsearchableColumns
  );

  const totalCountQuery = queryContext
    .clone()
    .clearOrder()
    .clearSelect()
    .clearGroup()
    .countDistinct(`${type}.id as totalCount`)
    .first();

  if (orderColumn) {
    queryContext.orderBy(
      [orderColumn.column, ...orderColumn.tieBreak].map((column) => ({
        column,
        order: orderMode ?? undefined,
        nulls: 'last' as const,
      }))
    );
  }
  queryContext.offset(currentOffset).select(`${type}.*`);

  if (first != null) {
    queryContext.limit(first);
  }

  const [query, { totalCount }] = await Promise.all([
    queryContext,
    totalCountQuery,
  ]);
  return dbConnections(
    query,
    after ?? undefined,
    first ?? undefined,
    totalCount ?? 0
  ) as U;
};

export const dbMigration = {
  migrate: () => database.migrate.latest(),
  version: () => database.migrate.currentVersion(),
  seed: () => database.seed.run(),
};

export default config;
