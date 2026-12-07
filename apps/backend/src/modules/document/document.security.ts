import {
  ServiceDefinitionIdentifier,
  ServiceRestriction,
} from '../../__generated__/resolvers-types';
import { OrganizationId } from '../../model/kanel/public/Organization';
import { ServiceInstanceId } from '../../model/kanel/public/ServiceInstance';
import { UserId } from '../../model/kanel/public/User';
import { UserLoadUserBy } from '../../model/user';
import { isUserAdminPlatform } from '../../security/access';
import { ErrorCode } from '../../utils/error/error.code';
import { ForbiddenAccess } from '../../utils/error/error.util';
import { UserDomain } from '../organization-management/user/user-domain/user.domain';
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
 * the caller must hold the service capability on the service instance of the document
 * (platform administrators excepted).
 */
export const assertCanManageDocument = async (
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
 * The publisher of a document can only be a member of the caller's organization, and the
 * uploader organization one of the caller's organizations (platform administrators excepted).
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
    !(await UserDomain.isMemberOfOrganization(
      uploaderId,
      user.selected_organization_id
    ))
  ) {
    throw ForbiddenAccess(ErrorCode.ForbiddenAccess);
  }
};
