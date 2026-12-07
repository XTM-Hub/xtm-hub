import { ApolloServer } from '@apollo/server';
import { v4 as uuidv4 } from 'uuid';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import {
  CAPABILITY_READ_SAAS_METRICS,
  contextSimpleUserSecondOrga,
} from '../../../tests/tests.const';
import { PortalCapability } from '../../__generated__/resolvers-types';
import { PortalContext } from '../../model/portal-context';
import { Context } from '../../server/apollo-plugins/log';
import { createApolloServer } from '../../server/apollo-server';
import createSchema from '../../server/graphql-schema';
import {
  ForbiddenErrorCode,
  UnauthenticatedErrorCode,
} from '../../utils/error/error.code';
import { SaasManagerInstanceApp } from './saas-manager-instance.app';
import { SaasManagerInstanceDomain } from './saas-manager-instance.domain';

// The operations exactly as SaaS Manager sends them
const UPSERT_OPERATION = `mutation ($generatedAt: Date!, $instances: [SaasManagerInstanceInput!]!) {
  upsertSaasManagerInstances(generatedAt: $generatedAt, instances: $instances) {
    applied skipped removed
  }
}`;
const PURGE_OPERATION = `mutation ($before: Date!) {
  purgeSaasManagerInstances(before: $before) { applied skipped removed }
}`;

describe('upsertSaasManagerInstances mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: UPSERT_OPERATION,
    guarded: () => vi.spyOn(SaasManagerInstanceDomain, 'upsertInstances'),
    expected: TestHelper.expectedAccess.SYSTEM_ONLY,
    prepare: async () => {
      const id = uuidv4();
      return {
        variables: {
          generatedAt: new Date().toISOString(),
          instances: [
            {
              data: {
                id,
                hostname: 'access-test.example.com',
                plan: 'test-plan',
                status: 'DEPLOYED',
                customer: 'access-test',
              },
              index: { customer_name: 'access-test' },
            },
          ],
        },
        expectedData: {
          upsertSaasManagerInstances: {
            applied: 1,
            skipped: 0,
            removed: 0,
          },
        },
        cleanup: () => TestHelper.saasManagerInstance.delete([id]),
      };
    },
  });
});

describe('purgeSaasManagerInstances mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: PURGE_OPERATION,
    guarded: () =>
      vi.spyOn(SaasManagerInstanceDomain, 'deleteInstancesGeneratedBefore'),
    expected: TestHelper.expectedAccess.SYSTEM_ONLY,
    prepare: async () => {
      const generatedAt = new Date('2000-01-01T00:00:00.000Z');
      const id = await TestHelper.saasManagerInstance.create({
        generated_at: generatedAt,
      });
      return {
        variables: { before: '2000-01-01T00:00:01.000Z' },
        expectedData: {
          purgeSaasManagerInstances: { applied: 0, skipped: 0, removed: 1 },
        },
        cleanup: () => TestHelper.saasManagerInstance.delete([id]),
      };
    },
  });
});

describe('saasManagerPlatformFacets query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query ($searchTerm: String) {
      saasManagerPlatformFacets(searchTerm: $searchTerm) {
        products { value count }
        plans { value count }
        contract_ends { value count }
      }
    }`,
    guarded: () => vi.spyOn(SaasManagerInstanceDomain, 'loadInServiceFacets'),
    // The rule of saasManagerPlatforms: BYPASS or READ_SAAS_METRICS
    capabilities: { portal: [PortalCapability.ReadSaasMetrics] },
    expected: {
      anonymous: UnauthenticatedErrorCode.Unauthenticated,
      filigranMember: ForbiddenErrorCode.ForbiddenAccess,
      secondOrgaAdmin: ForbiddenErrorCode.ForbiddenAccess,
      'secondOrgaAdmin.token': ForbiddenErrorCode.ForbiddenAccess,
      platformAdmin: 'allowed',
      system: UnauthenticatedErrorCode.Unauthenticated,
      platform: UnauthenticatedErrorCode.Unauthenticated,
      'platform.assertion': UnauthenticatedErrorCode.Unauthenticated,
      'platform.refusedAssertion': UnauthenticatedErrorCode.Unauthenticated,
      otherPortalCapabilitiesHolder: ForbiddenErrorCode.ForbiddenAccess,
      otherOrganizationCapabilitiesHolder: ForbiddenErrorCode.ForbiddenAccess,
      'holds:portal:READ_SAAS_METRICS': 'allowed',
      'holds:portal:READ_SAAS_METRICS.token': 'allowed',
    },
    prepare: async () => {
      const customerName = `access-facet-${uuidv4()}`;
      const id = await TestHelper.saasManagerInstance.create({
        customer_name: customerName,
        product: 'OCTI',
        data: { plan: 'XL' },
      });
      return {
        variables: { searchTerm: customerName },
        expectedData: {
          saasManagerPlatformFacets: {
            products: [{ value: 'OCTI', count: 1 }],
            plans: [{ value: 'XL', count: 1 }],
            contract_ends: [],
          },
        },
        cleanup: () => TestHelper.saasManagerInstance.delete([id]),
      };
    },
  });
});

describe('saasManagerPlatformQuickFilterCounts query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query { saasManagerPlatformQuickFilterCounts { value count } }`,
    guarded: () =>
      vi.spyOn(SaasManagerInstanceDomain, 'loadInServiceQuickFilterCounts'),
    // The rule of saasManagerPlatforms: BYPASS or READ_SAAS_METRICS
    capabilities: { portal: [PortalCapability.ReadSaasMetrics] },
    expected: {
      anonymous: UnauthenticatedErrorCode.Unauthenticated,
      filigranMember: ForbiddenErrorCode.ForbiddenAccess,
      secondOrgaAdmin: ForbiddenErrorCode.ForbiddenAccess,
      'secondOrgaAdmin.token': ForbiddenErrorCode.ForbiddenAccess,
      platformAdmin: 'allowed',
      system: UnauthenticatedErrorCode.Unauthenticated,
      platform: UnauthenticatedErrorCode.Unauthenticated,
      'platform.assertion': UnauthenticatedErrorCode.Unauthenticated,
      'platform.refusedAssertion': UnauthenticatedErrorCode.Unauthenticated,
      otherPortalCapabilitiesHolder: ForbiddenErrorCode.ForbiddenAccess,
      otherOrganizationCapabilitiesHolder: ForbiddenErrorCode.ForbiddenAccess,
      'holds:portal:READ_SAAS_METRICS': 'allowed',
      'holds:portal:READ_SAAS_METRICS.token': 'allowed',
    },
    prepare: async () => {
      const id = await TestHelper.saasManagerInstance.create({
        product: 'OCTI',
      });
      return {
        variables: {},
        // The test database holds the rows of other tests: the seeded platform is not registered, so it is counted.
        expectedData: {
          saasManagerPlatformQuickFilterCounts: expect.arrayContaining([
            { value: 'not_connected_to_hub', count: expect.any(Number) },
          ]),
        },
        cleanup: () => TestHelper.saasManagerInstance.delete([id]),
      };
    },
  });
});

describe('saasManagerPlatformQuickFilterCounts query for a user holding a capability', () => {
  const server: ApolloServer<Context> = createApolloServer({
    schema: createSchema(),
    exposeSchemaDetails: false,
  });

  beforeAll(async () => {
    await server.start();
  });

  afterAll(async () => {
    await server.stop();
  });

  const queryCounts = async (contextValue: PortalContext) => {
    const response = await server.executeOperation(
      {
        query: `query { saasManagerPlatformQuickFilterCounts { value count } }`,
      },
      { contextValue }
    );
    if (response.body.kind !== 'single') {
      throw new Error('Expected a single GraphQL response');
    }
    return response.body.singleResult;
  };

  it('should let a user with READ_SAAS_METRICS and no BYPASS read the counts', async () => {
    // Given
    const callSpy = vi
      .spyOn(SaasManagerInstanceApp, 'loadInServiceQuickFilterCounts')
      .mockResolvedValue([{ value: 'needs_attention', count: 3 }]);

    // When
    const { data, errors } = await queryCounts({
      ...contextSimpleUserSecondOrga,
      user: {
        ...contextSimpleUserSecondOrga.user,
        capabilities: [CAPABILITY_READ_SAAS_METRICS],
      },
    } as PortalContext);

    // Then
    expect(errors).toBeUndefined();
    expect(data).toEqual({
      saasManagerPlatformQuickFilterCounts: [
        { value: 'needs_attention', count: 3 },
      ],
    });
    expect(callSpy).toHaveBeenCalledOnce();
    callSpy.mockRestore();
  });

  it('should refuse a user holding neither READ_SAAS_METRICS nor BYPASS', async () => {
    // Given
    const callSpy = vi
      .spyOn(SaasManagerInstanceApp, 'loadInServiceQuickFilterCounts')
      .mockResolvedValue([]);

    // When
    const { data, errors } = await queryCounts(contextSimpleUserSecondOrga);

    // Then
    expect(errors?.[0]?.message).toBe(ForbiddenErrorCode.ForbiddenAccess);
    expect(data).toBeNull();
    expect(callSpy).not.toHaveBeenCalled();
    callSpy.mockRestore();
  });
});
