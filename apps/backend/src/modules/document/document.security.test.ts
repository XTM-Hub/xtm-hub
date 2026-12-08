import { v4 as uuidv4 } from 'uuid';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ServiceDefinitionIdentifier,
  ServiceRestriction,
} from '../../__generated__/resolvers-types';
import { OrganizationId } from '../../model/kanel/public/Organization';
import { ServiceDefinitionId } from '../../model/kanel/public/ServiceDefinition';
import { ServiceInstanceId } from '../../model/kanel/public/ServiceInstance';
import { UserId } from '../../model/kanel/public/User';
import { UserLoadUserBy } from '../../model/user';
import * as access from '../../security/access';
import { ErrorCode } from '../../utils/error/error.code';
import { UserOrganizationDomain } from '../organization-management/user/user-organization/user-organization.domain';
import { UserServiceCapabilityHelper } from '../security-management/user-service-capability/user-service-capability.helper';
import { ServiceInstanceDomain } from '../service/instance/service-instance.domain';
import {
  assertCanAttributeDocument,
  assertHasServiceCapability,
  assertOwnsDocument,
  isUserRestrictedToPublishedDocument,
} from './document.security';

const organizationId = uuidv4() as OrganizationId;

const mockUser = {
  id: uuidv4() as UserId,
  selected_organization_id: organizationId as OrganizationId,
  capabilities: [],
  roles_portal: [],
  organizations: [],
  selected_org_capabilities: [],
  created_at: new Date(),
  updated_at: new Date(),
  last_login_at: null,
  organization_id: organizationId,
} as unknown as UserLoadUserBy;

const mockServiceInstanceId = uuidv4() as ServiceInstanceId;

const mockServiceDefinition = (identifier: ServiceDefinitionIdentifier) => ({
  __typename: 'ServiceDefinition' as const,
  id: uuidv4() as ServiceDefinitionId,
  identifier,
  name: identifier.toString(),
  description: '',
  created_at: new Date(),
  updated_at: new Date(),
  public: false,
  service_capability: [],
});

describe('document security', () => {
  describe('isUserRestrictedToPublishedDocument', () => {
    beforeEach(() => {
      vi.spyOn(access, 'isUserAdminPlatform').mockReturnValue(false);
      vi.spyOn(
        UserServiceCapabilityHelper,
        'loadCapabilities'
      ).mockResolvedValue([]);
      vi.spyOn(
        ServiceInstanceDomain,
        'loadServiceDefinitionByServiceInstance'
      ).mockResolvedValue(
        mockServiceDefinition(
          ServiceDefinitionIdentifier.OpenctiCustomDashboards
        )
      );
    });

    it('should return false when user is a platform admin', async () => {
      vi.spyOn(access, 'isUserAdminPlatform').mockReturnValue(true);
      const result = await isUserRestrictedToPublishedDocument(
        mockUser,
        mockServiceInstanceId
      );
      expect(result).toBe(false);
    });

    it('should return true when user lacks Upload capability and service definition is restricted', async () => {
      const result = await isUserRestrictedToPublishedDocument(
        mockUser,
        mockServiceInstanceId
      );
      expect(result).toBe(true);
    });

    it.each([
      ServiceDefinitionIdentifier.OpenctiIntegrations,
      ServiceDefinitionIdentifier.OpenctiCustomDashboards,
      ServiceDefinitionIdentifier.OpenctiCustomViews,
      ServiceDefinitionIdentifier.OpenctiPlaybooks,
      ServiceDefinitionIdentifier.OpenaevScenarios,
    ])(
      'should return true without Upload capability on %s',
      async (identifier) => {
        vi.spyOn(
          ServiceInstanceDomain,
          'loadServiceDefinitionByServiceInstance'
        ).mockResolvedValue(mockServiceDefinition(identifier));

        const result = await isUserRestrictedToPublishedDocument(
          mockUser,
          mockServiceInstanceId
        );

        expect(result).toBe(true);
      }
    );

    it.each([
      ServiceDefinitionIdentifier.OpenctiIntegrations,
      ServiceDefinitionIdentifier.OpenctiCustomDashboards,
      ServiceDefinitionIdentifier.OpenctiCustomViews,
      ServiceDefinitionIdentifier.OpenctiPlaybooks,
      ServiceDefinitionIdentifier.OpenaevScenarios,
    ])(
      'should return false with Upload capability on %s',
      async (identifier) => {
        vi.spyOn(
          UserServiceCapabilityHelper,
          'loadCapabilities'
        ).mockResolvedValue([ServiceRestriction.Upload]);
        vi.spyOn(
          ServiceInstanceDomain,
          'loadServiceDefinitionByServiceInstance'
        ).mockResolvedValue(mockServiceDefinition(identifier));

        const result = await isUserRestrictedToPublishedDocument(
          mockUser,
          mockServiceInstanceId
        );

        expect(result).toBe(false);
      }
    );

    it('should return false when user lacks Upload capability but service definition is not restricted', async () => {
      vi.spyOn(
        ServiceInstanceDomain,
        'loadServiceDefinitionByServiceInstance'
      ).mockResolvedValue(
        mockServiceDefinition(ServiceDefinitionIdentifier.Link)
      );
      const result = await isUserRestrictedToPublishedDocument(
        mockUser,
        mockServiceInstanceId
      );
      expect(result).toBe(false);
    });

    it('should return false when user has Upload capability and service definition is restricted', async () => {
      vi.spyOn(
        UserServiceCapabilityHelper,
        'loadCapabilities'
      ).mockResolvedValue([ServiceRestriction.Upload]);
      const result = await isUserRestrictedToPublishedDocument(
        mockUser,
        mockServiceInstanceId
      );
      expect(result).toBe(false);
    });

    it('should return true when capabilities are undefined', async () => {
      vi.spyOn(
        UserServiceCapabilityHelper,
        'loadCapabilities'
      ).mockResolvedValue(undefined);
      const result = await isUserRestrictedToPublishedDocument(
        mockUser,
        mockServiceInstanceId
      );
      expect(result).toBe(true);
    });

    it('should throw when service definition is not found', async () => {
      vi.spyOn(
        ServiceInstanceDomain,
        'loadServiceDefinitionByServiceInstance'
      ).mockResolvedValue(undefined);
      const call = isUserRestrictedToPublishedDocument(
        mockUser,
        mockServiceInstanceId
      );
      await expect(call).rejects.toThrow(ErrorCode.ServiceDefinitionNotFound);
    });
  });

  describe('assertHasServiceCapability', () => {
    beforeEach(() => {
      vi.spyOn(access, 'isUserAdminPlatform').mockReturnValue(false);
    });

    it('should allow a platform administrator without any capability row', async () => {
      vi.spyOn(access, 'isUserAdminPlatform').mockReturnValue(true);
      const load = vi.spyOn(UserServiceCapabilityHelper, 'loadCapabilities');

      await expect(
        assertHasServiceCapability(
          mockUser,
          mockServiceInstanceId,
          ServiceRestriction.Delete
        )
      ).resolves.toBeUndefined();
      expect(load).not.toHaveBeenCalled();
    });

    it('should refuse a caller without any capability on the service instance', async () => {
      vi.spyOn(
        UserServiceCapabilityHelper,
        'loadCapabilities'
      ).mockResolvedValue([]);

      await expect(
        assertHasServiceCapability(
          mockUser,
          mockServiceInstanceId,
          ServiceRestriction.Upload
        )
      ).rejects.toThrow(ErrorCode.ForbiddenAccess);
    });

    it('should refuse a caller holding another capability than the required one', async () => {
      vi.spyOn(
        UserServiceCapabilityHelper,
        'loadCapabilities'
      ).mockResolvedValue([ServiceRestriction.Upload]);

      await expect(
        assertHasServiceCapability(
          mockUser,
          mockServiceInstanceId,
          ServiceRestriction.Delete
        )
      ).rejects.toThrow(ErrorCode.ForbiddenAccess);
    });

    it('should allow a caller holding the required capability', async () => {
      vi.spyOn(
        UserServiceCapabilityHelper,
        'loadCapabilities'
      ).mockResolvedValue([ServiceRestriction.Delete]);

      await expect(
        assertHasServiceCapability(
          mockUser,
          mockServiceInstanceId,
          ServiceRestriction.Delete
        )
      ).resolves.toBeUndefined();
    });
  });

  describe('assertCanAttributeDocument', () => {
    const otherOrganizationId = uuidv4() as OrganizationId;
    const otherUserId = uuidv4() as UserId;
    const member = {
      ...mockUser,
      organizations: [{ id: organizationId }],
    } as unknown as UserLoadUserBy;

    beforeEach(() => {
      vi.spyOn(access, 'isUserAdminPlatform').mockReturnValue(false);
    });

    it('should allow a platform administrator to choose any publisher', async () => {
      vi.spyOn(access, 'isUserAdminPlatform').mockReturnValue(true);

      await expect(
        assertCanAttributeDocument(member, {
          uploaderId: otherUserId,
          uploaderOrganizationId: otherOrganizationId,
        })
      ).resolves.toBeUndefined();
    });

    it('should refuse an organization the caller does not belong to', async () => {
      await expect(
        assertCanAttributeDocument(member, {
          uploaderId: member.id,
          uploaderOrganizationId: otherOrganizationId,
        })
      ).rejects.toThrow(ErrorCode.ForbiddenAccess);
    });

    it('should refuse a user who is not a member of the caller organization', async () => {
      vi.spyOn(
        UserOrganizationDomain,
        'areAllUsersInOrganization'
      ).mockResolvedValue(false);

      await expect(
        assertCanAttributeDocument(member, {
          uploaderId: otherUserId,
          uploaderOrganizationId: organizationId,
        })
      ).rejects.toThrow(ErrorCode.ForbiddenAccess);
    });

    it('should allow the caller and a member of the caller organization', async () => {
      vi.spyOn(
        UserOrganizationDomain,
        'areAllUsersInOrganization'
      ).mockResolvedValue(true);

      await expect(
        assertCanAttributeDocument(member, {
          uploaderId: member.id,
          uploaderOrganizationId: organizationId,
        })
      ).resolves.toBeUndefined();
      await expect(
        assertCanAttributeDocument(member, {
          uploaderId: otherUserId,
          uploaderOrganizationId: null,
        })
      ).resolves.toBeUndefined();
    });
  });

  describe('assertOwnsDocument', () => {
    beforeEach(() => {
      vi.spyOn(access, 'isUserAdminPlatform').mockReturnValue(false);
    });

    it('should allow a member acting in the owning organization', () => {
      expect(() =>
        assertOwnsDocument(mockUser, {
          uploader_organization_id: organizationId,
        })
      ).not.toThrow();
    });

    it('should refuse a caller acting in another organization', () => {
      expect(() =>
        assertOwnsDocument(mockUser, {
          uploader_organization_id: uuidv4() as OrganizationId,
        })
      ).toThrow(ErrorCode.ForbiddenAccess);
    });

    it('should allow a platform administrator on any document', () => {
      vi.spyOn(access, 'isUserAdminPlatform').mockReturnValue(true);

      expect(() =>
        assertOwnsDocument(mockUser, {
          uploader_organization_id: uuidv4() as OrganizationId,
        })
      ).not.toThrow();
    });

    it('should leave a document without owner to the capability holders', () => {
      expect(() =>
        assertOwnsDocument(mockUser, { uploader_organization_id: null })
      ).not.toThrow();
    });
  });
});
