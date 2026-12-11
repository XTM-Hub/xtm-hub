import { v4 as uuidv4 } from 'uuid';
import { afterEach, describe, expect, it } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import { TEST_ORGANIZATIONS } from '../../../tests/tests.const';
import { ServiceInstanceId } from '../../model/kanel/public/ServiceInstance';
import { OwnershipDomain } from './ownership.domain';

describe('ownershipDomain.countOwnedRows', () => {
  const FILIGRAN = TEST_ORGANIZATIONS.FILIGRAN.ID;
  const SECOND_ORGANIZATION = TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID;

  const cleanups: (() => Promise<void>)[] = [];

  afterEach(async () => {
    for (const cleanup of cleanups.splice(0)) {
      await cleanup();
    }
  });

  const givenScene = async () => {
    const scene = await TestHelper.userServiceScene.create();
    cleanups.push(scene.cleanup);
    return scene;
  };

  describe('on the User_Service table', () => {
    it('should count the rows of the organization on the service instance', async () => {
      // Given
      const { serviceInstance, target } = await givenScene();

      // When
      const count = await OwnershipDomain.countOwnedRows(
        'User_Service',
        [target.id],
        { organizationId: FILIGRAN, serviceInstanceId: serviceInstance.id }
      );

      // Then
      expect(count).toBe(1);
    });

    it('should not count a row of another organization', async () => {
      // Given
      const { serviceInstance, target } = await givenScene();

      // When
      const count = await OwnershipDomain.countOwnedRows(
        'User_Service',
        [target.id],
        {
          organizationId: SECOND_ORGANIZATION,
          serviceInstanceId: serviceInstance.id,
        }
      );

      // Then
      expect(count).toBe(0);
    });

    it('should not count a row of another service instance', async () => {
      // Given
      const { target } = await givenScene();

      // When
      const count = await OwnershipDomain.countOwnedRows(
        'User_Service',
        [target.id],
        {
          organizationId: FILIGRAN,
          serviceInstanceId: uuidv4() as ServiceInstanceId,
        }
      );

      // Then
      expect(count).toBe(0);
    });

    it('should count the rows of any organization and service instance when no scope is given', async () => {
      // Given
      const { target } = await givenScene();

      // When
      const count = await OwnershipDomain.countOwnedRows(
        'User_Service',
        [target.id],
        {}
      );

      // Then
      expect(count).toBe(1);
    });

    it('should count each row once and ignore an unknown id', async () => {
      // Given
      const { target } = await givenScene();

      // When
      const count = await OwnershipDomain.countOwnedRows(
        'User_Service',
        [target.id, target.id, uuidv4()],
        { organizationId: FILIGRAN }
      );

      // Then
      expect(count).toBe(1);
    });
  });

  describe('on the Subscription table', () => {
    it('should count the subscription of the organization on the service instance', async () => {
      // Given
      const { serviceInstance, subscription } = await givenScene();

      // When
      const count = await OwnershipDomain.countOwnedRows(
        'Subscription',
        [subscription.id],
        { organizationId: FILIGRAN, serviceInstanceId: serviceInstance.id }
      );

      // Then
      expect(count).toBe(1);
    });

    it('should not count the subscription of another organization', async () => {
      // Given
      const { subscription } = await givenScene();

      // When
      const count = await OwnershipDomain.countOwnedRows(
        'Subscription',
        [subscription.id],
        { organizationId: SECOND_ORGANIZATION }
      );

      // Then
      expect(count).toBe(0);
    });
  });

  const givenSubscribedInstance = async () => {
    const { cleanup, ...instance } =
      await TestHelper.serviceInstanceWithGroup.createSubscribed();
    cleanups.push(cleanup);
    return instance;
  };

  const givenUnsubscribedInstance = async () => {
    const { cleanup, ...instance } =
      await TestHelper.serviceInstanceWithGroup.createUnsubscribed();
    cleanups.push(cleanup);
    return instance;
  };

  describe('on the DeploymentRequest table', () => {
    it('should count the request of the organization', async () => {
      // Given
      const { deploymentRequest } = await givenSubscribedInstance();

      // When
      const count = await OwnershipDomain.countOwnedRows(
        'DeploymentRequest',
        [deploymentRequest.id],
        { organizationId: FILIGRAN }
      );

      // Then
      expect(count).toBe(1);
    });

    it('should not count the request of another organization', async () => {
      // Given
      const { deploymentRequest } = await givenSubscribedInstance();

      // When
      const count = await OwnershipDomain.countOwnedRows(
        'DeploymentRequest',
        [deploymentRequest.id],
        { organizationId: SECOND_ORGANIZATION }
      );

      // Then
      expect(count).toBe(0);
    });

    it('should count the request of any organization when no scope is given', async () => {
      // Given
      const { deploymentRequest } = await givenSubscribedInstance();

      // When
      const count = await OwnershipDomain.countOwnedRows(
        'DeploymentRequest',
        [deploymentRequest.id],
        {}
      );

      // Then
      expect(count).toBe(1);
    });

    it('should not count an unknown request', async () => {
      // When
      const count = await OwnershipDomain.countOwnedRows(
        'DeploymentRequest',
        [uuidv4()],
        {}
      );

      // Then
      expect(count).toBe(0);
    });
  });

  describe('on the ServiceInstance table', () => {
    it('should count the instance the organization subscribes to', async () => {
      // Given
      const { serviceInstanceId } = await givenSubscribedInstance();

      // When
      const count = await OwnershipDomain.countOwnedRows(
        'ServiceInstance',
        [serviceInstanceId],
        { organizationId: FILIGRAN }
      );

      // Then
      expect(count).toBe(1);
    });

    it('should not count the instance another organization subscribes to', async () => {
      // Given
      const { serviceInstanceId } = await givenSubscribedInstance();

      // When
      const count = await OwnershipDomain.countOwnedRows(
        'ServiceInstance',
        [serviceInstanceId],
        { organizationId: SECOND_ORGANIZATION }
      );

      // Then
      expect(count).toBe(0);
    });

    it('should count an instance that is subscribed when no organization is given', async () => {
      // Given
      const { serviceInstanceId } = await givenSubscribedInstance();

      // When
      const count = await OwnershipDomain.countOwnedRows(
        'ServiceInstance',
        [serviceInstanceId],
        {}
      );

      // Then
      expect(count).toBe(1);
    });

    it('should not count an instance nobody subscribes to, whatever the scope', async () => {
      // Given
      const { serviceInstance } = await givenUnsubscribedInstance();

      // When
      const counts = await Promise.all([
        OwnershipDomain.countOwnedRows(
          'ServiceInstance',
          [serviceInstance.id],
          {
            organizationId: FILIGRAN,
          }
        ),
        OwnershipDomain.countOwnedRows(
          'ServiceInstance',
          [serviceInstance.id],
          {}
        ),
      ]);

      // Then
      expect(counts).toEqual([0, 0]);
    });
  });

  describe('on the ServiceGroup table', () => {
    it('should count the group of the organization on its service instance', async () => {
      // Given
      const { serviceInstanceId, serviceGroup } =
        await givenSubscribedInstance();

      // When
      const count = await OwnershipDomain.countOwnedRows(
        'ServiceGroup',
        [serviceGroup.id],
        { organizationId: FILIGRAN, serviceInstanceId }
      );

      // Then
      expect(count).toBe(1);
    });

    it('should not count the group of another organization', async () => {
      // Given
      const { serviceGroup } = await givenSubscribedInstance();

      // When
      const count = await OwnershipDomain.countOwnedRows(
        'ServiceGroup',
        [serviceGroup.id],
        { organizationId: SECOND_ORGANIZATION }
      );

      // Then
      expect(count).toBe(0);
    });

    it('should not count a group of another service instance', async () => {
      // Given
      const { serviceGroup } = await givenSubscribedInstance();

      // When
      const count = await OwnershipDomain.countOwnedRows(
        'ServiceGroup',
        [serviceGroup.id],
        {
          organizationId: FILIGRAN,
          serviceInstanceId: uuidv4() as ServiceInstanceId,
        }
      );

      // Then
      expect(count).toBe(0);
    });

    it('should not count a group whose service instance nobody subscribes to, whatever the scope', async () => {
      // Given
      const { serviceGroup } = await givenUnsubscribedInstance();

      // When
      const counts = await Promise.all([
        OwnershipDomain.countOwnedRows('ServiceGroup', [serviceGroup.id], {
          organizationId: FILIGRAN,
        }),
        OwnershipDomain.countOwnedRows('ServiceGroup', [serviceGroup.id], {}),
      ]);

      // Then
      expect(counts).toEqual([0, 0]);
    });
  });

  describe('on the User table', () => {
    const MEMBER_OF_SECOND_ORGANIZATION =
      TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.SIMPLE.ID;

    it('should count the user who is a member of the organization', async () => {
      // When
      const count = await OwnershipDomain.countOwnedRows(
        'User',
        [MEMBER_OF_SECOND_ORGANIZATION],
        { organizationId: SECOND_ORGANIZATION }
      );

      // Then
      expect(count).toBe(1);
    });

    it('should not count a user who is not a member of the organization', async () => {
      // When
      const count = await OwnershipDomain.countOwnedRows(
        'User',
        [MEMBER_OF_SECOND_ORGANIZATION],
        { organizationId: FILIGRAN }
      );

      // Then
      expect(count).toBe(0);
    });

    it('should count each user once when no organization is given, whatever their memberships', async () => {
      // When
      const count = await OwnershipDomain.countOwnedRows(
        'User',
        [MEMBER_OF_SECOND_ORGANIZATION, MEMBER_OF_SECOND_ORGANIZATION],
        {}
      );

      // Then
      expect(count).toBe(1);
    });

    it('should not count an unknown user', async () => {
      // When
      const count = await OwnershipDomain.countOwnedRows(
        'User',
        [uuidv4()],
        {}
      );

      // Then
      expect(count).toBe(0);
    });
  });

  it('should throw for a table with no ownership mapped', async () => {
    // When
    const call = OwnershipDomain.countOwnedRows('Epic', [uuidv4()], {});

    // Then
    await expect(call).rejects.toThrow('No ownership is mapped');
  });
});
