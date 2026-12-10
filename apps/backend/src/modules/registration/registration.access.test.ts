import { toGlobalId } from 'graphql-relay/node/node.js';
import { v4 as uuidv4 } from 'uuid';
import { describe, vi } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import { SERVICES, TEST_ORGANIZATIONS } from '../../../tests/tests.const';
import {
  PlatformConfigurationStatus,
  PlatformIdentifier,
  PlatformKeyEnrollmentStatus,
} from '../../__generated__/resolvers-types';
import { RegistrationApp } from './registration.app';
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
