import { GraphQLFieldResolver } from 'graphql';
import { PortalContext } from '../../model/portal-context';
import { UserDomain } from '../../modules/organization-management/user/user-domain/user.domain';
import {
  ForbiddenAccess,
  UnauthenticatedAccess,
} from '../../utils/error/error.util';
import { AuthFn, RoleFn, RoleType, ServiceFn } from './directive.model';

type ResolverArgumentValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | ResolverArgumentValue[]
  | { [key: string]: ResolverArgumentValue };

type ResolverArgs = {
  service_instance_id?: string;
  subscription_id?: string;
  serviceInstanceId?: string;
} & Record<string, ResolverArgumentValue>;

export type ResolverFn = GraphQLFieldResolver<
  object | null,
  PortalContext,
  ResolverArgs
>;

/**
 * Creates a field resolver with authentication and authorization checks
 */
export const createSecureFieldResolver = (
  originalResolve: ResolverFn,
  context: {
    isAuthenticatedFn: AuthFn;
    hasCapabilityFn: RoleFn;
    hasServiceCapabilityFn: ServiceFn;
    authDirective?: { portalCapa?: string[]; orgaCapa?: string[] };
    serviceCapaDirective?: { requires?: string[] };
  }
): ResolverFn => {
  return async function secureResolver(source, args, portalContext, info) {
    const { user } = portalContext;
    const {
      isAuthenticatedFn,
      hasCapabilityFn,
      hasServiceCapabilityFn,
      authDirective,
      serviceCapaDirective,
    } = context;

    // Load user capabilities if not already loaded
    if (user && !user.capabilities) {
      user.capabilities = await UserDomain.getCapabilities(user.id);
    }

    // Authentication check
    if (authDirective && !isAuthenticatedFn(user)) {
      throw UnauthenticatedAccess('Not authorized: You are not authenticated');
    }

    // `@auth` defaults its lists to [], which a bare `@auth` carries as empty arrays: only a
    // non-empty list asks for a role capability that can stand in for the service capability
    const requiresRoleCapability =
      !!authDirective?.portalCapa?.length || !!authDirective?.orgaCapa?.length;

    if (authDirective && requiresRoleCapability && serviceCapaDirective) {
      const portalCapabilitiesRequired = authDirective.portalCapa || [];
      const orgaCapabilitiesRequired = authDirective.orgaCapa || [];
      const hasRoleCapability = hasCapabilityFn(user, {
        [RoleType.PORTAL]: portalCapabilitiesRequired,
        [RoleType.ORGA]: orgaCapabilitiesRequired,
      });
      const serviceCapabilitiesRequired = serviceCapaDirective.requires || [];
      const hasServiceCapability = await hasServiceCapabilityFn(
        user,
        args,
        serviceCapabilitiesRequired
      );

      if (!hasRoleCapability && !hasServiceCapability) {
        throw ForbiddenAccess(
          'Not authorized: The provided role does not meet schema requirements and you do not have access to this service'
        );
      }

      return originalResolve(source, args, portalContext, info);
    }

    // Authorization check
    if (authDirective) {
      const portalCapabilitiesRequired = authDirective.portalCapa || [];
      const orgaCapabilitiesRequired = authDirective.orgaCapa || [];
      if (
        !hasCapabilityFn(user, {
          [RoleType.PORTAL]: portalCapabilitiesRequired,
          [RoleType.ORGA]: orgaCapabilitiesRequired,
        })
      ) {
        throw ForbiddenAccess(
          'Not authorized: The provided role does not meet schema requirements'
        );
      }
    }

    // Service capability check
    if (serviceCapaDirective) {
      const serviceCapabilitiesRequired = serviceCapaDirective.requires || [];
      const hasCapability = await hasServiceCapabilityFn(
        user,
        args,
        serviceCapabilitiesRequired
      );

      if (!hasCapability) {
        throw ForbiddenAccess(
          "Not authorized: You don't have access to this service"
        );
      }
    }

    // Execute original resolver
    return originalResolve(source, args, portalContext, info);
  };
};
