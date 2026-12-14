import { UserLoadUserBy } from '../../model/user';
import { ServiceCapabilityArgs } from './validator/service-capability.validator';

export type AuthFn = (user: UserLoadUserBy) => boolean;

// The message of a field or an operation the @auth directive refuses for a missing capability. A field that checks
// its caller itself (User.country) refuses with it too, so that every refused field reads the same
export const UNAUTHENTICATED_MESSAGE =
  'Not authorized: You are not authenticated';

export const ROLE_REQUIREMENTS_NOT_MET_MESSAGE =
  'Not authorized: The provided role does not meet schema requirements';

export enum RoleType {
  PORTAL = 'PORTAL',
  ORGA = 'ORGA',
}

export type RoleFn = (
  user: UserLoadUserBy,
  roleRequiredInSchema: Record<RoleType, string[]>
) => boolean;

export type ServiceFn = (
  user: UserLoadUserBy,
  args: ServiceCapabilityArgs,
  roleRequiredInSchema: string[]
) => Promise<boolean>;
