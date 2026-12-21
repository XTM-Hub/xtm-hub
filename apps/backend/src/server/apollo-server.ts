import { ApolloServer } from '@apollo/server';
import {
  ApolloServerErrorCode,
  unwrapResolverError,
} from '@apollo/server/errors';
import { ApolloServerPluginLandingPageDisabled } from '@apollo/server/plugin/disabled';
import { ApolloServerPluginDrainHttpServer } from '@apollo/server/plugin/drainHttpServer';
import { ApolloServerPluginLandingPageLocalDefault } from '@apollo/server/plugin/landingPage/default';
import { isInstance as isCustomApolloError } from 'apollo-errors';
import type { GraphQLFormattedError, GraphQLSchema } from 'graphql';
import { Server } from 'http';
import { apiTokenPlugin } from '../modules/api-token/api-token.plugin';
import { isDatabaseDataException } from '../utils/error/error-guard.util';
import {
  BadRequestErrorCode,
  ErrorCode,
  UnknownErrorCode,
} from '../utils/error/error.code';
import { ErrorType } from '../utils/error/error.type';
import { auditPlugin } from './apollo-plugins/audit';
import { Context, errorLoggingPlugin } from './apollo-plugins/log';
import { operationMetricsPlugin } from './apollo-plugins/metrics';
import { validationErrorThrottlePlugin } from './apollo-plugins/validation-error-throttle';
import { QUERY_LIMIT_RULES } from './graphql-query-limits';
import { removeSuggestionHint } from './schema-details';

const REQUEST_ERROR_CODES = new Set<string>(
  Object.values(ApolloServerErrorCode).filter(
    (code) => code !== ApolloServerErrorCode.INTERNAL_SERVER_ERROR
  )
);
const CLIENT_ERROR_MESSAGES = new Set<string>([
  ...Object.values(ErrorCode),
  ...Object.values(UnknownErrorCode),
]);

const isKnownClientError = (error: unknown) =>
  isCustomApolloError(error) ||
  (error instanceof Error && CLIENT_ERROR_MESSAGES.has(error.message));

// Not `instanceof GraphQLError`: graphql ships a CommonJS and an ESM build, and Apollo may load the other one
const wrappedErrorOf = (error: unknown) =>
  error instanceof Error && 'originalError' in error
    ? error.originalError
    : undefined;

const isClientSafeError = (
  formattedError: GraphQLFormattedError,
  originalError: unknown
) => {
  if (!formattedError.path) {
    const code = formattedError.extensions?.code;
    if (typeof code === 'string' && REQUEST_ERROR_CODES.has(code)) {
      return true;
    }
    // A plugin refusal before any resolver (apiTokenPlugin) has no path: Apollo wraps it, keeping ours as the cause
    return isKnownClientError(wrappedErrorOf(originalError));
  }
  return isKnownClientError(originalError);
};

interface CreateApolloServerOptions {
  schema: GraphQLSchema;
  // Introspection, landing page, stack traces and graphql-js "Did you mean" hints all reveal the schema
  exposeSchemaDetails: boolean;
  httpServer?: Server;
}

export const createApolloServer = ({
  schema,
  exposeSchemaDetails,
  httpServer,
}: CreateApolloServerOptions) =>
  new ApolloServer<Context>({
    schema,
    csrfPrevention: true,
    validationRules: QUERY_LIMIT_RULES,
    // Covers the variable coercion errors too, which graphql 17 also fills with "Did you mean" hints
    validationOptions: { hideSuggestions: !exposeSchemaDetails },
    introspection: exposeSchemaDetails,
    includeStacktraceInErrorResponses: exposeSchemaDetails,
    formatError: (formattedError, error) => {
      const originalError = unwrapResolverError(error);
      // A database refusal of a value the client sent (a malformed uuid) that no resolver mapped: still a client error
      if (isDatabaseDataException(originalError)) {
        return {
          message: BadRequestErrorCode.InvalidInput,
          locations: formattedError.locations,
          path: formattedError.path,
          extensions: { code: ErrorType.BadRequest },
        };
      }
      if (!isClientSafeError(formattedError, originalError)) {
        return {
          message: UnknownErrorCode.UnknownError,
          locations: formattedError.locations,
          path: formattedError.path,
          extensions: { code: UnknownErrorCode.UnknownError },
        };
      }
      const message = exposeSchemaDetails
        ? formattedError.message
        : removeSuggestionHint(formattedError.message);
      // Otherwise Apollo overrides extensions code with INTERNAL_SERVER_ERROR
      const code = (originalError as { extensions?: { code?: string } } | null)
        ?.extensions?.code;
      if (code) {
        return {
          ...formattedError,
          message,
          extensions: { ...formattedError.extensions, code },
        };
      }
      return { ...formattedError, message };
    },
    plugins: [
      ...(httpServer
        ? [ApolloServerPluginDrainHttpServer({ httpServer })]
        : []),
      exposeSchemaDetails
        ? ApolloServerPluginLandingPageLocalDefault({
            includeCookies: true,
            variables: {},
          })
        : ApolloServerPluginLandingPageDisabled(),
      errorLoggingPlugin(),
      auditPlugin,
      validationErrorThrottlePlugin,
      operationMetricsPlugin,
      apiTokenPlugin,
    ],
  });
