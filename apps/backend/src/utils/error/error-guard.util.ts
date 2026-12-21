import { UnknownErrorCode } from './error.code';

export const isErrorLikeRecord = (
  value: unknown
): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null;
};

export const toError = (error: unknown): Error => {
  if (error instanceof Error) {
    return error;
  }

  if (typeof error === 'string') {
    return new Error(error);
  }

  if (isErrorLikeRecord(error) && typeof error.message === 'string') {
    return new Error(error.message, { cause: error });
  }

  return new Error(UnknownErrorCode.UnknownError, { cause: error });
};

export const getErrorMessage = (error: unknown): string => {
  return toError(error).message;
};

export const getErrorStringProperty = (
  error: unknown,
  key: string
): string | undefined => {
  if (!isErrorLikeRecord(error)) {
    return undefined;
  }

  const value = error[key];
  return typeof value === 'string' ? value : undefined;
};

export const getErrorNumberProperty = (
  error: unknown,
  key: string
): number | undefined => {
  if (!isErrorLikeRecord(error)) {
    return undefined;
  }

  const value = error[key];
  return typeof value === 'number' ? value : undefined;
};

const POSTGRES_UNIQUE_VIOLATION_CODE = '23505';
const POSTGRES_FOREIGN_KEY_VIOLATION_CODE = '23503';

export const isForeignKeyViolation = (error: unknown): boolean =>
  getErrorStringProperty(error, 'code') === POSTGRES_FOREIGN_KEY_VIOLATION_CODE;

export const isUniqueConstraintViolation = (
  error: unknown,
  constraintName: string
): boolean => {
  const code = getErrorStringProperty(error, 'code');
  const constraint = getErrorStringProperty(error, 'constraint');

  if (code === POSTGRES_UNIQUE_VIOLATION_CODE) {
    return constraint
      ? constraint === constraintName
      : getErrorMessage(error).includes(constraintName);
  }

  if (constraint) {
    return constraint === constraintName;
  }

  return getErrorMessage(error).includes(constraintName);
};

// The SQLSTATE codes of the data exceptions that mean the value the client sent is malformed or out of range: `22P02`
// a malformed uuid or number, `22001` a string too long, `22003` a number out of range, `22007` and `22008` a date,
// `2201W` and `2201X` a negative limit or offset. The other codes of class 22 (a division by zero, an invalid
// parameter value) come from the server and stay an unknown error.
const POSTGRES_CLIENT_DATA_EXCEPTION_CODES: ReadonlySet<string> = new Set([
  '22P02',
  '22001',
  '22003',
  '22007',
  '22008',
  '2201W',
  '2201X',
]);

export const isDatabaseDataException = (error: unknown): boolean => {
  const code = getErrorStringProperty(error, 'code');
  return code !== undefined && POSTGRES_CLIENT_DATA_EXCEPTION_CODES.has(code);
};
