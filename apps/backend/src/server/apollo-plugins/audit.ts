import type { ApolloServerPlugin, GraphQLRequestContext } from '@apollo/server';
import {
  type DocumentNode,
  type FieldNode,
  type FragmentDefinitionNode,
  Kind,
  type OperationDefinitionNode,
  type SelectionSetNode,
  valueFromASTUntyped,
} from 'graphql';
import type { Mutation } from '../../__generated__/resolvers-types';
import {
  AuditResult,
  type AuditTarget,
  logAudit,
} from '../../utils/audit-log.util';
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

const input = (args: JsonRecord) => asRecord(args.input) ?? {};

/**
 * The mutations that leave an audit line, success or failure. Typed with the generated Mutation fields, so a
 * misspelled name does not compile.
 */
export const AUDITED_MUTATIONS: Partial<
  Record<Exclude<keyof Mutation, '__typename'>, AuditedMutation>
> = {
  addUser: {
    target: (args, data) => ({
      user_email: asString(input(args).email),
      user_id: asString(asRecord(data)?.id),
    }),
  },
  adminAddUser: {
    target: (args, data) => ({
      user_email: asString(input(args).email),
      user_id: asString(asRecord(data)?.id),
    }),
  },
  editUserCapabilities: {
    target: (args) => ({ user_id: asString(args.id) }),
  },
  deleteUser: {
    target: (args) => ({ user_id: asString(args.id) }),
  },
  registerPlatform: {
    target: (args) => {
      const platform = asRecord(input(args).platform);
      return {
        platform_id: asString(platform?.id),
        platform_url: asString(platform?.url),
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

interface AuditedField {
  responseKey: string;
  action: string;
  config: AuditedMutation;
  args: JsonRecord;
}

// The root fields of an operation with its fragments expanded, each once: a fragment cannot hide a mutation
const rootFieldNodes = (
  operation: OperationDefinitionNode,
  document: DocumentNode
): FieldNode[] => {
  const fragments = new Map<string, FragmentDefinitionNode>(
    document.definitions.flatMap((definition) =>
      definition.kind === Kind.FRAGMENT_DEFINITION
        ? [[definition.name.value, definition] as const]
        : []
    )
  );
  const visited = new Set<string>();
  const collect = (selectionSet: SelectionSetNode): FieldNode[] =>
    selectionSet.selections.flatMap((selection) => {
      if (selection.kind === Kind.FIELD) {
        return [selection];
      }
      if (selection.kind === Kind.INLINE_FRAGMENT) {
        return collect(selection.selectionSet);
      }
      const fragment = fragments.get(selection.name.value);
      if (!fragment || visited.has(selection.name.value)) {
        return [];
      }
      visited.add(selection.name.value);
      return collect(fragment.selectionSet);
    });
  return collect(operation.selectionSet);
};

const isAuditedAction = (
  name: string
): name is keyof typeof AUDITED_MUTATIONS =>
  Object.hasOwn(AUDITED_MUTATIONS, name);

/**
 * The audited root fields of a mutation, with the arguments the client wrote: literals and variables alike, read
 * untyped (a variable keeps the raw value the client sent).
 */
export const findAuditedFields = (
  operation: OperationDefinitionNode,
  document: DocumentNode,
  variables: JsonRecord | undefined
): AuditedField[] => {
  if (operation.operation !== 'mutation') {
    return [];
  }
  return rootFieldNodes(operation, document).flatMap((field) => {
    const action = field.name.value;
    if (!isAuditedAction(action)) {
      return [];
    }
    const config = AUDITED_MUTATIONS[action];
    if (!config) {
      return [];
    }
    const args = Object.fromEntries(
      (field.arguments ?? []).map((argument) => [
        argument.name.value,
        valueFromASTUntyped(argument.value, variables),
      ])
    );
    return [
      { responseKey: field.alias?.value ?? action, action, config, args },
    ];
  });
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
            errorCode: failure?.message,
          });
        }
      },
    };
  },
};
