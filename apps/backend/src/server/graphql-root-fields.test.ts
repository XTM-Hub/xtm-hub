import { type DocumentNode, Kind, parse } from 'graphql';
import { describe, expect, it } from 'vitest';
import { rootFieldNodes } from './graphql-root-fields';

const namesOf = (
  query: string,
  isSelected?: Parameters<typeof rootFieldNodes>[2]
) => {
  const document: DocumentNode = parse(query);
  const operation = document.definitions.find(
    (definition) => definition.kind === Kind.OPERATION_DEFINITION
  );
  if (operation?.kind !== Kind.OPERATION_DEFINITION) {
    throw new Error('no operation');
  }
  return rootFieldNodes(operation, document, isSelected).map(
    (field) => field.name.value
  );
};

describe('rootFieldNodes', () => {
  it.each([
    ['a plain field', 'mutation { logout }', ['logout']],
    [
      'a field behind a fragment spread',
      'mutation { ...F } fragment F on Mutation { logout }',
      ['logout'],
    ],
    [
      'a field behind an inline fragment',
      'mutation { ... on Mutation { logout } }',
      ['logout'],
    ],
    [
      'a fragment that spreads itself, once',
      'mutation { ...F } fragment F on Mutation { logout ...F }',
      ['logout'],
    ],
    [
      'a field under a directive, kept by default',
      'mutation { logout @skip(if: true) }',
      ['logout'],
    ],
  ])('should find %s', (_name, query, expected) => {
    expect(namesOf(query)).toEqual(expected);
  });

  it('should leave out what the predicate refuses, with what it contains', () => {
    // Given
    const query =
      'mutation { a b @skip(if: true) ...F @skip(if: true) } fragment F on Mutation { c }';

    // When
    const names = namesOf(query, ({ directives }) => !directives?.length);

    // Then
    expect(names).toEqual(['a']);
  });
});
