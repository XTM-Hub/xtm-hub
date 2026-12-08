import { v4 as uuidv4 } from 'uuid';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import { TEST_ORGANIZATIONS } from '../../../tests/tests.const';
import {
  DeploymentRequestHubStatus,
  DeploymentRequestPlatformRegion,
  DeploymentRequestPlatformState,
  DeploymentRequestSource,
  OrganizationCapability,
  PortalCapability,
} from '../../__generated__/resolvers-types';
import { DeploymentRequestId } from '../../model/kanel/public/DeploymentRequest';
import {
  ForbiddenErrorCode,
  NotFoundErrorCode,
  UnauthenticatedErrorCode,
} from '../../utils/error/error.code';
import { ErrorType } from '../../utils/error/error.type';
import { DeploymentApp } from './deployment.app';
import { DeploymentRequestDomain } from './deployment.domain';

const FILIGRAN = TEST_ORGANIZATIONS.FILIGRAN.ID;
const SECOND_ORGANIZATION = TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID;

const UNAUTHENTICATED = UnauthenticatedErrorCode.Unauthenticated;
const MISSING_CAPABILITY = ForbiddenErrorCode.MissingCapabilityOnOrganization;
const NOT_FOUND = NotFoundErrorCode.NotFound;

const PLATFORM_REGISTRATION = {
  organization: [
    OrganizationCapability.AdministrateOrganization,
    OrganizationCapability.ManagePlatformRegistration,
  ],
};

// A user of the persona matrix that holds one capability and its token. A holder is allowed whatever the organization
const PLATFORM_REGISTRATION_HOLDERS = {
  'holds:organization:ADMINISTRATE_ORGANIZATION': 'allowed',
  'holds:organization:ADMINISTRATE_ORGANIZATION.token': 'allowed',
  'holds:organization:MANAGE_PLATFORM_REGISTRATION': 'allowed',
  'holds:organization:MANAGE_PLATFORM_REGISTRATION.token': 'allowed',
} as const;

// secondOrgaAdmin acts on its own organization, the selected one: it is allowed the operations that do not name an
// organization other than the selected one
const PLATFORM_REGISTRATION_EXPECTED = {
  anonymous: UNAUTHENTICATED,
  filigranMember: MISSING_CAPABILITY,
  secondOrgaAdmin: 'allowed',
  'secondOrgaAdmin.token': 'allowed',
  platformAdmin: 'allowed',
  system: UNAUTHENTICATED,
  platform: UNAUTHENTICATED,
  'platform.assertion': UNAUTHENTICATED,
  'platform.refusedAssertion': UNAUTHENTICATED,
  otherPortalCapabilitiesHolder: MISSING_CAPABILITY,
  otherOrganizationCapabilitiesHolder: MISSING_CAPABILITY,
  ...PLATFORM_REGISTRATION_HOLDERS,
} as const;

const PORTAL_CAPABILITY_REFUSED = {
  anonymous: UNAUTHENTICATED,
  filigranMember: ForbiddenErrorCode.ForbiddenAccess,
  secondOrgaAdmin: ForbiddenErrorCode.ForbiddenAccess,
  'secondOrgaAdmin.token': ForbiddenErrorCode.ForbiddenAccess,
  platformAdmin: 'allowed',
  system: UNAUTHENTICATED,
  platform: UNAUTHENTICATED,
  'platform.assertion': UNAUTHENTICATED,
  'platform.refusedAssertion': UNAUTHENTICATED,
  otherPortalCapabilitiesHolder: ForbiddenErrorCode.ForbiddenAccess,
  otherOrganizationCapabilitiesHolder: ForbiddenErrorCode.ForbiddenAccess,
} as const;

// platformAdmin is BYPASS: allowed whatever the capability. The holder of the capability and its token are allowed too
const portalCapabilityExpected = <C extends PortalCapability>(capability: C) =>
  ({
    ...PORTAL_CAPABILITY_REFUSED,
    [`holds:portal:${capability}`]: 'allowed',
    [`holds:portal:${capability}.token`]: 'allowed',
  }) as typeof PORTAL_CAPABILITY_REFUSED &
    Record<`holds:portal:${C}` | `holds:portal:${C}.token`, 'allowed'>;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('deploymentRequests query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query { deploymentRequests(first: 10) { totalCount } }`,
    guarded: () => vi.spyOn(DeploymentApp, 'loadPlatformDeploymentRequests'),
    expected: TestHelper.expectedAccess.SYSTEM_ONLY,
    prepare: async () => {
      const { bundle } = await TestHelper.deploymentRequest.createBundle({
        bundle: { organization_requester_id: SECOND_ORGANIZATION },
      });
      return {
        variables: {},
        expectedData: { deploymentRequests: { totalCount: 1 } },
        cleanup: () => TestHelper.deploymentRequest.deleteBundle(bundle.id),
      };
    },
  });
});

describe('updateDeploymentRequest mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($input: UpdateDeploymentRequestInput!) {
      updateDeploymentRequest(input: $input) { hub_status actual_state }
    }`,
    guarded: () => vi.spyOn(DeploymentApp, 'updateDeploymentRequest'),
    expected: TestHelper.expectedAccess.SYSTEM_ONLY,
    prepare: async () => {
      const request =
        await TestHelper.deploymentRequest.createWithServiceInstanceAndSubscription(
          {
            organization_requester_id: SECOND_ORGANIZATION,
            actual_state: DeploymentRequestPlatformState.Unprovisioned,
          }
        );
      return {
        variables: {
          input: {
            id: request.id,
            actual_state: DeploymentRequestPlatformState.Provisioning,
          },
        },
        expectedData: {
          updateDeploymentRequest: {
            hub_status: DeploymentRequestHubStatus.Provisioning,
            actual_state: DeploymentRequestPlatformState.Provisioning,
          },
        },
        cleanup: () => TestHelper.deploymentRequest.deleteBundle(request.id),
      };
    },
  });
});

describe('deploymentRequestsAvailable query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query {
      deploymentRequestsAvailable { region availableCount capacity }
    }`,
    guarded: () => vi.spyOn(DeploymentApp, 'loadAvailableDeploymentRequests'),
    capabilities: {
      portal: [PortalCapability.ReadTrials],
      ...PLATFORM_REGISTRATION,
    },
    // anyOf: a caller with neither capability gets the organization denial
    expected: {
      ...PLATFORM_REGISTRATION_EXPECTED,
      'holds:portal:READ_TRIALS': 'allowed',
      'holds:portal:READ_TRIALS.token': 'allowed',
    },
    prepare: async () => {
      const availabilities = [
        [DeploymentRequestPlatformRegion.ApacAu, 10],
        [DeploymentRequestPlatformRegion.ApacSg, 10],
        [DeploymentRequestPlatformRegion.EuWest, 20],
        [DeploymentRequestPlatformRegion.UsEast, 20],
      ] as const;
      const initialQuotas = await Promise.all(
        availabilities.map(([region]) =>
          TestHelper.deploymentRequestQuota.load({ region })
        )
      );
      for (const [region, availability] of availabilities) {
        await TestHelper.deploymentRequestQuota.update(
          { region },
          { availability }
        );
      }
      return {
        variables: {},
        expectedData: {
          deploymentRequestsAvailable: availabilities.map(
            ([region, availability]) => ({
              region,
              availableCount: availability,
              capacity: availability,
            })
          ),
        },
        cleanup: async () => {
          for (const quota of initialQuotas) {
            if (quota) {
              await TestHelper.deploymentRequestQuota.update(
                { region: quota.region },
                { availability: quota.availability }
              );
            }
          }
        },
      };
    },
  });
});

describe('deploymentRequestsList query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query {
      deploymentRequestsList(first: 10, orderBy: request_date, orderMode: asc) {
        totalCount
      }
    }`,
    guarded: () => vi.spyOn(DeploymentRequestDomain, 'loadDeploymentRequests'),
    capabilities: { portal: [PortalCapability.ReadTrials] },
    expected: portalCapabilityExpected(PortalCapability.ReadTrials),
    prepare: async () => {
      const { bundle } = await TestHelper.deploymentRequest.createBundle({
        bundle: { organization_requester_id: SECOND_ORGANIZATION },
      });
      return {
        variables: {},
        expectedData: { deploymentRequestsList: { totalCount: 1 } },
        cleanup: () => TestHelper.deploymentRequest.deleteBundle(bundle.id),
      };
    },
  });
});

describe('platformTrialStatus query', () => {
  const OPERATION = `query ($organizationId: OrganizationId!) {
    platformTrialStatus(organizationId: $organizationId) {
      isBlacklisted
      hub_status
    }
  }`;
  const executeAs = TestHelper.useGraphqlAs();

  // The organization is named by the argument: membership of it is the only way in, platformAdmin included
  TestHelper.expectAccessMatrix({
    operation: OPERATION,
    guarded: () => vi.spyOn(DeploymentApp, 'loadPlatformTrialStatus'),
    expected: {
      ...TestHelper.expectedAccess.LOGGED_IN,
      secondOrgaAdmin: NOT_FOUND,
      'secondOrgaAdmin.token': NOT_FOUND,
      platformAdmin: NOT_FOUND,
    },
    prepare: () =>
      Promise.resolve({
        variables: { organizationId: FILIGRAN },
        expectedData: {
          platformTrialStatus: { isBlacklisted: false, hub_status: null },
        },
        cleanup: () => Promise.resolve(),
      }),
  });

  it('should answer the administrator of the second organization and refuse a member of Filigran when the argument names the second organization', async () => {
    // When
    const asSecondOrgaAdmin = await executeAs('secondOrgaAdmin', OPERATION, {
      organizationId: SECOND_ORGANIZATION,
    });
    const asFiligranMember = await executeAs('filigranMember', OPERATION, {
      organizationId: SECOND_ORGANIZATION,
    });

    // Then
    expect(asSecondOrgaAdmin.errors).toBeUndefined();
    expect(asSecondOrgaAdmin.data).toMatchObject({
      platformTrialStatus: { isBlacklisted: false, hub_status: null },
    });
    expect(asFiligranMember.errors).toMatchObject([
      { message: NOT_FOUND, extensions: { code: ErrorType.NotFound } },
    ]);
  });
});

describe('xtmPlatformBundle query', () => {
  const NO_BUNDLE = { xtmPlatformBundle: null };

  TestHelper.expectAccessMatrix({
    operation: `query { xtmPlatformBundle { type hub_status organization_name } }`,
    guarded: () => vi.spyOn(DeploymentApp, 'loadXtmPlatformBundle'),
    expected: TestHelper.expectedAccess.LOGGED_IN,
    prepare: async () => {
      const { bundle } = await TestHelper.deploymentRequest.createBundle({
        bundle: {
          organization_requester_id: FILIGRAN,
          hub_status: DeploymentRequestHubStatus.Active,
        },
      });
      return {
        variables: {},
        expectedData: {
          xtmPlatformBundle: {
            type: 'bundle',
            hub_status: DeploymentRequestHubStatus.Active,
            organization_name: TEST_ORGANIZATIONS.FILIGRAN.NAME,
          },
        },
        // The bundle is Filigran's: a caller whose selected organization is another one gets none
        expectedDataByPersona: {
          secondOrgaAdmin: NO_BUNDLE,
          'secondOrgaAdmin.token': NO_BUNDLE,
          platformAdmin: NO_BUNDLE,
        },
        cleanup: () => TestHelper.deploymentRequest.deleteBundle(bundle.id),
      };
    },
  });
});

describe('xtmonePlatformIntegrationStatus query', () => {
  const INTEGRATION_STATUS = {
    opencti: { status: 'connected', connected: true, last_checked_at: null },
    openaev: { status: 'connected', connected: true, last_checked_at: null },
    linked: true,
    last_checked_at: null,
  };
  const NO_STATUS = { xtmonePlatformIntegrationStatus: null };

  TestHelper.expectAccessMatrix({
    operation: `query ($serviceInstanceId: ServiceInstanceId!) {
      xtmonePlatformIntegrationStatus(serviceInstanceId: $serviceInstanceId) {
        linked
        opencti { status connected }
      }
    }`,
    guarded: () =>
      vi.spyOn(DeploymentApp, 'loadXtmonePlatformIntegrationStatus'),
    expected: TestHelper.expectedAccess.LOGGED_IN,
    prepare: async () => {
      // The platform of the request answers a status to anyone who reaches it: only the filter of the query hides it
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          json: () =>
            Promise.resolve({ integration_status: INTEGRATION_STATUS }),
        })
      );
      const request =
        await TestHelper.deploymentRequest.createWithServiceInstanceAndSubscription(
          {
            organization_requester_id: FILIGRAN,
            url: 'https://access-xtmone.example.io',
          }
        );
      return {
        variables: { serviceInstanceId: request.service_instance_id },
        expectedData: {
          xtmonePlatformIntegrationStatus: {
            linked: true,
            opencti: { status: 'connected', connected: true },
          },
        },
        expectedDataByPersona: {
          secondOrgaAdmin: NO_STATUS,
          'secondOrgaAdmin.token': NO_STATUS,
          platformAdmin: NO_STATUS,
        },
        cleanup: async () => {
          vi.unstubAllGlobals();
          await TestHelper.deploymentRequest.deleteBundle(request.id);
        },
      };
    },
  });
});

describe('createDeploymentRequest mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($input: CreateDeploymentRequestInput!) {
      createDeploymentRequest(input: $input) { type hub_status }
    }`,
    guarded: () => vi.spyOn(DeploymentApp, 'createDeploymentRequest'),
    capabilities: PLATFORM_REGISTRATION,
    expected: PLATFORM_REGISTRATION_EXPECTED,
    prepare: async () => {
      // Mocked: the real one reserves a place of the quota and provisions the products
      const { bundle } = await TestHelper.deploymentRequest.createBundle({
        bundle: { organization_requester_id: FILIGRAN },
      });
      vi.spyOn(DeploymentApp, 'createDeploymentRequest').mockResolvedValue(
        bundle
      );
      return {
        variables: {
          input: {
            region: DeploymentRequestPlatformRegion.UsEast,
            source: DeploymentRequestSource.Xtmhub,
          },
        },
        expectedData: {
          createDeploymentRequest: {
            type: 'bundle',
            hub_status: DeploymentRequestHubStatus.Pending,
          },
        },
        cleanup: () => TestHelper.deploymentRequest.deleteBundle(bundle.id),
      };
    },
  });
});

describe('cancelDeploymentRequest mutation', () => {
  const OPERATION = `mutation ($deploymentRequestId: DeploymentRequestId!) {
    cancelDeploymentRequest(deploymentRequestId: $deploymentRequestId) {
      type
      hub_status
    }
  }`;
  const executeAs = TestHelper.useGraphqlAs();

  TestHelper.expectAccessMatrix({
    operation: OPERATION,
    guarded: () => vi.spyOn(DeploymentApp, 'cancelDeploymentRequest'),
    capabilities: PLATFORM_REGISTRATION,
    // The request is Filigran's: the administrator of another organization does not find it
    expected: {
      ...PLATFORM_REGISTRATION_EXPECTED,
      secondOrgaAdmin: NOT_FOUND,
      'secondOrgaAdmin.token': NOT_FOUND,
    },
    prepare: async () => {
      // Mocked: the real one frees a place of the quota
      const { bundle } = await TestHelper.deploymentRequest.createBundle({
        bundle: { organization_requester_id: FILIGRAN },
      });
      vi.spyOn(DeploymentApp, 'cancelDeploymentRequest').mockResolvedValue(
        bundle
      );
      return {
        variables: { deploymentRequestId: bundle.id },
        expectedData: {
          cancelDeploymentRequest: {
            type: 'bundle',
            hub_status: DeploymentRequestHubStatus.Pending,
          },
        },
        cleanup: () => TestHelper.deploymentRequest.deleteBundle(bundle.id),
      };
    },
  });

  it('should refuse a platform admin with NOT_FOUND when the request does not exist', async () => {
    // Given
    const spy = vi.spyOn(DeploymentApp, 'cancelDeploymentRequest');

    // When
    const { errors } = await executeAs('platformAdmin', OPERATION, {
      deploymentRequestId: uuidv4() as DeploymentRequestId,
    });

    // Then
    expect(errors).toMatchObject([
      { message: NOT_FOUND, extensions: { code: ErrorType.NotFound } },
    ]);
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('adminCancelDeploymentRequest mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($deploymentRequestId: DeploymentRequestId!) {
      adminCancelDeploymentRequest(deploymentRequestId: $deploymentRequestId) {
        type
        hub_status
      }
    }`,
    guarded: () => vi.spyOn(DeploymentApp, 'cancelDeploymentRequest'),
    capabilities: { portal: [PortalCapability.ModifyTrials] },
    expected: portalCapabilityExpected(PortalCapability.ModifyTrials),
    prepare: async () => {
      // Mocked: the real one frees a place of the quota
      const { bundle } = await TestHelper.deploymentRequest.createBundle({
        bundle: { organization_requester_id: SECOND_ORGANIZATION },
      });
      vi.spyOn(DeploymentApp, 'cancelDeploymentRequest').mockResolvedValue(
        bundle
      );
      return {
        variables: { deploymentRequestId: bundle.id },
        expectedData: {
          adminCancelDeploymentRequest: {
            type: 'bundle',
            hub_status: DeploymentRequestHubStatus.Pending,
          },
        },
        cleanup: () => TestHelper.deploymentRequest.deleteBundle(bundle.id),
      };
    },
  });
});

describe('reorderDeploymentRequestInQueue mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($input: ReorderDeploymentRequestInQueueInput!) {
      reorderDeploymentRequestInQueue(input: $input) { success }
    }`,
    // Mocked: the real one moves the requests of the queue of the region
    guarded: () =>
      vi
        .spyOn(DeploymentApp, 'reorderDeploymentRequestInQueue')
        .mockResolvedValue({ success: true }),
    capabilities: { portal: [PortalCapability.ModifyTrials] },
    expected: portalCapabilityExpected(PortalCapability.ModifyTrials),
    prepare: () =>
      Promise.resolve({
        variables: { input: { id: uuidv4(), direction: 'top' } },
        expectedData: { reorderDeploymentRequestInQueue: { success: true } },
        cleanup: () => Promise.resolve(),
      }),
  });
});

describe('updateDeploymentQuotaCapacity mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($input: UpdateDeploymentQuotaCapacityInput!) {
      updateDeploymentQuotaCapacity(input: $input) { success }
    }`,
    // Mocked: the real one moves the requests of the queue of the region
    guarded: () =>
      vi
        .spyOn(DeploymentApp, 'updateDeploymentQuotaCapacity')
        .mockResolvedValue({ success: true }),
    capabilities: { portal: [PortalCapability.ModifyTrialsQuota] },
    expected: portalCapabilityExpected(PortalCapability.ModifyTrialsQuota),
    prepare: () =>
      Promise.resolve({
        variables: {
          input: {
            region: DeploymentRequestPlatformRegion.UsEast,
            newCapacity: 30,
          },
        },
        expectedData: { updateDeploymentQuotaCapacity: { success: true } },
        cleanup: () => Promise.resolve(),
      }),
  });
});
