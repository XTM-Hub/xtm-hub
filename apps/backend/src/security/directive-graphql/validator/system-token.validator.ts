import { GraphQLFieldResolver } from 'graphql';
import { PortalCapability } from '../../../__generated__/resolvers-types';
import { requestContext } from '../../../context/request.context';
import { PortalContext } from '../../../model/portal-context';
import { ForbiddenAccess } from '../../../utils/error/error.util';
import { buildScopedSystemUser } from '../../machine-user';
import { isValidSystemToken } from '../../util/hashed-token';
import { SYSTEM_TOKEN_HEADER } from '../../util/token-headers';

export const SYSTEM_TOKEN_DIRECTIVE_NAME = 'system_token';

export type SystemTokenDirectiveArgs = {
  portalCapa?: PortalCapability[];
};

type ResolverArgumentValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | ResolverArgumentValue[]
  | { [key: string]: ResolverArgumentValue };

type ResolverFn = GraphQLFieldResolver<
  object | null,
  PortalContext,
  Record<string, ResolverArgumentValue>
>;

export const extractSystemToken = (context: PortalContext): string | null => {
  return (context.req?.headers?.[SYSTEM_TOKEN_HEADER] as string) || null;
};

export const validateSystemToken = (context: PortalContext): boolean => {
  const token = extractSystemToken(context);
  const isValid = isValidSystemToken(token);

  if (!isValid) {
    throw ForbiddenAccess('Invalid system token attempt');
  }

  return isValid;
};

export const createSystemTokenResolver = (
  originalResolve: ResolverFn,
  directiveArgs: SystemTokenDirectiveArgs = {}
): ResolverFn => {
  return async function secureResolver(source, args, portalContext, info) {
    validateSystemToken(portalContext);

    const scopedSystemUser = buildScopedSystemUser(
      directiveArgs.portalCapa ?? []
    );

    const enhancedContext: PortalContext = {
      ...portalContext,
      user: scopedSystemUser,
    };
    requestContext.update({
      user: scopedSystemUser,
    });

    return originalResolve(source, args, enhancedContext, info);
  };
};
