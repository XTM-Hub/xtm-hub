import { describe, expect, it } from 'vitest';
import {
  SaasPlatformContractEnd,
  SaasPlatformHealth,
  SaasPlatformHealthIssue,
  SaasPlatformHubConnection,
  SaasPlatformQuickFilter,
  SaasProduct,
} from '../../__generated__/resolvers-types';
import { BadRequestErrorCode } from '../../utils/error/error.code';
import {
  readSaasManagerInstanceListedValues,
  toSaasPlatformCustomEndDateRange,
  toSaasPlatformEndDateRange,
  toSaasPlatformQuickFilterCriteria,
  toSaasProduct,
} from './saas-manager-instance.helper';

describe('toSaasProduct', () => {
  it.each`
    case                | product   | expected
    ${'a product code'} | ${'OCTI'} | ${SaasProduct.Octi}
    ${'a lower case'}   | ${'oaev'} | ${SaasProduct.Oaev}
    ${'a mixed case'}   | ${'One'}  | ${SaasProduct.One}
  `('should return the product for $case', ({ product, expected }) => {
    expect(toSaasProduct(product)).toBe(expected);
  });

  it.each`
    case                    | product
    ${'an unknown product'} | ${'OTHER'}
    ${'no product'}         | ${null}
  `('should return null for $case', ({ product }) => {
    expect(toSaasProduct(product)).toBeNull();
  });
});

describe('toSaasPlatformEndDateRange', () => {
  it.each([
    [
      'ended, up to now included',
      SaasPlatformContractEnd.Ended,
      '2027-01-11T00:30:00.000Z',
      { to: { at: '2027-01-11T00:30:00.000Z', included: true } },
    ],
    [
      'under 30 days, after now, up to 29 days after it included',
      SaasPlatformContractEnd.Under_30Days,
      '2026-10-28T00:00:00.000Z',
      {
        from: { at: '2026-10-28T00:00:00.000Z', included: false },
        to: { at: '2026-11-26T00:00:00.000Z', included: true },
      },
    ],
    [
      'under 30 days, to the millisecond of now',
      SaasPlatformContractEnd.Under_30Days,
      '2026-10-28T23:59:59.999Z',
      {
        from: { at: '2026-10-28T23:59:59.999Z', included: false },
        to: { at: '2026-11-26T23:59:59.999Z', included: true },
      },
    ],
    [
      'under 60 days',
      SaasPlatformContractEnd.Under_60Days,
      '2026-10-28T12:00:00.000Z',
      {
        from: { at: '2026-10-28T12:00:00.000Z', included: false },
        to: { at: '2026-12-26T12:00:00.000Z', included: true },
      },
    ],
    [
      'under 90 days, the contracts ending soon, over the end of the year',
      SaasPlatformContractEnd.Under_90Days,
      '2026-12-15T12:00:00.000Z',
      {
        from: { at: '2026-12-15T12:00:00.000Z', included: false },
        to: { at: '2027-03-14T12:00:00.000Z', included: true },
      },
    ],
  ])(
    'should return the end dates of a contract %s',
    (_, contractEnd, now, expected) => {
      // When
      const range = toSaasPlatformEndDateRange(contractEnd, new Date(now));

      // Then
      expect(range).toEqual(expected);
    }
  );
});

describe('toSaasPlatformCustomEndDateRange', () => {
  it.each([
    [
      'both days, whole',
      { from: '2026-11-01', to: '2026-11-30' },
      {
        from: { at: '2026-11-01T00:00:00.000Z', included: true },
        to: { at: '2026-12-01T00:00:00.000Z', included: false },
      },
    ],
    [
      'a single day',
      { from: '2026-11-01', to: '2026-11-01' },
      {
        from: { at: '2026-11-01T00:00:00.000Z', included: true },
        to: { at: '2026-11-02T00:00:00.000Z', included: false },
      },
    ],
    [
      'from alone',
      { from: '2026-11-01', to: null },
      { from: { at: '2026-11-01T00:00:00.000Z', included: true } },
    ],
    [
      'to alone, over the end of the year',
      { to: '2026-12-31' },
      { to: { at: '2027-01-01T00:00:00.000Z', included: false } },
    ],
    [
      'the UTC days of dates with their offsets',
      { from: '2026-11-01T01:00:00+02:00', to: '2026-11-30T23:00:00-02:00' },
      {
        from: { at: '2026-10-31T00:00:00.000Z', included: true },
        to: { at: '2026-12-02T00:00:00.000Z', included: false },
      },
    ],
  ])('should return the end dates of %s', (_, range, expected) => {
    // When
    const endDates = toSaasPlatformCustomEndDateRange(range);

    // Then
    expect(endDates).toEqual(expected);
  });

  it.each([
    ['from after to', { from: '2026-12-01', to: '2026-11-30' }],
    ['no bound', { from: null, to: null }],
    ['a bound that is not a date', { from: 'next week' }],
    ['a day that does not exist', { to: '2026-02-30' }],
    ['a date without its offset', { from: '2026-11-01T10:00:00' }],
    ['a timestamp', { to: 1793491200000 }],
  ])('should refuse a range with %s', (_, range) => {
    // When
    const read = () => toSaasPlatformCustomEndDateRange(range);

    // Then
    expect(read).toThrow(
      BadRequestErrorCode.InvalidSaasPlatformContractEndRange
    );
  });
});

describe('readSaasManagerInstanceListedValues', () => {
  const usage = (percent: unknown, limit: unknown = 100) => ({
    percent,
    used: 1,
    limit,
  });
  const MEASURED = { sla_cmtd: 99.99 };

  it.each`
    case                                                                      | data                                                                                       | health_issues
    ${'no issue when every measure is within its limit'}                      | ${{ sla_cmtd: 99.99, storage: { es_used_size: usage(80), s3_used_size: usage(12) } }}      | ${[]}
    ${'no issue for an availability shown at the target'}                     | ${{ sla_cmtd: 99.975 }}                                                                    | ${[]}
    ${'the availability just under the target'}                               | ${{ sla_cmtd: 99.974 }}                                                                    | ${[SaasPlatformHealthIssue.Availability]}
    ${'no issue for a database at 80 %'}                                      | ${{ storage: { postgres_used_size: usage(80) } }}                                          | ${[]}
    ${'the database just over 80 %'}                                          | ${{ storage: { postgres_used_size: usage(80.01) } }}                                       | ${[SaasPlatformHealthIssue.Database]}
    ${'the database on PostgreSQL, not on Elasticsearch'}                     | ${{ ...MEASURED, storage: { postgres_used_size: usage(10), es_used_size: usage(95) } }}    | ${[]}
    ${'the database on Elasticsearch without PostgreSQL'}                     | ${{ ...MEASURED, storage: { es_used_size: usage(95) } }}                                   | ${[SaasPlatformHealthIssue.Database]}
    ${'the file storage over 80 %'}                                           | ${{ ...MEASURED, storage: { s3_used_size: usage(93) } }}                                   | ${[SaasPlatformHealthIssue.FileStorage]}
    ${'the storage of a platform without availability'}                       | ${{ storage: { es_used_size: usage(95) } }}                                                | ${[SaasPlatformHealthIssue.Database]}
    ${'no issue for an availability and a storage that is no object'}         | ${{ ...MEASURED, storage: ['es_used_size'] }}                                              | ${[]}
    ${'every issue, the missed SLA first'}                                    | ${{ sla_cmtd: 95, storage: { es_used_size: usage(90), s3_used_size: usage(93) } }}         | ${[SaasPlatformHealthIssue.Availability, SaasPlatformHealthIssue.Database, SaasPlatformHealthIssue.FileStorage]}
    ${'no health without any measure'}                                        | ${{}}                                                                                      | ${null}
    ${'no health from an availability that is not a number'}                  | ${{ sla_cmtd: '99.9' }}                                                                    | ${null}
    ${'no health from a storage without a positive limit'}                    | ${{ storage: { s3_used_size: usage(93, -1) } }}                                            | ${null}
    ${'the database on Elasticsearch when the PostgreSQL usage is no object'} | ${{ ...MEASURED, storage: { postgres_used_size: 'n/a', es_used_size: usage(95) } }}        | ${[SaasPlatformHealthIssue.Database]}
    ${'no database issue from a PostgreSQL usage without a positive limit'}   | ${{ ...MEASURED, storage: { postgres_used_size: usage(95, 0), es_used_size: usage(95) } }} | ${[]}
    ${'no health from a limit that is not a number'}                          | ${{ storage: { s3_used_size: usage(93, '100') } }}                                         | ${null}
    ${'no health from a percent that is not a number'}                        | ${{ storage: { es_used_size: usage('95'), s3_used_size: usage('93') } }}                   | ${null}
  `('should rate $case', ({ data, health_issues }) => {
    // When
    const values = readSaasManagerInstanceListedValues(data);

    // Then
    expect(values.health_issues).toEqual(health_issues);
  });

  it.each`
    case                                                    | end_date                       | end_at
    ${'a day at its midnight UTC'}                          | ${'2027-01-11'}                | ${'2027-01-11T00:00:00.000Z'}
    ${'a date at its own offset'}                           | ${'2027-01-10T19:30:00-05:00'} | ${'2027-01-11T00:30:00.000Z'}
    ${'a date with more digits than the milliseconds, cut'} | ${'2027-01-11T00:30:00.0009Z'} | ${'2027-01-11T00:30:00.000Z'}
    ${'no end date without one'}                            | ${undefined}                   | ${null}
    ${'no end date from an empty one'}                      | ${''}                          | ${null}
    ${'no end date from one that is not a string'}          | ${20270111}                    | ${null}
    ${'no end date from one that is not a date'}            | ${'soon'}                      | ${null}
  `('should read as its end instant $case', ({ end_date, end_at }) => {
    // When
    const values = readSaasManagerInstanceListedValues({ end_date });

    // Then
    expect(values.end_at?.toISOString() ?? null).toBe(end_at);
  });

  it('should read no value from data that is not an object', () => {
    // When
    const values = readSaasManagerInstanceListedValues('instance');

    // Then
    expect(values).toEqual({
      end_at: null,
      health_issues: null,
    });
  });
});

describe('toSaasPlatformQuickFilterCriteria', () => {
  const NOW = new Date('2026-10-28T12:00:00.000Z');
  const RENEWAL_RANGES = [
    toSaasPlatformEndDateRange(SaasPlatformContractEnd.Under_90Days, NOW),
    toSaasPlatformEndDateRange(SaasPlatformContractEnd.Ended, NOW),
  ];

  it.each([
    [
      SaasPlatformQuickFilter.NeedsAttention,
      {
        health: [
          SaasPlatformHealth.Availability,
          SaasPlatformHealth.Database,
          SaasPlatformHealth.FileStorage,
        ],
        endDateRanges: RENEWAL_RANGES,
        hubConnections: [],
      },
    ],
    [
      SaasPlatformQuickFilter.RenewalsUnder_90Days,
      { health: [], endDateRanges: RENEWAL_RANGES, hubConnections: [] },
    ],
    [
      SaasPlatformQuickFilter.StorageOver_80Percent,
      {
        health: [SaasPlatformHealth.Database, SaasPlatformHealth.FileStorage],
        endDateRanges: [],
        hubConnections: [],
      },
    ],
    [
      SaasPlatformQuickFilter.SlaBelowTarget,
      {
        health: [SaasPlatformHealth.Availability],
        endDateRanges: [],
        hubConnections: [],
      },
    ],
    [
      SaasPlatformQuickFilter.NotConnectedToHub,
      {
        health: [],
        endDateRanges: [],
        hubConnections: [SaasPlatformHubConnection.NotConnected],
      },
    ],
  ])('should keep for %s what the tile says', (quickFilter, expected) => {
    // When
    const criteria = toSaasPlatformQuickFilterCriteria(quickFilter, NOW);

    // Then
    expect(criteria).toEqual(expected);
  });
});
