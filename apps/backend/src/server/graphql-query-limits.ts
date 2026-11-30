import {
  type ASTVisitor,
  type FieldNode,
  GraphQLError,
  Kind,
  type SelectionSetNode,
  type ValidationContext,
  type ValidationRule,
} from 'graphql';
// The CommonJS build, like graphql-sse: validate() rejects a schema built by another copy of graphql
import { specifiedRules, validate } from 'graphql/index.js';

// The deepest frontend operation has 7 levels and none uses aliases: the margin leaves room for new screens.
export const MAX_QUERY_DEPTH = 10;
export const MAX_QUERY_ALIASES = 10;
// The heaviest frontend operation (the documents list, a page of 100 with its fields) costs 7,401 in this model: the
// limit leaves it a margin of almost three, and refuses a list nested in a list (a hundred pages of a hundred)
export const MAX_QUERY_COST = 20_000;
// Arguments that set how many items a list field returns
const PAGE_SIZE_ARGUMENTS = new Set(['first', 'last', 'limit']);
// The page size of a field whose argument is a variable, unknown before execution: the largest page the API serves
export const ASSUMED_PAGE_SIZE = 100;

interface QueryCost {
  depth: number;
  aliases: number;
  // Fields the operation may resolve: each costs one, plus its children once per item of a page
  cost: number;
}

const NO_COST: QueryCost = { depth: 0, aliases: 0, cost: 0 };

// How many items a field returns at most: its page size argument, else 1
const pageSizeOf = (field: FieldNode): number => {
  const argument = field.arguments?.find(({ name }) =>
    PAGE_SIZE_ARGUMENTS.has(name.value)
  );
  if (!argument) {
    return 1;
  }
  if (argument.value.kind === Kind.INT) {
    return Math.min(
      Math.max(Number(argument.value.value), 1),
      ASSUMED_PAGE_SIZE
    );
  }
  return ASSUMED_PAGE_SIZE;
};

/**
 * Measures an operation with its fragments expanded. Each fragment is measured once, so a fragment spread many times
 * costs nothing more to measure, and a fragment cycle (refused by NoFragmentCyclesRule) counts as empty.
 */
const createCostMeasurer = (context: ValidationContext) => {
  // null while the fragment is being measured, to stop at a cycle
  const fragmentCosts = new Map<string, QueryCost | null>();

  const measureFragment = (name: string): QueryCost => {
    if (fragmentCosts.has(name)) {
      return fragmentCosts.get(name) ?? NO_COST;
    }
    const fragment = context.getFragment(name);
    if (!fragment) {
      return NO_COST;
    }
    fragmentCosts.set(name, null);
    const cost = measureSelectionSet(fragment.selectionSet);
    fragmentCosts.set(name, cost);
    return cost;
  };

  const measureSelectionSet = (selectionSet: SelectionSetNode): QueryCost => {
    let depth = 0;
    let aliases = 0;
    let cost = 0;
    for (const selection of selectionSet.selections) {
      if (selection.kind === Kind.FIELD) {
        // Introspection and __typename are governed by the introspection settings, not by these limits
        if (selection.name.value.startsWith('__')) {
          continue;
        }
        if (selection.alias) {
          aliases += 1;
        }
        const child = selection.selectionSet
          ? measureSelectionSet(selection.selectionSet)
          : NO_COST;
        depth = Math.max(depth, child.depth + 1);
        aliases += child.aliases;
        cost += 1 + pageSizeOf(selection) * child.cost;
      } else {
        const child =
          selection.kind === Kind.INLINE_FRAGMENT
            ? measureSelectionSet(selection.selectionSet)
            : measureFragment(selection.name.value);
        depth = Math.max(depth, child.depth);
        aliases += child.aliases;
        cost += child.cost;
      }
    }
    return { depth, aliases, cost };
  };

  return measureSelectionSet;
};

export const createQueryLimitsRule =
  ({
    maxDepth,
    maxAliases,
    maxCost,
  }: {
    maxDepth: number;
    maxAliases: number;
    // Left out, the cost is not limited
    maxCost?: number;
  }): ValidationRule =>
  (context: ValidationContext): ASTVisitor => {
    const measure = createCostMeasurer(context);
    return {
      OperationDefinition(operation) {
        const { depth, aliases, cost } = measure(operation.selectionSet);
        if (depth > maxDepth) {
          context.reportError(
            new GraphQLError(
              `Query depth ${depth} exceeds the limit of ${maxDepth}`,
              { nodes: [operation] }
            )
          );
        }
        if (aliases > maxAliases) {
          context.reportError(
            new GraphQLError(
              `Query uses ${aliases} aliases, more than the limit of ${maxAliases}`,
              { nodes: [operation] }
            )
          );
        }
        if (maxCost !== undefined && cost > maxCost) {
          context.reportError(
            new GraphQLError(
              `Query cost ${cost} exceeds the limit of ${maxCost}`,
              { nodes: [operation] }
            )
          );
        }
      },
    };
  };

export const QUERY_LIMIT_RULES: ValidationRule[] = [
  createQueryLimitsRule({
    maxDepth: MAX_QUERY_DEPTH,
    maxAliases: MAX_QUERY_ALIASES,
    maxCost: MAX_QUERY_COST,
  }),
];

/** Adds the query limits to a graphql-sse `validate`, which runs outside Apollo and its `validationRules`. */
export const withQueryLimitRules =
  (validateFn: typeof validate = validate): typeof validate =>
  (schema, documentAST, rules = specifiedRules, options) =>
    validateFn(schema, documentAST, [...rules, ...QUERY_LIMIT_RULES], options);
