import { MapperKind, mapSchema } from '@graphql-tools/utils';
import { defaultFieldResolver, type GraphQLSchema } from 'graphql';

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
const isIntType = (type: { toString: () => string }) =>
  type.toString().replaceAll(/[[\]!]/g, '') === 'Int';

/**
 * Clamps the page size arguments (`first`, `last`, `limit`) of every field between 0 and MAX_PAGE_SIZE before its resolver runs.
 * Done once on the schema, not in each module: a resolver or a query builder that forgot to clamp would otherwise
 * serve a page of any size to an anonymous caller.
 */
export const limitPageSizes = (schema: GraphQLSchema): GraphQLSchema =>
  mapSchema(schema, {
    [MapperKind.OBJECT_FIELD]: (fieldConfig) => {
      const pageSizeArguments = Object.entries(fieldConfig.args ?? {})
        .filter(
          ([name, argument]) =>
            PAGE_SIZE_ARGUMENTS.has(name) && isIntType(argument.type)
        )
        .map(([name]) => name);
      if (pageSizeArguments.length === 0) {
        return fieldConfig;
      }
      const resolve = fieldConfig.resolve ?? defaultFieldResolver;
      return {
        ...fieldConfig,
        resolve: (source, args, context, info) => {
          const clamped = { ...args };
          for (const name of pageSizeArguments) {
            if (typeof clamped[name] === 'number') {
              clamped[name] = clampPageSize(clamped[name]);
            }
          }
          return resolve(source, clamped, context, info);
        },
      };
    },
  });
