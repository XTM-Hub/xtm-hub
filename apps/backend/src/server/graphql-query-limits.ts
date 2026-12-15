import {
  type ASTVisitor,
  type FieldNode,
  GraphQLError,
  Kind,
  type OperationDefinitionNode,
  OperationTypeNode,
  type SelectionSetNode,
  type ValidationContext,
  type ValidationRule,
} from 'graphql';
// The CommonJS build, like graphql-sse: validate() rejects a schema built by another copy of graphql
import { specifiedRules, validate } from 'graphql/index.js';
import {
  clampPageSize,
  isIntType,
  MAX_PAGE_SIZE,
  PAGE_SIZE_ARGUMENT_ORDER,
  PAGE_SIZE_ARGUMENTS,
  pageSizeWhenMissing,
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

// Unpaginated lists an anonymous caller can read, each one a database read of every row of a service. Named
// `Type.field`; every other unpaginated list counts as any field (see pageSizeOf).
export const UNPAGINATED_PUBLIC_LISTS: ReadonlySet<string> = new Set([
  'Query.publicDocumentsByServiceSlug',
  'Query.publicDocumentSlugsByServiceSlug',
]);
// What one read of those lists costs at least, whatever is selected in it (nothing at all, or only __typename, still
// loads every row). A fifth of MAX_QUERY_COST: one read is served, and a sixth one in the same operation is refused.
export const UNPAGINATED_PUBLIC_LIST_COST = MAX_QUERY_COST / 5;

const NO_COST: QueryCost = { depth: 0, aliases: 0, cost: 0 };

// The parts of the graphql types the measure reads. Duck-typed, never `instanceof` nor `getNamedType`: a schema built
// by the other copy of graphql the API loads (see the import above) fails those class tests
interface MeasuredField {
  type: unknown;
  // Left out on an input field, which a selection never reaches
  args?: readonly { name: string; type: unknown; defaultValue?: unknown }[];
}
interface MeasuredType {
  name: string;
  getFields?: () => Record<string, MeasuredField>;
}

const ofTypeOf = (type: unknown): unknown =>
  typeof type === 'object' && type !== null && 'ofType' in type
    ? type.ofType
    : undefined;

// The type a field returns, its lists and non-nulls taken off
const namedTypeOf = (type: unknown): MeasuredType | undefined => {
  let named = type;
  while (ofTypeOf(named)) {
    named = ofTypeOf(named);
  }
  return named as MeasuredType | undefined;
};

/**
 * How many items a field returns at most, read from the page size arguments of its schema definition, as
 * limitPageSizes serves them: the largest of those it sets (a literal clamped, MAX_PAGE_SIZE for a variable, only
 * known at execution), else, left out or null, the default of the first of them, else MAX_PAGE_SIZE. A field with no
 * page size argument counts 1, a list included: counted at MAX_PAGE_SIZE, the unpaginated lists the frontend reads
 * (facets, members, nested resources) would put two dozen of its operations above MAX_QUERY_COST.
 */
const pageSizeOf = (
  field: FieldNode,
  definition: MeasuredField | undefined
): number => {
  const pageSizeArguments = (definition?.args ?? [])
    .filter(
      ({ name, type }) => PAGE_SIZE_ARGUMENTS.has(name) && isIntType(type)
    )
    .sort(
      (a, b) =>
        PAGE_SIZE_ARGUMENT_ORDER.indexOf(a.name) -
        PAGE_SIZE_ARGUMENT_ORDER.indexOf(b.name)
    );
  const [mainPageSize] = pageSizeArguments;
  if (!mainPageSize) {
    return 1;
  }
  const setSizes = pageSizeArguments.flatMap(({ name }) => {
    const value = field.arguments?.find(
      (argument) => argument.name.value === name
    )?.value;
    if (!value || value.kind === Kind.NULL) {
      return [];
    }
    return [
      value.kind === Kind.INT
        ? clampPageSize(Number(value.value))
        : MAX_PAGE_SIZE,
    ];
  });
  const size =
    setSizes.length > 0
      ? Math.max(...setSizes)
      : pageSizeWhenMissing(mainPageSize.defaultValue);
  return Math.max(size, 1);
};

/**
 * Measures an operation with its fragments expanded. Each fragment is measured once, so a fragment spread many times
 * costs nothing more to measure, and a fragment cycle (refused by NoFragmentCyclesRule) counts as empty.
 */
const createCostMeasurer = (context: ValidationContext) => {
  const schema = context.getSchema();
  // null while the fragment is being measured, to stop at a cycle
  const fragmentCosts = new Map<string, QueryCost | null>();

  const typeNamed = (name: string): MeasuredType | undefined =>
    schema.getType(name) ?? undefined;

  const measureFragment = (name: string): QueryCost => {
    if (fragmentCosts.has(name)) {
      return fragmentCosts.get(name) ?? NO_COST;
    }
    const fragment = context.getFragment(name);
    if (!fragment) {
      return NO_COST;
    }
    fragmentCosts.set(name, null);
    const cost = measureSelectionSet(
      fragment.selectionSet,
      typeNamed(fragment.typeCondition.name.value)
    );
    fragmentCosts.set(name, cost);
    return cost;
  };

  // parentType: the type the selections are read on, to find the definition of each field
  const measureSelectionSet = (
    selectionSet: SelectionSetNode,
    parentType: MeasuredType | undefined
  ): QueryCost => {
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
        const definition = parentType?.getFields?.()[selection.name.value];
        const child = selection.selectionSet
          ? measureSelectionSet(
              selection.selectionSet,
              namedTypeOf(definition?.type)
            )
          : NO_COST;
        depth = Math.max(depth, child.depth + 1);
        aliases += child.aliases;
        const fieldCost = 1 + pageSizeOf(selection, definition) * child.cost;
        cost += UNPAGINATED_PUBLIC_LISTS.has(
          `${parentType?.name}.${selection.name.value}`
        )
          ? Math.max(fieldCost, UNPAGINATED_PUBLIC_LIST_COST)
          : fieldCost;
      } else {
        const child =
          selection.kind === Kind.INLINE_FRAGMENT
            ? measureSelectionSet(
                selection.selectionSet,
                selection.typeCondition
                  ? typeNamed(selection.typeCondition.name.value)
                  : parentType
              )
            : measureFragment(selection.name.value);
        depth = Math.max(depth, child.depth);
        aliases += child.aliases;
        cost += child.cost;
      }
    }
    return { depth, aliases, cost };
  };

  return (operation: OperationDefinitionNode): QueryCost =>
    measureSelectionSet(
      operation.selectionSet,
      schema.getRootType(operation.operation) ?? undefined
    );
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
        const { depth, aliases, cost } = measure(operation);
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

/**
 * Refuses a page size written in the operation that is not between 0 and MAX_PAGE_SIZE: the client learns its page
 * would be cut instead of taking a shorter list for a complete one. A page size sent in a variable is only known at
 * execution, where limitPageSizes clamps it.
 */
export const PAGE_SIZE_LITERAL_RULE: ValidationRule = (
  context: ValidationContext
): ASTVisitor => ({
  Argument(argument) {
    const definition = context.getArgument();
    if (
      !definition ||
      !PAGE_SIZE_ARGUMENTS.has(definition.name) ||
      !isIntType(definition.type) ||
      argument.value.kind !== Kind.INT
    ) {
      return;
    }
    const size = Number(argument.value.value);
    if (size !== clampPageSize(size)) {
      context.reportError(
        new GraphQLError(
          `Page size ${size} of "${definition.name}" is not between 0 and ${MAX_PAGE_SIZE}`,
          { nodes: [argument] }
        )
      );
    }
  },
});

export const QUERY_LIMIT_RULES: ValidationRule[] = [
  createQueryLimitsRule({
    maxDepth: MAX_QUERY_DEPTH,
    maxAliases: MAX_QUERY_ALIASES,
    maxCost: MAX_QUERY_COST,
  }),
  PAGE_SIZE_LITERAL_RULE,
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
