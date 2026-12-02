import { toGlobalId } from 'graphql-relay';
import { describe, expect, it, vi } from 'vitest';
import {
  applyFilter,
  applyFilterJoins,
  applyFilters,
  applyLogicalFilter,
  database,
  DatabaseType,
  FilterScope,
  getCachedColumnInfo,
  paginate,
} from './knexfile';
import {
  CompetitorOrdering,
  DeploymentRequestFilterKey,
  DeploymentRequestOrdering,
  DocumentOrdering,
  EpicOrdering,
  FilterKey,
  LogicalOperator,
  OrganizationOrdering,
  ServiceInstanceFilterKey,
  ServiceInstanceOrdering,
  SolutionCategoryOrdering,
  SubscriptionFilterKey,
  SubscriptionOrdering,
  UseCaseOrdering,
  UserOrdering,
  UserServiceOrdering,
} from './src/__generated__/resolvers-types';
import { BadRequestErrorCode } from './src/utils/error/error.code';

const ORGANIZATION_ID = '4a1c1f0a-6b0e-4f6c-9b0a-1f2a3b4c5d6e';
const ORGANIZATION_GLOBAL_ID = toGlobalId('Organization', ORGANIZATION_ID);

// A filter key that is not one of the enum values, as a request can only reach the code with an enum value but
// internal callers and future enum additions must not turn a key into a column
const asFilterKey = (key: string) => key as FilterKey;

const errorOf = (fn: () => unknown): unknown => {
  try {
    fn();
  } catch (error) {
    return error;
  }
  return undefined;
};

const invalidFilterKeyError = {
  message: BadRequestErrorCode.InvalidFilterKey,
  extensions: { code: 'BAD_REQUEST' },
};

const invalidOrderByError = {
  message: BadRequestErrorCode.InvalidOrderBy,
  extensions: { code: 'BAD_REQUEST' },
};

// What each entity may order on: the value of the request and the column it must sort, explicit on purpose
const ORDERINGS: Array<{
  type: DatabaseType;
  orderings: Record<string, string>;
  // Values of its ordering enum that no column of the query can serve, refused rather than sent to PostgreSQL
  refused?: string[];
  enumValues?: string[];
}> = [
  {
    type: 'Competitor',
    enumValues: Object.values(CompetitorOrdering),
    orderings: {
      name: '"Competitor"."name"',
      tier: '"Competitor"."tier"',
      domain: '"Competitor"."domain"',
    },
  },
  {
    type: 'DeploymentRequest',
    enumValues: Object.values(DeploymentRequestOrdering),
    orderings: {
      requester_email: '"User"."email"',
      organization_name: '"Organization"."name"',
      start_date: '"DeploymentRequest"."start_date"',
      end_date: '"DeploymentRequest"."end_date"',
      hub_status: '"DeploymentRequest"."hub_status"',
      region: '"DeploymentRequest"."region"',
      ordering: '"DeploymentRequest"."ordering"',
      request_date: '"DeploymentRequest"."request_date"',
      cancellation_date: '"DeploymentRequest"."cancellation_date"',
      cancellation_user_email: '"CancellationUser"."email"',
      cancellation_reason: '"DeploymentRequest"."cancellation_reason"',
    },
  },
  {
    type: 'Document',
    enumValues: Object.values(DocumentOrdering),
    refused: [DocumentOrdering.DownloadNumber],
    orderings: {
      file_name: '"Document"."file_name"',
      description: '"Document"."description"',
      created_at: '"Document"."created_at"',
      updated_at: '"Document"."updated_at"',
      name: '"Document"."name"',
    },
  },
  {
    type: 'Epic',
    enumValues: Object.values(EpicOrdering),
    orderings: { title: '"Epic"."title"' },
  },
  {
    type: 'NewsFeedItem',
    orderings: { creation_date: '"NewsFeedItem"."creation_date"' },
  },
  {
    type: 'Organization',
    enumValues: Object.values(OrganizationOrdering),
    orderings: { name: '"Organization"."name"' },
  },
  {
    type: 'ServiceInstance',
    enumValues: Object.values(ServiceInstanceOrdering),
    orderings: {
      name: '"ServiceInstance"."name"',
      description: '"ServiceInstance"."description"',
      ordering: '"ServiceInstance"."ordering"',
    },
  },
  {
    type: 'SolutionCategory',
    enumValues: Object.values(SolutionCategoryOrdering),
    orderings: { name: '"SolutionCategory"."name"' },
  },
  {
    type: 'Subscription',
    enumValues: Object.values(SubscriptionOrdering),
    orderings: {
      organization_name: '"Organization"."name"',
      start_date: '"Subscription"."start_date"',
      end_date: '"Subscription"."end_date"',
      service_name: '"ServiceInstance"."name"',
      service_description: '"ServiceDefinition"."description"',
      service_type: '"ServiceDefinition"."identifier"',
      service_provider: '"ServiceDefinition"."name"',
    },
  },
  {
    type: 'UseCase',
    enumValues: Object.values(UseCaseOrdering),
    orderings: { name: '"UseCase"."name"', color: '"UseCase"."color"' },
  },
  {
    type: 'User',
    enumValues: Object.values(UserOrdering),
    orderings: {
      email: '"User"."email"',
      first_name: '"User"."first_name"',
      last_name: '"User"."last_name"',
      disabled: '"User"."disabled"',
      country: '"User"."country"',
      last_login: '"User"."last_login"',
      invitation_date: '"User"."invitation_date"',
    },
  },
  {
    type: 'User_Service',
    enumValues: Object.values(UserServiceOrdering),
    refused: [
      UserServiceOrdering.Ordering,
      UserServiceOrdering.ServiceDescription,
      UserServiceOrdering.ServiceName,
      UserServiceOrdering.ServiceProvider,
      UserServiceOrdering.ServiceType,
      UserServiceOrdering.SubscriptionStatus,
    ],
    orderings: {
      first_name: '"user"."first_name"',
      last_name: '"user"."last_name"',
      email: '"user"."email"',
    },
  },
];

// A query that cannot be sent: reaching PostgreSQL with it would be seen by this spy
const watchExecution = (type: DatabaseType) => {
  const queryContext = database(type);
  const execute = vi.spyOn(queryContext, 'then');
  return { queryContext, execute };
};

// A query that is captured instead of sent: its page is empty, so only the SQL it built can be read
const captureQuery = (type: DatabaseType) => {
  const queryContext = database(type);
  vi.spyOn(queryContext, 'then').mockImplementation((onFulfilled, onRejected) =>
    Promise.resolve<never[]>([]).then(onFulfilled, onRejected)
  );
  return queryContext;
};

const fakeType = (): DatabaseType =>
  `test-only-${crypto.randomUUID()}` as DatabaseType;

describe('knexfile', () => {
  describe('getCachedColumnInfo', () => {
    it('should call the column fetcher exactly once for N concurrent callers on the same table', async () => {
      // Given
      const type = fakeType();
      const fetchColumns = vi.fn().mockResolvedValue(['name', 'email']);

      // When — 5 concurrent callers race to populate the same cache entry
      const results = await Promise.all(
        Array.from({ length: 5 }, () => getCachedColumnInfo(type, fetchColumns))
      );

      // Then
      expect(fetchColumns).toHaveBeenCalledTimes(1);
      results.forEach((result) => expect(result).toEqual(['name', 'email']));
    });

    it('should reuse the cached result on a later call without invoking the fetcher again', async () => {
      // Given
      const type = fakeType();
      const fetchColumns = vi.fn().mockResolvedValue(['id']);

      // When
      await getCachedColumnInfo(type, fetchColumns);
      await getCachedColumnInfo(type, fetchColumns);

      // Then
      expect(fetchColumns).toHaveBeenCalledTimes(1);
    });

    it('should evict the cache entry and retry on the next call after a transient failure', async () => {
      // Given — the fetcher fails once, then succeeds
      const type = fakeType();
      const fetchColumns = vi
        .fn()
        .mockRejectedValueOnce(new Error('transient DB error'))
        .mockResolvedValueOnce(['id', 'name']);

      // When — the first call rejects...
      await expect(getCachedColumnInfo(type, fetchColumns)).rejects.toThrow(
        'transient DB error'
      );

      // ...and the second call must not return the poisoned cache entry.
      const result = await getCachedColumnInfo(type, fetchColumns);

      // Then
      expect(result).toEqual(['id', 'name']);
      expect(fetchColumns).toHaveBeenCalledTimes(2);
    });

    it('should not poison the cache for concurrent callers when the in-flight promise rejects', async () => {
      // Given
      const type = fakeType();
      const fetchColumns = vi
        .fn()
        .mockRejectedValueOnce(new Error('transient DB error'))
        .mockResolvedValueOnce(['id']);

      // When — two concurrent callers share the same rejecting promise
      const [firstOutcome, secondOutcome] = await Promise.allSettled([
        getCachedColumnInfo(type, fetchColumns),
        getCachedColumnInfo(type, fetchColumns),
      ]);

      // Then — both see the rejection, and the fetcher was only called once
      // for the two concurrent callers (they shared the in-flight promise)
      expect(firstOutcome.status).toBe('rejected');
      expect(secondOutcome.status).toBe('rejected');
      expect(fetchColumns).toHaveBeenCalledTimes(1);

      // And the next, later call retries rather than reusing the rejection.
      const result = await getCachedColumnInfo(type, fetchColumns);
      expect(result).toEqual(['id']);
      expect(fetchColumns).toHaveBeenCalledTimes(2);
    });
  });

  describe('filter allow-list', () => {
    const SUBSCRIPTION_KEYS_NOT_LISTED = [
      SubscriptionFilterKey.OrganizationName,
      'organization_name',
      'uploader_organization',
      'id',
      'Organization.name',
      '"; DROP TABLE "User"; --',
      'constructor',
      '__proto__',
    ];

    it.each(SUBSCRIPTION_KEYS_NOT_LISTED)(
      'should refuse the key %j on a subscription filter before any query is built',
      async (key) => {
        // Given
        const queryContext = database('Subscription');

        // When / Then
        await expect(
          applyFilters('Subscription', queryContext, [
            { key, value: ['x'] } as never,
          ])
        ).rejects.toMatchObject(invalidFilterKeyError);
        expect(queryContext.toSQL().sql).not.toContain('where');
      }
    );

    it.each([
      { scope: 'Subscription', key: ServiceInstanceFilterKey.Public },
      { scope: 'Subscription', key: FilterKey.PersonalSpace },
      { scope: 'ServiceInstance', key: SubscriptionFilterKey.OrganizationId },
      { scope: 'DeploymentRequest', key: ServiceInstanceFilterKey.Id },
      { scope: 'Document', key: FilterKey.OrganizationId },
      { scope: 'Document', key: FilterKey.PersonalSpace },
      { scope: 'User', key: FilterKey.Slug },
      { scope: 'Organization', key: FilterKey.OrganizationId },
    ])(
      'should refuse the key $key that is not listed for $scope even if another entity lists it',
      async ({ scope, key }) => {
        // Given
        const queryContext = database(scope as DatabaseType);

        // When / Then
        await expect(
          applyFilters(scope as DatabaseType, queryContext, [
            { key, value: ['x'] } as never,
          ])
        ).rejects.toMatchObject(invalidFilterKeyError);
      }
    );

    it('should refuse every key on an entity that has no allow-list', async () => {
      // Given
      const queryContext = database('UseCase');

      // When / Then
      await expect(
        applyFilters('UseCase', queryContext, [
          { key: FilterKey.Slug, value: ['x'] },
        ])
      ).rejects.toMatchObject(invalidFilterKeyError);
    });

    it('should refuse a key anywhere in a logical filter tree', () => {
      // Given
      const queryContext = database('Document');

      // When / Then
      expect(
        errorOf(() =>
          applyLogicalFilter('Document', queryContext, {
            operator: LogicalOperator.And,
            children: [
              { leaf: { key: FilterKey.Label, value: ['x'] } },
              {
                operator: LogicalOperator.Or,
                children: [
                  {
                    leaf: {
                      key: asFilterKey('uploader_organization'),
                      value: ['x'],
                    },
                  },
                ],
              },
            ],
          })
        )
      ).toMatchObject(invalidFilterKeyError);
    });

    it('should refuse a key in the joins step, before any join is added', () => {
      // Given
      const queryContext = database('ServiceInstance');

      // When / Then
      expect(
        errorOf(() =>
          applyFilterJoins('ServiceInstance', queryContext, [
            {
              key: ServiceInstanceFilterKey.ServiceDefinitionIdentifier,
              value: ['x'],
            },
            { key: 'organization_name' as never, value: ['x'] },
          ])
        )
      ).toMatchObject(invalidFilterKeyError);
    });

    it.each([
      {
        key: asFilterKey('organization_name'),
        filterScope: undefined,
        type: 'Subscription' as const,
      },
      {
        key: asFilterKey('uploader_organization'),
        filterScope: undefined,
        type: 'Document' as const,
      },
      {
        key: FilterKey.Slug,
        filterScope: 'PendingUser' as const,
        type: 'User' as const,
      },
    ])(
      'should reject paginate with a client error for $key and never reach PostgreSQL',
      async ({ key, filterScope, type }) => {
        // Given — a database that could not answer: reaching it would reject with a connection error instead
        const queryContext = database(type);
        const execute = vi.spyOn(queryContext, 'then');

        // When
        const result = paginate(
          type,
          { first: 10, filters: [{ key, value: ['x'] }], filterScope },
          {},
          queryContext
        );

        // Then
        await expect(result).rejects.toMatchObject(invalidFilterKeyError);
        expect(execute).not.toHaveBeenCalled();
      }
    );

    it('should not put the refused key or any database detail in the client error', async () => {
      // Given
      const queryContext = database('Subscription');

      // When
      const error = await paginate(
        'Subscription',
        {
          first: 10,
          filters: [{ key: 'organization_name' as never, value: ['x'] }],
        },
        {},
        queryContext
      ).catch((e: unknown) => e);

      // Then
      expect(
        JSON.stringify(error, Object.getOwnPropertyNames(error))
      ).not.toMatch(/organization_name|column|does not exist|relation|pg/i);
    });

    describe.each<{
      label: string;
      type: DatabaseType;
      filterScope?: FilterScope;
      filters: Array<{ key: string; value: string[] }>;
      expectedSql: string[];
    }>([
      {
        label: 'subscriptions by organization',
        type: 'Subscription',
        filters: [
          {
            key: SubscriptionFilterKey.OrganizationId,
            value: [ORGANIZATION_GLOBAL_ID],
          },
        ],
        expectedSql: ['"Subscription"."organization_id" in (?)'],
      },
      {
        label: 'subscriptions by service instance',
        type: 'Subscription',
        filters: [
          {
            key: SubscriptionFilterKey.ServiceInstanceId,
            value: [toGlobalId('ServiceInstance', ORGANIZATION_ID)],
          },
        ],
        expectedSql: ['"Subscription"."service_instance_id" in (?)'],
      },
      {
        label: 'service instances by id',
        type: 'ServiceInstance',
        filters: [
          {
            key: ServiceInstanceFilterKey.Id,
            value: [toGlobalId('ServiceInstance', ORGANIZATION_ID)],
          },
        ],
        expectedSql: ['"ServiceInstance"."id" in (?)'],
      },
      {
        label: 'service instances by public flag',
        type: 'ServiceInstance',
        filters: [{ key: ServiceInstanceFilterKey.Public, value: ['true'] }],
        expectedSql: ['"ServiceInstance"."public" in (?)'],
      },
      {
        label: 'service instances by tags',
        type: 'ServiceInstance',
        filters: [{ key: ServiceInstanceFilterKey.Tags, value: ['a'] }],
        expectedSql: ['"ServiceInstance"."tags"::text[] @> array[?]'],
      },
      {
        label: 'service instances by service definition identifier',
        type: 'ServiceInstance',
        filters: [
          {
            key: ServiceInstanceFilterKey.ServiceDefinitionIdentifier,
            value: ['opencti'],
          },
        ],
        expectedSql: [
          'left join "ServiceDefinition"',
          '"ServiceDefinition"."identifier" in (?)',
        ],
      },
      {
        label: 'deployment requests by region',
        type: 'DeploymentRequest',
        filters: [{ key: DeploymentRequestFilterKey.Region, value: ['EU'] }],
        expectedSql: ['"DeploymentRequest"."region" in (?)'],
      },
      {
        label: 'deployment requests by type',
        type: 'DeploymentRequest',
        filters: [{ key: DeploymentRequestFilterKey.Type, value: ['TRIAL'] }],
        expectedSql: ['"DeploymentRequest"."type" in (?)'],
      },
      {
        label: 'deployment requests by hub status',
        type: 'DeploymentRequest',
        filters: [
          { key: DeploymentRequestFilterKey.HubStatus, value: ['QUEUED'] },
        ],
        expectedSql: ['"DeploymentRequest"."hub_status" in (?)'],
      },
      {
        label: 'deployment requests by target state',
        type: 'DeploymentRequest',
        filters: [
          { key: DeploymentRequestFilterKey.TargetState, value: ['RUNNING'] },
        ],
        expectedSql: ['"DeploymentRequest"."target_state" in (?)'],
      },
      {
        label: 'deployment requests by actual state',
        type: 'DeploymentRequest',
        filters: [
          { key: DeploymentRequestFilterKey.ActualState, value: ['RUNNING'] },
        ],
        expectedSql: ['"DeploymentRequest"."actual_state" in (?)'],
      },
      {
        label: 'deployment requests by platform identifier',
        type: 'DeploymentRequest',
        filters: [
          {
            key: DeploymentRequestFilterKey.PlatformIdentifier,
            value: ['opencti'],
          },
        ],
        expectedSql: ['"DeploymentRequest"."platform_identifier" in (?)'],
      },
      {
        label: 'deployment requests without parent',
        type: 'DeploymentRequest',
        filters: [
          { key: DeploymentRequestFilterKey.ParentId, value: ['null'] },
        ],
        expectedSql: ['"DeploymentRequest"."parent_id" is null'],
      },
      {
        label: 'the users of an organization',
        type: 'User',
        filters: [
          { key: FilterKey.OrganizationId, value: [ORGANIZATION_GLOBAL_ID] },
        ],
        expectedSql: ['"UserOrg"."organization_id" in (?)'],
      },
      {
        label: 'the pending users of an organization',
        type: 'User',
        filterScope: 'PendingUser',
        filters: [
          { key: FilterKey.OrganizationId, value: [ORGANIZATION_GLOBAL_ID] },
        ],
        expectedSql: ['"UserOrgPendingFilter"."organization_id" in (?)'],
      },
      {
        label: 'the pending memberships of an organization',
        type: 'User_Organization_Pending',
        filters: [
          { key: FilterKey.OrganizationId, value: [ORGANIZATION_GLOBAL_ID] },
        ],
        expectedSql: ['"User_Organization_Pending"."organization_id" in (?)'],
      },
      {
        label: 'organizations outside the personal spaces',
        type: 'Organization',
        filters: [{ key: FilterKey.PersonalSpace, value: [false as never] }],
        expectedSql: ['"Organization"."personal_space" in (?)'],
      },
    ])('$label', ({ type, filterScope, filters, expectedSql }) => {
      it('should still apply the filter', () => {
        // Given — applyFilters is not used: awaiting its result would execute the query
        const queryContext = database(type);

        // When
        applyFilterJoins(type, queryContext, filters as never, filterScope);
        filters.forEach((filter) =>
          applyFilter(queryContext, type, filter as never, filterScope)
        );

        // Then
        const { sql } = queryContext.toSQL();
        expectedSql.forEach((fragment) => expect(sql).toContain(fragment));
      });
    });

    it('should extract the database id of a Relay id before filtering on an id column', () => {
      // Given
      const queryContext = database('Subscription');

      // When
      applyFilter(queryContext, 'Subscription', {
        key: SubscriptionFilterKey.OrganizationId,
        value: [ORGANIZATION_GLOBAL_ID],
      });

      // Then
      expect(queryContext.toSQL().bindings).toEqual([ORGANIZATION_ID]);
    });

    it.each([
      { key: FilterKey.Label, sql: 'from "Object_UseCase"' },
      {
        key: FilterKey.SolutionCategory,
        sql: 'from "Object_SolutionCategory"',
      },
      { key: FilterKey.EntityType, sql: 'from "Document_Metadata"' },
      { key: FilterKey.ProductVersion, sql: 'from "Document_Metadata"' },
      { key: FilterKey.Slug, sql: '"Document"."slug" in (?)' },
      { key: FilterKey.IntegrationType, sql: 'from "Document_Metadata"' },
      { key: FilterKey.ManagerSupported, sql: 'from "Document_Metadata"' },
      { key: FilterKey.Verified, sql: 'from "Document_Metadata"' },
      { key: FilterKey.LicenseType, sql: 'from "Document_Metadata"' },
      { key: FilterKey.FeedUrl, sql: 'from "Document_Metadata"' },
    ])(
      'should still apply the document filter $key',
      ({ key, sql: expected }) => {
        // Given
        const queryContext = database('Document');

        // When
        applyLogicalFilter('Document', queryContext, {
          leaf: { key, value: ['1.0.0'] },
        });

        // Then
        expect(queryContext.toSQL().sql).toContain(expected);
      }
    );

    it('should filter a document metadata filter on the metadata key it is named after', () => {
      // Given
      const queryContext = database('Document');

      // When
      applyLogicalFilter('Document', queryContext, {
        leaf: { key: FilterKey.IntegrationType, value: ['CONNECTOR'] },
      });

      // Then
      expect(queryContext.toSQL().bindings).toEqual([
        'integration_type',
        'CONNECTOR',
      ]);
    });
  });

  describe('order allow-list', () => {
    const LEGITIMATE = ORDERINGS.flatMap(({ type, orderings }) =>
      Object.entries(orderings).flatMap(([orderBy, column]) =>
        ['asc', 'desc'].map((orderMode) => ({
          type,
          orderBy,
          orderMode,
          expectedSql: `order by ${column} ${orderMode} nulls last`,
        }))
      )
    );

    it.each(LEGITIMATE)(
      'should order $type by $orderBy $orderMode on the column it names',
      async ({ type, orderBy, orderMode, expectedSql }) => {
        // Given
        const queryContext = captureQuery(type);

        // When
        await paginate(
          type,
          { first: 10, orderBy, orderMode },
          {},
          queryContext
        );

        // Then
        expect(queryContext.toSQL().sql).toContain(expectedSql);
      }
    );

    it.each(ORDERINGS.filter(({ enumValues }) => enumValues))(
      'should either list or deliberately refuse every value of the ordering enum of $type',
      ({ type, orderings, refused = [], enumValues = [] }) => {
        // Given / When
        const unaccounted = enumValues.filter(
          (value) => !(value in orderings) && !refused.includes(value)
        );
        const listedButUnknown = Object.keys(orderings).filter(
          (value) => !enumValues.includes(value)
        );

        // Then
        expect({ type, unaccounted, listedButUnknown }).toEqual({
          type,
          unaccounted: [],
          listedButUnknown: [],
        });
      }
    );

    it.each(
      ORDERINGS.flatMap(({ type, refused = [] }) =>
        refused.map((orderBy) => ({ type, orderBy }))
      )
    )(
      'should refuse the value $orderBy of the ordering enum of $type, which no column of its query serves',
      async ({ type, orderBy }) => {
        // Given
        const { queryContext, execute } = watchExecution(type);

        // When
        const result = paginate(type, { first: 10, orderBy }, {}, queryContext);

        // Then
        await expect(result).rejects.toMatchObject(invalidOrderByError);
        expect(execute).not.toHaveBeenCalled();
      }
    );

    const NOT_LISTED = [
      'id',
      'password',
      'salt',
      'platform_token',
      'User.email',
      'Document.name',
      '"; DROP TABLE "User"; --',
      'name; select 1',
      '',
      ' ',
      'constructor',
      '__proto__',
      'toString',
    ];

    const TYPES_WITH_AN_ALLOW_LIST: DatabaseType[] = [
      'Document',
      'User',
      'Subscription',
      'ServiceInstance',
    ];

    it.each(
      TYPES_WITH_AN_ALLOW_LIST.flatMap((type) =>
        NOT_LISTED.map((orderBy) => ({ type, orderBy }))
      )
    )(
      'should refuse the value $orderBy on $type before any query is built and never reach PostgreSQL',
      async ({ type, orderBy }) => {
        // Given
        const { queryContext, execute } = watchExecution(type);

        // When
        const result = paginate(type, { first: 10, orderBy }, {}, queryContext);

        // Then
        await expect(result).rejects.toMatchObject(invalidOrderByError);
        expect(execute).not.toHaveBeenCalled();
        expect(queryContext.toSQL().sql).not.toContain('order by');
      }
    );

    const CROSS_ENTITY: Array<{ type: DatabaseType; orderBy: string }> = [
      { type: 'Document', orderBy: SubscriptionOrdering.ServiceName },
      { type: 'Document', orderBy: UserOrdering.Email },
      { type: 'Subscription', orderBy: DocumentOrdering.FileName },
      { type: 'User', orderBy: DocumentOrdering.Name },
      { type: 'Organization', orderBy: 'personal_space' },
      { type: 'DeploymentRequest', orderBy: 'platform_token' },
    ];

    it.each(CROSS_ENTITY)(
      'should refuse $orderBy on $type even if the ordering enum of another entity lists it',
      async ({ type, orderBy }) => {
        // Given
        const { queryContext, execute } = watchExecution(type);

        // When
        const result = paginate(type, { first: 10, orderBy }, {}, queryContext);

        // Then
        await expect(result).rejects.toMatchObject(invalidOrderByError);
        expect(execute).not.toHaveBeenCalled();
      }
    );

    it('should refuse every orderBy on an entity that has no allow-list', async () => {
      // Given
      const { queryContext, execute } = watchExecution('ApiToken');

      // When
      const result = paginate(
        'ApiToken',
        { first: 10, orderBy: 'created_at' },
        {},
        queryContext
      );

      // Then
      await expect(result).rejects.toMatchObject(invalidOrderByError);
      expect(execute).not.toHaveBeenCalled();
    });

    it('should refuse an orderBy before it applies the filters', async () => {
      // Given
      const { queryContext } = watchExecution('Document');

      // When
      const result = paginate(
        'Document',
        {
          first: 10,
          orderBy: 'password',
          filters: [{ key: FilterKey.Slug, value: ['x'] }],
        },
        {},
        queryContext
      );

      // Then
      await expect(result).rejects.toMatchObject(invalidOrderByError);
      expect(queryContext.toSQL().sql).not.toContain('where');
    });

    it('should not order, nor refuse, a request without orderBy', async () => {
      // Given
      const queryContext = captureQuery('Document');

      // When
      await paginate(
        'Document',
        { first: 10, orderBy: null },
        {},
        queryContext
      );

      // Then
      expect(queryContext.toSQL().sql).not.toContain('order by');
    });

    it('should not put the refused value or any database detail in the client error', async () => {
      // Given
      const queryContext = database('Document');

      // When
      const error = await paginate(
        'Document',
        { first: 10, orderBy: 'download_number' },
        {},
        queryContext
      ).catch((e: unknown) => e);

      // Then
      if (!(error instanceof Error) || !('extensions' in error)) {
        throw new Error('paginate should refuse with a client error');
      }
      const { message, extensions } = error;
      expect(JSON.stringify({ message, extensions })).not.toMatch(
        /download_number|column|does not exist|relation|pg/i
      );
    });
  });
});
