import z from 'zod';
import { BadRequestErrorCode } from './error/error.code';

const UuidSchema = z.uuid();

export const isUuid = (value: string): boolean =>
  UuidSchema.safeParse(value).success;

/**
 * Refuses an identifier that is not a uuid before it reaches PostgreSQL, which would fail with `22P02`.
 * Throws the code `mapToGraphQLError` answers as a bad request, never the offending value.
 */
export const assertUuid = <T extends string = string>(value: unknown): T => {
  if (typeof value !== 'string' || !isUuid(value)) {
    throw new Error(BadRequestErrorCode.InvalidIdentifier);
  }
  return value as T;
};
