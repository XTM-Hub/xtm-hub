import type { ApolloServerPlugin, GraphQLRequestContext } from '@apollo/server';
import {
  type DirectiveNode,
  type DocumentNode,
  getOperationAST,
  type OperationDefinitionNode,
  valueFromASTUntyped,
} from 'graphql';
import { fromGlobalId } from 'graphql-relay/node/node.js';
import type { Mutation } from '../../__generated__/resolvers-types';
import type { UserLoadUserBy } from '../../model/user';
import {
  AuditResult,
  type AuditTarget,
  logAudit,
} from '../../utils/audit-log.util';
import { ErrorCode, UnknownErrorCode } from '../../utils/error/error.code';
import { ErrorType } from '../../utils/error/error.type';
import type { GraphqlResponseError } from '../../utils/rate-limit.util';
import { isUuid } from '../../utils/uuid.util';
import { rootFieldNodes } from '../graphql-root-fields';
import { Context } from './log';

type JsonRecord = Record<string, unknown>;

interface AuditedMutation {
  // Picks the identifiers of what the call touched, from the arguments of the call and, on a success, from the data
  // its resolver returned. Each value is named here: an argument is never logged as a whole (a password, a token secret)
  target: (args: JsonRecord, data: JsonRecord | undefined) => AuditTarget;
}

const asRecord = (value: unknown): JsonRecord | undefined =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as JsonRecord)
    : undefined;

const asString = (value: unknown): string | undefined =>
  typeof value === 'string' ? value : undefined;

// The longest identifier read: a uuid, or a Relay global id wrapping one with a type name
// The credential a platform registration holds, as the audit log records it.
const AuditedPlatformCredential = {
  PublicKey: 'public_key',
  Token: 'token',
} as const;

const MAX_ID_LENGTH = 200;

/**
 * An identifier, always as its uuid: a uuid as it is, a Relay global id (`base64("Type:uuid")`) as the uuid it wraps.
 * Anything else is dropped, so a secret the client put in an id argument never reaches the line, and the same object
 * is logged under the same value whichever form the client sent
 */
export const asId = (value: unknown): string | undefined => {
  const text = asString(value);
  if (text === undefined || text.length > MAX_ID_LENGTH) {
    return undefined;
  }
  if (isUuid(text)) {
    return text;
  }
  const { id } = fromGlobalId(text);
  return isUuid(id) ? id : undefined;
};

// Free text the client typed is logged only when it has the shape it is meant to have: a password typed in the email
// field, or a secret in the userinfo of a URL, never reaches the line
const EMAIL_SHAPE = /^[^\s@]{1,64}@[^\s@]{1,255}$/;
const asEmail = (value: unknown): string | undefined => {
  const text = asString(value);
  return text !== undefined && EMAIL_SHAPE.test(text) ? text : undefined;
};
// The origin of a URL (scheme, host, port): its userinfo, path and query are dropped
const asOrigin = (value: unknown): string | undefined => {
  const text = asString(value);
  if (text === undefined || !URL.canParse(text)) {
    return undefined;
  }
  const { origin } = new URL(text);
  return origin === 'null' ? undefined : origin;
};

const input = (args: JsonRecord) => asRecord(args.input) ?? {};

// The size of a list the client sent, never the list: its ids, emails or filters are not written
const sizeOf = (value: unknown): string | undefined =>
  Array.isArray(value) ? String(value.length) : undefined;

// A list of names (capabilities), joined: the line bounds its length
const joined = (value: unknown): string | undefined =>
  Array.isArray(value)
    ? value.filter((item) => typeof item === 'string').join(',')
    : undefined;

// A list of identifiers, each as its uuid, joined: anything that is not an id is dropped
const joinedIds = (value: unknown): string | undefined =>
  Array.isArray(value)
    ? value.flatMap((item) => asId(item) ?? []).join(',')
    : undefined;

const userTarget: AuditedMutation['target'] = (args, data) => ({
  user_email: asEmail(input(args).email),
  user_id: asId(asRecord(data)?.id),
});
const userIdTarget: AuditedMutation['target'] = (args) => ({
  user_id: asId(args.id),
});
const organizationIdTarget: AuditedMutation['target'] = (args) => ({
  organization_id: asId(args.id),
});
const membershipTarget: AuditedMutation['target'] = (args) => ({
  user_id: asId(args.user_id),
  organization_id: asId(args.organization_id),
});
const bulkMembershipTarget: AuditedMutation['target'] = (args) => ({
  user_count: sizeOf(input(args).ids),
  excluded_count: sizeOf(input(args).excludedIds),
});
const bundleGroupsTarget: AuditedMutation['target'] = (args) => ({
  service_instance_id: asId(args.serviceInstanceId),
  user_count: sizeOf(input(args).userIds ?? args.userIds),
});

/**
 * The mutations that leave an audit line, success or failure: those that change who can sign in, what an account
 * or a group of users is allowed to do, which organization they belong to, and the credentials of the platforms and
 * the API tokens. Typed with the generated Mutation fields, so a misspelled name does not compile.
 */
export const AUDITED_MUTATIONS: Partial<
  Record<Exclude<keyof Mutation, '__typename'>, AuditedMutation>
> = {
  // Sign-in and the session. The password is never read
  login: {
    target: (args, data) => ({
      user_email: asEmail(args.email),
      user_id: asId(asRecord(data)?.id),
    }),
  },
  resetPassword: { target: () => ({}) },
  changeSelectedOrganization: {
    target: (args) => ({ organization_id: asId(args.organization_id) }),
  },
  requestTransferPersonalSpace: {
    target: (args) => ({ new_email: asEmail(args.new_email) }),
  },
  transferPersonalSpace: {
    target: (args) => ({ request_id: asId(args.requestId) }),
  },
  // Users
  addUser: { target: userTarget },
  adminAddUser: { target: userTarget },
  adminEditUser: { target: userIdTarget },
  editUserCapabilities: {
    target: (args) => ({
      user_id: asId(args.id),
      capabilities: joined(input(args).capabilities),
    }),
  },
  deleteUser: { target: userIdTarget },
  // Organizations and their members
  addOrganization: {
    target: (args, data) => ({
      organization_id: asId(asRecord(data)?.id),
      organization_name: asString(input(args).name),
    }),
  },
  editOrganization: { target: organizationIdTarget },
  deleteOrganization: { target: organizationIdTarget },
  acceptPendingUserInOrganization: { target: membershipTarget },
  removePendingUserFromOrganization: { target: membershipTarget },
  removeUserFromOrganization: { target: membershipTarget },
  bulkAcceptPendingUserInOrganization: { target: bulkMembershipTarget },
  bulkRemovePendingUserFromOrganization: { target: bulkMembershipTarget },
  // Roles, groups and the capabilities they grant
  addRolePortal: {
    target: (args) => ({
      role_name: asString(input(args).name),
      capabilities: joined(input(args).capabilities),
    }),
  },
  updateRolePortal: {
    target: (args) => ({
      role_name: asString(args.name),
      capabilities: joined(input(args).capabilities),
    }),
  },
  deleteRolePortal: { target: (args) => ({ role_name: asString(args.name) }) },
  addSSOGroupRolePortal: {
    target: (args) => ({
      sso_group: asString(input(args).ssoGroup),
      role_name: asString(input(args).rolePortal),
    }),
  },
  updateSSOGroupRolePortal: {
    target: (args) => ({
      sso_group: asString(args.ssoGroup),
      role_name: asString(args.rolePortal),
    }),
  },
  deleteSSOGroupRolePortal: {
    target: (args) => ({
      sso_group: asString(input(args).ssoGroup),
      role_name: asString(input(args).rolePortal),
    }),
  },
  addUsersToBundleGroups: { target: bundleGroupsTarget },
  updateBundleUserGroups: { target: bundleGroupsTarget },
  removeUsersFromBundleGroups: { target: bundleGroupsTarget },
  // Subscriptions and the capabilities of the users of a service
  createSubscriptions: {
    target: (args) => ({
      service_instance_id: asId(input(args).service_instance_id),
      organization_ids: joinedIds(input(args).organization_id),
    }),
  },
  updateSubscription: {
    target: (args) => ({ subscription_id: asId(args.subscription_id) }),
  },
  deleteSubscriptions: {
    target: (args) => ({ subscription_count: sizeOf(args.subscription_ids) }),
  },
  addSubscriptionCapability: {
    target: (args) => ({
      subscription_count: sizeOf(input(args).subscriptionsId),
      capability_count: sizeOf(input(args).capabilitiesId),
    }),
  },
  addUserService: {
    target: (args) => ({
      service_instance_id: asId(args.service_instance_id),
      subscription_id: asId(input(args).subscription_id),
      user_count: sizeOf(input(args).email),
      capabilities: joined(input(args).capabilities),
    }),
  },
  editUserService: {
    target: (args) => ({
      service_instance_id: asId(args.service_instance_id),
      user_service_id: asId(input(args).userServiceId),
      capabilities: joined(input(args).capabilities),
    }),
  },
  addCapabilitiesToUserServices: {
    target: (args) => ({
      service_instance_id: asId(args.service_instance_id),
      user_service_count: sizeOf(input(args).userServiceIds),
      capabilities: joined(input(args).capabilities),
    }),
  },
  deleteUserServices: {
    target: (args) => ({
      service_instance_id: asId(args.service_instance_id),
      user_service_count: sizeOf(input(args).userServiceIds),
    }),
  },
  // Platforms
  registerPlatform: {
    target: (args) => {
      const platform = asRecord(input(args).platform);
      return {
        platform_id: asId(platform?.id),
        platform_url: asOrigin(platform?.url),
        platform_identifier: asString(input(args).identifier),
        organization_id: asId(input(args).organizationId),
        // Which credential the registration now holds: its public key, or a new token.
        credential: input(args).publicKey
          ? AuditedPlatformCredential.PublicKey
          : AuditedPlatformCredential.Token,
      };
    },
  },
  unregisterPlatform: {
    target: (args) => ({
      platform_id: asId(input(args).platformId),
      platform_identifier: asString(input(args).identifier),
    }),
  },
  adminUnregisterPlatform: {
    target: (args) => ({
      service_instance_id: asId(args.serviceInstanceId),
    }),
  },
  // The token it hands out is a secret and is never read here
  refreshUserPlatformToken: { target: () => ({}) },
  // Trades the token of a registration for a public key. The token, the key and the proof are never read; the
  // platform id of an instance enrollment comes from a header, so only the OpenAEV input carries one
  enrollPlatformKey: {
    target: (args) => ({
      platform_id: asId(input(args).platformId),
      tenant_count: sizeOf(input(args).tenants),
    }),
  },
  // API tokens
  createApiToken: {
    target: (args, data) => ({
      organization_id: asId(input(args).organization_id),
      api_token_name: asString(input(args).name),
      api_token_scope: asString(input(args).scope),
      api_token_id: asId(asRecord(asRecord(data)?.api_token)?.id),
    }),
  },
  revokeApiToken: {
    target: (args) => ({ api_token_id: asId(args.id) }),
  },
};

// The codes the API answers with: the only error messages written to an audit line as they are
const KNOWN_ERROR_CODES: ReadonlySet<string> = new Set<string>([
  ...Object.values(ErrorCode),
  ...Object.values(UnknownErrorCode),
]);

/**
 * The code a failed call is logged with: the API's own error code when the message is one, else the code of the
 * error (`GRAPHQL_VALIDATION_FAILED`, `BAD_USER_INPUT`). Never another message: validation messages repeat what the
 * client sent, a secret put in the wrong field of an input among it.
 */
export const auditErrorCode = ({
  message,
  extensions,
}: GraphqlResponseError): string =>
  KNOWN_ERROR_CODES.has(message)
    ? message
    : typeof extensions?.code === 'string'
      ? extensions.code
      : ErrorType.UnknownError;

interface AuditedField {
  responseKey: string;
  action: string;
  config: AuditedMutation;
  args: JsonRecord;
}

// The variables an operation runs with: what the client sent, and the default of each variable it left out.
// `$skip: Boolean = true` skips the field as surely as `{ "skip": true }`
const withDefaults = (
  operation: OperationDefinitionNode,
  variables: JsonRecord | undefined
): JsonRecord => {
  const values: JsonRecord = { ...variables };
  for (const { variable, defaultValue } of operation.variableDefinitions ??
    []) {
    const name = variable.name.value;
    if (defaultValue && !Object.hasOwn(values, name)) {
      values[name] = valueFromASTUntyped(defaultValue);
    }
  }
  return values;
};

// Whether a `@skip` or `@include` keeps the selection: a skipped field runs nothing and answers nothing, and is not
// audited as a call that failed. A variable is read from the variables of the operation, defaults included
const isSelectedBy =
  (variables: JsonRecord) =>
  ({ directives }: { directives?: readonly DirectiveNode[] }): boolean =>
    (directives ?? []).every((directive) => {
      const name = directive.name.value;
      if (name !== 'skip' && name !== 'include') {
        return true;
      }
      const condition = directive.arguments?.find(
        (argument) => argument.name.value === 'if'
      );
      const value =
        condition && valueFromASTUntyped(condition.value, variables);
      return name === 'skip' ? value !== true : value !== false;
    });

// The audit configuration of a mutation, undefined for one that is not audited
const auditedMutation = (name: string): AuditedMutation | undefined =>
  Object.hasOwn(AUDITED_MUTATIONS, name)
    ? AUDITED_MUTATIONS[name as keyof typeof AUDITED_MUTATIONS]
    : undefined;

/**
 * The audited root fields of a mutation, with the arguments the client wrote: literals and variables alike, read
 * untyped (a variable keeps the raw value the client sent, or its default). A response key is audited once, as it
 * executes once: the same field written a few hundred times is valid GraphQL and would otherwise write a few hundred
 * lines.
 */
export const findAuditedFields = (
  operation: OperationDefinitionNode,
  document: DocumentNode,
  sentVariables: JsonRecord | undefined
): AuditedField[] => {
  if (operation.operation !== 'mutation') {
    return [];
  }
  const variables = withDefaults(operation, sentVariables);
  const responseKeys = new Set<string>();
  return rootFieldNodes(operation, document, isSelectedBy(variables)).flatMap(
    (field) => {
      const action = field.name.value;
      const config = auditedMutation(action);
      if (!config) {
        return [];
      }
      const responseKey = field.alias?.value ?? action;
      if (responseKeys.has(responseKey)) {
        return [];
      }
      responseKeys.add(responseKey);
      const args = Object.fromEntries(
        (field.arguments ?? []).map((argument) => [
          argument.name.value,
          valueFromASTUntyped(argument.value, variables),
        ])
      );
      return [{ responseKey, action, config, args }];
    }
  );
};

interface AuditOutcome {
  result: AuditResult;
  // What the resolver returned, read by the targets on a success
  data?: JsonRecord;
  errorCode?: string;
}

// An audited root field that started executing: its coerced arguments, the caller at that moment and, once its
// resolver settled, its own outcome
interface ExecutedField {
  action: string;
  config: AuditedMutation;
  args: JsonRecord;
  actor: UserLoadUserBy | undefined;
  outcome?: AuditOutcome;
}

const outcomeOf = (error: Error | null, result: unknown): AuditOutcome => {
  if (error) {
    return {
      result: AuditResult.Failure,
      errorCode: auditErrorCode(error as GraphqlResponseError),
    };
  }
  return result === undefined || result === null
    ? { result: AuditResult.Failure }
    : { result: AuditResult.Success, data: asRecord(result) };
};

/**
 * One audit line per audited mutation of a request, whatever happened: executed, refused by its guard, failed in its
 * resolver, or refused before it ran (a malformed variable, a document that does not validate). Plugin level on
 * purpose: a resolver-level wrapper would miss the calls the guard or the `@auth` directive refuse.
 *
 * A field that executes is audited from its own execution (`willResolveField` wraps the `@auth` and `@Guarded`
 * wrappers too): its coerced arguments, the caller when it started (a `changeSelectedOrganization` earlier in the
 * request does not move it) and the outcome of its own resolver (a later non-null field that fails, nulling the whole
 * `data`, does not turn it into a failure). A field that never started is audited from the document, as a failure.
 */
export const auditPlugin: ApolloServerPlugin<Context> = {
  async requestDidStart() {
    // The audited fields the document selects, and the caller before anything ran
    let audited: AuditedField[] = [];
    let requestActor: UserLoadUserBy | undefined;
    const executed = new Map<string, ExecutedField>();
    return {
      async validationDidStart({ document, request, contextValue }) {
        return async (errors) => {
          // A document that does not validate runs nothing, and skips didResolveOperation
          if (!errors?.length || !document) {
            return;
          }
          const operation = getOperationAST(document, request.operationName);
          audited = operation
            ? findAuditedFields(operation, document, request.variables)
            : [];
          requestActor = contextValue?.user;
        };
      },
      async didResolveOperation({
        operation,
        document,
        request,
        contextValue,
      }: GraphQLRequestContext<Context>) {
        audited =
          operation && document
            ? findAuditedFields(operation, document, request.variables)
            : [];
        requestActor = contextValue?.user;
      },
      async executionDidStart() {
        return {
          willResolveField({ args, contextValue, info }) {
            if (
              info.path.prev !== undefined ||
              info.operation.operation !== 'mutation'
            ) {
              return;
            }
            const config = auditedMutation(info.fieldName);
            const responseKey = String(info.path.key);
            if (!config || executed.has(responseKey)) {
              return;
            }
            const field: ExecutedField = {
              action: info.fieldName,
              config,
              args: { ...args },
              actor: contextValue?.user,
            };
            executed.set(responseKey, field);
            return (error, result) => {
              field.outcome = outcomeOf(error, result);
            };
          },
        };
      },
      async willSendResponse({ response }) {
        if (
          (audited.length === 0 && executed.size === 0) ||
          response.body.kind !== 'single'
        ) {
          return;
        }
        const { data, errors } = response.body.singleResult;
        // The outcome read from the response, for a field whose resolver never settled
        const answered = (responseKey: string): AuditOutcome => {
          const failure = errors?.find(
            (error) => !error.path || error.path[0] === responseKey
          );
          const result = asRecord(data)?.[responseKey];
          return failure || result === undefined || result === null
            ? {
                result: AuditResult.Failure,
                errorCode: failure && auditErrorCode(failure),
              }
            : { result: AuditResult.Success, data: asRecord(result) };
        };
        for (const [responseKey, field] of executed) {
          const outcome = field.outcome ?? answered(responseKey);
          logAudit({
            action: field.action,
            result: outcome.result,
            target: field.config.target(field.args, outcome.data),
            actor: field.actor,
            errorCode: outcome.errorCode,
          });
        }
        for (const { responseKey, action, config, args } of audited) {
          if (executed.has(responseKey)) {
            continue;
          }
          // Never started: refused before execution, or not reached after an earlier field failed
          const { errorCode } = answered(responseKey);
          logAudit({
            action,
            result: AuditResult.Failure,
            target: config.target(args, undefined),
            actor: requestActor,
            errorCode,
          });
        }
      },
    };
  },
};
