import {
  type DocumentNode,
  type FieldNode,
  type FragmentDefinitionNode,
  type FragmentSpreadNode,
  type InlineFragmentNode,
  Kind,
  type OperationDefinitionNode,
  type SelectionSetNode,
} from 'graphql';

type Selection = FieldNode | FragmentSpreadNode | InlineFragmentNode;

/**
 * The root fields an operation runs, with its fragments expanded, each fragment once:
 * `mutation { ...F } fragment F on Mutation { logout }` runs logout as surely as `mutation { logout }`. One walk for
 * everything that must agree on what an operation runs (the API token scope, the audit trail). `isSelected` drops the
 * selections (fields, inline fragments, fragment spreads) it refuses, with what they contain; every selection is kept
 * by default, the safe side for a check that refuses.
 */
export const rootFieldNodes = (
  operation: OperationDefinitionNode,
  document: DocumentNode,
  isSelected: (selection: Selection) => boolean = () => true
): FieldNode[] => {
  const fragments = new Map<string, FragmentDefinitionNode>(
    document.definitions.flatMap((definition) =>
      definition.kind === Kind.FRAGMENT_DEFINITION
        ? [[definition.name.value, definition] as const]
        : []
    )
  );
  const visited = new Set<string>();
  const collect = (selectionSet: SelectionSetNode): FieldNode[] =>
    selectionSet.selections.flatMap((selection) => {
      if (!isSelected(selection)) {
        return [];
      }
      if (selection.kind === Kind.FIELD) {
        return [selection];
      }
      if (selection.kind === Kind.INLINE_FRAGMENT) {
        return collect(selection.selectionSet);
      }
      const fragment = fragments.get(selection.name.value);
      if (!fragment || visited.has(selection.name.value)) {
        return [];
      }
      visited.add(selection.name.value);
      return collect(fragment.selectionSet);
    });
  return collect(operation.selectionSet);
};
