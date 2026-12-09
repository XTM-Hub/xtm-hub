import { toGlobalId } from 'graphql-relay/node/node.js';
import { v4 as uuidv4 } from 'uuid';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../../tests/helper/test.helper';
import {
  ACCESS_MATRIX,
  TEST_ORGANIZATIONS,
} from '../../../../tests/tests.const';
import {
  OrganizationCapability,
  PlatformIdentifier,
  ServiceGroupName,
} from '../../../__generated__/resolvers-types';
import { OrganizationId } from '../../../model/kanel/public/Organization';
import { ServiceGroupId } from '../../../model/kanel/public/ServiceGroup';
import {
  ForbiddenErrorCode,
  NotFoundErrorCode,
  UnauthenticatedErrorCode,
} from '../../../utils/error/error.code';
import { ErrorType } from '../../../utils/error/error.type';
import { UserDomain } from '../../organization-management/user/user-domain/user.domain';
import { ServiceGroupApp } from './service-group.app';

const FILIGRAN_MEMBER = ACCESS_MATRIX.USERS.FILIGRAN_MEMBER;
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

// The bundle belongs to Filigran: the administrator of another organization acts on its own organization and does not
// find it. platformAdmin is BYPASS and reaches any subscribed service instance
const FILIGRAN_BUNDLE_EXPECTED = {
  anonymous: UNAUTHENTICATED,
  filigranMember: MISSING_CAPABILITY,
  secondOrgaAdmin: NOT_FOUND,
  'secondOrgaAdmin.token': NOT_FOUND,
  platformAdmin: 'allowed',
  system: UNAUTHENTICATED,
  platform: UNAUTHENTICATED,
  'platform.assertion': UNAUTHENTICATED,
  'platform.refusedAssertion': UNAUTHENTICATED,
  otherPortalCapabilitiesHolder: MISSING_CAPABILITY,
  otherOrganizationCapabilitiesHolder: MISSING_CAPABILITY,
  'holds:organization:ADMINISTRATE_ORGANIZATION': 'allowed',
  'holds:organization:ADMINISTRATE_ORGANIZATION.token': 'allowed',
  'holds:organization:MANAGE_PLATFORM_REGISTRATION': 'allowed',
  'holds:organization:MANAGE_PLATFORM_REGISTRATION.token': 'allowed',
} as const;

const OPENCTI_AND_XTMONE = [
  PlatformIdentifier.Opencti,
  PlatformIdentifier.Xtmone,
];

const createBundleOf = (subscriberId: OrganizationId) =>
  TestHelper.deploymentRequest.createBundle({
    subscriberId,
    bundle: { organization_requester_id: subscriberId },
    children: OPENCTI_AND_XTMONE.map((platform_identifier) => ({
      platform_identifier,
      organization_requester_id: subscriberId,
    })),
  });

const createFiligranBundle = () =>
  createBundleOf(TEST_ORGANIZATIONS.FILIGRAN.ID);

const bundleUserResult = async () => {
  const [user] = await UserDomain.loadUsers([FILIGRAN_MEMBER.ID]);
  return [
    {
      user: user!,
      groups: [
        {
          platformIdentifier: PlatformIdentifier.Xtmone,
          name: ServiceGroupName.User,
        },
      ],
    },
  ];
};

const BUNDLE_USER_DATA = [
  {
    user: { email: FILIGRAN_MEMBER.EMAIL },
    groups: [
      {
        platformIdentifier: PlatformIdentifier.Xtmone,
        name: ServiceGroupName.User,
      },
    ],
  },
];

const bundleUsersInput = (userIds: string[]) => ({
  userIds,
  roles: [{ product: PlatformIdentifier.Xtmone, role: ServiceGroupName.User }],
});

const expectNotFound = (errors: unknown) => {
  expect(errors).toMatchObject([
    { message: NOT_FOUND, extensions: { code: ErrorType.NotFound } },
  ]);
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('serviceGroups query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query ($serviceInstanceId: ServiceInstanceId!) {
      serviceGroups(serviceInstanceId: $serviceInstanceId) { name }
    }`,
    guarded: () => vi.spyOn(ServiceGroupApp, 'loadGroups'),
    capabilities: PLATFORM_REGISTRATION,
    expected: FILIGRAN_BUNDLE_EXPECTED,
    prepare: async () => {
      const { bundle } = await createFiligranBundle();
      await TestHelper.serviceGroup.create({
        service_instance_id: bundle.service_instance_id,
        name: 'Admin',
      });
      return {
        variables: { serviceInstanceId: bundle.service_instance_id },
        expectedData: { serviceGroups: [{ name: ServiceGroupName.Admin }] },
        cleanup: () => TestHelper.deploymentRequest.deleteBundle(bundle.id),
      };
    },
  });
});

describe('bundleUserServiceGroups query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query ($serviceInstanceId: ServiceInstanceId!) {
      bundleUserServiceGroups(serviceInstanceId: $serviceInstanceId) {
        user { email }
        groups { platformIdentifier name }
      }
    }`,
    guarded: () => vi.spyOn(ServiceGroupApp, 'loadBundleUserServiceGroups'),
    capabilities: PLATFORM_REGISTRATION,
    expected: FILIGRAN_BUNDLE_EXPECTED,
    prepare: async () => {
      const { bundle, children } = await createFiligranBundle();
      const group = await TestHelper.serviceGroup.create({
        service_instance_id: children[0]!.service_instance_id,
        name: 'Admin',
      });
      await TestHelper.serviceGroupUser.create({
        group_id: group.id,
        user_id: FILIGRAN_MEMBER.ID,
      });
      return {
        variables: { serviceInstanceId: bundle.service_instance_id },
        expectedData: {
          bundleUserServiceGroups: [
            {
              user: { email: FILIGRAN_MEMBER.EMAIL },
              groups: [
                {
                  platformIdentifier: PlatformIdentifier.Opencti,
                  name: ServiceGroupName.Admin,
                },
              ],
            },
          ],
        },
        cleanup: async () => {
          await TestHelper.serviceGroupUser.delete({ group_id: group.id });
          await TestHelper.deploymentRequest.deleteBundle(bundle.id);
        },
      };
    },
  });
});

describe('bundleProducts query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query ($serviceInstanceId: ServiceInstanceId!) {
      bundleProducts(serviceInstanceId: $serviceInstanceId)
    }`,
    guarded: () => vi.spyOn(ServiceGroupApp, 'loadBundleProducts'),
    capabilities: PLATFORM_REGISTRATION,
    expected: FILIGRAN_BUNDLE_EXPECTED,
    prepare: async () => {
      const { bundle } = await createFiligranBundle();
      return {
        variables: { serviceInstanceId: bundle.service_instance_id },
        expectedData: {
          bundleProducts: expect.arrayContaining(OPENCTI_AND_XTMONE) as unknown,
        },
        cleanup: () => TestHelper.deploymentRequest.deleteBundle(bundle.id),
      };
    },
  });
});

describe('updateServiceGroups mutation', () => {
  const OPERATION = `mutation ($input: UpdateServiceGroupsInput!) {
    updateServiceGroups(input: $input) { name }
  }`;
  const executeAs = TestHelper.useGraphqlAs();

  TestHelper.expectAccessMatrix({
    operation: OPERATION,
    // Mocked: the real one synchronizes Auth0 and sends the welcome emails
    guarded: () =>
      vi
        .spyOn(ServiceGroupApp, 'updateGroups')
        .mockResolvedValue([
          { id: uuidv4() as ServiceGroupId, name: ServiceGroupName.Admin },
        ]),
    capabilities: PLATFORM_REGISTRATION,
    expected: FILIGRAN_BUNDLE_EXPECTED,
    prepare: async () => {
      const { bundle } = await createFiligranBundle();
      const group = await TestHelper.serviceGroup.create({
        service_instance_id: bundle.service_instance_id,
        name: 'Admin',
      });
      return {
        variables: {
          input: { groups: [{ id: group.id, userIds: [FILIGRAN_MEMBER.ID] }] },
        },
        expectedData: {
          updateServiceGroups: [{ name: ServiceGroupName.Admin }],
        },
        cleanup: () => TestHelper.deploymentRequest.deleteBundle(bundle.id),
      };
    },
  });

  it('should refuse with NOT_FOUND a user of another organization than the one of the groups', async () => {
    // Given
    const { bundle } = await createBundleOf(SECOND_ORGANIZATION);
    const group = await TestHelper.serviceGroup.create({
      service_instance_id: bundle.service_instance_id,
      name: 'Admin',
    });
    const spy = vi.spyOn(ServiceGroupApp, 'updateGroups');

    try {
      // When
      const { errors } = await executeAs('secondOrgaAdmin', OPERATION, {
        input: { groups: [{ id: group.id, userIds: [FILIGRAN_MEMBER.ID] }] },
      });

      // Then
      expectNotFound(errors);
      expect(spy).not.toHaveBeenCalled();
    } finally {
      await TestHelper.deploymentRequest.deleteBundle(bundle.id);
    }
  });
});

describe('addUsersToBundleGroups mutation', () => {
  const OPERATION = `mutation ($serviceInstanceId: ServiceInstanceId!, $input: AddUsersToBundleGroupsInput!) {
    addUsersToBundleGroups(serviceInstanceId: $serviceInstanceId, input: $input) {
      user { email }
      groups { platformIdentifier name }
    }
  }`;
  const executeAs = TestHelper.useGraphqlAs();

  TestHelper.expectAccessMatrix({
    operation: OPERATION,
    guarded: () => vi.spyOn(ServiceGroupApp, 'addUsersToBundleGroups'),
    capabilities: PLATFORM_REGISTRATION,
    expected: FILIGRAN_BUNDLE_EXPECTED,
    prepare: async () => {
      // Mocked: the real one synchronizes Auth0, sends emails and invites users
      const { bundle } = await createFiligranBundle();
      vi.spyOn(ServiceGroupApp, 'addUsersToBundleGroups').mockResolvedValue(
        await bundleUserResult()
      );
      return {
        variables: {
          serviceInstanceId: bundle.service_instance_id,
          input: bundleUsersInput([FILIGRAN_MEMBER.ID]),
        },
        expectedData: { addUsersToBundleGroups: BUNDLE_USER_DATA },
        cleanup: () => TestHelper.deploymentRequest.deleteBundle(bundle.id),
      };
    },
  });

  it('should let a platform admin add a user of another organization than the one of the bundle', async () => {
    // Given
    const { bundle } = await createBundleOf(SECOND_ORGANIZATION);
    // Mocked: the real one synchronizes Auth0, sends emails and invites users
    const spy = vi
      .spyOn(ServiceGroupApp, 'addUsersToBundleGroups')
      .mockResolvedValue(await bundleUserResult());

    try {
      // When
      const { errors } = await executeAs('platformAdmin', OPERATION, {
        serviceInstanceId: bundle.service_instance_id,
        input: bundleUsersInput([FILIGRAN_MEMBER.ID]),
      });

      // Then
      expect(errors).toBeUndefined();
      expect(spy).toHaveBeenCalledOnce();
    } finally {
      await TestHelper.deploymentRequest.deleteBundle(bundle.id);
    }
  });

  it('should refuse with NOT_FOUND a user of another organization than the one of the bundle', async () => {
    // Given
    const { bundle } = await createBundleOf(SECOND_ORGANIZATION);
    const spy = vi.spyOn(ServiceGroupApp, 'addUsersToBundleGroups');

    try {
      // When
      const { errors } = await executeAs('secondOrgaAdmin', OPERATION, {
        serviceInstanceId: bundle.service_instance_id,
        input: bundleUsersInput([FILIGRAN_MEMBER.ID]),
      });

      // Then
      expectNotFound(errors);
      expect(spy).not.toHaveBeenCalled();
    } finally {
      await TestHelper.deploymentRequest.deleteBundle(bundle.id);
    }
  });
});

describe('updateBundleUserGroups mutation', () => {
  const OPERATION = `mutation ($serviceInstanceId: ServiceInstanceId!, $input: UpdateBundleUserGroupsInput!) {
    updateBundleUserGroups(serviceInstanceId: $serviceInstanceId, input: $input) {
      user { email }
      groups { platformIdentifier name }
    }
  }`;
  const executeAs = TestHelper.useGraphqlAs();

  TestHelper.expectAccessMatrix({
    operation: OPERATION,
    guarded: () => vi.spyOn(ServiceGroupApp, 'updateBundleUserGroups'),
    capabilities: PLATFORM_REGISTRATION,
    expected: FILIGRAN_BUNDLE_EXPECTED,
    prepare: async () => {
      // Mocked: the real one synchronizes Auth0, sends emails and invites users
      const { bundle } = await createFiligranBundle();
      vi.spyOn(ServiceGroupApp, 'updateBundleUserGroups').mockResolvedValue(
        await bundleUserResult()
      );
      return {
        variables: {
          serviceInstanceId: bundle.service_instance_id,
          input: bundleUsersInput([FILIGRAN_MEMBER.ID]),
        },
        expectedData: { updateBundleUserGroups: BUNDLE_USER_DATA },
        cleanup: () => TestHelper.deploymentRequest.deleteBundle(bundle.id),
      };
    },
  });

  it('should let a platform admin add a user of another organization than the one of the bundle', async () => {
    // Given
    const { bundle } = await createBundleOf(SECOND_ORGANIZATION);
    // Mocked: the real one synchronizes Auth0, sends emails and invites users
    const spy = vi
      .spyOn(ServiceGroupApp, 'updateBundleUserGroups')
      .mockResolvedValue(await bundleUserResult());

    try {
      // When
      const { errors } = await executeAs('platformAdmin', OPERATION, {
        serviceInstanceId: bundle.service_instance_id,
        input: bundleUsersInput([FILIGRAN_MEMBER.ID]),
      });

      // Then
      expect(errors).toBeUndefined();
      expect(spy).toHaveBeenCalledOnce();
    } finally {
      await TestHelper.deploymentRequest.deleteBundle(bundle.id);
    }
  });

  it('should refuse with NOT_FOUND a user of another organization than the one of the bundle', async () => {
    // Given
    const { bundle } = await createBundleOf(SECOND_ORGANIZATION);
    const spy = vi.spyOn(ServiceGroupApp, 'updateBundleUserGroups');

    try {
      // When
      const { errors } = await executeAs('secondOrgaAdmin', OPERATION, {
        serviceInstanceId: bundle.service_instance_id,
        input: bundleUsersInput([FILIGRAN_MEMBER.ID]),
      });

      // Then
      expectNotFound(errors);
      expect(spy).not.toHaveBeenCalled();
    } finally {
      await TestHelper.deploymentRequest.deleteBundle(bundle.id);
    }
  });
});

describe('removeUsersFromBundleGroups mutation', () => {
  const OPERATION = `mutation ($serviceInstanceId: ServiceInstanceId!, $userIds: [UserId!]!) {
    removeUsersFromBundleGroups(serviceInstanceId: $serviceInstanceId, userIds: $userIds)
  }`;
  const executeAs = TestHelper.useGraphqlAs();

  TestHelper.expectAccessMatrix({
    operation: OPERATION,
    // Mocked: the real one synchronizes Auth0 and sends telemetry
    guarded: () =>
      vi
        .spyOn(ServiceGroupApp, 'removeUsersFromBundleGroups')
        .mockResolvedValue([FILIGRAN_MEMBER.ID]),
    capabilities: PLATFORM_REGISTRATION,
    expected: FILIGRAN_BUNDLE_EXPECTED,
    prepare: async () => {
      const { bundle } = await createFiligranBundle();
      return {
        variables: {
          serviceInstanceId: bundle.service_instance_id,
          userIds: [FILIGRAN_MEMBER.ID],
        },
        expectedData: {
          removeUsersFromBundleGroups: [toGlobalId('User', FILIGRAN_MEMBER.ID)],
        },
        cleanup: () => TestHelper.deploymentRequest.deleteBundle(bundle.id),
      };
    },
  });

  it('should remove a user who is not a member of the organization of the bundle any more', async () => {
    // Given
    const { bundle } = await createBundleOf(SECOND_ORGANIZATION);
    const spy = vi
      .spyOn(ServiceGroupApp, 'removeUsersFromBundleGroups')
      .mockResolvedValue([FILIGRAN_MEMBER.ID]);

    try {
      // When
      const { errors } = await executeAs('secondOrgaAdmin', OPERATION, {
        serviceInstanceId: bundle.service_instance_id,
        userIds: [FILIGRAN_MEMBER.ID],
      });

      // Then
      expect(errors).toBeUndefined();
      expect(spy).toHaveBeenCalledWith(bundle.service_instance_id, [
        FILIGRAN_MEMBER.ID,
      ]);
    } finally {
      await TestHelper.deploymentRequest.deleteBundle(bundle.id);
    }
  });
});
