import { ApolloServerPlugin } from '@apollo/server';
import type { DocumentNode, OperationDefinitionNode } from 'graphql';
import {
  ApiTokenScope,
  type Mutation,
} from '../../__generated__/resolvers-types';
import { Context } from '../../server/apollo-plugins/log';
import { rootFieldNodes } from '../../server/graphql-root-fields';
import { logApp } from '../../utils/app-logger.util';
import { ForbiddenErrorCode } from '../../utils/error/error.code';
import { mapToGraphQLError } from '../../utils/error/error.mapping';
import { getApiTokenAuthentication } from './api-token.auth';

/**
 * Mutations no token runs, whatever its scope: they act on the caller's own account, or issue a credential that would
 * outlive the token. Only for the mutations of modules not yet migrated to `sessionCallerGuard`, which declares it on
 * the operation. `revokeApiToken` and `unregisterPlatform` stay allowed: they only ever reduce access. Typed with the
 * generated Mutation fields, so a misspelled name does not compile.
 */
export const API_TOKEN_DENIED_FIELDS: ReadonlySet<string> = new Set<
  Exclude<keyof Mutation, '__typename'>
>([
  // Organization and sessions
  'changeSelectedOrganization',
  'login',
  'logout',
  // Credentials
  'addUser', // its password creates a local login that outlives the token
  'refreshUserPlatformToken',
  'registerPlatform',
  'resetPassword',
  // Profile and personal space
  'editMeUser',
  'uploadUserPicture',
  'requestTransferPersonalSpace',
  'transferPersonalSpace',
]);

/**
 * The root fields an operation runs, fragments included: `mutation { ...F } fragment F on Mutation { logout }` runs
 * logout as surely as `mutation { logout }`. A field a directive skips still counts: a refusal errs on the safe side.
 */
export const operationRootFields = (
  operation: OperationDefinitionNode,
  document: DocumentNode
): string[] =>
  rootFieldNodes(operation, document).map((field) => field.name.value);

// Why a token of this scope may not run this operation, or null when it may
export const apiTokenOperationRefusal = (
  scope: ApiTokenScope,
  operationType: OperationDefinitionNode['operation'],
  fields: string[]
): ForbiddenErrorCode | null => {
  if (operationType !== 'mutation') {
    return null;
  }
  if (fields.some((field) => API_TOKEN_DENIED_FIELDS.has(field))) {
    return ForbiddenErrorCode.NotAllowedWithApiToken;
  }
  if (scope === ApiTokenScope.Read) {
    return ForbiddenErrorCode.ReadOnlyApiToken;
  }
  return null;
};

/**
 * The scope of a token is enforced on the operation, before any resolver: a read token runs no mutation, and no token
 * runs the operations of API_TOKEN_DENIED_FIELDS. One audit line per call names the token and the operation.
 */
export const apiTokenPlugin: ApolloServerPlugin<Context> = {
  async requestDidStart({ contextValue }) {
    const authentication = getApiTokenAuthentication(contextValue.req);
    if (!authentication) {
      return {};
    }
    return {
      async didResolveOperation({ operation, operationName, document }) {
        if (!operation) {
          throw mapToGraphQLError(ForbiddenErrorCode.ForbiddenAccess);
        }
        const fields = operationRootFields(operation, document);
        logApp.info('API token call', {
          api_token_id: authentication.token.id,
          user_id: authentication.user.id,
          organization_id: authentication.token.organization_id,
          operation_type: operation.operation,
          operation_name: operationName ?? null,
          fields,
        });
        const refusal = apiTokenOperationRefusal(
          authentication.token.scope,
          operation.operation,
          fields
        );
        if (refusal) {
          throw mapToGraphQLError(refusal);
        }
      },
    };
  },
};
