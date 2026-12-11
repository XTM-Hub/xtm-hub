// The CommonJS build, like the graphql-sse validate that withQueryLimitRules wraps
import {
  buildSchema,
  Kind,
  parse,
  specifiedRules,
  validate,
} from 'graphql/index.js';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  createQueryLimitsRule,
  MAX_QUERY_COST,
  PAGE_SIZE_LITERAL_RULE,
  QUERY_LIMIT_RULES,
  SUBSCRIPTION_ONLY_RULE,
  UNPAGINATED_PUBLIC_LIST_COST,
  withQueryLimitRules,
  withSubscriptionOnlyRule,
} from './graphql-query-limits';
import { MAX_PAGE_SIZE } from './page-size-limit';

const schema = buildSchema(`
  type Node {
    id: ID!
    child: Node
  }
  type Query {
    node: Node
  }
`);

const LIMITS = { maxDepth: 3, maxAliases: 2 };

const validateWithLimits = (query: string) =>
  validate(schema, parse(query), [
    ...specifiedRules,
    createQueryLimitsRule(LIMITS),
  ]).map((error) => error.message);

describe('createQueryLimitsRule', () => {
  it.each`
    description                              | query
    ${'a query at the depth limit'}          | ${'{ node { child { id } } }'}
    ${'a query at the alias limit'}          | ${'{ a: node { id } b: node { id } }'}
    ${'introspection deeper than the limit'} | ${'{ __schema { types { fields { type { name } } } } }'}
    ${'__typename at the deepest level'}     | ${'{ node { child { __typename id } } }'}
  `('should accept $description', ({ query }: { query: string }) => {
    // When
    const errors = validateWithLimits(query);

    // Then
    expect(errors).toEqual([]);
  });

  it.each`
    description                                 | query                                                                                      | expected
    ${'a query deeper than the limit'}          | ${'{ node { child { child { id } } } }'}                                                   | ${'Query depth 4 exceeds the limit of 3'}
    ${'a depth hidden in a fragment'}           | ${'query { node { ...Deep } } fragment Deep on Node { child { child { id } } }'}           | ${'Query depth 4 exceeds the limit of 3'}
    ${'a depth hidden in an inline fragment'}   | ${'{ node { ... on Node { child { child { id } } } } }'}                                   | ${'Query depth 4 exceeds the limit of 3'}
    ${'more aliases than the limit'}            | ${'{ a: node { id } b: node { id } c: node { id } }'}                                      | ${'Query uses 3 aliases, more than the limit of 2'}
    ${'aliases multiplied by fragment spreads'} | ${'query { node { ...Twice child { ...Twice } } } fragment Twice on Node { a: id b: id }'} | ${'Query uses 4 aliases, more than the limit of 2'}
  `(
    'should refuse $description',
    ({ query, expected }: { query: string; expected: string }) => {
      // When
      const errors = validateWithLimits(query);

      // Then
      expect(errors).toEqual([expected]);
    }
  );

  it('should measure a fragment cycle without looping', () => {
    // Given
    const query =
      'query { node { ...A } } fragment A on Node { child { ...B } } fragment B on Node { child { ...A } }';

    // When
    const errors = validateWithLimits(query);

    // Then
    expect(errors).toEqual(
      expect.arrayContaining([expect.stringContaining('Cannot spread')])
    );
  });
});

describe('the cost limit of createQueryLimitsRule', () => {
  const costSchema = buildSchema(`
    type Item {
      id: ID!
      name: String
      children(first: Int, limit: Int): [Item!]!
    }
    type Query {
      items(first: Int, last: Int): [Item!]!
      defaulted(first: Int = 50): [Item!]!
      item: Item
    }
  `);
  const validateCost = (query: string, maxCost: number) =>
    validate(costSchema, parse(query), [
      ...specifiedRules,
      createQueryLimitsRule({ maxDepth: 100, maxAliases: 100, maxCost }),
    ]).map((error) => error.message);

  it.each`
    description                                  | query                                                                      | cost
    ${'a field and its scalars'}                 | ${'{ item { id name } }'}                                                  | ${3}
    ${'a list of the size of its first literal'} | ${'{ items(first: 10) { id name } }'}                                      | ${21}
    ${'a list of the size of its last literal'}  | ${'{ items(last: 4) { id } }'}                                             | ${5}
    ${'a list nested in a list'}                 | ${'{ items(first: 10) { children(limit: 10) { id } } }'}                   | ${1 + 10 * (1 + 10 * 1)}
    ${'a fragment, once for each spread'}        | ${'{ item { ...F } other: item { ...F } } fragment F on Item { id name }'} | ${6}
    ${'the largest of the page sizes it sets'}   | ${'{ items(first: 2, last: 4) { id } }'}                                   | ${5}
    ${'a page size set next to a null one'}      | ${'{ items(first: 3, last: null) { id } }'}                                | ${4}
    ${'a page size left out, at its default'}    | ${'{ defaulted { id } }'}                                                  | ${51}
    ${'a null page size, at its default'}        | ${'{ defaulted(first: null) { id } }'}                                     | ${51}
    ${'a page size read in a fragment'}          | ${'{ item { ...F } } fragment F on Item { children(limit: 3) { id } }'}    | ${1 + (1 + 3 * 1)}
    ${'a page size left out, no default'}        | ${'{ items { id } }'}                                                      | ${1 + MAX_PAGE_SIZE}
    ${'a null page size, no default'}            | ${'{ items(first: null) { id } }'}                                         | ${1 + MAX_PAGE_SIZE}
    ${'a page size left out in a fragment'}      | ${'{ item { ... on Item { children { id } } } }'}                          | ${1 + (1 + MAX_PAGE_SIZE)}
  `(
    'should cost $description: $cost',
    ({ query, cost }: { query: string; cost: number }) => {
      // When
      const exactLimit = validateCost(query, cost);
      const belowLimit = validateCost(query, cost - 1);

      // Then
      expect(exactLimit).toEqual([]);
      expect(belowLimit).toEqual([
        `Query cost ${cost} exceeds the limit of ${cost - 1}`,
      ]);
    }
  );

  it('should assume the largest page when the page size is a variable', () => {
    // Given
    const query = 'query ($n: Int) { items(first: $n) { id } }';

    // When
    const errors = validateCost(query, 1);

    // Then
    expect(errors).toEqual([
      `Query cost ${1 + MAX_PAGE_SIZE} exceeds the limit of 1`,
    ]);
  });

  it('should cap a literal page size at the largest page', () => {
    // Given
    const query = '{ items(first: 1000000) { id } }';

    // When
    const errors = validateCost(query, 1);

    // Then
    expect(errors).toEqual([
      `Query cost ${1 + MAX_PAGE_SIZE} exceeds the limit of 1`,
    ]);
  });

  it('should not limit the cost when no limit is given', () => {
    // Given
    const query =
      '{ items(first: 100) { children(first: 100) { children(first: 100) { id } } } }';

    // When
    const errors = validate(costSchema, parse(query), [
      ...specifiedRules,
      createQueryLimitsRule({ maxDepth: 100, maxAliases: 100 }),
    ]);

    // Then
    expect(errors).toEqual([]);
  });

  it('should refuse a list of lists of the largest pages with the default limits', () => {
    // Given
    const query = `{ items(first: 100) { children(first: 100) { children(first: 100) { id } } } }`;

    // When
    const errors = validate(costSchema, parse(query), [
      ...specifiedRules,
      ...QUERY_LIMIT_RULES,
    ]).map(({ message }) => message);

    // Then
    expect(errors).toEqual([
      expect.stringContaining(`exceeds the limit of ${MAX_QUERY_COST}`),
    ]);
  });
});

describe('the page size literal rule', () => {
  const pageSchema = buildSchema(`
    type Item {
      id: ID!
    }
    type Query {
      items(first: Int, limit: Int, other: Int): [Item!]!
    }
  `);
  const validatePageSize = (query: string) =>
    validate(pageSchema, parse(query), [
      ...specifiedRules,
      PAGE_SIZE_LITERAL_RULE,
    ]).map(({ message }) => message);

  it.each`
    description                      | query
    ${'a page size of 0'}            | ${'{ items(first: 0) { id } }'}
    ${'the largest page'}            | ${`{ items(limit: ${MAX_PAGE_SIZE}) { id } }`}
    ${'a page size in a variable'}   | ${'query ($n: Int) { items(first: $n) { id } }'}
    ${'a null page size'}            | ${'{ items(first: null) { id } }'}
    ${'an argument of another name'} | ${'{ items(other: 100000) { id } }'}
  `('should accept $description', ({ query }: { query: string }) => {
    // When
    const errors = validatePageSize(query);

    // Then
    expect(errors).toEqual([]);
  });

  it.each`
    description                   | query                                                             | message
    ${'above the largest page'}   | ${`{ items(first: ${MAX_PAGE_SIZE + 1}) { id } }`}                | ${`Page size ${MAX_PAGE_SIZE + 1} of "first" is not between 0 and ${MAX_PAGE_SIZE}`}
    ${'negative'}                 | ${'{ items(limit: -1) { id } }'}                                  | ${`Page size -1 of "limit" is not between 0 and ${MAX_PAGE_SIZE}`}
    ${'far above, in a fragment'} | ${'{ ...F } fragment F on Query { items(first: 100000) { id } }'} | ${`Page size 100000 of "first" is not between 0 and ${MAX_PAGE_SIZE}`}
  `(
    'should refuse a page size $description',
    ({ query, message }: { query: string; message: string }) => {
      // When
      const errors = validatePageSize(query);

      // Then
      expect(errors).toEqual([message]);
    }
  );

  it('should be one of the query limit rules', () => {
    // Then
    expect(QUERY_LIMIT_RULES).toContain(PAGE_SIZE_LITERAL_RULE);
  });
});

// The limit is only worth having if the pages of the Hub stay under it: this reads the operations the frontend ships
describe('the operations of the frontend', () => {
  const frontend = resolve(import.meta.dirname, '../../../frontend');
  const listGraphqlFiles = (directory: string): string[] =>
    readdirSync(directory).flatMap((name) => {
      const path = join(directory, name);
      if (statSync(path).isDirectory()) {
        return listGraphqlFiles(path);
      }
      return path.endsWith('.graphql') ? [path] : [];
    });

  // The backend test image holds no frontend: the operations are only read where the sources are
  const hasFrontendSources =
    existsSync(join(frontend, 'schema.graphql')) &&
    existsSync(join(frontend, 'graphql'));

  it.skipIf(!hasFrontendSources)(
    'should all stay under the depth, alias and cost limits',
    () => {
      // Given
      const schema = buildSchema(
        readFileSync(join(frontend, 'schema.graphql'), 'utf8')
      );
      const sources = listGraphqlFiles(join(frontend, 'graphql')).map((path) =>
        readFileSync(path, 'utf8')
      );
      // Every file may use the fragments of the others
      const document = parse(sources.join('\n'));

      // When
      const errors = validate(schema, document, [...QUERY_LIMIT_RULES]).map(
        ({ message }) => message
      );

      // Then
      expect(
        document.definitions.some(
          ({ kind }) => kind === Kind.OPERATION_DEFINITION
        )
      ).toBe(true);
      expect(errors).toEqual([]);
    }
  );
});

describe('withQueryLimitRules', () => {
  it('should add the query limits to the rules of the wrapped validate', () => {
    // Given
    const tooDeep = parse(
      `{ node ${'{ child '.repeat(11)}{ id }${' }'.repeat(11)} }`
    );
    let receivedRuleCount = 0;
    const wrapped = withQueryLimitRules((schemaArg, documentAST, rules) => {
      receivedRuleCount = rules?.length ?? 0;
      return validate(schemaArg, documentAST, rules);
    });

    // When
    const errors = wrapped(schema, tooDeep);

    // Then
    expect(receivedRuleCount).toBe(
      specifiedRules.length + QUERY_LIMIT_RULES.length
    );
    expect(errors.map((error) => error.message)).toEqual([
      'Query depth 13 exceeds the limit of 10',
    ]);
  });
});

describe('the subscription only rule', () => {
  const SUBSCRIPTION_SCHEMA = buildSchema(`
    type Query { ping: Boolean }
    type Mutation { reset: Boolean }
    type Subscription { tick: Int }
  `);
  const REFUSAL = 'Only subscriptions are served on this endpoint';

  it.each([
    ['a mutation', 'mutation { reset }'],
    ['a query', '{ ping }'],
    [
      'a mutation next to a subscription',
      'mutation { reset } subscription S { tick }',
    ],
  ])('should refuse %s', (_description, query) => {
    // Given
    // query comes from the dataset

    // When
    const errors = validate(SUBSCRIPTION_SCHEMA, parse(query), [
      ...specifiedRules,
      SUBSCRIPTION_ONLY_RULE,
    ]);

    // Then
    expect(errors.map((error) => error.message)).toContain(REFUSAL);
  });

  it('should accept a subscription', () => {
    // Given
    const document = parse('subscription { tick }');

    // When
    const errors = validate(SUBSCRIPTION_SCHEMA, document, [
      ...specifiedRules,
      SUBSCRIPTION_ONLY_RULE,
    ]);

    // Then
    expect(errors).toEqual([]);
  });

  it('should add the rule to the rules of the wrapped validate', () => {
    // Given
    let receivedRules = 0;
    const wrapped = withSubscriptionOnlyRule(
      (schemaArg, documentAST, rules) => {
        receivedRules = rules?.length ?? 0;
        return validate(schemaArg, documentAST, rules);
      }
    );

    // When
    const errors = wrapped(SUBSCRIPTION_SCHEMA, parse('mutation { reset }'));

    // Then
    expect(receivedRules).toBe(specifiedRules.length + 1);
    expect(errors.map((error) => error.message)).toEqual([REFUSAL]);
  });
});

describe('unpaginated public lists', () => {
  const listSchema = buildSchema(`
    type Item { id: ID! }
    type Query {
      publicDocumentsByServiceSlug(serviceInstanceSlug: String!): [Item!]!
      publicDocumentSlugsByServiceSlug(serviceInstanceSlug: String!): [Item!]!
      otherList: [Item!]!
    }
  `);
  // The limits the API ships with
  const validateList = (query: string) =>
    validate(listSchema, parse(query), [
      ...specifiedRules,
      ...QUERY_LIMIT_RULES,
    ]).map((error) => error.message);
  const repeat = (count: number, field: string, selection: string) =>
    `{ ${Array.from({ length: count }, (_, i) => `a${i}: ${field} ${selection}`).join(' ')} }`;
  const LISTS = [
    'publicDocumentsByServiceSlug(serviceInstanceSlug: "a")',
    'publicDocumentSlugsByServiceSlug(serviceInstanceSlug: "a")',
  ];
  const MAX_READS = MAX_QUERY_COST / UNPAGINATED_PUBLIC_LIST_COST;

  it.each(LISTS)('should accept one read of %s', (field) => {
    // When
    const errors = validateList(`{ ${field} { id } }`);

    // Then
    expect(errors).toEqual([]);
  });

  it.each(LISTS)('should accept %s read as often as allowed', (field) => {
    // When
    const errors = validateList(repeat(MAX_READS, field, '{ id }'));

    // Then
    expect(errors).toEqual([]);
  });

  it.each(LISTS)(
    'should refuse %s read once more than allowed, selecting a field',
    (field) => {
      // When
      const errors = validateList(repeat(MAX_READS + 1, field, '{ id }'));

      // Then
      expect(errors).toHaveLength(1);
      expect(errors[0]).toMatch(
        new RegExp(`^Query cost \\d+ exceeds the limit of ${MAX_QUERY_COST}$`)
      );
    }
  );

  it.each(LISTS)(
    'should refuse %s read once more than allowed, selecting only __typename',
    (field) => {
      // When
      const errors = validateList(
        repeat(MAX_READS + 1, field, '{ __typename }')
      );

      // Then
      expect(errors).toHaveLength(1);
      expect(errors[0]).toMatch(/^Query cost \d+ exceeds the limit of /);
    }
  );

  it('should keep counting any other unpaginated list as one', () => {
    // When
    const errors = validateList(repeat(10, 'otherList', '{ id }'));

    // Then
    expect(errors).toEqual([]);
  });
});
