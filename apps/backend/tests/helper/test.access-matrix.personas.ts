import {
  ApiTokenScope,
  OrganizationCapability,
  PortalCapability,
  ServiceRestriction,
} from '../../src/__generated__/resolvers-types';
import type { RolePortalId } from '../../src/model/kanel/public/RolePortal';
import type { UserId } from '../../src/model/kanel/public/User';
import type { PlatformAuthenticationErrorCode } from '../../src/modules/security-management/token/platform-authentication.util';
import type { DenialCode } from '../../src/security/guarded/guard.types';
import {
  ForbiddenErrorCode,
  UnauthenticatedErrorCode,
} from '../../src/utils/error/error.code';
import { ACCESS_MATRIX } from '../tests.const';

// Pure part of the access matrix: no database, so that a unit test can check it

type FixedPersona =
  | 'anonymous'
  | 'filigranMember'
  | 'secondOrgaAdmin'
  | 'platformAdmin'
  | 'system'
  | 'platform'
  | 'platform.assertion'
  | 'platform.refusedAssertion'
  | 'otherPortalCapabilitiesHolder'
  | 'otherOrganizationCapabilitiesHolder'
  | 'serviceStranger'
  | 'otherServiceCapabilitiesHolder'
  | 'filigranMember.token'
  | 'secondOrgaAdmin.token';

export type ServiceCapability =
  ServiceRestriction.Access | ServiceRestriction.ManageAccess;

type HolderPersona =
  | `holds:portal:${PortalCapability}`
  | `holds:organization:${OrganizationCapability}`
  | `holds:service:${ServiceCapability}`;

// Built if and only if `expected` lists it, for the fixtures that prove something with it
type OptionalPersona = 'otherFiligranMember';

export type Persona =
  FixedPersona | OptionalPersona | HolderPersona | `${HolderPersona}.token`;

const OPTIONAL_PERSONAS: readonly OptionalPersona[] = ['otherFiligranMember'];

// The platform codes are thrown with themselves as `extensions.code`, not an error family
export type AccessOutcome =
  'allowed' | DenialCode | PlatformAuthenticationErrorCode;

export interface AccessMatrixCapabilities {
  portal?: PortalCapability[];
  organization?: OrganizationCapability[];
  service?: ServiceCapability[];
}

type CapabilityKind = keyof AccessMatrixCapabilities;

const POOLS: Record<CapabilityKind, readonly unknown[]> = {
  portal: ACCESS_MATRIX.PORTAL_HOLDERS,
  organization: ACCESS_MATRIX.ORGANIZATION_HOLDER_USER_IDS,
  service: ACCESS_MATRIX.SERVICE_HOLDER_USER_IDS,
};

const SERVICE_CAPABILITIES: ServiceCapability[] = [
  ServiceRestriction.Access,
  ServiceRestriction.ManageAccess,
];

const holderPersonasOf = ({
  portal = [],
  organization = [],
  service = [],
}: AccessMatrixCapabilities): HolderPersona[] => [
  ...portal.map((capability) => `holds:portal:${capability}` as const),
  ...organization.map(
    (capability) => `holds:organization:${capability}` as const
  ),
  ...service.map((capability) => `holds:service:${capability}` as const),
];

// Every required persona of a run. The service personas need the instance of a service capability,
// and the token of filigranMember is only worth a call when no capability tells the tokens apart
export const personasOf = (
  capabilities: AccessMatrixCapabilities = {}
): Persona[] => {
  const holders = holderPersonasOf(capabilities);
  return [
    'anonymous',
    'filigranMember',
    'secondOrgaAdmin',
    'platformAdmin',
    'system',
    'platform',
    'platform.assertion',
    'platform.refusedAssertion',
    'otherPortalCapabilitiesHolder',
    'otherOrganizationCapabilitiesHolder',
    ...(capabilities.service?.length
      ? (['serviceStranger', 'otherServiceCapabilitiesHolder'] as const)
      : []),
    ...(holders.length === 0 ? (['filigranMember.token'] as const) : []),
    'secondOrgaAdmin.token',
    ...holders,
    ...holders.map((holder) => `${holder}.token` as const),
  ];
};

// The optional personas the run builds: the ones `expected` lists
export const optionalPersonasOf = (
  expected: Partial<Record<Persona, AccessOutcome>>
): OptionalPersona[] =>
  OPTIONAL_PERSONAS.filter((persona) => persona in expected);

export const assertEveryPersonaListed = (
  personas: readonly Persona[],
  expected: Partial<Record<Persona, AccessOutcome>>
) => {
  const listed = Object.keys(expected);
  const missing = personas.filter((persona) => !listed.includes(persona));
  const unknown = listed.filter(
    (persona) =>
      !(personas as readonly string[]).includes(persona) &&
      !(OPTIONAL_PERSONAS as readonly string[]).includes(persona)
  );
  if (missing.length === 0 && unknown.length === 0) {
    return;
  }
  throw new Error(
    [
      'The access matrix expects every persona it builds, and only those.',
      missing.length > 0 && `Missing from expected: ${missing.join(', ')}.`,
      unknown.length > 0 && `Not built by this run: ${unknown.join(', ')}.`,
    ]
      .filter(Boolean)
      .join(' ')
  );
};

export const isTokenPersona = (
  persona: Persona
): persona is Extract<Persona, `${string}.token`> => persona.endsWith('.token');

// The holder a token persona is the token of
export const holderOfToken = (
  persona: Extract<Persona, `${string}.token`>
): Exclude<Persona, `${string}.token`> =>
  persona.slice(0, -'.token'.length) as Exclude<Persona, `${string}.token`>;

// The admin scope keeps the organization and the non-BYPASS portal capabilities of its user. The read_write scope drops
// them but keeps the service access: the realistic token of a service user
export const tokenScopeOf = (persona: Persona): ApiTokenScope =>
  persona.startsWith('holds:service:')
    ? ApiTokenScope.ReadWrite
    : ApiTokenScope.Admin;

const assertCapabilities = <C extends string>(
  kind: CapabilityKind,
  listed: readonly C[]
) => {
  const pool = POOLS[kind].length;
  if (listed.length > pool) {
    throw new Error(
      `capabilities.${kind} lists ${listed.length} capabilities, the seeded pool of holders has ${pool}`
    );
  }
  const duplicate = listed.find(
    (value, index) => listed.indexOf(value) < index
  );
  if (duplicate) {
    throw new Error(`capabilities.${kind} lists ${duplicate} twice`);
  }
};

const without = <C>(all: readonly C[], excluded: readonly C[]): C[] =>
  all.filter((capability) => !excluded.includes(capability));

export interface PortalGrant {
  userId: UserId;
  roleId: RolePortalId;
  capabilities: PortalCapability[];
}
export interface OrganizationGrant {
  userId: UserId;
  capabilities: OrganizationCapability[];
}
interface ServiceGrant {
  userId: UserId;
  capabilities: ServiceCapability[];
}
export interface Grants<G> {
  holders: (G & { persona: HolderPersona })[];
  other: G;
}

// `grantable` is every CapabilityPortal row: a capability without one (the system token scopes) cannot be held by a user
export const portalGrantsOf = (
  grantable: readonly PortalCapability[],
  listed: readonly PortalCapability[] = []
): Grants<PortalGrant> => {
  assertCapabilities('portal', listed);
  for (const capability of listed) {
    if (capability === PortalCapability.Bypass) {
      throw new Error(
        'capabilities.portal cannot list BYPASS: platformAdmin holds it'
      );
    }
    if (!grantable.includes(capability)) {
      throw new Error(
        `capabilities.portal lists ${capability}, which has no CapabilityPortal row: no user can hold it`
      );
    }
  }
  return {
    holders: listed.map((capability, index) => ({
      persona: `holds:portal:${capability}` as const,
      userId: ACCESS_MATRIX.PORTAL_HOLDERS[index]!.USER_ID,
      roleId: ACCESS_MATRIX.PORTAL_HOLDERS[index]!.ROLE_ID,
      capabilities: [capability],
    })),
    other: {
      userId: ACCESS_MATRIX.USERS.OTHER_PORTAL_CAPABILITIES_HOLDER.ID,
      roleId: ACCESS_MATRIX.USERS.OTHER_PORTAL_CAPABILITIES_HOLDER.ROLE_ID,
      capabilities: without(grantable, [PortalCapability.Bypass, ...listed]),
    },
  };
};

export const organizationGrantsOf = (
  listed: readonly OrganizationCapability[] = []
): Grants<OrganizationGrant> => {
  assertCapabilities('organization', listed);
  return {
    holders: listed.map((capability, index) => ({
      persona: `holds:organization:${capability}` as const,
      userId: ACCESS_MATRIX.ORGANIZATION_HOLDER_USER_IDS[index]!,
      capabilities: [capability],
    })),
    other: {
      userId: ACCESS_MATRIX.USERS.OTHER_ORGANIZATION_CAPABILITIES_HOLDER.ID,
      capabilities: without(Object.values(OrganizationCapability), [
        OrganizationCapability.AdministrateOrganization,
        ...listed,
      ]),
    },
  };
};

export const serviceGrantsOf = (
  listed: readonly ServiceCapability[] = []
): Grants<ServiceGrant> => {
  assertCapabilities('service', listed);
  return {
    holders: listed.map((capability, index) => ({
      persona: `holds:service:${capability}` as const,
      userId: ACCESS_MATRIX.SERVICE_HOLDER_USER_IDS[index]!,
      capabilities: [capability],
    })),
    other: {
      userId: ACCESS_MATRIX.USERS.OTHER_SERVICE_CAPABILITIES_HOLDER.ID,
      capabilities: without(SERVICE_CAPABILITIES, listed),
    },
  };
};

// The personas built by an operation with no capabilities option and no service instance
type BaselinePersona =
  | 'anonymous'
  | 'filigranMember'
  | 'filigranMember.token'
  | 'secondOrgaAdmin'
  | 'secondOrgaAdmin.token'
  | 'platformAdmin'
  | 'system'
  | 'platform'
  | 'platform.assertion'
  | 'platform.refusedAssertion'
  | 'otherPortalCapabilitiesHolder'
  | 'otherOrganizationCapabilitiesHolder';

const UNAUTHENTICATED = UnauthenticatedErrorCode.Unauthenticated;
const FORBIDDEN = ForbiddenErrorCode.ForbiddenAccess;

// The machine callers of a guard that only lets users in: none of them is a user
export const MACHINES_REFUSED = {
  system: UNAUTHENTICATED,
  platform: UNAUTHENTICATED,
  'platform.assertion': UNAUTHENTICATED,
  'platform.refusedAssertion': UNAUTHENTICATED,
} as const satisfies Partial<Record<BaselinePersona, AccessOutcome>>;

// The outcomes of the guards that do not depend on the operation. An operation that differs spreads its constant and
// overrides the differing personas
export const EXPECTED_ACCESS = {
  // @Public()
  PUBLIC: {
    anonymous: 'allowed',
    filigranMember: 'allowed',
    'filigranMember.token': 'allowed',
    secondOrgaAdmin: 'allowed',
    'secondOrgaAdmin.token': 'allowed',
    platformAdmin: 'allowed',
    system: 'allowed',
    platform: 'allowed',
    'platform.assertion': 'allowed',
    'platform.refusedAssertion': 'allowed',
    otherPortalCapabilitiesHolder: 'allowed',
    otherOrganizationCapabilitiesHolder: 'allowed',
  },
  // loggedInGuard()
  LOGGED_IN: {
    anonymous: UNAUTHENTICATED,
    filigranMember: 'allowed',
    'filigranMember.token': 'allowed',
    secondOrgaAdmin: 'allowed',
    'secondOrgaAdmin.token': 'allowed',
    platformAdmin: 'allowed',
    ...MACHINES_REFUSED,
    otherPortalCapabilitiesHolder: 'allowed',
    otherOrganizationCapabilitiesHolder: 'allowed',
  },
  // bypassOnlyGuard()
  PLATFORM_ADMIN_ONLY: {
    anonymous: UNAUTHENTICATED,
    filigranMember: FORBIDDEN,
    'filigranMember.token': FORBIDDEN,
    secondOrgaAdmin: FORBIDDEN,
    'secondOrgaAdmin.token': FORBIDDEN,
    platformAdmin: 'allowed',
    ...MACHINES_REFUSED,
    otherPortalCapabilitiesHolder: FORBIDDEN,
    otherOrganizationCapabilitiesHolder: FORBIDDEN,
  },
  // systemCallerGuard([...])
  SYSTEM_ONLY: {
    anonymous: UNAUTHENTICATED,
    filigranMember: UNAUTHENTICATED,
    'filigranMember.token': UNAUTHENTICATED,
    secondOrgaAdmin: UNAUTHENTICATED,
    'secondOrgaAdmin.token': UNAUTHENTICATED,
    platformAdmin: UNAUTHENTICATED,
    system: 'allowed',
    platform: UNAUTHENTICATED,
    'platform.assertion': UNAUTHENTICATED,
    'platform.refusedAssertion': UNAUTHENTICATED,
    otherPortalCapabilitiesHolder: UNAUTHENTICATED,
    otherOrganizationCapabilitiesHolder: UNAUTHENTICATED,
  },
  // platformCallerGuard({ credential })
  PLATFORM_ONLY: {
    anonymous: UNAUTHENTICATED,
    filigranMember: UNAUTHENTICATED,
    'filigranMember.token': UNAUTHENTICATED,
    secondOrgaAdmin: UNAUTHENTICATED,
    'secondOrgaAdmin.token': UNAUTHENTICATED,
    platformAdmin: UNAUTHENTICATED,
    system: UNAUTHENTICATED,
    platform: 'allowed',
    'platform.assertion': 'allowed',
    'platform.refusedAssertion':
      UnauthenticatedErrorCode.PlatformAssertionInvalid,
    otherPortalCapabilitiesHolder: UNAUTHENTICATED,
    otherOrganizationCapabilitiesHolder: UNAUTHENTICATED,
  },
} as const satisfies Record<string, Record<BaselinePersona, AccessOutcome>>;
