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
 * Object-level check, run by the application layer whatever the schema-level guard did:
 * the caller must hold the capability on the service instance named in the request
 * (platform administrators excepted).
 */
export const assertHasServiceCapability = async (
  user: UserLoadUserBy,
  serviceInstanceId: ServiceInstanceId,
  requiredCapability: ServiceRestriction
) => {
  if (isUserAdminPlatform(user)) {
    return;
  }
  const capabilities = await UserServiceCapabilityHelper.loadCapabilities(
    serviceInstanceId,
    user.id,
    user.selected_organization_id
  );
  if (!capabilities?.includes(requiredCapability)) {
    throw ForbiddenAccess(ErrorCode.ForbiddenAccess);
  }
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
  if (
    uploaderId &&
    uploaderId !== user.id &&
    !(await UserOrganizationDomain.areAllUsersInOrganization(
      [uploaderId],
      uploaderOrganizationId ?? user.selected_organization_id
    ))
  ) {
    throw ForbiddenAccess(ErrorCode.ForbiddenAccess);
  }
};
