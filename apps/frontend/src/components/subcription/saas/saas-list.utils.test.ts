import { PlatformMetadataMapping } from '@/components/registration/PlatformIdentifierMapping';
import {
  CUSTOM_CONTRACT_END,
  fromContractEndOptions,
  fromFilterSelection,
  getContractDaysLeft,
  getDatabaseUsagePercent,
  getHealthIssueRatio,
  getSaasPlatformServicePath,
  getSaasProductName,
  getSaasProductPlatformMetadata,
  hasSaasListFilters,
  isContractEndRangeInvalid,
  NO_SAAS_LIST_FILTERS,
  SAAS_PLATFORM_PLANS,
  SAAS_PLATFORM_QUICK_FILTERS,
  toApiDate,
  toContractEndOptions,
  toContractEndRangeVariable,
  toFilterSelection,
  toSaasListFacetCounts,
  toSaasListFilterVariables,
  toSaasListQuickFilterCounts,
} from '@/components/subcription/saas/saas-list.utils';
import {
  PlatformIdentifier,
  SaasPlatformContractEnd,
  SaasPlatformHealth,
  SaasPlatformHealthIssue,
  SaasPlatformHubConnection,
  SaasPlatformPlan,
  SaasPlatformQuickFilter,
  SaasProduct,
  ServiceDefinitionIdentifier,
} from '@graphql/generated';

describe('SAAS_PLATFORM_QUICK_FILTERS', () => {
  it('should list every quick filter once, in the order of the board', () => {
    // Given / When
    const values = SAAS_PLATFORM_QUICK_FILTERS.map(({ value }) => value);

    // Then
    expect(values).toEqual([
      SaasPlatformQuickFilter.NeedsAttention,
      SaasPlatformQuickFilter.RenewalsUnder_90Days,
      SaasPlatformQuickFilter.StorageOver_80Percent,
      SaasPlatformQuickFilter.SlaBelowTarget,
      SaasPlatformQuickFilter.NotConnectedToHub,
    ]);
    expect(new Set(values).size).toBe(
      Object.values(SaasPlatformQuickFilter).length
    );
  });

  it('should show the count in the error colour for needs attention and the SLA only', () => {
    // Given / When
    const urgent = SAAS_PLATFORM_QUICK_FILTERS.filter(
      ({ isUrgent }) => isUrgent
    ).map(({ value }) => value);

    // Then
    expect(urgent).toEqual([
      SaasPlatformQuickFilter.NeedsAttention,
      SaasPlatformQuickFilter.SlaBelowTarget,
    ]);
  });
});

describe('toSaasListQuickFilterCounts', () => {
  it('should count 0 for a tile with no bucket', () => {
    // Given buckets for two tiles
    const buckets = [
      { value: SaasPlatformQuickFilter.NeedsAttention, count: 7 },
      { value: SaasPlatformQuickFilter.SlaBelowTarget, count: 2 },
    ];

    // When
    const counts = toSaasListQuickFilterCounts(buckets);

    // Then
    expect(counts).toEqual({
      [SaasPlatformQuickFilter.NeedsAttention]: 7,
      [SaasPlatformQuickFilter.RenewalsUnder_90Days]: 0,
      [SaasPlatformQuickFilter.StorageOver_80Percent]: 0,
      [SaasPlatformQuickFilter.SlaBelowTarget]: 2,
      [SaasPlatformQuickFilter.NotConnectedToHub]: 0,
    });
  });
});

describe('getSaasPlatformServicePath', () => {
  it('should return the service page path of the platform service instance, opened from the CSM board', () => {
    // Given a saas platform registered on a service instance
    const platform = {
      identifier: ServiceDefinitionIdentifier.OpenctiRegistration,
      service_instance_id:
        'U2VydmljZUluc3RhbmNlOjY5NzAwZWFlLTM2YWYtNDJmZi1hMThiLTljMzBkNGMzODU5Mg==',
    };

    // When its service page path is built
    const path = getSaasPlatformServicePath(platform);

    // Then it points to the service instance page of its product, which leads back to the CSM board
    expect(path).toBe(
      '/app/service/opencti_registration/U2VydmljZUluc3RhbmNlOjY5NzAwZWFlLTM2YWYtNDJmZi1hMThiLTljMzBkNGMzODU5Mg==?from=csm-board'
    );
  });
});

describe('getContractDaysLeft', () => {
  const NOW = '2026-10-28T12:00:00.000Z';

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(NOW) });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each`
    description           | endDate                       | daysLeft
    ${'ends in 90 days'}  | ${'2027-01-26T12:00:00.000Z'} | ${90}
    ${'ends in 89 days'}  | ${'2027-01-25T12:00:00.000Z'} | ${89}
    ${'ends later today'} | ${'2026-10-28T13:00:00.000Z'} | ${1}
  `(
    'should return $daysLeft days left for a contract that $description',
    ({ endDate, daysLeft }) => {
      // Given a contract end date
      // When the days left are counted
      const days = getContractDaysLeft(endDate);

      // Then every started day counts
      expect(days).toBe(daysLeft);
    }
  );
});

describe('getSaasProductName', () => {
  it.each`
    product             | name
    ${SaasProduct.Octi} | ${'OpenCTI'}
    ${SaasProduct.Oaev} | ${'OpenAEV'}
    ${SaasProduct.One}  | ${'XTM One'}
  `('should return $name for the $product product', ({ product, name }) => {
    // Given a product of the SaaS Manager
    // When its name is resolved
    const productName = getSaasProductName(product);

    // Then the full name of the product is returned
    expect(productName).toBe(name);
  });
});

describe('getSaasProductPlatformMetadata', () => {
  it.each`
    product             | platform
    ${SaasProduct.Oaev} | ${PlatformIdentifier.Openaev}
    ${SaasProduct.Octi} | ${PlatformIdentifier.Opencti}
    ${SaasProduct.One}  | ${PlatformIdentifier.Opencti}
  `(
    'should return the $platform platform for the logo of the $product product',
    ({ product, platform }) => {
      // Given a product of the SaaS Manager
      // When the platform of its logo is resolved
      const platformMetadata = getSaasProductPlatformMetadata(product);

      // Then OpenAEV is returned for OpenAEV, OpenCTI for any other product
      expect(platformMetadata).toBe(
        PlatformMetadataMapping[platform as PlatformIdentifier]
      );
    }
  );
});

describe('getDatabaseUsagePercent', () => {
  it.each`
    case                                            | storage                                                                   | percent
    ${'the PostgreSQL usage when it is sent'}       | ${{ es_used_size: { percent: 85 }, postgres_used_size: { percent: 12 } }} | ${12}
    ${'the Elasticsearch usage without PostgreSQL'} | ${{ es_used_size: { percent: 85 }, postgres_used_size: null }}            | ${85}
    ${'nothing without any database usage'}         | ${null}                                                                   | ${undefined}
  `('should return $case', ({ storage, percent }) => {
    // Given the storage the SaaS Manager measured for a platform
    // When the usage of its database is read
    const usagePercent = getDatabaseUsagePercent(storage);

    // Then it comes from the database the platform runs on
    expect(usagePercent).toBe(percent);
  });
});

describe('getHealthIssueRatio', () => {
  const platform = {
    sla_cmtd: 0.9971,
    storage: {
      es_used_size: { percent: 85 },
      s3_used_size: { percent: 93 },
    },
  };

  it.each`
    issue                                   | ratio
    ${SaasPlatformHealthIssue.Availability} | ${0.9971}
    ${SaasPlatformHealthIssue.Database}     | ${0.85}
    ${SaasPlatformHealthIssue.FileStorage}  | ${0.93}
  `('should return $ratio for the $issue issue', ({ issue, ratio }) => {
    // Given a platform the SaaS Manager measured
    // When the measure behind one of its issues is read
    const issueRatio = getHealthIssueRatio(platform, issue);

    // Then it is a ratio, whatever unit the measure is sent in
    expect(issueRatio).toBe(ratio);
  });

  it('should return null for the issue of a storage without usage', () => {
    // Given a platform without any storage measure
    // When the measure behind its database issue is read
    const issueRatio = getHealthIssueRatio(
      { sla_cmtd: null, storage: null },
      SaasPlatformHealthIssue.Database
    );

    // Then there is none
    expect(issueRatio).toBeNull();
  });
});

describe('toSaasListFilterVariables', () => {
  it('should send no filter as null, to keep a single query key', () => {
    // Given / When
    const variables = toSaasListFilterVariables(NO_SAAS_LIST_FILTERS);

    // Then
    expect(variables).toEqual({
      products: null,
      plans: null,
      contractEnds: null,
      contractEndRange: null,
      hubConnections: null,
      health: null,
    });
  });

  it('should send the checked values of each filter', () => {
    // Given
    const filters = {
      products: [SaasProduct.Oaev],
      plans: [SaasPlatformPlan.L, SaasPlatformPlan.Xl],
      contractEnds: [SaasPlatformContractEnd.Ended],
      contractEndRange: { from: new Date(2027, 2, 15), to: null },
      hubConnections: [SaasPlatformHubConnection.Connected],
      health: [SaasPlatformHealth.Database],
    };

    // When
    const variables = toSaasListFilterVariables(filters);

    // Then
    expect(variables).toEqual({
      ...filters,
      contractEndRange: { from: '2027-03-15', to: null },
    });
  });
});

describe('hasSaasListFilters', () => {
  it.each`
    checked                      | filters                                                                               | expected
    ${'nothing'}                 | ${NO_SAAS_LIST_FILTERS}                                                               | ${false}
    ${'a product'}               | ${{ ...NO_SAAS_LIST_FILTERS, products: [SaasProduct.Octi] }}                          | ${true}
    ${'a plan'}                  | ${{ ...NO_SAAS_LIST_FILTERS, plans: [SaasPlatformPlan.S] }}                           | ${true}
    ${'a contract end'}          | ${{ ...NO_SAAS_LIST_FILTERS, contractEnds: [SaasPlatformContractEnd.Ended] }}         | ${true}
    ${'a hub connection'}        | ${{ ...NO_SAAS_LIST_FILTERS, hubConnections: [SaasPlatformHubConnection.Connected] }} | ${true}
    ${'a health'}                | ${{ ...NO_SAAS_LIST_FILTERS, health: [SaasPlatformHealth.Healthy] }}                  | ${true}
    ${'the custom contract end'} | ${{ ...NO_SAAS_LIST_FILTERS, contractEndRange: { from: null, to: null } }}            | ${true}
  `(
    'should return $expected when $checked is checked',
    ({ filters, expected }) => {
      // Given / When / Then
      expect(hasSaasListFilters(filters)).toBe(expected);
    }
  );
});

describe('fromFilterSelection', () => {
  it('should return the checked values in the order of the options, whatever the order they were checked in', () => {
    // Given the XL plan, then the S plan checked
    const selection = toFilterSelection([
      SaasPlatformPlan.Xl,
      SaasPlatformPlan.S,
    ]);

    // When
    const plans = fromFilterSelection(selection, SAAS_PLATFORM_PLANS);

    // Then
    expect(plans).toEqual([SaasPlatformPlan.S, SaasPlatformPlan.Xl]);
  });

  it('should ignore a checked value that is not an option', () => {
    // Given
    const selection = toFilterSelection(['XXL', SaasPlatformPlan.M]);

    // When
    const plans = fromFilterSelection(selection, SAAS_PLATFORM_PLANS);

    // Then
    expect(plans).toEqual([SaasPlatformPlan.M]);
  });
});

describe('toSaasListFacetCounts', () => {
  it('should key the count of each value by the value, in each filter', () => {
    // Given facets sorted by count
    const facets = {
      products: [{ value: SaasProduct.Octi, count: 3 }],
      plans: [
        { value: SaasPlatformPlan.Xl, count: 5 },
        { value: SaasPlatformPlan.S, count: 2 },
      ],
      contract_ends: [{ value: SaasPlatformContractEnd.Ended, count: 1 }],
      hub_connections: [
        { value: SaasPlatformHubConnection.NotConnected, count: 4 },
      ],
      health: [{ value: SaasPlatformHealth.Healthy, count: 6 }],
    };

    // When
    const counts = toSaasListFacetCounts(facets);

    // Then
    expect(counts).toEqual({
      products: { [SaasProduct.Octi]: 3 },
      plans: { [SaasPlatformPlan.Xl]: 5, [SaasPlatformPlan.S]: 2 },
      contractEnds: { [SaasPlatformContractEnd.Ended]: 1 },
      hubConnections: { [SaasPlatformHubConnection.NotConnected]: 4 },
      health: { [SaasPlatformHealth.Healthy]: 6 },
    });
  });
});

describe('toApiDate', () => {
  it.each`
    date                                  | expected
    ${new Date(2027, 0, 5)}               | ${'2027-01-05'}
    ${new Date(2027, 11, 31, 23, 59, 59)} | ${'2027-12-31'}
  `('should send $date as the day $expected', ({ date, expected }) => {
    // Given / When / Then
    expect(toApiDate(date)).toBe(expected);
  });
});

describe('isContractEndRangeInvalid', () => {
  it.each`
    case                       | from                     | to                       | expected
    ${'no bound'}              | ${null}                  | ${null}                  | ${false}
    ${'a start only'}          | ${new Date(2027, 5, 30)} | ${null}                  | ${false}
    ${'an end only'}           | ${null}                  | ${new Date(2027, 2, 15)} | ${false}
    ${'a single day'}          | ${new Date(2027, 2, 15)} | ${new Date(2027, 2, 15)} | ${false}
    ${'a start after its end'} | ${new Date(2027, 5, 30)} | ${new Date(2027, 2, 15)} | ${true}
  `(
    'should return $expected for a range with $case',
    ({ from, to, expected }) => {
      // Given / When / Then
      expect(isContractEndRangeInvalid({ from, to })).toBe(expected);
    }
  );
});

describe('toContractEndRangeVariable', () => {
  it.each`
    case                                   | range
    ${'the custom contract end unchecked'} | ${null}
    ${'no bound'}                          | ${{ from: null, to: null }}
    ${'a start after its end'}             | ${{ from: new Date(2027, 5, 30), to: new Date(2027, 2, 15) }}
  `('should send no range for $case', ({ range }) => {
    // Given / When / Then
    expect(toContractEndRangeVariable(range)).toBeNull();
  });

  it('should send each bound as a day', () => {
    // Given
    const range = { from: new Date(2027, 2, 15), to: new Date(2027, 5, 30) };

    // When / Then
    expect(toContractEndRangeVariable(range)).toEqual({
      from: '2027-03-15',
      to: '2027-06-30',
    });
  });
});

describe('contract end options', () => {
  const RANGE = { from: new Date(2027, 2, 15), to: null };

  it('should check the custom contract end while it has a range', () => {
    // Given / When
    const options = toContractEndOptions({
      contractEnds: [SaasPlatformContractEnd.Ended],
      contractEndRange: RANGE,
    });

    // Then
    expect(options).toEqual([
      SaasPlatformContractEnd.Ended,
      CUSTOM_CONTRACT_END,
    ]);
  });

  it('should start an empty range when the custom contract end is checked', () => {
    // Given / When
    const filters = fromContractEndOptions(
      [SaasPlatformContractEnd.Ended, CUSTOM_CONTRACT_END],
      null
    );

    // Then
    expect(filters).toEqual({
      contractEnds: [SaasPlatformContractEnd.Ended],
      contractEndRange: { from: null, to: null },
    });
  });

  it('should keep the range while the custom contract end stays checked', () => {
    // Given / When
    const filters = fromContractEndOptions([CUSTOM_CONTRACT_END], RANGE);

    // Then
    expect(filters.contractEndRange).toBe(RANGE);
  });

  it('should drop the range when the custom contract end is unchecked', () => {
    // Given / When
    const filters = fromContractEndOptions(
      [SaasPlatformContractEnd.Ended],
      RANGE
    );

    // Then
    expect(filters.contractEndRange).toBeNull();
  });
});
