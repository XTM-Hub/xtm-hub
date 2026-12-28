import {
  ServiceDefinitionIdentifier,
  ServiceRestriction,
} from '../../__generated__/resolvers-types';
import Document from '../../model/kanel/public/Document';
import { OrganizationId } from '../../model/kanel/public/Organization';
import { ServiceInstanceId } from '../../model/kanel/public/ServiceInstance';
import { UserId } from '../../model/kanel/public/User';
import { UserLoadUserBy } from '../../model/user';
import { isUserAdminPlatform } from '../../security/access';
import { ErrorCode } from '../../utils/error/error.code';
import { ForbiddenAccess } from '../../utils/error/error.util';
import { UserOrganizationDomain } from '../organization-management/user/user-organization/user-organization.domain';
import { AuthHelper } from '../security-management/capability/auth.helper';
import { UserServiceCapabilityHelper } from '../security-management/user-service-capability/user-service-capability.helper';
import { ServiceInstanceDomain } from '../service/instance/service-instance.domain';
import { MANAGEABLE_SERVICE_DEFINITION_IDENTIFIERS } from './document.helper';

export const isUserRestrictedToPublishedDocument = async (
  user: UserLoadUserBy,
  serviceInstanceId: ServiceInstanceId
) => {
  if (isUserAdminPlatform(user)) {
    return false;
  }

  const capabilities = await UserServiceCapabilityHelper.loadCapabilities(
    serviceInstanceId,
    user.id,
    user.selected_organization_id
  );
  const serviceDef =
    await ServiceInstanceDomain.loadServiceDefinitionByServiceInstance(
      serviceInstanceId
    );
  if (!serviceDef) {
    throw new Error(ErrorCode.ServiceDefinitionNotFound);
  }
  return (
    !capabilities?.includes(ServiceRestriction.Upload) &&
    (
      MANAGEABLE_SERVICE_DEFINITION_IDENTIFIERS as readonly ServiceDefinitionIdentifier[]
    ).includes(serviceDef.identifier)
  );
};

/**
 * A document with an owning organization can only be modified by a member acting in that
 * organization (platform administrators excepted). A document without an owner is open to
 * the capability holders of its service instance.
 */
export const assertOwnsDocument = (
  user: UserLoadUserBy,
  document: Pick<Document, 'uploader_organization_id'>
) => {
  if (isUserAdminPlatform(user) || !document.uploader_organization_id) {
    return;
  }
  if (document.uploader_organization_id !== user.selected_organization_id) {
    throw ForbiddenAccess(ErrorCode.ForbiddenAccess);
  }
};

/**
 * Whether `updateDocument` lets the caller edit the document: the UPLOAD capability on its
 * service instance, held through the selected organization, and the ownership checked by
 * `assertOwnsDocument`. Platform administrators excepted.
 */
export const canEditDocument = async (
  user: UserLoadUserBy | null | undefined,
  document: Pick<Document, 'service_instance_id' | 'uploader_organization_id'>,
  loadCapabilities: (
    user: UserLoadUserBy,
    serviceInstanceId: ServiceInstanceId
  ) => Promise<readonly string[]>
): Promise<boolean> => {
  if (!user || user.disabled) {
    return false;
  }
  if (AuthHelper.userHasBypassCapability(user)) {
    return true;
  }
  const { service_instance_id, uploader_organization_id } = document;
  const isSelectedOrganizationMember = user.organizations.some(
    ({ id }) => id === user.selected_organization_id
  );
  const isOwner =
    !uploader_organization_id ||
    uploader_organization_id === user.selected_organization_id;
  if (!service_instance_id || !isSelectedOrganizationMember || !isOwner) {
    return false;
  }
  const capabilities = await loadCapabilities(user, service_instance_id);
  return capabilities.includes(ServiceRestriction.Upload);
};

/**
 * Checks the publisher the caller asks for (never a stored fallback): the uploader
 * organization must be one of the caller's organizations, and the uploader must be the
 * caller or a member of the uploader organization (the selected one when none is given).
 * Platform administrators excepted.
 */
export const assertCanAttributeDocument = async (
  user: UserLoadUserBy,
  attribution: {
    uploaderId?: UserId | null;
    uploaderOrganizationId?: OrganizationId | null;
  }
) => {
  if (isUserAdminPlatform(user)) {
    return;
  }
  const { uploaderId, uploaderOrganizationId } = attribution;
  if (
    uploaderOrganizationId &&
    !user.organizations.some(({ id }) => id === uploaderOrganizationId)
  ) {
    throw ForbiddenAccess(ErrorCode.ForbiddenAccess);
  }
  if (uploaderId && uploaderId !== user.id) {
    const memberships = await UserOrganizationDomain.loadUserOrganization({
      user_id: uploaderId,
      organization_id: uploaderOrganizationId ?? user.selected_organization_id,
    });
    if (memberships.length === 0) {
      throw ForbiddenAccess(ErrorCode.ForbiddenAccess);
    }
  }
};
