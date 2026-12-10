import { v4 as uuidv4 } from 'uuid';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../../knexfile';
import { TestHelper } from '../../../tests/helper/test.helper';
import {
  contextAdminSecondOrgaForGuards,
  contextRegistererUserSecondOrga,
  contextSimpleUserFiligran2,
  contextSystemToken,
  GRAPHQL_RESOLVE_INFO,
  requestContextAdminSecondOrgaForGuards,
  requestContextSystemUserManageDeployment,
  TEST_ORGANIZATIONS,
} from '../../../tests/tests.const';
import {
  DeploymentRequest,
  DeploymentRequestActivitySector,
  DeploymentRequestConnection,
  DeploymentRequestDeploymentType,
  DeploymentRequestHubStatus,
  DeploymentRequestJobTitle,
  DeploymentRequestPlatformRegion,
  DeploymentRequestPlatformState,
  DeploymentRequestSource,
  DeploymentRequestUseCase,
  PlatformDeploymentRequestConnection,
  PlatformIdentifier,
  PortalCapability,
  QueryDeploymentRequestsArgs,
  QueryDeploymentRequestsListArgs,
  RegisteredPlatform,
  ReorderDeploymentRequestInQueueDirection,
} from '../../__generated__/resolvers-types';
import { requestContext } from '../../context/request.context';
import { CapabilityPortalId } from '../../model/kanel/public/CapabilityPortal';
import { DeploymentRequestId } from '../../model/kanel/public/DeploymentRequest';
import DeploymentRequestQuota from '../../model/kanel/public/DeploymentRequestQuota';
import { OwnershipDomain } from '../../security/guarded/ownership.domain';
import { ErrorCode } from '../../utils/error/error.code';
import { ErrorType } from '../../utils/error/error.type';
import { DeploymentApp } from './deployment.app';
import { DeploymentRequestDomain } from './deployment.domain';
import resolver from './deployment.resolver';

const trialsManagerContext = {
  ...contextSimpleUserFiligran2,
  user: {
    ...contextSimpleUserFiligran2.user,
    capabilities: [
      PortalCapability.ReadTrials,
      PortalCapability.ModifyTrials,
      PortalCapability.ModifyTrialsQuota,
    ].map((name) => ({ id: `holder-${name}` as CapabilityPortalId, name })),
  },
} as typeof contextSimpleUserFiligran2;

describe('deployment resolver', () => {
  afterEach(async () => {
    await TestHelper.deploymentRequest.deleteAllWithServiceInstanceAndSubscription();
  });
  describe('createDeploymentRequest', () => {
    beforeEach(() => {
      requestContext.set(requestContextAdminSecondOrgaForGuards);
    });
    it('should return the bundle deployment request created', async () => {
      const deployment = await resolver.Mutation!.createDeploymentRequest!(
        {},
        {
          input: {
            activity_sector:
              DeploymentRequestActivitySector.ComputerNetworkSecurity,
            job_title: DeploymentRequestJobTitle.CybersecurityEngineer,
            use_cases_by_product: [
              {
                platform_identifier: PlatformIdentifier.Opencti,
                use_case: DeploymentRequestUseCase.ThreatHunting,
              },
              {
                platform_identifier: PlatformIdentifier.Openaev,
                use_case: DeploymentRequestUseCase.OaevPurpleTeam,
              },
            ],
            region: DeploymentRequestPlatformRegion.UsEast,
            source: DeploymentRequestSource.Xtmhub,
          },
        },
        contextAdminSecondOrgaForGuards,
        GRAPHQL_RESOLVE_INFO
      );
      expect(deployment).toMatchObject({
        activity_sector:
          DeploymentRequestActivitySector.ComputerNetworkSecurity,
        job_title: DeploymentRequestJobTitle.CybersecurityEngineer,
        use_case: null,
        platform_identifier: null,
        region: DeploymentRequestPlatformRegion.UsEast,
        type: DeploymentRequestDeploymentType.Bundle,
        hub_status: DeploymentRequestHubStatus.Pending,
        target_state: DeploymentRequestPlatformState.Active,
        actual_state: DeploymentRequestPlatformState.Unprovisioned,
      });
    });
  });

  describe('updateDeploymentRequest', () => {
    let initialDeployment: DeploymentRequest;

    beforeEach(async () => {
      initialDeployment =
        await TestHelper.deploymentRequest.createWithServiceInstanceAndSubscription(
          {
            organization_requester_id:
              TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
            user_requester_id:
              TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID,
            actual_state: DeploymentRequestPlatformState.Unprovisioned,
          }
        );
      requestContext.set(requestContextSystemUserManageDeployment);
    });
    it('should return the updated deployment request', async () => {
      expect(initialDeployment).toMatchObject({
        platform_identifier: PlatformIdentifier.Opencti,
        region: DeploymentRequestPlatformRegion.UsEast,
        type: DeploymentRequestDeploymentType.Trial,
        start_date: null,
        end_date: null,
        hub_status: DeploymentRequestHubStatus.Pending,
        target_state: DeploymentRequestPlatformState.Active,
        actual_state: DeploymentRequestPlatformState.Unprovisioned,
      });

      const updatedDeployment = await resolver.Mutation!
        .updateDeploymentRequest!(
        {},
        {
          input: {
            id: initialDeployment.id,
            actual_state: DeploymentRequestPlatformState.Provisioning,
          },
        },
        contextSystemToken,
        GRAPHQL_RESOLVE_INFO
      );

      expect(updatedDeployment).toMatchObject({
        platform_identifier: PlatformIdentifier.Opencti,
        region: DeploymentRequestPlatformRegion.UsEast,
        type: DeploymentRequestDeploymentType.Trial,
        hub_status: DeploymentRequestHubStatus.Provisioning,
        target_state: DeploymentRequestPlatformState.Active,
        actual_state: DeploymentRequestPlatformState.Provisioning,
        start_date: null,
        end_date: null,
      });

      const updatedActiveDeployment = await resolver.Mutation!
        .updateDeploymentRequest!(
        {},
        {
          input: {
            id: initialDeployment.id,
            actual_state: DeploymentRequestPlatformState.Provisioning,
            start_date: new Date(2025, 1, 3),
            end_date: new Date(2025, 2, 3),
            platform_id: 'fake product instance id',
            failure_reason: 'not failed',
          },
        },
        contextSystemToken,
        GRAPHQL_RESOLVE_INFO
      );
      expect(updatedActiveDeployment).toMatchObject({
        activity_sector:
          DeploymentRequestActivitySector.ComputerNetworkSecurity,
        job_title: DeploymentRequestJobTitle.CybersecurityEngineer,
        use_case: DeploymentRequestUseCase.ThreatHunting,
        platform_identifier: PlatformIdentifier.Opencti,
        region: DeploymentRequestPlatformRegion.UsEast,
        type: DeploymentRequestDeploymentType.Trial,
        hub_status: DeploymentRequestHubStatus.Provisioning,
        target_state: DeploymentRequestPlatformState.Active,
        actual_state: DeploymentRequestPlatformState.Provisioning,
        start_date: new Date(2025, 1, 3),
        end_date: new Date(2025, 2, 3),
        platform_id: 'fake product instance id',
        failure_reason: 'not failed',
        organization_name: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
        organization_domains: [
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.DOMAINS.FIRST.NAME,
        ],
        requester_email:
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.EMAIL,
        requester_first_name:
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.FIRST_NAME,
        requester_last_name:
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.LAST_NAME,
      });
    });
    it('should return an error when status transition is not allowed', async () => {
      const updates = {
        id: initialDeployment.id,
        actual_state: DeploymentRequestPlatformState.Removed,
      };

      const call = resolver.Mutation!.updateDeploymentRequest!(
        {},
        { input: updates },
        contextSystemToken,
        GRAPHQL_RESOLVE_INFO
      );

      await expect(call).rejects.toMatchObject({
        name: ErrorType.BadRequest,
        message: ErrorCode.DeploymentRequestStatusUpdateNotAllowed,
      });
    });
  });
  describe('deploymentRequestsAvailable', () => {
    it('should return the available deployment request', async () => {
      // eslint-disable-next-line no-restricted-syntax
      await db<DeploymentRequestQuota>('DeploymentRequestQuota')
        .update({
          availability: 10,
        })
        .whereIn('region', [
          DeploymentRequestPlatformRegion.ApacAu,
          DeploymentRequestPlatformRegion.ApacSg,
        ]);

      // eslint-disable-next-line no-restricted-syntax
      await db<DeploymentRequestQuota>('DeploymentRequestQuota')
        .update({
          availability: 20,
        })
        .whereIn('region', [
          DeploymentRequestPlatformRegion.EuWest,
          DeploymentRequestPlatformRegion.UsEast,
        ]);
      const availableDeployments = await resolver.Query!
        .deploymentRequestsAvailable!(
        {},
        {},
        trialsManagerContext,
        GRAPHQL_RESOLVE_INFO
      );

      expect(availableDeployments).toStrictEqual([
        {
          id: expect.any(String),
          region: DeploymentRequestPlatformRegion.ApacAu,
          availableCount: 10,
          capacity: 10,
        },
        {
          id: expect.any(String),
          region: DeploymentRequestPlatformRegion.ApacSg,
          availableCount: 10,
          capacity: 10,
        },
        {
          id: expect.any(String),
          region: DeploymentRequestPlatformRegion.EuWest,
          availableCount: 20,
          capacity: 20,
        },
        {
          id: expect.any(String),
          region: DeploymentRequestPlatformRegion.UsEast,
          availableCount: 20,
          capacity: 20,
        },
      ]);
    });
  });
});

describe('deployment resolver — unit tests', () => {
  describe('deployment requests GraphQL query', () => {
    it('should delegate to DeploymentApp.loadPlatformDeploymentRequests and return result', async () => {
      const expected = {
        edges: [],
      } as unknown as PlatformDeploymentRequestConnection;
      vi.spyOn(
        DeploymentApp,
        'loadPlatformDeploymentRequests'
      ).mockResolvedValue(expected);

      const result = await resolver.Query!.deploymentRequests!(
        {},
        {} as unknown as QueryDeploymentRequestsArgs,
        contextSystemToken,
        GRAPHQL_RESOLVE_INFO
      );

      expect(result).toEqual(expected);
    });

    it('should map to NotFound for DeploymentRequestNotFound error', async () => {
      vi.spyOn(
        DeploymentApp,
        'loadPlatformDeploymentRequests'
      ).mockRejectedValue(new Error(ErrorCode.DeploymentRequestNotFound));

      const call = resolver.Query!.deploymentRequests!(
        {},
        {} as unknown as QueryDeploymentRequestsArgs,
        contextSystemToken,
        GRAPHQL_RESOLVE_INFO
      );
      await expect(call).rejects.toMatchObject({ name: ErrorType.NotFound });
    });
  });

  describe('deployment requests list GraphQL query', () => {
    it('should delegate to DeploymentRequestDomain.loadDeploymentRequests', async () => {
      const expected = { edges: [] } as unknown as DeploymentRequestConnection;
      vi.spyOn(
        DeploymentRequestDomain,
        'loadDeploymentRequests'
      ).mockResolvedValue(expected);

      const result = await resolver.Query!.deploymentRequestsList!(
        {},
        {} as unknown as QueryDeploymentRequestsListArgs,
        trialsManagerContext,
        GRAPHQL_RESOLVE_INFO
      );

      expect(result).toEqual(expected);
    });

    it('should map to BadRequest for DeploymentRequestHubStatusNotQueued error', async () => {
      vi.spyOn(
        DeploymentRequestDomain,
        'loadDeploymentRequests'
      ).mockRejectedValue(
        new Error(ErrorCode.DeploymentRequestHubStatusNotQueued)
      );

      const call = resolver.Query!.deploymentRequestsList!(
        {},
        {} as unknown as QueryDeploymentRequestsListArgs,
        trialsManagerContext,
        GRAPHQL_RESOLVE_INFO
      );
      await expect(call).rejects.toMatchObject({ name: ErrorType.BadRequest });
    });
  });

  describe('cancel deployment request GraphQL mutation', () => {
    const deploymentRequestId = uuidv4() as DeploymentRequestId;

    beforeEach(() => {
      // The request is the caller's: the guard is proved by the access test
      vi.spyOn(OwnershipDomain, 'countOwnedRows').mockResolvedValue(1);
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('should call DeploymentApp.cancelDeploymentRequest with isAdmin=false', async () => {
      const expected = {
        id: deploymentRequestId,
      } as unknown as DeploymentRequest;
      vi.spyOn(DeploymentApp, 'cancelDeploymentRequest').mockResolvedValue(
        expected
      );

      const result = await resolver.Mutation!.cancelDeploymentRequest!(
        {},
        {
          deploymentRequestId,
          cancellationReason: 'reason',
        },
        contextAdminSecondOrgaForGuards,
        GRAPHQL_RESOLVE_INFO
      );

      expect(DeploymentApp.cancelDeploymentRequest).toHaveBeenCalledWith(
        deploymentRequestId,
        false,
        'reason'
      );
      expect(result).toEqual(expected);
    });

    it('should map to ForbiddenAccess for NotAllowedByDeploymentStatus error', async () => {
      vi.spyOn(DeploymentApp, 'cancelDeploymentRequest').mockRejectedValue(
        new Error(ErrorCode.NotAllowedByDeploymentStatus)
      );

      const call = resolver.Mutation!.cancelDeploymentRequest!(
        {},
        {
          deploymentRequestId,
          cancellationReason: 'reason',
        },
        contextAdminSecondOrgaForGuards,
        GRAPHQL_RESOLVE_INFO
      );

      await expect(call).rejects.toMatchObject({
        name: ErrorType.ForbiddenAccess,
      });
    });
  });

  describe('admin cancel deployment request GraphQL mutation', () => {
    it('should call DeploymentApp.cancelDeploymentRequest with isAdmin=true', async () => {
      const expected = { id: 'req-1' } as DeploymentRequest;
      vi.spyOn(DeploymentApp, 'cancelDeploymentRequest').mockResolvedValue(
        expected
      );

      const result = await resolver.Mutation!.adminCancelDeploymentRequest!(
        {},
        { deploymentRequestId: 'req-1' as DeploymentRequestId },
        trialsManagerContext,
        GRAPHQL_RESOLVE_INFO
      );

      expect(DeploymentApp.cancelDeploymentRequest).toHaveBeenCalledWith(
        'req-1',
        true
      );
      expect(result).toEqual(expected);
    });

    it('should map to BadRequest for DeploymentRequestStatusUpdateNotAllowed error', async () => {
      vi.spyOn(DeploymentApp, 'cancelDeploymentRequest').mockRejectedValue(
        new Error(ErrorCode.DeploymentRequestStatusUpdateNotAllowed)
      );

      const call = resolver.Mutation!.adminCancelDeploymentRequest!(
        {},
        { deploymentRequestId: 'req-1' as DeploymentRequestId },
        trialsManagerContext,
        GRAPHQL_RESOLVE_INFO
      );

      await expect(call).rejects.toMatchObject({ name: ErrorType.BadRequest });
    });
  });

  describe('reorder deployment request in queue GraphQL mutation', () => {
    it('should delegate to DeploymentApp.reorderDeploymentRequestInQueue and return result', async () => {
      const expected = { success: true } as unknown as Awaited<
        ReturnType<typeof DeploymentApp.reorderDeploymentRequestInQueue>
      >;
      vi.spyOn(
        DeploymentApp,
        'reorderDeploymentRequestInQueue'
      ).mockResolvedValue(expected);
      const input = {
        id: 'req-1' as DeploymentRequestId,
        direction: ReorderDeploymentRequestInQueueDirection.Up,
      };

      const result = await resolver.Mutation!.reorderDeploymentRequestInQueue!(
        {},
        { input },
        trialsManagerContext,
        GRAPHQL_RESOLVE_INFO
      );

      expect(
        DeploymentApp.reorderDeploymentRequestInQueue
      ).toHaveBeenCalledWith(input);
      expect(result).toEqual(expected);
    });
  });

  describe('update deployment quota capacity GraphQL mutation', () => {
    it('should delegate to DeploymentApp.updateDeploymentQuotaCapacity and return result', async () => {
      const expected = { success: true } as unknown as Awaited<
        ReturnType<typeof DeploymentApp.updateDeploymentQuotaCapacity>
      >;
      vi.spyOn(
        DeploymentApp,
        'updateDeploymentQuotaCapacity'
      ).mockResolvedValue(expected);
      const input = {
        region: DeploymentRequestPlatformRegion.UsEast,
        capacity: 10,
        platform_identifier: PlatformIdentifier.Opencti,
      };

      const result = await resolver.Mutation!.updateDeploymentQuotaCapacity!(
        {},
        { input },
        trialsManagerContext,
        GRAPHQL_RESOLVE_INFO
      );

      expect(DeploymentApp.updateDeploymentQuotaCapacity).toHaveBeenCalledWith(
        input
      );
      expect(result).toEqual(expected);
    });
  });

  describe('deploymentRequest type resolvers', () => {
    it('children should load child deployment requests by parent id', async () => {
      const children = [{ id: 'child-1' }] as unknown as Awaited<
        ReturnType<
          typeof contextRegistererUserSecondOrga.dataLoaders.deploymentRequest.childrenByParentLoader.load
        >
      >;
      const spy = vi
        .spyOn(
          contextRegistererUserSecondOrga.dataLoaders.deploymentRequest
            .childrenByParentLoader,
          'load'
        )
        .mockResolvedValue(children);

      const result = await resolver.DeploymentRequest!.children!(
        { id: 'bundle-1' } as unknown as DeploymentRequest,
        {},
        contextRegistererUserSecondOrga,
        GRAPHQL_RESOLVE_INFO
      );

      expect(spy).toHaveBeenCalledWith('bundle-1');
      expect(result).toEqual(children);
    });

    it('registered_platform should load the registered platform for the service instance via the batched loader', async () => {
      const registeredPlatform = {
        id: 'si-1',
      } as unknown as RegisteredPlatform;
      const spy = vi
        .spyOn(
          contextRegistererUserSecondOrga.dataLoaders.registration
            .registeredPlatformByServiceInstanceLoader,
          'load'
        )
        .mockResolvedValue(registeredPlatform);

      const result = await resolver.DeploymentRequest!.registered_platform!(
        { service_instance_id: 'si-1' } as unknown as DeploymentRequest,
        {},
        contextRegistererUserSecondOrga,
        GRAPHQL_RESOLVE_INFO
      );

      expect(spy).toHaveBeenCalledWith('si-1');
      expect(result).toEqual(registeredPlatform);
    });

    it('service_instance should load the service instance for the deployment request via the batched loader', async () => {
      const serviceInstance = {
        id: 'si-1',
        name: 'Instance',
      } as unknown as Awaited<
        ReturnType<
          typeof contextRegistererUserSecondOrga.dataLoaders.serviceInstance.serviceInstanceByIdLoader.load
        >
      >;
      const spy = vi
        .spyOn(
          contextRegistererUserSecondOrga.dataLoaders.serviceInstance
            .serviceInstanceByIdLoader,
          'load'
        )
        .mockResolvedValue(serviceInstance);

      const result = await resolver.DeploymentRequest!.service_instance!(
        { service_instance_id: 'si-1' } as unknown as DeploymentRequest,
        {},
        contextRegistererUserSecondOrga,
        GRAPHQL_RESOLVE_INFO
      );

      expect(spy).toHaveBeenCalledWith('si-1');
      expect(result).toMatchObject({ id: 'si-1', name: 'Instance' });
    });
  });
});
