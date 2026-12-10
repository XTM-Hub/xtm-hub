import { describe, expect, it } from 'vitest';
import { TEST_ORGANIZATIONS } from '../../tests/tests.const';
import {
  OrganizationCapability,
  PortalCapability,
} from '../__generated__/resolvers-types';
import Organization from '../model/kanel/public/Organization';
import {
  PLATFORM_USER_EMAIL,
  PLATFORM_USER_UUID,
  SYSTEM_USER_UUID,
} from '../portal.const';
import {
  buildPlatformUser,
  buildScopedSystemUser,
  NO_ORGANIZATION_CAPABILITIES,
  PLATFORM_REGISTRATION_CAPABILITIES,
} from './machine-user';

const ORGANIZATION = {
  id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
  name: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
} as Organization;

describe('buildScopedSystemUser', () => {
  it('should build the system user holding exactly the given capabilities when capabilities are given', () => {
    // Given
    const capabilities = [
      PortalCapability.GenerateManifest,
      PortalCapability.ManageDeployment,
    ];

    // When
    const user = buildScopedSystemUser(capabilities);

    // Then
    expect(user).toMatchObject({
      id: SYSTEM_USER_UUID,
      capabilities: [
        { name: PortalCapability.GenerateManifest },
        { name: PortalCapability.ManageDeployment },
      ],
      selected_org_capabilities: [],
      organization_capabilities: [],
    });
  });

  it('should build the system user without any capability when none is given', () => {
    // Given no capability

    // When
    const user = buildScopedSystemUser();

    // Then
    expect(user.capabilities).toEqual([]);
  });
});

describe('buildPlatformUser', () => {
  it('should build the platform user of the organization holding the platform registration capability', () => {
    // When
    const user = buildPlatformUser(
      ORGANIZATION,
      PLATFORM_REGISTRATION_CAPABILITIES
    );

    // Then
    expect(user).toMatchObject({
      id: PLATFORM_USER_UUID,
      email: PLATFORM_USER_EMAIL,
      selected_organization_id: ORGANIZATION.id,
      organizations: [ORGANIZATION],
      capabilities: [],
      roles_portal: [],
      organization_capabilities: [
        {
          organization: ORGANIZATION,
          capabilities: [OrganizationCapability.ManagePlatformRegistration],
        },
      ],
      selected_org_capabilities: [
        OrganizationCapability.ManagePlatformRegistration,
      ],
    });
  });

  it('should build the platform user of the organization without any capability when given none', () => {
    // When
    const user = buildPlatformUser(ORGANIZATION, NO_ORGANIZATION_CAPABILITIES);

    // Then
    expect(user).toMatchObject({
      id: PLATFORM_USER_UUID,
      email: PLATFORM_USER_EMAIL,
      selected_organization_id: ORGANIZATION.id,
      organizations: [ORGANIZATION],
      capabilities: [],
      roles_portal: [],
      organization_capabilities: [
        { organization: ORGANIZATION, capabilities: [] },
      ],
      selected_org_capabilities: [],
    });
  });
});
