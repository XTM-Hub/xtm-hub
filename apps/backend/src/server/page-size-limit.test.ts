import { makeExecutableSchema } from '@graphql-tools/schema';
import { graphql, Kind, type ValueNode } from 'graphql';
import { describe, expect, it, vi } from 'vitest';
import {
  argumentDefault,
  limitPageSizes,
  MAX_PAGE_SIZE,
} from './page-size-limit';

describe('limitPageSizes', () => {
  const list = vi.fn((_: unknown, args: Record<string, unknown>) => args);
  const schema = limitPageSizes(
    makeExecutableSchema({
      typeDefs: `
        scalar Json
        type Query {
          items(first: Int!, last: Int, limit: Int, offset: Int, name: String): Json
          untouched(count: Int): Json
          maybe(first: Int): Json
          defaulted(first: Int = 50): Json
          oversizedDefault(limit: Int = 9999): Json
          both(first: Int, last: Int): Json
        }`,
      resolvers: {
        Query: {
          items: list,
          untouched: list,
          maybe: list,
          defaulted: list,
          oversizedDefault: list,
          both: list,
        },
      },
    })
  );
  const run = async (query: string, variableValues?: Record<string, unknown>) =>
    (await graphql({ schema, source: query, variableValues })).data;

  it.each([
    [
      'a literal above the cap',
      '{ items(first: 1000000) }',
      { first: MAX_PAGE_SIZE },
    ],
    [
      'a variable above the cap',
      'query ($n: Int!) { items(first: $n) }',
      { first: MAX_PAGE_SIZE },
      { n: 1_000_000 },
    ],
    [
      'each page size argument',
      '{ items(first: 9999, last: 9999, limit: 9999) }',
      { first: MAX_PAGE_SIZE, last: MAX_PAGE_SIZE, limit: MAX_PAGE_SIZE },
    ],
    ['a negative literal', '{ items(first: -5) }', { first: 0 }],
    [
      'a negative variable',
      'query ($n: Int!) { items(first: 1, limit: $n) }',
      { first: 1, limit: 0 },
      { n: -1_000 },
    ],
  ])(
    'should clamp %s into the largest page or none',
    async (_description, query, expected, variables) => {
      // Given
      list.mockClear();

      // When
      await run(query, variables);

      // Then
      expect(list.mock.calls[0][1]).toMatchObject(expected);
    }
  );

  it('should leave a page that fits and the other arguments as they are', async () => {
    // Given
    list.mockClear();

    // When
    await run('{ items(first: 20, offset: 900, name: "a") }');

    // Then
    expect(list.mock.calls[0][1]).toEqual({
      first: 20,
      offset: 900,
      name: 'a',
    });
  });

  it.each([
    [
      'a null literal with no default',
      '{ maybe(first: null) }',
      { first: MAX_PAGE_SIZE },
    ],
    [
      'a page size left out with no default',
      '{ maybe }',
      { first: MAX_PAGE_SIZE },
    ],
    [
      'a null variable with no default',
      'query ($n: Int) { maybe(first: $n) }',
      { first: MAX_PAGE_SIZE },
      { n: null },
    ],
    [
      'a null literal with a default',
      '{ defaulted(first: null) }',
      { first: 50 },
    ],
    ['a page size left out with a default', '{ defaulted }', { first: 50 }],
    [
      'a null variable with a default',
      'query ($n: Int) { defaulted(first: $n) }',
      { first: 50 },
      { n: null },
    ],
    [
      'a null literal with a default above the cap',
      '{ oversizedDefault(limit: null) }',
      { limit: MAX_PAGE_SIZE },
    ],
    [
      'no page size on a field with first and last, on first only',
      '{ both(last: null) }',
      { first: MAX_PAGE_SIZE, last: null },
    ],
  ])(
    'should bound %s, so that no query runs without a LIMIT',
    async (
      _description,
      query,
      expected,
      variables?: Record<string, unknown>
    ) => {
      // Given
      list.mockClear();

      // When
      await run(query, variables);

      // Then
      expect(list.mock.calls[0][1]).toEqual(expected);
    }
  );

  it('should not add a page size next to the one the caller set', async () => {
    // Given
    list.mockClear();

    // When
    await run('{ both(last: 10) }');

    // Then
    expect(list.mock.calls[0][1]).toEqual({ last: 10 });
  });

  it('should not touch a field with no page size argument', async () => {
    // Given
    list.mockClear();

    // When
    await run('{ untouched(count: 100000) }');

    // Then
    expect(list.mock.calls[0][1]).toEqual({ count: 100_000 });
  });
});

describe('argumentDefault', () => {
  const intLiteral = (value: string): ValueNode => ({
    kind: Kind.INT,
    value,
  });

  it.each([
    [
      'a literal, as a schema built from SDL keeps it',
      { default: { literal: intLiteral('50') } },
      50,
    ],
    [
      'a runtime value, as a schema built in code keeps it',
      { default: { value: 25 } },
      25,
    ],
    ['no default at all', {}, undefined],
    [
      'a default holding a null literal',
      { default: { literal: { kind: Kind.NULL } } },
      null,
    ],
  ])('should read %s', (_name, argument, expected) => {
    // Given an argument with that default
    // When its default is read
    // Then it is the value the schema gives the argument
    expect(argumentDefault(argument)).toBe(expected);
  });

  it('should read an SDL default through the schema, as limitPageSizes does', () => {
    // Given a schema built from SDL with a default page size
    const schema = makeExecutableSchema({
      typeDefs: 'type Query { items(first: Int = 50): Int }',
    });
    const argument = schema.getQueryType()?.getFields().items.args[0];

    // When the default is read
    // Then it is the SDL literal
    expect(argument && argumentDefault(argument)).toBe(50);
  });
});
