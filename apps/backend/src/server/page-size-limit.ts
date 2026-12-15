import { MapperKind, mapSchema } from '@graphql-tools/utils';
import {
  defaultFieldResolver,
  type GraphQLSchema,
  valueFromASTUntyped,
  type ValueNode,
} from 'graphql';

// The largest page any list field serves: the biggest list the frontend asks for (the subscriptions of a service)
// holds 500 items. The cost limit counts a page at this size, so it measures what a request can really make the API
// read.
export const MAX_PAGE_SIZE = 500;
/** A page size the API serves: never negative, never above MAX_PAGE_SIZE. */
export const clampPageSize = (size: number) =>
  Math.min(Math.max(size, 0), MAX_PAGE_SIZE);

// Arguments that set how many items a list field returns
export const PAGE_SIZE_ARGUMENTS: ReadonlySet<string> = new Set([
  'first',
  'last',
  'limit',
]);

// By name, not with `getNamedType` and `GraphQLInt`: those test the class of the type, which fails for a schema built
// by the other copy of graphql the API loads (see graphql-query-limits.ts)
export const isIntType = (type: unknown) =>
  String(type).replaceAll(/[[\]!]/g, '') === 'Int';

// graphql 17 keeps an argument's default in `default`, as a runtime value or as a literal; `defaultValue` is deprecated
export interface ArgumentWithDefault {
  default?: { value?: unknown; literal?: ValueNode } | undefined;
  defaultValue?: unknown;
}

export const argumentDefault = (argument: ArgumentWithDefault): unknown => {
  if (argument.default?.literal) {
    return valueFromASTUntyped(argument.default.literal);
  }
  return argument.default ? argument.default.value : argument.defaultValue;
};

/**
 * The page size an argument left out or sent as null stands for: its schema default when it has one, else the largest
 * page. A null page size must not reach the query builder, which reads it as "no LIMIT" and serves every row.
 */
export const pageSizeWhenMissing = (defaultValue: unknown): number =>
  clampPageSize(
    typeof defaultValue === 'number' ? defaultValue : MAX_PAGE_SIZE
  );

// The order in which a missing page size is filled: the first of these a field takes
export const PAGE_SIZE_ARGUMENT_ORDER: readonly string[] = [
  ...PAGE_SIZE_ARGUMENTS,
];

/**
 * Clamps the page size arguments (`first`, `last`, `limit`) of every field between 0 and MAX_PAGE_SIZE before its resolver runs.
 * When none of them is set (left out with no default, or sent as null), the first of them, in that order, gets its
 * schema default, else MAX_PAGE_SIZE: only one, since inventing a `last` next to a `first` would change what the field
 * returns. Done once on the schema, not in each module: a resolver or a query builder that forgot to clamp would
 * otherwise serve a page of any size to an anonymous caller.
 */
export const limitPageSizes = (schema: GraphQLSchema): GraphQLSchema =>
  mapSchema(schema, {
    [MapperKind.OBJECT_FIELD]: (fieldConfig) => {
      const pageSizeArguments = Object.entries(fieldConfig.args ?? {})
        .filter(
          ([name, argument]) =>
            PAGE_SIZE_ARGUMENTS.has(name) && isIntType(argument.type)
        )
        .map(([name, argument]) => ({
          name,
          whenMissing: pageSizeWhenMissing(argumentDefault(argument)),
        }))
        .sort(
          (a, b) =>
            PAGE_SIZE_ARGUMENT_ORDER.indexOf(a.name) -
            PAGE_SIZE_ARGUMENT_ORDER.indexOf(b.name)
        );
      const [mainPageSize] = pageSizeArguments;
      if (!mainPageSize) {
        return fieldConfig;
      }
      const resolve = fieldConfig.resolve ?? defaultFieldResolver;
      return {
        ...fieldConfig,
        resolve: (source, args, context, info) => {
          const clamped = { ...args };
          let bounded = false;
          for (const { name } of pageSizeArguments) {
            if (typeof clamped[name] === 'number') {
              clamped[name] = clampPageSize(clamped[name]);
              bounded = true;
            }
          }
          if (!bounded) {
            clamped[mainPageSize.name] = mainPageSize.whenMissing;
          }
          return resolve(source, clamped, context, info);
        },
      };
    },
  });
