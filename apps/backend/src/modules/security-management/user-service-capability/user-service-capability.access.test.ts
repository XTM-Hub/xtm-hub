import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../../tests/helper/test.helper';
import { ServiceInstanceId } from '../../../model/kanel/public/ServiceInstance';
import { UserServiceId } from '../../../model/kanel/public/UserService';
import { NotFoundErrorCode } from '../../../utils/error/error.code';
import { ErrorType } from '../../../utils/error/error.type';
import { UserServiceCapabilityApp } from './user-service-capability.app';

const OPERATION = `mutation ($input: UserServicesAddCapabilitiesInput!, $instanceId: ServiceInstanceId!) {
  addCapabilitiesToUserServices(input: $input, service_instance_id: $instanceId) { subscription_id }
}`;

const NOT_FOUND = [
  {
    message: NotFoundErrorCode.NotFound,
    extensions: { code: ErrorType.NotFound },
  },
];

const variables = (
  userServiceIds: UserServiceId[],
  instanceId: ServiceInstanceId
) => ({
  input: { userServiceIds, capabilities: ['MANAGE_ACCESS'] },
  instanceId,
});

const capabilityCountOf = async (user_service_id: UserServiceId) =>
  (await TestHelper.user_ServiceCapability.loadAll({ user_service_id })).length;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('addCapabilitiesToUserServices mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: OPERATION,
    guarded: () =>
      vi.spyOn(UserServiceCapabilityApp, 'addCapabilitiesToUserServices'),
    capabilities: TestHelper.userServiceScene.manageCapabilities,
    expected: TestHelper.userServiceScene.manageExpected,
    prepare: async () => {
      const scene = await TestHelper.userServiceScene.create();
      return {
        variables: variables([scene.target.id], scene.serviceInstance.id),
        expectedData: {
          addCapabilitiesToUserServices: [
            { subscription_id: scene.subscription.id },
          ],
        },
        serviceInstanceId: scene.serviceInstance.id,
        cleanup: scene.cleanup,
      };
    },
  });
});

describe('addCapabilitiesToUserServices mutation on the rows it names', () => {
  const executeAs = TestHelper.userServiceScene.useGraphqlAsManager();
  const cleanups: (() => Promise<void>)[] = [];

  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse()) {
      await cleanup();
    }
  });

  const givenScene = async () => {
    const scene = await TestHelper.userServiceScene.create();
    cleanups.push(scene.cleanup);
    return scene;
  };

  it.each([
    {
      persona: 'holds:organization:MANAGE_SUBSCRIPTION',
      label: 'an organization manager',
    },
    { persona: 'holds:service:MANAGE_ACCESS', label: 'a service manager' },
  ] as const)(
    'should add the capabilities to the user services of its organization for $label',
    async ({ persona }) => {
      // Given
      const scene = await givenScene();

      // When
      const { errors, data } = await executeAs(
        persona,
        OPERATION,
        variables([scene.target.id], scene.serviceInstance.id)
      );

      // Then
      expect(errors).toBeUndefined();
      expect(data).toMatchObject({
        addCapabilitiesToUserServices: [
          { subscription_id: scene.subscription.id },
        ],
      });
      expect(await capabilityCountOf(scene.target.id)).toBe(2);
    }
  );

  it.each([
    {
      persona: 'holds:organization:MANAGE_SUBSCRIPTION',
      label: 'an organization manager',
    },
    { persona: 'holds:service:MANAGE_ACCESS', label: 'a service manager' },
  ] as const)(
    'should refuse $label when a user service of another organization on the same service instance is in the list',
    async ({ persona }) => {
      // Given
      const scene = await givenScene();
      const other =
        await TestHelper.userServiceScene.createOtherOrganizationRow(
          scene.serviceInstance.id
        );
      cleanups.push(other.cleanup);

      // When
      const { errors } = await executeAs(
        persona,
        OPERATION,
        variables(
          [scene.target.id, other.userService.id],
          scene.serviceInstance.id
        )
      );

      // Then
      expect(errors).toMatchObject(NOT_FOUND);
      expect(await capabilityCountOf(scene.target.id)).toBe(1);
      expect(await capabilityCountOf(other.userService.id)).toBe(1);
    }
  );

  it.each([
    {
      persona: 'holds:organization:MANAGE_SUBSCRIPTION',
      label: 'an organization manager',
    },
    { persona: 'holds:service:MANAGE_ACCESS', label: 'a service manager' },
    { persona: 'platformAdmin', label: 'an admin' },
  ] as const)(
    'should refuse $label when a user service on another service instance is in the list',
    async ({ persona }) => {
      // Given
      const scene = await givenScene();
      const other = await TestHelper.userServiceScene.createOtherInstanceRow(
        scene.targetUserId
      );
      cleanups.push(other.cleanup);

      // When
      const { errors } = await executeAs(
        persona,
        OPERATION,
        variables(
          [scene.target.id, other.userService.id],
          scene.serviceInstance.id
        )
      );

      // Then
      expect(errors).toMatchObject(NOT_FOUND);
      expect(await capabilityCountOf(scene.target.id)).toBe(1);
      expect(await capabilityCountOf(other.userService.id)).toBe(1);
    }
  );

  it('should refuse a service manager of a service instance naming a user service of another service instance', async () => {
    // Given
    const scene = await givenScene();
    const other = await TestHelper.userServiceScene.createOtherInstanceRow(
      scene.targetUserId
    );
    cleanups.push(other.cleanup);

    // When
    const { errors } = await executeAs(
      'holds:service:MANAGE_ACCESS',
      OPERATION,
      variables([other.userService.id], scene.serviceInstance.id)
    );

    // Then
    expect(errors).toMatchObject(NOT_FOUND);
    expect(await capabilityCountOf(other.userService.id)).toBe(1);
  });
});
