import { UserLoadUserBy } from '../../model/user';
import { ServiceCapabilityArgs } from './validator/service-capability.validator';

export type AuthFn = (user: UserLoadUserBy) => boolean;

// One message for every field refused for a missing capability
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
