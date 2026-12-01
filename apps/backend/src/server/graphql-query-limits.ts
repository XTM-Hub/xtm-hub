import {
  type ASTVisitor,
  type FieldNode,
  GraphQLError,
  Kind,
  OperationTypeNode,
  type SelectionSetNode,
  type ValidationContext,
  type ValidationRule,
} from 'graphql';
// The CommonJS build, like graphql-sse: validate() rejects a schema built by another copy of graphql
import { specifiedRules, validate } from 'graphql/index.js';
import {
  clampPageSize,
  MAX_PAGE_SIZE,
  PAGE_SIZE_ARGUMENTS,
} from './page-size-limit';

// The deepest frontend operation has 7 levels and none uses aliases: the margin leaves room for new screens.
export const MAX_QUERY_DEPTH = 10;
export const MAX_QUERY_ALIASES = 10;
// The heaviest frontend operation (the documents list with its fields, a page of up to MAX_PAGE_SIZE) costs 37,001 in
// this model: the limit leaves it a margin of almost three, and refuses a list nested in a list (500 pages of 500)
export const MAX_QUERY_COST = 100_000;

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
    return Math.max(clampPageSize(Number(argument.value.value)), 1);
  }
  // A variable is only known at execution, where the schema caps it at MAX_PAGE_SIZE
  return MAX_PAGE_SIZE;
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

/**
 * Refuses an operation that is not a subscription. The audit trail and the validation-error throttle sit on the Apollo
 * endpoint: a mutation or a query sent to the subscription endpoint, which graphql-sse executes like any other
 * operation, would go around both.
 */
export const SUBSCRIPTION_ONLY_RULE: ValidationRule = (
  context: ValidationContext
): ASTVisitor => ({
  OperationDefinition(operation) {
    if (operation.operation !== OperationTypeNode.SUBSCRIPTION) {
      context.reportError(
        new GraphQLError('Only subscriptions are served on this endpoint', {
          nodes: [operation],
        })
      );
    }
  },
});

/** Adds the query limits to a graphql-sse `validate`, which runs outside Apollo and its `validationRules`. */
export const withQueryLimitRules =
  (validateFn: typeof validate = validate): typeof validate =>
  (schema, documentAST, rules = specifiedRules, options) =>
    validateFn(schema, documentAST, [...rules, ...QUERY_LIMIT_RULES], options);

/** Adds the subscription-only rule to a graphql-sse `validate`. */
export const withSubscriptionOnlyRule =
  (validateFn: typeof validate = validate): typeof validate =>
  (schema, documentAST, rules = specifiedRules, options) =>
    validateFn(
      schema,
      documentAST,
      [...rules, SUBSCRIPTION_ONLY_RULE],
      options
    );
