import { describe, expect, it } from 'vitest';
import {
  ApiTokenScope,
  OrganizationCapability,
  PortalCapability,
  ServiceRestriction,
} from '../../src/__generated__/resolvers-types';
import {
  ForbiddenErrorCode,
  UnauthenticatedErrorCode,
} from '../../src/utils/error/error.code';
import { ACCESS_MATRIX } from '../tests.const';
import {
  assertEveryPersonaListed,
  EXPECTED_ACCESS,
  holderOfToken,
  optionalPersonasOf,
  organizationGrantsOf,
  personasOf,
  portalGrantsOf,
  serviceGrantsOf,
  tokenScopeOf,
} from './test.access-matrix.personas';

const GRANTABLE_PORTAL_CAPABILITIES = [
  PortalCapability.Bypass,
  PortalCapability.ModifyTrials,
  PortalCapability.ReadTrials,
  PortalCapability.ReadSaasMetrics,
];

describe('personasOf', () => {
  it('should build the fixed personas and the two tokens of an operation with no capability', () => {
    // When
    const personas = personasOf();

    // Then
    expect(personas).toEqual([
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
      'filigranMember.token',
      'secondOrgaAdmin.token',
    ]);
  });

  it('should build one holder and its token per listed capability, and drop the token of filigranMember', () => {
    // When
    const personas = personasOf({
      portal: [PortalCapability.ReadTrials],
      organization: [OrganizationCapability.ManageAccess],
    });

    // Then
    expect(personas).toEqual([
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
      'secondOrgaAdmin.token',
      'holds:portal:READ_TRIALS',
      'holds:organization:MANAGE_ACCESS',
      'holds:portal:READ_TRIALS.token',
      'holds:organization:MANAGE_ACCESS.token',
    ]);
  });

  it('should tell the organization and the service MANAGE_ACCESS apart and add the service personas', () => {
    // When
    const personas = personasOf({
      organization: [OrganizationCapability.ManageAccess],
      service: [ServiceRestriction.ManageAccess],
    });

    // Then
    expect(personas).toEqual(
      expect.arrayContaining([
        'serviceStranger',
        'otherServiceCapabilitiesHolder',
        'holds:organization:MANAGE_ACCESS',
        'holds:service:MANAGE_ACCESS',
        'holds:organization:MANAGE_ACCESS.token',
        'holds:service:MANAGE_ACCESS.token',
      ])
    );
    expect(new Set(personas).size).toBe(personas.length);
  });
});

describe('assertEveryPersonaListed', () => {
  const personas = personasOf();
  const everyPersona = Object.fromEntries(
    personas.map((persona) => [
      persona,
      UnauthenticatedErrorCode.Unauthenticated,
    ])
  );

  it('should accept an expected that lists exactly the personas', () => {
    // When / Then
    expect(() =>
      assertEveryPersonaListed(personas, everyPersona)
    ).not.toThrow();
  });

  it('should name the persona missing from expected', () => {
    // Given
    const { platformAdmin: _platformAdmin, ...withoutPlatformAdmin } =
      everyPersona;

    // When / Then
    expect(() =>
      assertEveryPersonaListed(personas, withoutPlatformAdmin)
    ).toThrow('Missing from expected: platformAdmin.');
  });

  it('should name the persona the run does not build', () => {
    // When / Then
    expect(() =>
      assertEveryPersonaListed(personas, {
        ...everyPersona,
        serviceStranger: ForbiddenErrorCode.ForbiddenAccess,
      })
    ).toThrow('Not built by this run: serviceStranger.');
  });

  it('should name both the missing and the unknown personas', () => {
    // Given
    const { anonymous: _anonymous, ...withoutAnonymous } = everyPersona;

    // When / Then
    expect(() =>
      assertEveryPersonaListed(personas, {
        ...withoutAnonymous,
        'holds:portal:READ_TRIALS': 'allowed',
      })
    ).toThrow(
      'Missing from expected: anonymous. Not built by this run: holds:portal:READ_TRIALS.'
    );
  });
});

describe('optional personas', () => {
  const personas = personasOf();
  const everyPersona = Object.fromEntries(
    personas.map((persona) => [
      persona,
      UnauthenticatedErrorCode.Unauthenticated,
    ])
  );

  it('should build an optional persona that expected lists', () => {
    // When
    const optional = optionalPersonasOf({
      ...everyPersona,
      otherFiligranMember: ForbiddenErrorCode.ForbiddenAccess,
    });

    // Then
    expect(optional).toEqual(['otherFiligranMember']);
  });

  it('should not build an optional persona that expected does not list', () => {
    // When / Then
    expect(optionalPersonasOf(everyPersona)).toEqual([]);
  });

  it('should accept an expected that lists the required personas and an optional one', () => {
    // When / Then
    expect(() =>
      assertEveryPersonaListed(personas, {
        ...everyPersona,
        otherFiligranMember: ForbiddenErrorCode.ForbiddenAccess,
      })
    ).not.toThrow();
  });

  it('should refuse a name that is neither required nor optional', () => {
    // Given
    const withUnknownName = {
      ...everyPersona,
      otherFiligranMember: ForbiddenErrorCode.ForbiddenAccess,
      'otherFiligranMember.token': ForbiddenErrorCode.ForbiddenAccess,
    };

    // When / Then
    expect(() => assertEveryPersonaListed(personas, withUnknownName)).toThrow(
      'Not built by this run: otherFiligranMember.token.'
    );
  });

  it('should still name a required persona that is missing when an optional one is listed', () => {
    // Given
    const { platformAdmin: _platformAdmin, ...withoutPlatformAdmin } =
      everyPersona;

    // When / Then
    expect(() =>
      assertEveryPersonaListed(personas, {
        ...withoutPlatformAdmin,
        otherFiligranMember: ForbiddenErrorCode.ForbiddenAccess,
      })
    ).toThrow('Missing from expected: platformAdmin.');
  });
});

describe('tokens of the personas', () => {
  it.each([
    { persona: 'filigranMember.token', scope: ApiTokenScope.Admin },
    { persona: 'secondOrgaAdmin.token', scope: ApiTokenScope.Admin },
    { persona: 'holds:portal:READ_TRIALS.token', scope: ApiTokenScope.Admin },
    {
      persona: 'holds:organization:MANAGE_ACCESS.token',
      scope: ApiTokenScope.Admin,
    },
    {
      persona: 'holds:service:MANAGE_ACCESS.token',
      scope: ApiTokenScope.ReadWrite,
    },
  ] as const)('should give $persona the $scope scope', ({ persona, scope }) => {
    // When / Then
    expect(tokenScopeOf(persona)).toBe(scope);
  });

  it('should find the holder behind a token persona', () => {
    // When / Then
    expect(holderOfToken('holds:service:ACCESS.token')).toBe(
      'holds:service:ACCESS'
    );
  });
});

describe('portalGrantsOf', () => {
  it('should give each listed capability to its own holder, and that capability only', () => {
    // When
    const { holders } = portalGrantsOf(GRANTABLE_PORTAL_CAPABILITIES, [
      PortalCapability.ReadTrials,
      PortalCapability.ModifyTrials,
    ]);

    // Then
    expect(holders).toMatchObject([
      {
        persona: 'holds:portal:READ_TRIALS',
        userId: ACCESS_MATRIX.PORTAL_HOLDERS[0]!.USER_ID,
        roleId: ACCESS_MATRIX.PORTAL_HOLDERS[0]!.ROLE_ID,
        capabilities: [PortalCapability.ReadTrials],
      },
      {
        persona: 'holds:portal:MODIFY_TRIALS',
        userId: ACCESS_MATRIX.PORTAL_HOLDERS[1]!.USER_ID,
        roleId: ACCESS_MATRIX.PORTAL_HOLDERS[1]!.ROLE_ID,
        capabilities: [PortalCapability.ModifyTrials],
      },
    ]);
  });

  it('should give the other holder every grantable capability but BYPASS and the listed ones', () => {
    // When
    const { other } = portalGrantsOf(GRANTABLE_PORTAL_CAPABILITIES, [
      PortalCapability.ReadTrials,
    ]);

    // Then
    expect(other).toMatchObject({
      userId: ACCESS_MATRIX.USERS.OTHER_PORTAL_CAPABILITIES_HOLDER.ID,
      roleId: ACCESS_MATRIX.USERS.OTHER_PORTAL_CAPABILITIES_HOLDER.ROLE_ID,
      capabilities: [
        PortalCapability.ModifyTrials,
        PortalCapability.ReadSaasMetrics,
      ],
    });
  });

  it('should refuse a capability no CapabilityPortal row backs', () => {
    // When / Then
    expect(() =>
      portalGrantsOf(GRANTABLE_PORTAL_CAPABILITIES, [
        PortalCapability.GenerateManifest,
      ])
    ).toThrow(
      'capabilities.portal lists GENERATE_MANIFEST, which has no CapabilityPortal row'
    );
  });

  it('should refuse BYPASS, which platformAdmin holds', () => {
    // When / Then
    expect(() =>
      portalGrantsOf(GRANTABLE_PORTAL_CAPABILITIES, [PortalCapability.Bypass])
    ).toThrow('capabilities.portal cannot list BYPASS');
  });

  it('should refuse a list longer than the pool of holders', () => {
    // Given
    const grantable = [
      ...GRANTABLE_PORTAL_CAPABILITIES,
      PortalCapability.ManageDeployment,
    ];

    // When / Then
    expect(() =>
      portalGrantsOf(grantable, [
        PortalCapability.ReadTrials,
        PortalCapability.ModifyTrials,
        PortalCapability.ReadSaasMetrics,
        PortalCapability.ManageDeployment,
      ])
    ).toThrow(
      'capabilities.portal lists 4 capabilities, the seeded pool of holders has 3'
    );
  });

  it('should refuse a capability listed twice', () => {
    // When / Then
    expect(() =>
      portalGrantsOf(GRANTABLE_PORTAL_CAPABILITIES, [
        PortalCapability.ReadTrials,
        PortalCapability.ReadTrials,
      ])
    ).toThrow('capabilities.portal lists READ_TRIALS twice');
  });
});

describe('organizationGrantsOf', () => {
  it('should give each listed capability to its own holder, and that capability only', () => {
    // When
    const { holders } = organizationGrantsOf([
      OrganizationCapability.ManageAccess,
      OrganizationCapability.AdministrateOrganization,
    ]);

    // Then
    expect(holders).toEqual([
      {
        persona: 'holds:organization:MANAGE_ACCESS',
        userId: ACCESS_MATRIX.ORGANIZATION_HOLDER_USER_IDS[0],
        capabilities: [OrganizationCapability.ManageAccess],
      },
      {
        persona: 'holds:organization:ADMINISTRATE_ORGANIZATION',
        userId: ACCESS_MATRIX.ORGANIZATION_HOLDER_USER_IDS[1],
        capabilities: [OrganizationCapability.AdministrateOrganization],
      },
    ]);
  });

  it('should give the other holder every capability but ADMINISTRATE_ORGANIZATION and the listed ones', () => {
    // When
    const { other } = organizationGrantsOf([
      OrganizationCapability.ManageAccess,
    ]);

    // Then
    expect(other).toEqual({
      userId: ACCESS_MATRIX.USERS.OTHER_ORGANIZATION_CAPABILITIES_HOLDER.ID,
      capabilities: [
        OrganizationCapability.ManagePlatformRegistration,
        OrganizationCapability.ManageSubscription,
      ],
    });
  });

  it('should give the other holder the three capabilities below ADMINISTRATE_ORGANIZATION when it is the listed one', () => {
    // When
    const { other } = organizationGrantsOf([
      OrganizationCapability.AdministrateOrganization,
    ]);

    // Then
    expect(other.capabilities).toEqual([
      OrganizationCapability.ManageAccess,
      OrganizationCapability.ManagePlatformRegistration,
      OrganizationCapability.ManageSubscription,
    ]);
  });
});

describe('serviceGrantsOf', () => {
  it('should give the other holder the supported capability that is not listed', () => {
    // When
    const { holders, other } = serviceGrantsOf([
      ServiceRestriction.ManageAccess,
    ]);

    // Then
    expect(holders).toEqual([
      {
        persona: 'holds:service:MANAGE_ACCESS',
        userId: ACCESS_MATRIX.SERVICE_HOLDER_USER_IDS[0],
        capabilities: [ServiceRestriction.ManageAccess],
      },
    ]);
    expect(other).toEqual({
      userId: ACCESS_MATRIX.USERS.OTHER_SERVICE_CAPABILITIES_HOLDER.ID,
      capabilities: [ServiceRestriction.Access],
    });
  });

  it('should give the other holder no capability when both are listed', () => {
    // When
    const { other } = serviceGrantsOf([
      ServiceRestriction.Access,
      ServiceRestriction.ManageAccess,
    ]);

    // Then
    expect(other.capabilities).toEqual([]);
  });
});

describe('EXPECTED_ACCESS', () => {
  it.each(Object.entries(EXPECTED_ACCESS))(
    'should list exactly the personas built with no option and no service instance in %s',
    (_name, expected) => {
      // When / Then
      expect(Object.keys(expected).sort()).toEqual([...personasOf()].sort());
      expect(() =>
        assertEveryPersonaListed(personasOf(), expected)
      ).not.toThrow();
    }
  );
});
