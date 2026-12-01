import { describe, expect, it } from 'vitest';
import {
  SaasPlatformContractEnd,
  SaasProduct,
} from '../../__generated__/resolvers-types';
import { BadRequestErrorCode } from '../../utils/error/error.code';
import {
  toSaasPlatformCustomEndDateRange,
  toSaasPlatformEndDateRange,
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
