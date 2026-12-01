import type { ApolloServerPlugin, GraphQLRequestContext } from '@apollo/server';
import {
  type DirectiveNode,
  type DocumentNode,
  type OperationDefinitionNode,
  valueFromASTUntyped,
} from 'graphql';
import type { Mutation } from '../../__generated__/resolvers-types';
import {
  AuditResult,
  type AuditTarget,
  logAudit,
} from '../../utils/audit-log.util';
import { ErrorCode, UnknownErrorCode } from '../../utils/error/error.code';
import { ErrorType } from '../../utils/error/error.type';
import type { GraphqlResponseError } from '../../utils/rate-limit.util';
import { rootFieldNodes } from '../graphql-root-fields';
import { Context } from './log';

type JsonRecord = Record<string, unknown>;

interface AuditedMutation {
  // Picks the identifiers of what the call touched, from the arguments the client sent and, on a success, from the
  // data answered. Each value is named here: an argument is never logged as a whole (a password, a token secret)
  target: (args: JsonRecord, data: JsonRecord | undefined) => AuditTarget;
}

const asRecord = (value: unknown): JsonRecord | undefined =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as JsonRecord)
    : undefined;

const asString = (value: unknown): string | undefined =>
  typeof value === 'string' ? value : undefined;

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

// A list of names (capabilities, ids), joined: the line bounds its length
const joined = (value: unknown): string | undefined =>
  Array.isArray(value)
    ? value.filter((item) => typeof item === 'string').join(',')
    : undefined;

const userTarget: AuditedMutation['target'] = (args, data) => ({
  user_email: asEmail(input(args).email),
  user_id: asString(asRecord(data)?.id),
});
const userIdTarget: AuditedMutation['target'] = (args) => ({
  user_id: asString(args.id),
});
const organizationIdTarget: AuditedMutation['target'] = (args) => ({
  organization_id: asString(args.id),
});
const membershipTarget: AuditedMutation['target'] = (args) => ({
  user_id: asString(args.user_id),
  organization_id: asString(args.organization_id),
});
const bulkMembershipTarget: AuditedMutation['target'] = (args) => ({
  user_count: sizeOf(input(args).ids),
  excluded_count: sizeOf(input(args).excludedIds),
});
const bundleGroupsTarget: AuditedMutation['target'] = (args) => ({
  service_instance_id: asString(args.serviceInstanceId),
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
      user_id: asString(asRecord(data)?.id),
    }),
  },
  resetPassword: { target: () => ({}) },
  changeSelectedOrganization: {
    target: (args) => ({ organization_id: asString(args.organization_id) }),
  },
  requestTransferPersonalSpace: {
    target: (args) => ({ new_email: asEmail(args.new_email) }),
  },
  transferPersonalSpace: {
    target: (args) => ({ request_id: asString(args.requestId) }),
  },
  // Users
  addUser: { target: userTarget },
  adminAddUser: { target: userTarget },
  adminEditUser: { target: userIdTarget },
  editUserCapabilities: {
    target: (args) => ({
      user_id: asString(args.id),
      capabilities: joined(input(args).capabilities),
    }),
  },
  deleteUser: { target: userIdTarget },
  // Organizations and their members
  addOrganization: {
    target: (args, data) => ({
      organization_id: asString(asRecord(data)?.id),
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
      service_instance_id: asString(input(args).service_instance_id),
      organization_ids: joined(input(args).organization_id),
    }),
  },
  updateSubscription: {
    target: (args) => ({ subscription_id: asString(args.subscription_id) }),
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
      service_instance_id: asString(args.service_instance_id),
      subscription_id: asString(input(args).subscription_id),
      user_count: sizeOf(input(args).email),
      capabilities: joined(input(args).capabilities),
    }),
  },
  editUserService: {
    target: (args) => ({
      service_instance_id: asString(args.service_instance_id),
      user_service_id: asString(input(args).userServiceId),
      capabilities: joined(input(args).capabilities),
    }),
  },
  addCapabilitiesToUserServices: {
    target: (args) => ({
      service_instance_id: asString(args.service_instance_id),
      user_service_count: sizeOf(input(args).userServiceIds),
      capabilities: joined(input(args).capabilities),
    }),
  },
  deleteUserServices: {
    target: (args) => ({
      service_instance_id: asString(args.service_instance_id),
      user_service_count: sizeOf(input(args).userServiceIds),
    }),
  },
  // Platforms
  registerPlatform: {
    target: (args) => {
      const platform = asRecord(input(args).platform);
      return {
        platform_id: asString(platform?.id),
        platform_url: asOrigin(platform?.url),
        platform_identifier: asString(input(args).identifier),
        organization_id: asString(input(args).organizationId),
      };
    },
  },
  unregisterPlatform: {
    target: (args) => ({
      platform_id: asString(input(args).platformId),
      platform_identifier: asString(input(args).identifier),
    }),
  },
  adminUnregisterPlatform: {
    target: (args) => ({
      service_instance_id: asString(args.serviceInstanceId),
    }),
  },
  // The token it hands out is a secret and is never read here
  refreshUserPlatformToken: { target: () => ({}) },
  // API tokens
  createApiToken: {
    target: (args, data) => ({
      organization_id: asString(input(args).organization_id),
      api_token_name: asString(input(args).name),
      api_token_scope: asString(input(args).scope),
      api_token_id: asString(asRecord(asRecord(data)?.api_token)?.id),
    }),
  },
  revokeApiToken: {
    target: (args) => ({ api_token_id: asString(args.id) }),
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

// Whether a `@skip` or `@include` keeps the selection: a skipped field runs nothing and answers nothing, and is not
// audited as a call that failed. A variable is read from what the client sent
const isSelectedBy =
  (variables: JsonRecord | undefined) =>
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
 * untyped (a variable keeps the raw value the client sent). A response key is audited once, as it executes once: the
 * same field written a few hundred times is valid GraphQL and would otherwise write a few hundred lines.
 */
export const findAuditedFields = (
  operation: OperationDefinitionNode,
  document: DocumentNode,
  variables: JsonRecord | undefined
): AuditedField[] => {
  if (operation.operation !== 'mutation') {
    return [];
  }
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

/**
 * One audit line per audited mutation of a request, whatever happened: executed, refused by its guard, failed in its
 * resolver or refused before it ran (a malformed variable). Plugin level on purpose: a resolver-level wrapper would
 * miss the calls the guard or the `@auth` directive refuse.
 */
export const auditPlugin: ApolloServerPlugin<Context> = {
  async requestDidStart() {
    let audited: AuditedField[] = [];
    return {
      async didResolveOperation({
        operation,
        document,
        request,
      }: GraphQLRequestContext<Context>) {
        audited =
          operation && document
            ? findAuditedFields(operation, document, request.variables)
            : [];
      },
      async willSendResponse({ response, contextValue }) {
        if (audited.length === 0 || response.body.kind !== 'single') {
          return;
        }
        const { data, errors } = response.body.singleResult;
        for (const { responseKey, action, config, args } of audited) {
          const failure = errors?.find(
            (error) => !error.path || error.path[0] === responseKey
          );
          const result = asRecord(data)?.[responseKey];
          logAudit({
            action,
            result:
              failure || result === undefined || result === null
                ? AuditResult.Failure
                : AuditResult.Success,
            target: config.target(args, asRecord(result)),
            actor: contextValue?.user,
            errorCode: failure && auditErrorCode(failure),
          });
        }
      },
    };
  },
};
