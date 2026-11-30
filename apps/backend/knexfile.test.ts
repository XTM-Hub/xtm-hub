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
  DeploymentRequestFilterKey,
  FilterKey,
  LogicalOperator,
  ServiceInstanceFilterKey,
  SubscriptionFilterKey,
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
});
