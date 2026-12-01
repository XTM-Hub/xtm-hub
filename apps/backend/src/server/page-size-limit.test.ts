import { makeExecutableSchema } from '@graphql-tools/schema';
// The CommonJS build, like the schema @graphql-tools builds
import { graphql } from 'graphql/index.js';
import { describe, expect, it, vi } from 'vitest';
import { limitPageSizes, MAX_PAGE_SIZE } from './page-size-limit';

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
        }`,
      resolvers: {
        Query: { items: list, untouched: list, maybe: list },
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

  it('should leave a page that fits, the other arguments and a null page size as they are', async () => {
    // Given
    list.mockClear();

    // When
    await run(
      '{ items(first: 20, offset: 900, name: "a") maybe(first: null) }'
    );

    // Then
    expect(list.mock.calls[0][1]).toEqual({
      first: 20,
      offset: 900,
      name: 'a',
    });
    expect(list.mock.calls[1][1]).toEqual({ first: null });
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
