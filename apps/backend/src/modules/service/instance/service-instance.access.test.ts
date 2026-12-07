import { v4 as uuidv4 } from 'uuid';
import { afterEach, describe, vi } from 'vitest';
import { TestHelper } from '../../../../tests/helper/test.helper';
import { SERVICES, TEST_ORGANIZATIONS } from '../../../../tests/tests.const';
import {
  OrderingMode,
  OrganizationCapability,
  PlatformContract,
  RegisteredPlatform,
  SeoServiceInstance,
  ServiceConnection,
  ServiceDefinitionIdentifier,
  ServiceInstance,
  ServiceInstanceOrdering,
} from '../../../__generated__/resolvers-types';
import { ServiceInstanceId } from '../../../model/kanel/public/ServiceInstance';
import {
  ForbiddenErrorCode,
  NotFoundErrorCode,
  UnauthenticatedErrorCode,
} from '../../../utils/error/error.code';
import { ServiceInstanceApp } from './service-instance.app';
import { ServiceInstanceDomain } from './service-instance.domain';

const FILIGRAN = TEST_ORGANIZATIONS.FILIGRAN.ID;
const SECOND_ORGANIZATION = TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID;

afterEach(() => {
  vi.restoreAllMocks();
});

const EMPTY_SERVICE_CONNECTION: ServiceConnection = {
  totalCount: 0,
  edges: [],
  pageInfo: {
    hasNextPage: false,
    hasPreviousPage: false,
    startCursor: null,
    endCursor: null,
  },
};

const buildServiceInstance = (
  overrides: Partial<ServiceInstance> = {}
): ServiceInstance => ({
  id: uuidv4(),
  name: 'service instance',
  capabilities: [],
  ordering: 0,
  ...overrides,
});

const buildSeoServiceInstance = (
  overrides: Partial<SeoServiceInstance> = {}
): SeoServiceInstance => ({
  id: uuidv4(),
  name: 'service instance',
  slug: 'a-service',
  service_definition: {
    id: SERVICES.DEFINITIONS.OPENCTI_REGISTRATION.ID,
    name: 'OpenCTI registration',
    identifier: ServiceDefinitionIdentifier.OpenctiRegistration,
  },
  ...overrides,
});

const buildRegisteredPlatform = (
  overrides: Partial<RegisteredPlatform> = {}
): RegisteredPlatform => ({
  id: uuidv4(),
  contract: PlatformContract.Ce,
  identifier: ServiceDefinitionIdentifier.OpenctiRegistration,
  platform_id: uuidv4(),
  service_instance_id: uuidv4() as ServiceInstanceId,
  title: 'platform',
  url: 'https://platform.example.com',
  ...overrides,
});

const prepareWithoutFixtures = (
  variables: Record<string, unknown>,
  expectedData: Record<string, unknown>
) => ({
  prepare: () =>
    Promise.resolve({
      variables,
      expectedData,
      cleanup: () => Promise.resolve(),
    }),
});

describe('serviceInstances query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query {
      serviceInstances(
        first: 10
        orderBy: ${ServiceInstanceOrdering.Ordering}
        orderMode: ${OrderingMode.Asc}
      ) { totalCount }
    }`,
    guarded: () =>
      vi
        .spyOn(ServiceInstanceDomain, 'loadServiceInstances')
        .mockResolvedValue(EMPTY_SERVICE_CONNECTION),
    expected: TestHelper.expectedAccess.LOGGED_IN,
    ...prepareWithoutFixtures({}, { serviceInstances: { totalCount: 0 } }),
  });
});

const SERVICE_INSTANCE_BY_ID_OPERATION = `query ($serviceInstanceId: ServiceInstanceId!) {
  serviceInstanceById(service_instance_id: $serviceInstanceId) { name }
}`;

const spyOnLoadServiceInstance = () =>
  vi
    .spyOn(ServiceInstanceApp, 'loadServiceInstance')
    .mockResolvedValue(buildServiceInstance());

const prepareServiceInstanceById =
  (options: Parameters<typeof TestHelper.serviceInstanceScene.create>[0]) =>
  async () => {
    const { serviceInstance, cleanup } =
      await TestHelper.serviceInstanceScene.create(options);
    return {
      variables: { serviceInstanceId: serviceInstance.id },
      expectedData: { serviceInstanceById: { name: 'service instance' } },
      cleanup,
    };
  };

describe('serviceInstanceById query on a public service instance', () => {
  TestHelper.expectAccessMatrix({
    operation: SERVICE_INSTANCE_BY_ID_OPERATION,
    guarded: spyOnLoadServiceInstance,
    expected: TestHelper.expectedAccess.LOGGED_IN,
    prepare: prepareServiceInstanceById({ isPublic: true }),
  });
});

describe('serviceInstanceById query on a non public service instance of the organization', () => {
  TestHelper.expectAccessMatrix({
    operation: SERVICE_INSTANCE_BY_ID_OPERATION,
    guarded: spyOnLoadServiceInstance,
    expected: {
      ...TestHelper.expectedAccess.LOGGED_IN,
      secondOrgaAdmin: NotFoundErrorCode.NotFound,
      'secondOrgaAdmin.token': NotFoundErrorCode.NotFound,
    },
    prepare: prepareServiceInstanceById({
      isPublic: false,
      subscribedBy: [FILIGRAN],
    }),
  });
});

// The non member selects the second organization without belonging to it: the subscription is not enough
describe('serviceInstanceById query on a non public service instance of the second organization', () => {
  TestHelper.expectAccessMatrix({
    operation: SERVICE_INSTANCE_BY_ID_OPERATION,
    guarded: spyOnLoadServiceInstance,
    expected: {
      ...TestHelper.expectedAccess.LOGGED_IN,
      filigranMember: NotFoundErrorCode.NotFound,
      'filigranMember.token': NotFoundErrorCode.NotFound,
      otherPortalCapabilitiesHolder: NotFoundErrorCode.NotFound,
      otherOrganizationCapabilitiesHolder: NotFoundErrorCode.NotFound,
    },
    prepare: prepareServiceInstanceById({
      isPublic: false,
      subscribedBy: [SECOND_ORGANIZATION],
    }),
  });
});

describe('serviceInstanceById query on a non public service instance nobody subscribes to', () => {
  TestHelper.expectAccessMatrix({
    operation: SERVICE_INSTANCE_BY_ID_OPERATION,
    guarded: spyOnLoadServiceInstance,
    expected: {
      ...TestHelper.expectedAccess.LOGGED_IN,
      filigranMember: NotFoundErrorCode.NotFound,
      'filigranMember.token': NotFoundErrorCode.NotFound,
      secondOrgaAdmin: NotFoundErrorCode.NotFound,
      'secondOrgaAdmin.token': NotFoundErrorCode.NotFound,
      otherPortalCapabilitiesHolder: NotFoundErrorCode.NotFound,
      otherOrganizationCapabilitiesHolder: NotFoundErrorCode.NotFound,
    },
    prepare: prepareServiceInstanceById({ isPublic: false }),
  });
});

describe('serviceInstanceById query on an unknown service instance', () => {
  TestHelper.expectAccessMatrix({
    operation: SERVICE_INSTANCE_BY_ID_OPERATION,
    guarded: spyOnLoadServiceInstance,
    expected: {
      ...TestHelper.expectedAccess.LOGGED_IN,
      filigranMember: NotFoundErrorCode.NotFound,
      'filigranMember.token': NotFoundErrorCode.NotFound,
      secondOrgaAdmin: NotFoundErrorCode.NotFound,
      'secondOrgaAdmin.token': NotFoundErrorCode.NotFound,
      otherPortalCapabilitiesHolder: NotFoundErrorCode.NotFound,
      otherOrganizationCapabilitiesHolder: NotFoundErrorCode.NotFound,
    },
    ...prepareWithoutFixtures(
      { serviceInstanceId: uuidv4() },
      { serviceInstanceById: { name: 'service instance' } }
    ),
  });
});

describe('serviceInstanceLinksByTags query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query { serviceInstanceLinksByTags(tags: [openCTI]) { slug } }`,
    guarded: () =>
      vi
        .spyOn(ServiceInstanceApp, 'loadLinkServiceInstancesByTags')
        .mockResolvedValue([]),
    expected: TestHelper.expectedAccess.PUBLIC,
    ...prepareWithoutFixtures({}, { serviceInstanceLinksByTags: [] }),
  });
});

describe('seoServiceInstances query', () => {
  // XTM One calls it without credentials
  TestHelper.expectAccessMatrix({
    operation: `query { seoServiceInstances { slug } }`,
    guarded: () =>
      vi
        .spyOn(ServiceInstanceApp, 'loadSeoServiceInstances')
        .mockResolvedValue([]),
    expected: TestHelper.expectedAccess.PUBLIC,
    ...prepareWithoutFixtures({}, { seoServiceInstances: [] }),
  });
});

describe('seoServiceInstance query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query ($slug: String!) { seoServiceInstance(slug: $slug) { slug } }`,
    guarded: () =>
      vi
        .spyOn(ServiceInstanceApp, 'loadSeoServiceInstance')
        .mockResolvedValue(buildSeoServiceInstance()),
    expected: TestHelper.expectedAccess.PUBLIC,
    ...prepareWithoutFixtures(
      { slug: 'a-service' },
      { seoServiceInstance: { slug: 'a-service' } }
    ),
  });
});

describe('addServicePicture mutation', () => {
  // Only the admin catalog of the platform calls it: an organization administrator is refused
  TestHelper.expectAccessMatrix({
    operation: `mutation ($serviceInstanceId: ServiceInstanceId!) {
      addServicePicture(serviceInstanceId: $serviceInstanceId, isLogo: true) { name }
    }`,
    guarded: () =>
      vi
        .spyOn(ServiceInstanceApp, 'addServicePicture')
        .mockResolvedValue(buildServiceInstance()),
    expected: TestHelper.expectedAccess.PLATFORM_ADMIN_ONLY,
    ...prepareWithoutFixtures(
      { serviceInstanceId: uuidv4() },
      { addServicePicture: { name: 'service instance' } }
    ),
  });
});

describe('updatePlatformServiceMetadata mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($input: UpdatePlatformServiceMetadataInput!) {
      updatePlatformServiceMetadata(input: $input) { title }
    }`,
    guarded: () =>
      vi
        .spyOn(ServiceInstanceApp, 'updatePlatformServiceMetadata')
        .mockResolvedValue(buildRegisteredPlatform()),
    capabilities: {
      organization: [OrganizationCapability.ManagePlatformRegistration],
    },
    expected: {
      anonymous: UnauthenticatedErrorCode.Unauthenticated,
      filigranMember: ForbiddenErrorCode.MissingCapabilityOnOrganization,
      secondOrgaAdmin: 'allowed',
      'secondOrgaAdmin.token': 'allowed',
      platformAdmin: 'allowed',
      system: UnauthenticatedErrorCode.Unauthenticated,
      platform: UnauthenticatedErrorCode.Unauthenticated,
      'platform.assertion': UnauthenticatedErrorCode.Unauthenticated,
      'platform.refusedAssertion': UnauthenticatedErrorCode.Unauthenticated,
      otherPortalCapabilitiesHolder:
        ForbiddenErrorCode.MissingCapabilityOnOrganization,
      otherOrganizationCapabilitiesHolder:
        ForbiddenErrorCode.MissingCapabilityOnOrganization,
      'holds:organization:MANAGE_PLATFORM_REGISTRATION': 'allowed',
      'holds:organization:MANAGE_PLATFORM_REGISTRATION.token': 'allowed',
    },
    ...prepareWithoutFixtures(
      { input: { serviceInstanceId: uuidv4() } },
      { updatePlatformServiceMetadata: { title: 'platform' } }
    ),
  });
});
