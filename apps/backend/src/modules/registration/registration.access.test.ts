import { toGlobalId } from 'graphql-relay/node/node.js';
import { v4 as uuidv4 } from 'uuid';
import { describe, vi } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import { SERVICES, TEST_ORGANIZATIONS } from '../../../tests/tests.const';
import {
  PlatformConfigurationStatus,
  PlatformIdentifier,
  PlatformKeyEnrollmentStatus,
  PlatformRegistrationConnectivityStatus,
} from '../../__generated__/resolvers-types';
import { UnauthenticatedErrorCode } from '../../utils/error/error.code';
import { RegistrationApp } from './registration.app';
import { RegistrationConnectivityApp } from './registration.connectivity.app';
import { RegistrationDomain } from './registration.domain';
import { RegistrationEnrollKeyApp } from './registration.enroll-key.app';

// The matrix spies on the guarded function after prepare(), so fixtures made here are not counted
const createRegistration = async (title: string) => {
  const serviceInstance = await TestHelper.serviceInstance.create({
    service_definition_id: SERVICES.DEFINITIONS.OPENCTI_REGISTRATION.ID,
  });
  await TestHelper.subscription.create({
    organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
    service_instance_id: serviceInstance.id,
    start_date: new Date(),
  });
  const configuration = await TestHelper.platformConfiguration.create({
    service_instance_id: serviceInstance.id,
    platform_title: title,
  });
  return {
    configuration,
    cleanup: async () => {
      await TestHelper.platformConfiguration.delete({
        service_instance_id: serviceInstance.id,
      });
      await TestHelper.subscription.delete({
        service_instance_id: serviceInstance.id,
      });
      await TestHelper.serviceInstance.delete({ id: serviceInstance.id });
    },
  };
};

describe('adminRegisteredPlatforms query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query ($searchTerm: String) {
      adminRegisteredPlatforms(first: 10, searchTerm: $searchTerm) {
        totalCount
        edges { node { title status credential { kind } } }
      }
    }`,
    guarded: () => vi.spyOn(RegistrationDomain, 'loadAdminRegisteredPlatforms'),
    expected: TestHelper.expectedAccess.PLATFORM_ADMIN_ONLY,
    prepare: async () => {
      const title = `access-matrix-${uuidv4()}`;
      const { cleanup } = await createRegistration(title);
      return {
        variables: { searchTerm: title },
        expectedData: {
          adminRegisteredPlatforms: {
            totalCount: 1,
            edges: [
              {
                node: {
                  title,
                  status: PlatformConfigurationStatus.Active,
                  credential: { kind: 'token' },
                },
              },
            ],
          },
        },
        cleanup,
      };
    },
  });
});

describe('adminUnregisterPlatform mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($serviceInstanceId: ServiceInstanceId!) {
      adminUnregisterPlatform(serviceInstanceId: $serviceInstanceId) {
        success
      }
    }`,
    guarded: () => vi.spyOn(RegistrationApp, 'adminUnregisterPlatform'),
    expected: TestHelper.expectedAccess.PLATFORM_ADMIN_ONLY,
    prepare: async () => {
      const title = `access-matrix-${uuidv4()}`;
      const { configuration, cleanup } = await createRegistration(title);
      return {
        variables: {
          serviceInstanceId: toGlobalId(
            'ServiceInstance',
            configuration.service_instance_id
          ),
        },
        expectedData: {
          adminUnregisterPlatform: { success: true },
        },
        cleanup,
      };
    },
  });
});

// Public: the platform authenticates by itself, with the token of each registration and a proof of the key. Any caller
// reaches the mutation, and only that proof decides what it writes.
describe('enrollPlatformKey mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($input: EnrollPlatformKeyInput!) {
      enrollPlatformKey(input: $input) { status tenants { tenantId status } }
    }`,
    guarded: () => vi.spyOn(RegistrationEnrollKeyApp, 'enrollPlatformKey'),
    expected: TestHelper.expectedAccess.PUBLIC,
    prepare: async () => {
      const platformId = uuidv4();
      const tenantId = uuidv4();
      const caller = await TestHelper.platformCaller.create({
        serviceDefinitionId: SERVICES.DEFINITIONS.OPENAEV_REGISTRATION.ID,
        platformConfiguration: {
          platform_id: platformId,
          tenant_id: tenantId,
          tenant_name: 'My tenant',
        },
      });
      const key = await TestHelper.platformKey.create({
        platformId,
        tenantId,
        identifier: PlatformIdentifier.Openaev,
      });
      return {
        variables: {
          input: {
            platformId,
            tenants: [
              {
                tenantId,
                token: caller.token,
                publicKey: key.publicJwk,
                assertion: await key.sign(),
              },
            ],
          },
        },
        expectedData: {
          enrollPlatformKey: {
            status: null,
            tenants: [
              { tenantId, status: PlatformKeyEnrollmentStatus.Enrolled },
            ],
          },
        },
        // The platform personas call as this registration: the platform id of another one in the header is refused
        platform: {
          credentials: { platformId, token: caller.token },
          assertion: { sign: () => key.sign() },
        },
        cleanup: async () => {
          await TestHelper.platformAssertionJti.deleteAll(key.signedJtis);
          await caller.cleanup();
        },
      };
    },
  });
});

// An OpenAEV instance with two tenants: one still on its token, one that enrolled its key. The platform personas call
// as this instance: the token of the first tenant, an assertion signed with the key of the second.
const createOpenaevInstance = async () => {
  const platformId = uuidv4();
  const tokenTenant = await TestHelper.platformCaller.create({
    serviceDefinitionId: SERVICES.DEFINITIONS.OPENAEV_REGISTRATION.ID,
    platformConfiguration: {
      platform_id: platformId,
      tenant_id: uuidv4(),
      tenant_name: 'Token tenant',
    },
  });
  const keyedTenant = await TestHelper.keyedPlatformCaller.create({
    serviceDefinitionId: SERVICES.DEFINITIONS.OPENAEV_REGISTRATION.ID,
    platformConfiguration: {
      platform_id: platformId,
      tenant_id: uuidv4(),
      tenant_name: 'Keyed tenant',
    },
  });
  return {
    platformId,
    tokenTenant,
    keyedTenant,
    platform: {
      credentials: { platformId, token: tokenTenant.token },
      assertion: keyedTenant,
    },
    cleanup: async () => {
      await keyedTenant.cleanup();
      await tokenTenant.cleanup();
    },
  };
};

// Public: a token in the input or a signed call, never a session. A signature the Hub cannot read is refused before
// the refresh runs.
const REFRESH_ACCESS = {
  ...TestHelper.expectedAccess.PUBLIC,
  'platform.refusedAssertion':
    UnauthenticatedErrorCode.PlatformAssertionInvalid,
};

describe('refreshPlatformRegistrationConnectivityStatus mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($input: RefreshPlatformRegistrationConnectivityStatusInput!) {
      refreshPlatformRegistrationConnectivityStatus(input: $input) { status }
    }`,
    guarded: () =>
      vi.spyOn(
        RegistrationConnectivityApp,
        'refreshPlatformRegistrationConnectivityStatus'
      ),
    expected: REFRESH_ACCESS,
    prepare: async () => {
      const { platformId, tokenTenant, platform, cleanup } =
        await createOpenaevInstance();
      return {
        variables: {
          input: {
            platformId,
            token: tokenTenant.token,
            platformVersion: '7.260529.0',
          },
        },
        expectedData: {
          refreshPlatformRegistrationConnectivityStatus: {
            status: PlatformRegistrationConnectivityStatus.Active,
          },
        },
        platform,
        cleanup,
      };
    },
  });
});

describe('refreshPlatformRegistrationConnectivityStatusSingleTenant mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($input: RefreshPlatformRegistrationConnectivityStatusSingleTenantInput!) {
      refreshPlatformRegistrationConnectivityStatusSingleTenant(input: $input) { status }
    }`,
    guarded: () =>
      vi.spyOn(
        RegistrationConnectivityApp,
        'refreshPlatformRegistrationConnectivityStatusSingleTenant'
      ),
    // The assertion is signed with the key of the other tenant: one tenant's key never refreshes another
    expected: {
      ...REFRESH_ACCESS,
      'platform.assertion': UnauthenticatedErrorCode.PlatformAssertionInvalid,
    },
    prepare: async () => {
      const { platformId, tokenTenant, platform, cleanup } =
        await createOpenaevInstance();
      return {
        variables: {
          input: {
            platformId,
            token: tokenTenant.token,
            platformVersion: '7.260529.0',
            url: 'http://example.com',
            tenantId: tokenTenant.platformConfiguration.tenant_id,
            tenantName: 'Token tenant',
            platformIdentifier: PlatformIdentifier.Openaev,
          },
        },
        expectedData: {
          refreshPlatformRegistrationConnectivityStatusSingleTenant: {
            status: PlatformRegistrationConnectivityStatus.Active,
          },
        },
        platform,
        cleanup,
      };
    },
  });
});

describe('refreshPlatformRegistrationConnectivityStatusAllTenants mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($input: RefreshPlatformRegistrationConnectivityStatusAllTenantsInput!) {
      refreshPlatformRegistrationConnectivityStatusAllTenants(input: $input) { statuses { tenantId status } }
    }`,
    guarded: () =>
      vi.spyOn(
        RegistrationConnectivityApp,
        'refreshPlatformRegistrationConnectivityStatusAllTenants'
      ),
    expected: REFRESH_ACCESS,
    prepare: async () => {
      const { platformId, tokenTenant, keyedTenant, platform, cleanup } =
        await createOpenaevInstance();
      const tokenTenantId = tokenTenant.platformConfiguration.tenant_id;
      const keyedTenantId = keyedTenant.platformConfiguration.tenant_id;
      return {
        variables: {
          input: {
            platformId,
            platformVersion: '7.260529.0',
            platformIdentifier: PlatformIdentifier.Openaev,
            tenants: [
              {
                tenantId: tokenTenantId,
                tenantName: 'Token tenant',
                token: tokenTenant.token,
                url: 'http://example.com',
              },
              {
                tenantId: keyedTenantId,
                tenantName: 'Keyed tenant',
                url: 'http://example.com',
              },
            ],
          },
        },
        // Without a signature, the tenant that sends no token is not found
        expectedData: {
          refreshPlatformRegistrationConnectivityStatusAllTenants: {
            statuses: [
              {
                tenantId: tokenTenantId,
                status: PlatformRegistrationConnectivityStatus.Active,
              },
              {
                tenantId: keyedTenantId,
                status: PlatformRegistrationConnectivityStatus.NotFound,
              },
            ],
          },
        },
        // A signed call speaks for every tenant of the instance
        expectedDataByPersona: {
          'platform.assertion': {
            refreshPlatformRegistrationConnectivityStatusAllTenants: {
              statuses: [
                {
                  tenantId: tokenTenantId,
                  status: PlatformRegistrationConnectivityStatus.Active,
                },
                {
                  tenantId: keyedTenantId,
                  status: PlatformRegistrationConnectivityStatus.Active,
                },
              ],
            },
          },
        },
        platform,
        cleanup,
      };
    },
  });
});
