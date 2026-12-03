import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import { SERVICES, TEST_ORGANIZATIONS } from '../../../tests/tests.const';
import {
  CommercialModel,
  FacetBucket,
  OrderingMode,
  OrganizationCapability,
  PlatformConfigurationStatus,
  SaasPlatformContractEnd,
  type SaasPlatformContractEndRangeInput,
  SaasPlatformHealth,
  SaasPlatformHubConnection,
  SaasPlatformOrdering,
  SaasPlatformPlan,
  SaasPlatformQuickFilter,
  SaasProduct,
  ServiceInstanceCreationStatus,
} from '../../__generated__/resolvers-types';
import { OrganizationId } from '../../model/kanel/public/Organization';
import { ServiceInstanceId } from '../../model/kanel/public/ServiceInstance';
import {
  SAAS_MANAGER_INSTANCE_SEARCH_TERM_MAX_LENGTH,
  SaasManagerInstanceDomain,
} from './saas-manager-instance.domain';
import {
  SAAS_PLATFORM_QUICK_FILTERS,
  toSaasPlatformContractEndBuckets,
  toSaasPlatformEndDateRanges,
  toSaasPlatformQuickFilterCriteria,
} from './saas-manager-instance.helper';

const CUSTOMER = 'Domain test customer';
// XS is not a size: a plan named so is ordered, filtered and counted as any plan not named as a size.
const PLANS = ['XL', 'XS', 'S', 'l', 'M'];

// Midday UTC, so that each end date, a day read at its midnight UTC, is a number of started days away: the boundaries
// are in the unit tests of toSaasPlatformEndDateRange, how an end date is read in those of
// readSaasManagerInstanceListedValues.
const NOW = new Date('2026-10-28T12:00:00.000Z');

// The end dates the filter on the contract end keeps at NOW
const endDateRangesOf = (
  contractEnds: SaasPlatformContractEnd[],
  contractEndRange?: SaasPlatformContractEndRangeInput
) => toSaasPlatformEndDateRanges({ contractEnds, contractEndRange }, NOW);

// What the contract-end facet counts at NOW
const contractEndBucketsOf = (
  contractEndRange?: SaasPlatformContractEndRangeInput
) => toSaasPlatformContractEndBuckets(contractEndRange, NOW);

describe('saas manager instance domain', () => {
  describe('loadInServiceInstances', () => {
    const idsByPlan = new Map<string, string>();
    const otherIds: string[] = [];

    beforeAll(async () => {
      for (const plan of PLANS) {
        idsByPlan.set(
          plan,
          await TestHelper.saasManagerInstance.create({
            customer_name: CUSTOMER,
            product: plan === 'M' ? SaasProduct.Oaev : SaasProduct.Octi,
            data: { plan },
          })
        );
      }
      otherIds.push(
        await TestHelper.saasManagerInstance.create({
          customer_name: CUSTOMER,
          status_family: '__removed_family__',
        }),
        await TestHelper.saasManagerInstance.create({
          customer_name: 'Another customer',
          customer_techname: 'domain-test-techname',
        }),
        await TestHelper.saasManagerInstance.create({
          customer_name: 'Another customer',
          hostname: 'domain-test.example.com',
        })
      );
    });

    afterAll(async () => {
      await TestHelper.saasManagerInstance.delete([
        ...idsByPlan.values(),
        ...otherIds,
      ]);
    });

    const pagination = {
      first: 50,
      orderBy: SaasPlatformOrdering.Plan,
      orderMode: OrderingMode.Asc,
      searchTerm: CUSTOMER,
    };

    const idsOf = (connection: { edges: { node: { id: string } }[] }) =>
      connection.edges.map(({ node }) => node.id);

    it.each([
      ['from the smallest', OrderingMode.Asc, ['S', 'M', 'l', 'XL', 'XS']],
      ['from the largest', OrderingMode.Desc, ['XL', 'l', 'M', 'S', 'XS']],
    ])(
      'should order the plans named as a size %s, the others after them, leaving out the instances not in service',
      async (_, orderMode, expectedPlans) => {
        // When
        const connection =
          await SaasManagerInstanceDomain.loadInServiceInstances({
            ...pagination,
            orderMode,
          });

        // Then
        expect({
          totalCount: connection.totalCount,
          ids: idsOf(connection),
        }).toEqual({
          totalCount: PLANS.length,
          ids: expectedPlans.map((plan) => idsByPlan.get(plan)),
        });
      }
    );

    it('should return the page after the cursor', async () => {
      // When
      const connection = await SaasManagerInstanceDomain.loadInServiceInstances(
        { ...pagination, first: 2, after: btoa('2') }
      );

      // Then
      expect({
        totalCount: connection.totalCount,
        ids: idsOf(connection),
        hasNextPage: connection.pageInfo.hasNextPage,
      }).toEqual({
        totalCount: PLANS.length,
        ids: [idsByPlan.get('l'), idsByPlan.get('XL')],
        hasNextPage: true,
      });
    });

    it('should keep the instances of the product', async () => {
      // When
      const connection = await SaasManagerInstanceDomain.loadInServiceInstances(
        { ...pagination, products: [SaasProduct.Oaev] }
      );

      // Then
      expect(idsOf(connection)).toEqual([idsByPlan.get('M')]);
    });

    it.each([
      ['several sizes', [SaasPlatformPlan.L, SaasPlatformPlan.Xl], ['l', 'XL']],
      ['a single size', [SaasPlatformPlan.S], ['S']],
      [
        'every size, never the plan named XS',
        [
          SaasPlatformPlan.S,
          SaasPlatformPlan.M,
          SaasPlatformPlan.L,
          SaasPlatformPlan.Xl,
        ],
        ['S', 'M', 'l', 'XL'],
      ],
    ])(
      'should keep only the instances of the plans when filtered on %s, whatever the case of their plan',
      async (_, plans, expectedPlans) => {
        // When
        const connection =
          await SaasManagerInstanceDomain.loadInServiceInstances({
            ...pagination,
            plans,
          });

        // Then
        expect({
          totalCount: connection.totalCount,
          ids: idsOf(connection),
        }).toEqual({
          totalCount: expectedPlans.length,
          ids: expectedPlans.map((plan) => idsByPlan.get(plan)),
        });
      }
    );

    it.each([
      ['an empty list', []],
      ['no list', null],
    ])(
      'should keep every plan, the ones not named as a size included, when filtered on %s',
      async (_, plans) => {
        // When
        const connection =
          await SaasManagerInstanceDomain.loadInServiceInstances({
            ...pagination,
            plans,
          });

        // Then
        expect(connection.totalCount).toBe(PLANS.length);
      }
    );

    it('should keep the instances of both the plans and the product', async () => {
      // When
      const connection = await SaasManagerInstanceDomain.loadInServiceInstances(
        {
          ...pagination,
          plans: [SaasPlatformPlan.M, SaasPlatformPlan.L],
          products: [SaasProduct.Octi],
        }
      );

      // Then
      expect(idsOf(connection)).toEqual([idsByPlan.get('l')]);
    });

    it.each([
      ['the technical name of the customer', 'DOMAIN-TEST-TECHNAME', 1],
    ])(
      'should search the instances on %s, whatever the case',
      async (_, searchTerm, expectedIndex) => {
        // When
        const connection =
          await SaasManagerInstanceDomain.loadInServiceInstances({
            ...pagination,
            searchTerm,
          });

        // Then
        expect(idsOf(connection)).toEqual([otherIds[expectedIndex]]);
      }
    );

    it('should not search the instances on the hostname', async () => {
      // When
      const connection = await SaasManagerInstanceDomain.loadInServiceInstances(
        { ...pagination, searchTerm: 'domain-test.example' }
      );

      // Then
      expect(idsOf(connection)).toEqual([]);
    });

    describe('with a search term holding a LIKE wildcard', () => {
      const PERCENT_CUSTOMER = 'literal-search 100%';
      const DIGITS_CUSTOMER = 'literal-search 1000';
      const UNDERSCORE_CUSTOMER = 'literal-search 1_0';
      const idsByCustomer = new Map<string, string>();

      beforeAll(async () => {
        for (const customerName of [
          PERCENT_CUSTOMER,
          DIGITS_CUSTOMER,
          UNDERSCORE_CUSTOMER,
        ]) {
          idsByCustomer.set(
            customerName,
            await TestHelper.saasManagerInstance.create({
              customer_name: customerName,
            })
          );
        }
      });

      afterAll(async () => {
        await TestHelper.saasManagerInstance.delete([
          ...idsByCustomer.values(),
        ]);
      });

      it.each([
        ['a %', PERCENT_CUSTOMER],
        ['an _', UNDERSCORE_CUSTOMER],
      ])('should match %s literally', async (_, customerName) => {
        // When
        const connection =
          await SaasManagerInstanceDomain.loadInServiceInstances({
            ...pagination,
            searchTerm: customerName,
          });

        // Then
        expect(idsOf(connection)).toEqual([idsByCustomer.get(customerName)]);
      });
    });

    describe('with a search term longer than the cap', () => {
      // A customer the first characters of the term match, and the characters past the cap do not.
      const CAPPED_CUSTOMER = 'capped-search customer'.padEnd(
        SAAS_MANAGER_INSTANCE_SEARCH_TERM_MAX_LENGTH,
        'x'
      );
      const searchTerm = `${CAPPED_CUSTOMER}${'b'.repeat(500)}`;
      let cappedId: string;

      beforeAll(async () => {
        cappedId = await TestHelper.saasManagerInstance.create({
          customer_name: CAPPED_CUSTOMER,
          product: SaasProduct.Octi,
        });
      });

      afterAll(async () => {
        await TestHelper.saasManagerInstance.delete([cappedId]);
      });

      it('should search the instances on the term cut to the cap', async () => {
        // When
        const connection =
          await SaasManagerInstanceDomain.loadInServiceInstances({
            ...pagination,
            searchTerm,
          });

        // Then
        expect(idsOf(connection)).toEqual([cappedId]);
      });

      it('should count in the facets the instances the term cut to the cap finds', async () => {
        // When
        const facets = await SaasManagerInstanceDomain.loadInServiceFacets(
          { searchTerm },
          contractEndBucketsOf()
        );

        // Then
        expect(facets.products).toEqual([
          { value: SaasProduct.Octi, count: 1 },
        ]);
      });
    });
  });

  describe('loadInServiceInstances filtered on the products and the contract ends', () => {
    const CONTRACT_CUSTOMER = 'Contract end test customer';
    const OTHER_CONTRACT_CUSTOMER = 'Contract end test other';
    // The UTC day of each end date, by the started days left at NOW.
    const END_DATES = {
      endedYesterday: '2026-10-27',
      endingToday: '2026-10-28',
      left1: '2026-10-29',
      left29: '2026-11-26',
      left30: '2026-11-27',
      left59: '2026-12-26',
      left60: '2026-12-27',
      left89: '2027-01-25',
      left90: '2027-01-26',
    };
    type EndDateKey = keyof typeof END_DATES;
    // The instances of another product or plan than OCTI and L, for the filters to tell them apart.
    const PRODUCTS = new Map<string, SaasProduct>([
      ['left29' satisfies EndDateKey, SaasProduct.Oaev],
      ['left59' satisfies EndDateKey, SaasProduct.One],
    ]);
    const S_PLANS = new Set<string>([
      'endingToday',
      'left1',
      'left29',
      'left30',
    ] satisfies EndDateKey[]);
    const idsByEndDate = new Map<string, string>();
    const otherIds: string[] = [];

    beforeAll(async () => {
      for (const [key, endDate] of Object.entries(END_DATES)) {
        idsByEndDate.set(
          key,
          await TestHelper.saasManagerInstance.create({
            customer_name: CONTRACT_CUSTOMER,
            product: PRODUCTS.get(key) ?? SaasProduct.Octi,
            data: { end_date: endDate, plan: S_PLANS.has(key) ? 'S' : 'L' },
          })
        );
      }
      idsByEndDate.set(
        'none',
        await TestHelper.saasManagerInstance.create({
          customer_name: CONTRACT_CUSTOMER,
        })
      );
      otherIds.push(
        await TestHelper.saasManagerInstance.create({
          customer_name: OTHER_CONTRACT_CUSTOMER,
          product: SaasProduct.Octi,
          data: { end_date: END_DATES.left1, plan: 'S' },
        })
      );
    });

    afterAll(async () => {
      await TestHelper.saasManagerInstance.delete([
        ...idsByEndDate.values(),
        ...otherIds,
      ]);
    });

    const pagination = {
      first: 50,
      orderBy: SaasPlatformOrdering.EndDate,
      orderMode: OrderingMode.Asc,
      searchTerm: CONTRACT_CUSTOMER,
    };

    const idsOf = (connection: { edges: { node: { id: string } }[] }) =>
      connection.edges.map(({ node }) => node.id);

    it.each([
      [
        [SaasPlatformContractEnd.Ended],
        ['endedYesterday', 'endingToday'] satisfies EndDateKey[],
      ],
      [
        [SaasPlatformContractEnd.Under_30Days],
        ['left1', 'left29'] satisfies EndDateKey[],
      ],
      [
        [SaasPlatformContractEnd.Under_60Days],
        ['left1', 'left29', 'left30', 'left59'] satisfies EndDateKey[],
      ],
      [
        [SaasPlatformContractEnd.Under_90Days],
        [
          'left1',
          'left29',
          'left30',
          'left59',
          'left60',
          'left89',
        ] satisfies EndDateKey[],
      ],
      [
        [SaasPlatformContractEnd.Under_30Days, SaasPlatformContractEnd.Ended],
        [
          'endedYesterday',
          'endingToday',
          'left1',
          'left29',
        ] satisfies EndDateKey[],
      ],
      [
        [
          SaasPlatformContractEnd.Under_30Days,
          SaasPlatformContractEnd.Under_90Days,
        ],
        [
          'left1',
          'left29',
          'left30',
          'left59',
          'left60',
          'left89',
        ] satisfies EndDateKey[],
      ],
    ])(
      'should keep only the instances ending as any of %s, without the ones without an end date',
      async (contractEnds, expectedEndDates) => {
        // When
        const connection =
          await SaasManagerInstanceDomain.loadInServiceInstances({
            ...pagination,
            endDateRanges: endDateRangesOf(contractEnds),
          });

        // Then
        expect({
          totalCount: connection.totalCount,
          ids: idsOf(connection),
        }).toEqual({
          totalCount: expectedEndDates.length,
          ids: expectedEndDates.map((key) => idsByEndDate.get(key)),
        });
      }
    );

    it.each<
      [
        string,
        SaasPlatformContractEnd[],
        SaasPlatformContractEndRangeInput,
        EndDateKey[],
      ]
    >([
      [
        'both days included, not the day before nor the day after',
        [],
        { from: '2026-11-27', to: '2026-12-26' },
        ['left30', 'left59'],
      ],
      ['from a day on', [], { from: '2027-01-26' }, ['left90']],
      [
        'up to a day, the ended contracts included',
        [],
        { to: '2026-10-28' },
        ['endedYesterday', 'endingToday'],
      ],
      [
        'besides the ended contracts',
        [SaasPlatformContractEnd.Ended],
        { from: '2027-01-25' },
        ['endedYesterday', 'endingToday', 'left89', 'left90'],
      ],
      [
        'besides the contracts under 30 days',
        [SaasPlatformContractEnd.Under_30Days],
        { from: '2026-12-26', to: '2026-12-27' },
        ['left1', 'left29', 'left59', 'left60'],
      ],
    ])(
      'should keep only the instances ending within a custom range %s, without the ones without an end date',
      async (_, contractEnds, contractEndRange, expectedEndDates) => {
        // When
        const connection =
          await SaasManagerInstanceDomain.loadInServiceInstances({
            ...pagination,
            endDateRanges: endDateRangesOf(contractEnds, contractEndRange),
          });

        // Then
        expect({
          totalCount: connection.totalCount,
          ids: idsOf(connection),
        }).toEqual({
          totalCount: expectedEndDates.length,
          ids: expectedEndDates.map((key) => idsByEndDate.get(key)),
        });
      }
    );

    it('should keep only the instances of any of the products', async () => {
      // When
      const connection = await SaasManagerInstanceDomain.loadInServiceInstances(
        { ...pagination, products: [SaasProduct.Oaev, SaasProduct.One] }
      );

      // Then
      expect(idsOf(connection)).toEqual([
        idsByEndDate.get('left29'),
        idsByEndDate.get('left59'),
      ]);
    });

    it.each([
      ['no end date range', { endDateRanges: null }],
      ['an empty list of end date ranges', { endDateRanges: [] }],
      ['no product', { products: null }],
      ['an empty list of products', { products: [] }],
    ])(
      'should keep every instance, the ones without an end date or a product included, when filtered on %s',
      async (_, filter) => {
        // When
        const connection =
          await SaasManagerInstanceDomain.loadInServiceInstances({
            ...pagination,
            ...filter,
          });

        // Then
        expect(connection.totalCount).toBe(Object.keys(END_DATES).length + 1);
      }
    );

    it('should keep the instances of both the products, the plans, the contract ends with a custom range and the search term', async () => {
      // When
      const connection = await SaasManagerInstanceDomain.loadInServiceInstances(
        {
          ...pagination,
          products: [SaasProduct.Octi, SaasProduct.One],
          plans: [SaasPlatformPlan.S, SaasPlatformPlan.M],
          endDateRanges: endDateRangesOf([SaasPlatformContractEnd.Ended], {
            from: '2026-10-29',
            to: '2026-11-26',
          }),
        }
      );

      // Then
      expect(idsOf(connection)).toEqual([
        idsByEndDate.get('endingToday'),
        idsByEndDate.get('left1'),
      ]);
    });
  });

  describe('loadInServiceFacets', () => {
    type FacetField = 'products' | 'plans' | 'contract_ends';
    interface FacetFilters {
      products?: SaasProduct[];
      plans?: SaasPlatformPlan[];
      contractEnds?: SaasPlatformContractEnd[];
      contractEndRange?: SaasPlatformContractEndRangeInput;
    }
    const FACET_CUSTOMER = 'Facet test customer';
    // The instances the search keeps, by the started days left at NOW: each of a product (null for one the Hub does
    // not know), a plan and an end date.
    const FACET_INSTANCES = {
      endingToday: {
        product: SaasProduct.Octi,
        // Not a size: never counted in the plans.
        plan: 'XS',
        end_date: '2026-10-28',
      },
      left1: { product: SaasProduct.Octi, plan: 'l', end_date: '2026-10-29' },
      left29: { product: SaasProduct.Oaev, plan: 'L', end_date: '2026-11-26' },
      left30: { product: SaasProduct.Oaev, plan: 'XL', end_date: '2026-11-27' },
      left89: {
        product: SaasProduct.One,
        plan: 'custom',
        end_date: '2027-01-25',
      },
      left90: { product: null, plan: 'M', end_date: '2027-01-26' },
      noEndDate: { product: SaasProduct.Octi, plan: 'S', end_date: null },
    };
    const ids: string[] = [];

    beforeAll(async () => {
      for (const { product, plan, end_date } of Object.values(
        FACET_INSTANCES
      )) {
        ids.push(
          await TestHelper.saasManagerInstance.create({
            customer_name: FACET_CUSTOMER,
            product,
            data: { plan, end_date },
          })
        );
      }
      // Of the values counted, but left out by the search, then by the status.
      ids.push(
        await TestHelper.saasManagerInstance.create({
          customer_name: 'Another facet customer',
          product: SaasProduct.Octi,
          data: { plan: 'S', end_date: '2026-10-29' },
        }),
        await TestHelper.saasManagerInstance.create({
          customer_name: FACET_CUSTOMER,
          status_family: '__removed_family__',
          product: SaasProduct.Octi,
          data: { plan: 'S', end_date: '2026-10-29' },
        })
      );
    });

    afterAll(async () => {
      await TestHelper.saasManagerInstance.delete(ids);
    });

    const facetsOf = ({
      products,
      plans,
      contractEnds = [],
      contractEndRange,
    }: FacetFilters) =>
      SaasManagerInstanceDomain.loadInServiceFacets(
        {
          searchTerm: FACET_CUSTOMER,
          products,
          plans,
          endDateRanges: endDateRangesOf(contractEnds, contractEndRange),
        },
        contractEndBucketsOf(contractEndRange)
      );

    const totalCountOf = async ({
      products,
      plans,
      contractEnds = [],
      contractEndRange,
    }: FacetFilters) => {
      const connection = await SaasManagerInstanceDomain.loadInServiceInstances(
        {
          first: 50,
          orderBy: SaasPlatformOrdering.CustomerName,
          orderMode: OrderingMode.Asc,
          searchTerm: FACET_CUSTOMER,
          products,
          plans,
          endDateRanges: endDateRangesOf(contractEnds, contractEndRange),
        }
      );
      return connection.totalCount;
    };

    const countOf = (buckets: FacetBucket[], value: string) =>
      buckets.find((bucket) => bucket.value === value)?.count ?? 0;

    it('should count each value the instances have, without the unknown product, the plans not named as a size and the end dates no contract end keeps', async () => {
      // When
      const facets = await facetsOf({});

      // Then
      expect(TestHelper.saasManagerInstance.facetCounts(facets)).toEqual({
        products: {
          [SaasProduct.Octi]: 3,
          [SaasProduct.Oaev]: 2,
          [SaasProduct.One]: 1,
        },
        plans: {
          [SaasPlatformPlan.L]: 2,
          [SaasPlatformPlan.M]: 1,
          [SaasPlatformPlan.S]: 1,
          [SaasPlatformPlan.Xl]: 1,
        },
        contract_ends: {
          [SaasPlatformContractEnd.Under_90Days]: 4,
          [SaasPlatformContractEnd.Under_60Days]: 3,
          [SaasPlatformContractEnd.Under_30Days]: 2,
          [SaasPlatformContractEnd.Ended]: 1,
        },
        hub_connections: { [SaasPlatformHubConnection.NotConnected]: 7 },
        health: {},
      });
    });

    it.each<[FacetField, FacetFilters, Record<string, number>]>([
      [
        'products',
        {
          products: [SaasProduct.Oaev],
          plans: [SaasPlatformPlan.L],
          contractEnds: [SaasPlatformContractEnd.Under_30Days],
        },
        { [SaasProduct.Oaev]: 1, [SaasProduct.Octi]: 1 },
      ],
      [
        'plans',
        {
          products: [SaasProduct.Octi, SaasProduct.Oaev],
          plans: [SaasPlatformPlan.L],
          contractEnds: [SaasPlatformContractEnd.Under_60Days],
        },
        { [SaasPlatformPlan.L]: 2, [SaasPlatformPlan.Xl]: 1 },
      ],
      [
        'contract_ends',
        {
          products: [SaasProduct.Octi],
          plans: [SaasPlatformPlan.L, SaasPlatformPlan.S],
          contractEnds: [SaasPlatformContractEnd.Ended],
        },
        {
          [SaasPlatformContractEnd.Under_30Days]: 1,
          [SaasPlatformContractEnd.Under_60Days]: 1,
          [SaasPlatformContractEnd.Under_90Days]: 1,
        },
      ],
      [
        'products',
        {
          products: [SaasProduct.Oaev],
          contractEnds: [SaasPlatformContractEnd.Ended],
          contractEndRange: { from: '2027-01-25' },
        },
        { [SaasProduct.Octi]: 1, [SaasProduct.One]: 1 },
      ],
      [
        'contract_ends',
        {
          products: [SaasProduct.Oaev, SaasProduct.One],
          contractEnds: [SaasPlatformContractEnd.Ended],
          contractEndRange: { from: '2026-11-26', to: '2027-01-25' },
        },
        {
          custom: 3,
          [SaasPlatformContractEnd.Under_90Days]: 3,
          [SaasPlatformContractEnd.Under_60Days]: 2,
          [SaasPlatformContractEnd.Under_30Days]: 1,
        },
      ],
    ])(
      'should count the %s with the other filters, but not its own',
      async (facet, filters, expected) => {
        // When
        const facets = await facetsOf(filters);

        // Then
        expect(
          TestHelper.saasManagerInstance.facetCounts(facets)[facet]
        ).toEqual(expected);
      }
    );

    it('should leave out the contract ends no instance the other filters keep has', async () => {
      // When
      const facets = await facetsOf({ products: [SaasProduct.One] });

      // Then
      expect(facets.contract_ends).toEqual([
        { value: SaasPlatformContractEnd.Under_90Days, count: 1 },
      ]);
    });

    it.each<[FacetField, string, FacetFilters, number]>([
      [
        'products',
        SaasProduct.Oaev,
        {
          products: [SaasProduct.Oaev],
          plans: [SaasPlatformPlan.L, SaasPlatformPlan.Xl],
        },
        2,
      ],
      [
        'plans',
        SaasPlatformPlan.L,
        {
          plans: [SaasPlatformPlan.L],
          contractEnds: [SaasPlatformContractEnd.Under_60Days],
        },
        2,
      ],
      [
        'contract_ends',
        SaasPlatformContractEnd.Under_90Days,
        {
          products: [SaasProduct.Octi, SaasProduct.Oaev],
          contractEnds: [SaasPlatformContractEnd.Under_90Days],
        },
        3,
      ],
      [
        'contract_ends',
        'custom',
        { contractEndRange: { from: '2026-11-26', to: '2026-11-27' } },
        2,
      ],
    ])(
      'should count in the %s as many instances as the list keeps when %s alone is checked',
      async (facet, value, filters, expected) => {
        // When
        const [facets, totalCount] = await Promise.all([
          facetsOf(filters),
          totalCountOf(filters),
        ]);

        // Then
        expect({ count: countOf(facets[facet], value), totalCount }).toEqual({
          count: expected,
          totalCount: expected,
        });
      }
    );

    it.each<
      [
        string,
        FacetField,
        FacetFilters,
        string[],
        { countSum: number; totalCount: number },
      ]
    >([
      [
        'distinct plans',
        'plans',
        { plans: [SaasPlatformPlan.L, SaasPlatformPlan.Xl] },
        [SaasPlatformPlan.L, SaasPlatformPlan.Xl],
        { countSum: 3, totalCount: 3 },
      ],
      [
        'overlapping contract ends',
        'contract_ends',
        {
          contractEnds: [
            SaasPlatformContractEnd.Under_30Days,
            SaasPlatformContractEnd.Under_90Days,
          ],
        },
        [
          SaasPlatformContractEnd.Under_30Days,
          SaasPlatformContractEnd.Under_90Days,
        ],
        { countSum: 6, totalCount: 4 },
      ],
    ])(
      'should count in all the %s checked at least the instances the list keeps',
      async (_, facet, filters, values, expected) => {
        // When
        const [facets, totalCount] = await Promise.all([
          facetsOf(filters),
          totalCountOf(filters),
        ]);

        // Then
        expect({
          countSum: values.reduce(
            (sum, value) => sum + countOf(facets[facet], value),
            0
          ),
          totalCount,
        }).toEqual(expected);
      }
    );
  });

  describe('loadInServiceInstances filtered on the hub connection', () => {
    const HUB_CUSTOMER = 'Hub connection test customer';
    // Connected when the board links to its metrics: an active SaaS registration, not an XTM One one, on a service
    // instance not disabled. Each instance OCTI and L, but connectedOaev.
    const REGISTRATIONS = {
      connected: {},
      connectedOaev: {},
      noRegistration: null,
      inactive: { status: PlatformConfigurationStatus.Inactive },
      nonSaas: { commercialModel: CommercialModel.Other },
      disabled: { creationStatus: ServiceInstanceCreationStatus.Disabled },
      xtmOne: {
        serviceDefinitionId: SERVICES.DEFINITIONS.XTMONE_REGISTRATION.ID,
      },
    };
    type RegistrationKey = keyof typeof REGISTRATIONS;
    const CONNECTED: RegistrationKey[] = ['connected', 'connectedOaev'];
    const NOT_CONNECTED: RegistrationKey[] = [
      'noRegistration',
      'inactive',
      'nonSaas',
      'disabled',
      'xtmOne',
    ];
    type HubFilters = Omit<
      Parameters<typeof SaasManagerInstanceDomain.loadInServiceFacets>[0],
      'searchTerm'
    >;
    const idsByRegistration = new Map<string, string>();
    const otherIds: string[] = [];
    const serviceInstanceIds: ServiceInstanceId[] = [];

    beforeAll(async () => {
      for (const [key, registration] of Object.entries(REGISTRATIONS)) {
        const platformId = await TestHelper.saasManagerInstance.create({
          customer_name: HUB_CUSTOMER,
          product:
            key === 'connectedOaev' ? SaasProduct.Oaev : SaasProduct.Octi,
          data: { plan: 'L' },
        });
        idsByRegistration.set(key, platformId);
        if (registration) {
          serviceInstanceIds.push(
            await TestHelper.saasManagerInstance.register({
              platformId,
              ...registration,
            })
          );
        }
      }
      // Connected, but left out by the search.
      const otherId = await TestHelper.saasManagerInstance.create({
        customer_name: 'Another hub connection customer',
        product: SaasProduct.Oaev,
        data: { plan: 'L' },
      });
      otherIds.push(otherId);
      serviceInstanceIds.push(
        await TestHelper.saasManagerInstance.register({ platformId: otherId })
      );
    });

    afterAll(async () => {
      await TestHelper.saasManagerInstance.unregister(serviceInstanceIds);
      await TestHelper.saasManagerInstance.delete([
        ...idsByRegistration.values(),
        ...otherIds,
      ]);
    });

    const facetsOf = (filters: HubFilters) =>
      SaasManagerInstanceDomain.loadInServiceFacets(
        { searchTerm: HUB_CUSTOMER, ...filters },
        contractEndBucketsOf()
      );

    const sortedIdsOf = async (filters: HubFilters) => {
      const connection = await SaasManagerInstanceDomain.loadInServiceInstances(
        {
          first: 50,
          orderBy: SaasPlatformOrdering.CustomerName,
          orderMode: OrderingMode.Asc,
          searchTerm: HUB_CUSTOMER,
          ...filters,
        }
      );
      return {
        totalCount: connection.totalCount,
        ids: connection.edges.map(({ node }) => node.id).sort(),
      };
    };

    const sortedIdsOfKeys = (keys: RegistrationKey[]) =>
      keys.map((key) => idsByRegistration.get(key)).sort();

    it.each<[string, SaasPlatformHubConnection[] | null, RegistrationKey[]]>([
      ['connected', [SaasPlatformHubConnection.Connected], CONNECTED],
      [
        'not connected, through no, an inactive, a non-SaaS or a disabled registration',
        [SaasPlatformHubConnection.NotConnected],
        NOT_CONNECTED,
      ],
      [
        'of both connections',
        [
          SaasPlatformHubConnection.Connected,
          SaasPlatformHubConnection.NotConnected,
        ],
        [...CONNECTED, ...NOT_CONNECTED],
      ],
      ['of an empty list', [], [...CONNECTED, ...NOT_CONNECTED]],
      ['of no list', null, [...CONNECTED, ...NOT_CONNECTED]],
    ])(
      'should keep the instances %s',
      async (_, hubConnections, expectedKeys) => {
        // When
        const result = await sortedIdsOf({ hubConnections });

        // Then
        expect(result).toEqual({
          totalCount: expectedKeys.length,
          ids: sortedIdsOfKeys(expectedKeys),
        });
      }
    );

    it('should keep the connected instances of both the products, the plans and the search term', async () => {
      // When
      const result = await sortedIdsOf({
        hubConnections: [SaasPlatformHubConnection.Connected],
        products: [SaasProduct.Oaev],
        plans: [SaasPlatformPlan.L],
      });

      // Then
      expect(result).toEqual({
        totalCount: 1,
        ids: sortedIdsOfKeys(['connectedOaev']),
      });
    });

    it.each<
      ['products' | 'hub_connections', HubFilters, Record<string, number>]
    >([
      [
        'hub_connections',
        {
          hubConnections: [SaasPlatformHubConnection.Connected],
          products: [SaasProduct.Octi],
        },
        {
          [SaasPlatformHubConnection.NotConnected]: 5,
          [SaasPlatformHubConnection.Connected]: 1,
        },
      ],
      [
        'products',
        {
          hubConnections: [SaasPlatformHubConnection.Connected],
          products: [SaasProduct.Octi],
        },
        { [SaasProduct.Oaev]: 1, [SaasProduct.Octi]: 1 },
      ],
    ])(
      'should count the %s with the other filters, but not its own',
      async (facet, filters, expected) => {
        // When
        const facets = await facetsOf(filters);

        // Then
        expect(
          TestHelper.saasManagerInstance.facetCounts(facets)[facet]
        ).toEqual(expected);
      }
    );

    it.each<[SaasPlatformHubConnection, HubFilters, number]>([
      [
        SaasPlatformHubConnection.Connected,
        { hubConnections: [SaasPlatformHubConnection.Connected] },
        2,
      ],
      [
        SaasPlatformHubConnection.NotConnected,
        {
          hubConnections: [SaasPlatformHubConnection.NotConnected],
          products: [SaasProduct.Octi],
        },
        5,
      ],
    ])(
      'should count in the hub connections as many instances as the list keeps when %s alone is checked',
      async (value, filters, expected) => {
        // When
        const [facets, { totalCount }] = await Promise.all([
          facetsOf(filters),
          sortedIdsOf(filters),
        ]);

        // Then
        expect({
          count: facets.hub_connections.find((bucket) => bucket.value === value)
            ?.count,
          totalCount,
        }).toEqual({ count: expected, totalCount: expected });
      }
    );
  });

  describe('loadInServiceInstances filtered on the health', () => {
    const HEALTH_CUSTOMER = 'Health test customer';
    const usage = (percent: number) => ({ percent, used: 1, limit: 100 });
    // Each instance OCTI but slaAndDatabase, its health issues stored as the push rates them. The rules at their
    // boundaries are in the unit tests of readSaasManagerInstanceListedValues.
    const HEALTH_INSTANCES = {
      healthy: { sla_cmtd: 99.99, storage: { es_used_size: usage(10) } },
      sla: { sla_cmtd: 99.5 },
      slaAndDatabase: { sla_cmtd: 95, storage: { es_used_size: usage(90) } },
      fileStorage: { sla_cmtd: 99.99, storage: { s3_used_size: usage(95) } },
      noMeasure: {},
    };
    type HealthKey = keyof typeof HEALTH_INSTANCES;
    type HealthFilters = Omit<
      Parameters<typeof SaasManagerInstanceDomain.loadInServiceFacets>[0],
      'searchTerm'
    >;
    const idsByHealth = new Map<string, string>();

    beforeAll(async () => {
      for (const [key, data] of Object.entries(HEALTH_INSTANCES)) {
        idsByHealth.set(
          key,
          await TestHelper.saasManagerInstance.create({
            customer_name: HEALTH_CUSTOMER,
            product:
              key === 'slaAndDatabase' ? SaasProduct.Oaev : SaasProduct.Octi,
            data,
          })
        );
      }
    });

    afterAll(async () => {
      await TestHelper.saasManagerInstance.delete([...idsByHealth.values()]);
    });

    const facetsOf = (filters: HealthFilters) =>
      SaasManagerInstanceDomain.loadInServiceFacets(
        { searchTerm: HEALTH_CUSTOMER, ...filters },
        contractEndBucketsOf()
      );

    const sortedIdsOf = async (filters: HealthFilters) => {
      const connection = await SaasManagerInstanceDomain.loadInServiceInstances(
        {
          first: 50,
          orderBy: SaasPlatformOrdering.CustomerName,
          orderMode: OrderingMode.Asc,
          searchTerm: HEALTH_CUSTOMER,
          ...filters,
        }
      );
      return {
        totalCount: connection.totalCount,
        ids: connection.edges.map(({ node }) => node.id).sort(),
      };
    };

    const sortedIdsOfKeys = (keys: HealthKey[]) =>
      keys.map((key) => idsByHealth.get(key)).sort();

    it.each<[string, SaasPlatformHealth[] | null, HealthKey[]]>([
      [
        'an availability issue, alone or with another',
        [SaasPlatformHealth.Availability],
        ['sla', 'slaAndDatabase'],
      ],
      ['a database issue', [SaasPlatformHealth.Database], ['slaAndDatabase']],
      [
        'a file storage issue',
        [SaasPlatformHealth.FileStorage],
        ['fileStorage'],
      ],
      ['no issue', [SaasPlatformHealth.Healthy], ['healthy']],
      [
        'any of the healths checked',
        [SaasPlatformHealth.Database, SaasPlatformHealth.Healthy],
        ['healthy', 'slaAndDatabase'],
      ],
      [
        'any health, without the one without any measure',
        Object.values(SaasPlatformHealth),
        ['healthy', 'sla', 'slaAndDatabase', 'fileStorage'],
      ],
      [
        'any health or none, when filtered on an empty list',
        [],
        ['healthy', 'sla', 'slaAndDatabase', 'fileStorage', 'noMeasure'],
      ],
      [
        'any health or none, when not filtered',
        null,
        ['healthy', 'sla', 'slaAndDatabase', 'fileStorage', 'noMeasure'],
      ],
    ])('should keep the instances with %s', async (_, health, expectedKeys) => {
      // When
      const result = await sortedIdsOf({ health });

      // Then
      expect(result).toEqual({
        totalCount: expectedKeys.length,
        ids: sortedIdsOfKeys(expectedKeys),
      });
    });

    it('should keep the instances of both the health, the products and the search term', async () => {
      // When
      const result = await sortedIdsOf({
        health: [SaasPlatformHealth.Availability],
        products: [SaasProduct.Oaev],
      });

      // Then
      expect(result).toEqual({
        totalCount: 1,
        ids: sortedIdsOfKeys(['slaAndDatabase']),
      });
    });

    it.each<['products' | 'health', HealthFilters, Record<string, number>]>([
      [
        'health',
        {},
        {
          [SaasPlatformHealth.Availability]: 2,
          [SaasPlatformHealth.Database]: 1,
          [SaasPlatformHealth.FileStorage]: 1,
          [SaasPlatformHealth.Healthy]: 1,
        },
      ],
      [
        'health',
        {
          health: [SaasPlatformHealth.Healthy],
          products: [SaasProduct.Octi],
        },
        {
          [SaasPlatformHealth.Availability]: 1,
          [SaasPlatformHealth.FileStorage]: 1,
          [SaasPlatformHealth.Healthy]: 1,
        },
      ],
      [
        'products',
        { health: [SaasPlatformHealth.Availability] },
        { [SaasProduct.Oaev]: 1, [SaasProduct.Octi]: 1 },
      ],
    ])(
      'should count the %s with the other filters, but not its own, an instance in each of its issues',
      async (facet, filters, expected) => {
        // When
        const facets = await facetsOf(filters);

        // Then
        expect(
          TestHelper.saasManagerInstance.facetCounts(facets)[facet]
        ).toEqual(expected);
      }
    );

    it.each<[SaasPlatformHealth, HealthFilters, number]>([
      [
        SaasPlatformHealth.Availability,
        { health: [SaasPlatformHealth.Availability] },
        2,
      ],
      [
        SaasPlatformHealth.Healthy,
        {
          health: [SaasPlatformHealth.Healthy],
          products: [SaasProduct.Octi],
        },
        1,
      ],
    ])(
      'should count in the health as many instances as the list keeps when %s alone is checked',
      async (value, filters, expected) => {
        // When
        const [facets, { totalCount }] = await Promise.all([
          facetsOf(filters),
          sortedIdsOf(filters),
        ]);

        // Then
        expect({
          count: facets.health.find((bucket) => bucket.value === value)?.count,
          totalCount,
        }).toEqual({ count: expected, totalCount: expected });
      }
    );
  });

  describe('loadInServiceInstances filtered on a quick filter', () => {
    const QUICK_FILTER_CUSTOMER = 'Quick filter test customer';
    const usage = (percent: number) => ({ percent, used: 1, limit: 100 });
    const HEALTHY = { sla_cmtd: 99.99, storage: { es_used_size: usage(10) } };
    // Each instance is healthy except where its name says otherwise. The health issues are stored as the push rates them,
    // the thresholds are in the unit tests of readSaasManagerInstanceListedValues. The end dates are read at NOW:
    // 2027-01-25 has 89 started days left, 2027-01-26 has 90.
    const INSTANCES = {
      sla: { sla_cmtd: 99.5 },
      slaBelowTarget: { sla_cmtd: 99.97 },
      slaOnTarget: { sla_cmtd: 99.98 },
      database: { sla_cmtd: 99.99, storage: { es_used_size: usage(80.01) } },
      databaseAtLimit: {
        sla_cmtd: 99.99,
        storage: { es_used_size: usage(80) },
      },
      fileStorage: { sla_cmtd: 99.99, storage: { s3_used_size: usage(95) } },
      ended: { ...HEALTHY, end_date: '2026-10-28' },
      renewal89Days: { ...HEALTHY, end_date: '2027-01-25' },
      renewal90Days: { ...HEALTHY, end_date: '2027-01-26' },
      noMeasure: {},
      connected: HEALTHY,
      // Only registered as an XTM One platform: not connected.
      xtmOneOnly: HEALTHY,
      planXlNeedingAttention: { plan: 'XL', sla_cmtd: 99.5 },
      planXlHealthy: { plan: 'XL', ...HEALTHY },
    };
    type InstanceKey = keyof typeof INSTANCES;
    const ids = new Map<string, string>();
    const outOfServiceIds: string[] = [];
    const registrations: ServiceInstanceId[] = [];
    let countsBefore: Record<string, number>;

    const criteriaByQuickFilter = Object.fromEntries(
      SAAS_PLATFORM_QUICK_FILTERS.map((quickFilter) => [
        quickFilter,
        toSaasPlatformQuickFilterCriteria(quickFilter, NOW),
      ])
    ) as Record<
      SaasPlatformQuickFilter,
      ReturnType<typeof toSaasPlatformQuickFilterCriteria>
    >;

    const countsOf = async (): Promise<Record<string, number>> =>
      Object.fromEntries(
        (
          await SaasManagerInstanceDomain.loadInServiceQuickFilterCounts(
            criteriaByQuickFilter
          )
        ).map(({ value, count }) => [value, count])
      );

    beforeAll(async () => {
      countsBefore = await countsOf();
      for (const [key, data] of Object.entries(INSTANCES)) {
        ids.set(
          key,
          await TestHelper.saasManagerInstance.create({
            customer_name: QUICK_FILTER_CUSTOMER,
            product: SaasProduct.Octi,
            data,
          })
        );
      }
      // Not in service, and on every tile but the connection
      outOfServiceIds.push(
        await TestHelper.saasManagerInstance.create({
          customer_name: QUICK_FILTER_CUSTOMER,
          status_family: '__disabled_family__',
          data: { sla_cmtd: 50, end_date: '2026-10-28' },
        })
      );
      registrations.push(
        await TestHelper.saasManagerInstance.register({
          platformId: ids.get('connected') as string,
        }),
        await TestHelper.saasManagerInstance.register({
          platformId: ids.get('xtmOneOnly') as string,
          serviceDefinitionId: SERVICES.DEFINITIONS.XTMONE_REGISTRATION.ID,
        })
      );
    });

    afterAll(async () => {
      await TestHelper.saasManagerInstance.unregister(registrations);
      await TestHelper.saasManagerInstance.delete([
        ...ids.values(),
        ...outOfServiceIds,
      ]);
    });

    const idsKept = async (
      quickFilter: SaasPlatformQuickFilter,
      filters: { searchTerm?: string; plans?: SaasPlatformPlan[] } = {}
    ) => {
      const connection = await SaasManagerInstanceDomain.loadInServiceInstances(
        {
          first: 50,
          orderBy: SaasPlatformOrdering.CustomerName,
          orderMode: OrderingMode.Asc,
          searchTerm: QUICK_FILTER_CUSTOMER,
          ...filters,
          quickFilter: criteriaByQuickFilter[quickFilter],
        }
      );
      return {
        totalCount: connection.totalCount,
        ids: connection.edges.map(({ node }) => node.id).sort(),
      };
    };

    const sortedIdsOfKeys = (keys: InstanceKey[]) =>
      keys.map((key) => ids.get(key)).sort();

    // The platform whose only registration is an XTM One one is not connected.
    const ALL_BUT_CONNECTED = (Object.keys(INSTANCES) as InstanceKey[]).filter(
      (key) => key !== 'connected'
    );
    const EXPECTED: Record<SaasPlatformQuickFilter, InstanceKey[]> = {
      [SaasPlatformQuickFilter.NeedsAttention]: [
        'sla',
        'slaBelowTarget',
        'database',
        'fileStorage',
        'ended',
        'renewal89Days',
        'planXlNeedingAttention',
      ],
      [SaasPlatformQuickFilter.RenewalsUnder_90Days]: [
        'ended',
        'renewal89Days',
      ],
      [SaasPlatformQuickFilter.StorageOver_80Percent]: [
        'database',
        'fileStorage',
      ],
      [SaasPlatformQuickFilter.SlaBelowTarget]: [
        'sla',
        'slaBelowTarget',
        'planXlNeedingAttention',
      ],
      [SaasPlatformQuickFilter.NotConnectedToHub]: ALL_BUT_CONNECTED,
    };

    it.each(SAAS_PLATFORM_QUICK_FILTERS)(
      'should keep the instances in service the %s tile says',
      async (quickFilter) => {
        // When
        const result = await idsKept(quickFilter);

        // Then
        expect(result).toEqual({
          totalCount: EXPECTED[quickFilter].length,
          ids: sortedIdsOfKeys(EXPECTED[quickFilter]),
        });
      }
    );

    it.each([
      {
        filterName: 'the search term',
        filters: { searchTerm: `${QUICK_FILTER_CUSTOMER} nothing` },
        expectedKeys: [] as InstanceKey[],
      },
      {
        filterName: 'the plans',
        filters: { plans: [SaasPlatformPlan.Xl] },
        expectedKeys: ['planXlNeedingAttention'] as InstanceKey[],
      },
    ])(
      'should keep the instances of both the tile and $filterName',
      async ({ filters, expectedKeys }) => {
        // When
        const result = await idsKept(
          SaasPlatformQuickFilter.NeedsAttention,
          filters
        );

        // Then
        expect(result).toEqual({
          totalCount: expectedKeys.length,
          ids: sortedIdsOfKeys(expectedKeys),
        });
      }
    );

    it('should count in each tile as many instances in service as the list keeps', async () => {
      // When
      const counts = await countsOf();

      // Then
      expect(
        SAAS_PLATFORM_QUICK_FILTERS.map((quickFilter) => [
          quickFilter,
          (counts[quickFilter] ?? 0) - (countsBefore[quickFilter] ?? 0),
        ])
      ).toEqual(
        SAAS_PLATFORM_QUICK_FILTERS.map((quickFilter) => [
          quickFilter,
          EXPECTED[quickFilter].length,
        ])
      );
    });

    it('should count in the facets the instances of the tile, as the list keeps', async () => {
      // When
      const facets = await SaasManagerInstanceDomain.loadInServiceFacets(
        {
          searchTerm: QUICK_FILTER_CUSTOMER,
          quickFilter:
            criteriaByQuickFilter[
              SaasPlatformQuickFilter.StorageOver_80Percent
            ],
        },
        contractEndBucketsOf()
      );

      // Then
      expect(TestHelper.saasManagerInstance.facetCounts(facets)).toMatchObject({
        products: { [SaasProduct.Octi]: 2 },
        health: {
          [SaasPlatformHealth.Database]: 1,
          [SaasPlatformHealth.FileStorage]: 1,
        },
      });
    });
  });

  describe('loadInServiceInstances ordered as the board shows', () => {
    const SORT_CUSTOMER = 'Sort test customer';
    const usage = (percent: number, limit = 100) => ({
      percent,
      used: 1,
      limit,
    });
    // Each platform: its data, and its registrations from the least recently seen, each with the organization that
    // owns its service instance, null for none. The board shows the owner of the most recently seen one, the database
    // on PostgreSQL over Elasticsearch, and no percent of a storage without a positive limit nor an availability that
    // is not a number: the list orders it on the same values (parseSaasPlatformListedStorage and
    // parseSaasPlatformAvailability of saas-manager-instance.helper.ts).
    const registration = (owner: string | null, xtmOne = false) => ({
      owner,
      xtmOne,
    });
    const SORT_PLATFORMS = {
      twoRegistrations: {
        data: {
          sla_cmtd: 99.5,
          storage: {
            postgres_used_size: usage(30),
            es_used_size: usage(90),
            s3_used_size: usage(50),
          },
        },
        registrations: [
          registration('Zulu sort organization'),
          registration('Alpha sort organization'),
        ],
      },
      elasticsearch: {
        data: { sla_cmtd: 99.9, storage: { es_used_size: usage(70) } },
        registrations: [registration('Mike sort organization')],
      },
      xtmOne: {
        data: {
          storage: { postgres_used_size: usage(10), s3_used_size: usage(90) },
        },
        registrations: [registration('Kilo sort organization', true)],
      },
      noMeasure: { data: {}, registrations: [] },
      noOwner: {
        data: {
          sla_cmtd: 99.99,
          storage: { es_used_size: usage(95), s3_used_size: usage(20) },
        },
        registrations: [registration(null)],
      },
      // No measure the board shows: a PostgreSQL usage without limit, over an Elasticsearch one with a limit, a file
      // storage with a negative limit, and an availability sent as a string.
      newestWithoutOwner: {
        data: {
          sla_cmtd: '99.9',
          storage: {
            postgres_used_size: usage(40, 0),
            es_used_size: usage(60),
            s3_used_size: usage(60, -1),
          },
        },
        registrations: [
          registration('Bravo sort organization'),
          registration(null),
        ],
      },
    } satisfies Record<
      string,
      {
        data: Record<string, unknown>;
        registrations: ReturnType<typeof registration>[];
      }
    >;
    type SortKey = keyof typeof SORT_PLATFORMS;
    const idsByPlatform = new Map<string, string>();
    const organizationIds = new Map<string, OrganizationId>();
    const serviceInstanceIds: ServiceInstanceId[] = [];

    beforeAll(async () => {
      for (const [key, { data, registrations }] of Object.entries(
        SORT_PLATFORMS
      )) {
        const platformId = await TestHelper.saasManagerInstance.create({
          customer_name: SORT_CUSTOMER,
          data,
        });
        idsByPlatform.set(key, platformId);
        for (const [seen, { owner, xtmOne }] of registrations.entries()) {
          const serviceInstanceId =
            await TestHelper.saasManagerInstance.register({
              platformId,
              lastConnectivityCheck: new Date(Date.UTC(2026, seen, 1)),
              serviceDefinitionId: xtmOne
                ? SERVICES.DEFINITIONS.XTMONE_REGISTRATION.ID
                : undefined,
            });
          serviceInstanceIds.push(serviceInstanceId);
          if (owner) {
            if (!organizationIds.has(owner)) {
              const { id } = await TestHelper.organization.create({
                name: owner,
              });
              organizationIds.set(owner, id);
            }
            await TestHelper.subscription.create({
              organization_id: organizationIds.get(owner),
              service_instance_id: serviceInstanceId,
            });
          }
        }
      }
    });

    afterAll(async () => {
      for (const serviceInstanceId of serviceInstanceIds) {
        await TestHelper.subscription.delete({
          service_instance_id: serviceInstanceId,
        });
      }
      await TestHelper.saasManagerInstance.unregister(serviceInstanceIds);
      await TestHelper.saasManagerInstance.delete([...idsByPlatform.values()]);
      for (const id of organizationIds.values()) {
        await TestHelper.organization.delete({ id });
      }
    });

    const idsOfPage = async (
      orderBy: SaasPlatformOrdering,
      orderMode: OrderingMode,
      page: { first: number; after?: string } = { first: 50 },
      hubConnections?: SaasPlatformHubConnection[]
    ) => {
      const connection = await SaasManagerInstanceDomain.loadInServiceInstances(
        {
          ...page,
          orderBy,
          orderMode,
          searchTerm: SORT_CUSTOMER,
          hubConnections,
        }
      );
      return {
        ids: connection.edges.map(({ node }) => node.id),
        hasNextPage: connection.pageInfo.hasNextPage,
      };
    };

    // The platforms with a value in their order, then the ones without, by id.
    const expectedIdsOf = (withValue: SortKey[], withoutValue: SortKey[]) => [
      ...withValue.map((key) => idsByPlatform.get(key)),
      ...withoutValue.map((key) => idsByPlatform.get(key)).sort(),
    ];

    const ORDERS: [SaasPlatformOrdering, OrderingMode, SortKey[], SortKey[]][] =
      [
        [
          SaasPlatformOrdering.Organization,
          OrderingMode.Asc,
          ['twoRegistrations', 'xtmOne', 'elasticsearch'],
          ['noMeasure', 'noOwner', 'newestWithoutOwner'],
        ],
        [
          SaasPlatformOrdering.Organization,
          OrderingMode.Desc,
          ['elasticsearch', 'xtmOne', 'twoRegistrations'],
          ['noMeasure', 'noOwner', 'newestWithoutOwner'],
        ],
        [
          SaasPlatformOrdering.Database,
          OrderingMode.Asc,
          ['xtmOne', 'twoRegistrations', 'elasticsearch', 'noOwner'],
          ['noMeasure', 'newestWithoutOwner'],
        ],
        [
          SaasPlatformOrdering.Database,
          OrderingMode.Desc,
          ['noOwner', 'elasticsearch', 'twoRegistrations', 'xtmOne'],
          ['noMeasure', 'newestWithoutOwner'],
        ],
        [
          SaasPlatformOrdering.FileStorage,
          OrderingMode.Asc,
          ['noOwner', 'twoRegistrations', 'xtmOne'],
          ['elasticsearch', 'noMeasure', 'newestWithoutOwner'],
        ],
        [
          SaasPlatformOrdering.FileStorage,
          OrderingMode.Desc,
          ['xtmOne', 'twoRegistrations', 'noOwner'],
          ['elasticsearch', 'noMeasure', 'newestWithoutOwner'],
        ],
        [
          SaasPlatformOrdering.Availability,
          OrderingMode.Asc,
          ['twoRegistrations', 'elasticsearch', 'noOwner'],
          ['xtmOne', 'noMeasure', 'newestWithoutOwner'],
        ],
        [
          SaasPlatformOrdering.Availability,
          OrderingMode.Desc,
          ['noOwner', 'elasticsearch', 'twoRegistrations'],
          ['xtmOne', 'noMeasure', 'newestWithoutOwner'],
        ],
      ];

    it.each(ORDERS)(
      'should order the platforms by the %s shown, %s, the ones without it last',
      async (orderBy, orderMode, withValue, withoutValue) => {
        // When
        const { ids } = await idsOfPage(orderBy, orderMode);

        // Then
        expect(ids).toEqual(expectedIdsOf(withValue, withoutValue));
      }
    );

    it.each(ORDERS)(
      'should split the platforms ordered by the %s, %s, in pages that follow each other',
      async (orderBy, orderMode, withValue, withoutValue) => {
        // When
        const [firstPage, secondPage] = await Promise.all([
          idsOfPage(orderBy, orderMode, { first: 4 }),
          idsOfPage(orderBy, orderMode, { first: 4, after: btoa('4') }),
        ]);

        // Then
        expect({
          ids: [...firstPage.ids, ...secondPage.ids],
          hasNextPage: [firstPage.hasNextPage, secondPage.hasNextPage],
        }).toEqual({
          ids: expectedIdsOf(withValue, withoutValue),
          hasNextPage: [true, false],
        });
      }
    );

    // The XTM One platform has no metrics page: it is not connected, whatever organization it shows.
    it('should order the connected platforms by the organization shown', async () => {
      // When
      const { ids } = await idsOfPage(
        SaasPlatformOrdering.Organization,
        OrderingMode.Asc,
        { first: 50 },
        [SaasPlatformHubConnection.Connected]
      );

      // Then
      expect(ids).toEqual(
        expectedIdsOf(
          ['twoRegistrations', 'elasticsearch'],
          ['noOwner', 'newestWithoutOwner']
        )
      );
    });
  });

  describe('loadInServiceInstances searching the owner organization of the Hub', () => {
    const ORGANIZATION_NAME = 'Owner Search Organization';
    const ADMINISTRATOR_EMAIL = 'owner-search-admin@saas-owner.test';
    const MEMBER_EMAIL = 'owner-search-member@saas-owner.test';
    const OLDER_START_DATE = new Date('2026-01-01T00:00:00.000Z');
    const NEWER_START_DATE = new Date('2026-06-01T00:00:00.000Z');

    let organizationId: OrganizationId;
    const userIds: string[] = [];
    const userOrganizationIds: string[] = [];
    const serviceInstanceIds: ServiceInstanceId[] = [];
    const platformIds = {
      owned: '',
      inactive: '',
      nonSaas: '',
      disabled: '',
      formerOwner: '',
    };

    // A pushed platform, registered on a service instance the organizations subscribed to, in that order.
    const createRegisteredPlatform = async ({
      status = PlatformConfigurationStatus.Active,
      commercialModel = CommercialModel.Saas,
      creationStatus = ServiceInstanceCreationStatus.Ready,
      subscriptions,
    }: {
      status?: PlatformConfigurationStatus;
      commercialModel?: CommercialModel;
      creationStatus?: ServiceInstanceCreationStatus;
      subscriptions: { organizationId: OrganizationId; startDate: Date }[];
    }): Promise<string> => {
      const platformId = await TestHelper.saasManagerInstance.create({
        customer_name: 'Owner search customer',
        // Of a product and a size, for the facets to count the platforms the search finds.
        product: SaasProduct.Octi,
        data: { plan: 'XL' },
      });
      const serviceInstanceId = await TestHelper.saasManagerInstance.register({
        platformId,
        status,
        commercialModel,
        creationStatus,
      });
      serviceInstanceIds.push(serviceInstanceId);
      for (const subscription of subscriptions) {
        await TestHelper.subscription.create({
          organization_id: subscription.organizationId,
          service_instance_id: serviceInstanceId,
          start_date: subscription.startDate,
        });
      }
      return platformId;
    };

    beforeAll(async () => {
      ({ id: organizationId } = await TestHelper.organization.create({
        name: ORGANIZATION_NAME,
      }));
      const administrator = await TestHelper.user.insertInOrganization(
        organizationId,
        { email: ADMINISTRATOR_EMAIL }
      );
      const member = await TestHelper.user.insertInOrganization(
        organizationId,
        { email: MEMBER_EMAIL }
      );
      for (const { user, userOrganization } of [administrator, member]) {
        userIds.push(user.id);
        userOrganizationIds.push(userOrganization.id);
      }
      await TestHelper.user_OrganizationCapability.create({
        user_organization_id: administrator.userOrganization.id,
        name: OrganizationCapability.AdministrateOrganization,
      });
      // A capability of the organization, but not the one of its administrators.
      await TestHelper.user_OrganizationCapability.create({
        user_organization_id: member.userOrganization.id,
        name: OrganizationCapability.ManageAccess,
      });

      const ownedBy = [{ organizationId, startDate: OLDER_START_DATE }];
      platformIds.owned = await createRegisteredPlatform({
        subscriptions: ownedBy,
      });
      platformIds.inactive = await createRegisteredPlatform({
        status: PlatformConfigurationStatus.Inactive,
        subscriptions: ownedBy,
      });
      platformIds.nonSaas = await createRegisteredPlatform({
        commercialModel: CommercialModel.Other,
        subscriptions: ownedBy,
      });
      platformIds.disabled = await createRegisteredPlatform({
        creationStatus: ServiceInstanceCreationStatus.Disabled,
        subscriptions: ownedBy,
      });
      platformIds.formerOwner = await createRegisteredPlatform({
        subscriptions: [
          ...ownedBy,
          {
            organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
            startDate: NEWER_START_DATE,
          },
        ],
      });
    });

    afterAll(async () => {
      for (const serviceInstanceId of serviceInstanceIds) {
        await TestHelper.subscription.delete({
          service_instance_id: serviceInstanceId,
        });
      }
      await TestHelper.saasManagerInstance.unregister(serviceInstanceIds);
      await TestHelper.saasManagerInstance.delete(Object.values(platformIds));
      for (const userOrganizationId of userOrganizationIds) {
        await TestHelper.user_OrganizationCapability.delete({
          user_organization_id: userOrganizationId,
        });
        await TestHelper.user_Organization.delete({ id: userOrganizationId });
      }
      for (const userId of userIds) {
        await TestHelper.user.delete({ id: userId });
      }
      await TestHelper.organization.delete({ id: organizationId });
    });

    const searchIds = async (searchTerm: string) => {
      const connection = await SaasManagerInstanceDomain.loadInServiceInstances(
        {
          first: 50,
          orderBy: SaasPlatformOrdering.Plan,
          orderMode: OrderingMode.Asc,
          searchTerm,
        }
      );
      return {
        totalCount: connection.totalCount,
        ids: connection.edges.map(({ node }) => node.id),
      };
    };

    it.each([
      ['a part of its name, whatever the case', 'OWNER SEARCH ORGAN'],
      ['a part of the email of its administrator', 'search-admin@saas-owner'],
    ])(
      'should find the platform when the search matches its owner organization on %s',
      async (_, searchTerm) => {
        // When
        const result = await searchIds(searchTerm);

        // Then
        expect(result).toEqual({ totalCount: 1, ids: [platformIds.owned] });
      }
    );

    it('should count in the facets the platform the search finds on its owner organization', async () => {
      // When
      const facets = await SaasManagerInstanceDomain.loadInServiceFacets(
        { searchTerm: 'OWNER SEARCH ORGAN' },
        contractEndBucketsOf()
      );

      // Then
      expect(facets).toEqual({
        products: [{ value: SaasProduct.Octi, count: 1 }],
        plans: [{ value: SaasPlatformPlan.Xl, count: 1 }],
        contract_ends: [],
        hub_connections: [
          { value: SaasPlatformHubConnection.Connected, count: 1 },
        ],
        health: [],
      });
    });

    it('should not find the platform when the search matches the email of a member who does not administrate its owner organization', async () => {
      // When
      const result = await searchIds('search-member@saas-owner');

      // Then
      expect(result).toEqual({ totalCount: 0, ids: [] });
    });

    it.each([
      ['an inactive registration', 'inactive'],
      ['a non-SaaS registration', 'nonSaas'],
      ['a disabled service instance', 'disabled'],
      [
        'a service instance another organization subscribed to since',
        'formerOwner',
      ],
    ] as const)(
      'should not find the platform when the organization owns it through %s',
      async (_, platform) => {
        // When
        const { ids } = await searchIds(ORGANIZATION_NAME);

        // Then
        expect(ids).not.toContain(platformIds[platform]);
      }
    );
  });
});
