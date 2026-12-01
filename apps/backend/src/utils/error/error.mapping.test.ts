import { isInstance } from 'apollo-errors';
import { describe, expect, it } from 'vitest';
import {
  BadRequestErrorCode,
  ErrorCode,
  ForbiddenErrorCode,
  UnauthenticatedErrorCode,
  UnknownErrorCode,
} from './error.code';
import { mapToGraphQLError } from './error.mapping';
import { ErrorCategory, ErrorType } from './error.type';

describe('error mapping', () => {
  describe('mapToGraphQLError', () => {
    it.each([
      {
        code: UnauthenticatedErrorCode.Unauthenticated,
        extensionsCode: ErrorType.Unauthenticated,
        httpStatus: 401,
      },
      {
        code: ForbiddenErrorCode.ForbiddenAccess,
        extensionsCode: ErrorType.ForbiddenAccess,
        httpStatus: 403,
      },
      {
        code: ForbiddenErrorCode.MissingCapabilityOnOrganization,
        extensionsCode: ErrorType.ForbiddenAccess,
        httpStatus: 403,
      },
    ])(
      'should keep $code as message and answer $extensionsCode when the code is $code',
      ({ code, extensionsCode, httpStatus }) => {
        // When
        const builtError = mapToGraphQLError(code);

        // Then
        expect(isInstance(builtError)).toBeTruthy();
        expect(builtError.message).toBe(code);
        expect(builtError.extensions).toEqual({ code: extensionsCode });
        expect(builtError.data.http_status).toBe(httpStatus);
      }
    );

    it('should return mapped error when error is known', () => {
      const error = new Error(ErrorCode.InvalidPlatformConfiguration);

      const builtError = mapToGraphQLError(error);

      const isApolloErrorInstance = isInstance(builtError);
      expect(isApolloErrorInstance).toBeTruthy();

      expect(builtError.data.http_status).toBe(400);
      expect(builtError.data.genre).toBe(ErrorCategory.BadRequest);
      expect(builtError.message).toBe(ErrorCode.InvalidPlatformConfiguration);
    });

    it('should return unknown error when error is unknown', () => {
      const error = new Error('Hello');

      const builtError = mapToGraphQLError(error);

      const isApolloErrorInstance = isInstance(builtError);
      expect(isApolloErrorInstance).toBeTruthy();

      expect(builtError.data.http_status).toBe(500);
      expect(builtError.data.genre).toBe(ErrorCategory.Technical);
      expect(builtError.message).toBe(UnknownErrorCode.UnknownError);
    });

    it.each(['22P02', '22003', '22001', '22007', '2201W'])(
      'should answer a bad request without the database message when PostgreSQL refuses a value with the code %s',
      (databaseCode) => {
        const error = Object.assign(
          new Error('invalid input syntax for type uuid: "x"'),
          { code: databaseCode }
        );

        const builtError = mapToGraphQLError(
          error,
          UnknownErrorCode.CanUnregisterPlatformUnknownError
        );

        expect(builtError.message).toBe(BadRequestErrorCode.InvalidInput);
        expect(builtError.extensions).toEqual({ code: ErrorType.BadRequest });
        expect(builtError.data.http_status).toBe(400);
      }
    );

    it.each(['23505', '08006', '42P01', '22012', '22023'])(
      'should keep an unknown error when PostgreSQL fails with the code %s, which is not a client mistake',
      (databaseCode) => {
        const error = Object.assign(new Error('boom'), { code: databaseCode });

        const builtError = mapToGraphQLError(error);

        expect(builtError.message).toBe(UnknownErrorCode.UnknownError);
      }
    );

    it('should return unknown error when error is unknown but custom error is specified', () => {
      const error = new Error('Hello');

      const builtError = mapToGraphQLError(
        error,
        UnknownErrorCode.CanUnregisterPlatformUnknownError
      );

      const isApolloErrorInstance = isInstance(builtError);
      expect(isApolloErrorInstance).toBeTruthy();

      expect(builtError.data.http_status).toBe(500);
      expect(builtError.data.genre).toBe(ErrorCategory.Technical);
      expect(builtError.message).toBe(
        UnknownErrorCode.CanUnregisterPlatformUnknownError
      );
    });
  });
});
