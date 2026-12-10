import { toGlobalId } from 'graphql-relay/node/node.js';
import { v4 as uuidv4 } from 'uuid';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import { TEST_ORGANIZATIONS } from '../../../tests/tests.const';
import { DocumentStatus } from '../../__generated__/resolvers-types';
import { ServiceCapabilityId } from '../../model/kanel/public/ServiceCapability';
import { ServiceInstanceId } from '../../model/kanel/public/ServiceInstance';
import { SubscriptionCapabilityId } from '../../model/kanel/public/SubscriptionCapability';
import { UserId } from '../../model/kanel/public/User';
import { UserServiceId } from '../../model/kanel/public/UserService';
import {
  ForbiddenErrorCode,
  NotFoundErrorCode,
  UnauthenticatedErrorCode,
} from '../../utils/error/error.code';
import { GenericServiceCapabilityIds } from '../security-management/service-capability/generic-service-capability.const';
import { OPENCTI_CUSTOM_DASHBOARD_DOCUMENT_TYPE } from '../shareable-resource/opencti/custom-dashboard/custom-dashboard.model';
import { DocumentApp } from './document.app';

type Cleanup = () => Promise<void>;

// A service the Filigran organization subscribes to, where no persona of the matrix has an access row
const buildScene = async () => {
  const cleanups: Cleanup[] = [];
  const cleanup = async () => {
    for (const run of cleanups.splice(0).reverse()) {
      await run();
    }
  };
  try {
    const serviceInstance = await TestHelper.serviceInstance.create({
      name: `document-access-${uuidv4()}`,
    });
    cleanups.push(() =>
      TestHelper.serviceInstance.delete({ id: serviceInstance.id })
    );
    const subscription = await TestHelper.subscription.create({
      organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
      service_instance_id: serviceInstance.id,
    });
    cleanups.push(async () => {
      await TestHelper.user_Service.delete({
        subscription_id: subscription.id,
      });
      await TestHelper.subscriptionCapability.delete({
        subscription_id: subscription.id,
      });
      await TestHelper.subscription.delete({ id: subscription.id });
    });
    return {
      serviceInstanceId: serviceInstance.id as ServiceInstanceId,
      subscription,
      onCleanup: (run: Cleanup) => cleanups.push(run),
      cleanup,
    };
  } catch (error) {
    await cleanup();
    throw error;
  }
};

// A member of Filigran the test creates, with an access row on the subscription holding `capabilities`: the matrix
// only seeds holders of the generic service capabilities, not of UPLOAD or DELETE
const givenServiceUser = async (
  scene: Awaited<ReturnType<typeof buildScene>>,
  capabilities: 'UPLOAD_AND_DELETE' | 'ACCESS_ONLY'
): Promise<UserId> => {
  const { user } = await TestHelper.user.insertInOrganization(
    TEST_ORGANIZATIONS.FILIGRAN.ID
  );
  const serviceCapabilityIds: ServiceCapabilityId[] = [];
  // Rows go before what they reference: the access row, the capabilities of the subscription, then the user
  scene.onCleanup(async () => {
    await TestHelper.user_Service.delete({ user_id: user.id });
    await TestHelper.subscriptionCapability.delete({
      subscription_id: scene.subscription.id,
    });
    for (const id of serviceCapabilityIds) {
      await TestHelper.serviceCapability.delete({ id });
    }
    await TestHelper.user_Organization.delete({ user_id: user.id });
    await TestHelper.user.delete({ id: user.id });
  });
  if (capabilities === 'ACCESS_ONLY') {
    await TestHelper.user_Service.createWithGenericCapabilities({
      user_id: user.id,
      subscription_id: scene.subscription.id,
      capabilities: [GenericServiceCapabilityIds.AccessId],
    });
    return user.id;
  }
  const userService = await TestHelper.user_Service.create({
    user_id: user.id,
    subscription_id: scene.subscription.id,
  });
  for (const name of ['UPLOAD', 'DELETE']) {
    const serviceCapability = await TestHelper.serviceCapability.create({
      name,
    });
    serviceCapabilityIds.push(serviceCapability.id);
    const subscriptionCapability =
      await TestHelper.subscriptionCapability.create({
        subscription_id: scene.subscription.id,
        service_capability_id: serviceCapability.id,
      });
    await TestHelper.user_ServiceCapability.create({
      user_service_id: userService!.id as UserServiceId,
      subscription_capability_id:
        subscriptionCapability.id as SubscriptionCapabilityId,
    });
  }
  return user.id;
};

// No persona has an access row on the service: only a platform admin passes the serviceGuard. The holders of UPLOAD
// and DELETE are tested below, with users the test creates
const EXPECTED = {
  anonymous: UnauthenticatedErrorCode.Unauthenticated,
  filigranMember: NotFoundErrorCode.NotFound,
  'filigranMember.token': NotFoundErrorCode.NotFound,
  secondOrgaAdmin: NotFoundErrorCode.NotFound,
  'secondOrgaAdmin.token': NotFoundErrorCode.NotFound,
  platformAdmin: 'allowed',
  ...TestHelper.expectedAccess.MACHINES_REFUSED,
  otherPortalCapabilitiesHolder: NotFoundErrorCode.NotFound,
  otherOrganizationCapabilitiesHolder: NotFoundErrorCode.NotFound,
} as const;

const DOCUMENT_ID = uuidv4();
// A type the Document union resolves, so the answer carries no warning of an unresolved type
const mockedDocument = {
  id: DOCUMENT_ID,
  type: OPENCTI_CUSTOM_DASHBOARD_DOCUMENT_TYPE,
} as never;
const DOCUMENT_GLOBAL_ID = toGlobalId('Document', DOCUMENT_ID);
const expectedDocument = { type: OPENCTI_CUSTOM_DASHBOARD_DOCUMENT_TYPE };

const OPERATIONS = {
  createDocument: {
    operation: `mutation ($input: CreateDocumentInput!, $serviceInstanceId: ServiceInstanceId!) {
      createDocument(input: $input, metadata: [], serviceInstanceId: $serviceInstanceId) { type }
    }`,
    variables: (serviceInstanceId: ServiceInstanceId) => ({
      serviceInstanceId: toGlobalId('ServiceInstance', serviceInstanceId),
      input: {
        name: 'name',
        slug: 'slug',
        short_description: 'short_description',
        meta_description: 'meta_description',
        description: 'description',
        status: DocumentStatus.Draft,
        use_cases: [],
        solution_categories: [],
        uploader_id: toGlobalId(
          'User',
          TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.ID
        ),
      },
    }),
  },
  updateDocument: {
    operation: `mutation ($documentId: DocumentId!, $serviceInstanceId: ServiceInstanceId!) {
      updateDocument(documentId: $documentId, input: {}, metadata: [], serviceInstanceId: $serviceInstanceId) { type }
    }`,
    variables: (serviceInstanceId: ServiceInstanceId) => ({
      documentId: DOCUMENT_GLOBAL_ID,
      serviceInstanceId: toGlobalId('ServiceInstance', serviceInstanceId),
    }),
  },
  deleteDocument: {
    operation: `mutation ($documentId: DocumentId!, $serviceInstanceId: ServiceInstanceId!) {
      deleteDocument(documentId: $documentId, service_instance_id: $serviceInstanceId) { type }
    }`,
    variables: (serviceInstanceId: ServiceInstanceId) => ({
      documentId: DOCUMENT_GLOBAL_ID,
      serviceInstanceId: toGlobalId('ServiceInstance', serviceInstanceId),
    }),
  },
} as const;

type OperationName = keyof typeof OPERATIONS;

const spyOn = (name: OperationName) =>
  vi.spyOn(DocumentApp, name).mockResolvedValue(mockedDocument);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('createDocument mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: OPERATIONS.createDocument.operation,
    guarded: () => spyOn('createDocument'),
    expected: EXPECTED,
    prepare: async () => {
      const scene = await buildScene();
      return {
        variables: OPERATIONS.createDocument.variables(scene.serviceInstanceId),
        expectedData: { createDocument: expectedDocument },
        cleanup: scene.cleanup,
      };
    },
  });
});

describe('updateDocument mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: OPERATIONS.updateDocument.operation,
    guarded: () => spyOn('updateDocument'),
    expected: EXPECTED,
    prepare: async () => {
      const scene = await buildScene();
      return {
        variables: OPERATIONS.updateDocument.variables(scene.serviceInstanceId),
        expectedData: { updateDocument: expectedDocument },
        cleanup: scene.cleanup,
      };
    },
  });
});

describe('deleteDocument mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: OPERATIONS.deleteDocument.operation,
    guarded: () => spyOn('deleteDocument'),
    expected: EXPECTED,
    prepare: async () => {
      const scene = await buildScene();
      return {
        variables: OPERATIONS.deleteDocument.variables(scene.serviceInstanceId),
        expectedData: { deleteDocument: expectedDocument },
        cleanup: scene.cleanup,
      };
    },
  });
});

describe('document mutations as a member of the service', () => {
  const executeAsUser = TestHelper.useGraphqlAsUser();
  const cleanups: Cleanup[] = [];

  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse()) {
      await cleanup();
    }
  });

  const givenScene = async () => {
    const scene = await buildScene();
    cleanups.push(scene.cleanup);
    return scene;
  };

  it.each(Object.keys(OPERATIONS) as OperationName[])(
    'should allow %s to a member holding UPLOAD and DELETE on the service',
    async (name) => {
      // Given
      const scene = await givenScene();
      const userId = await givenServiceUser(scene, 'UPLOAD_AND_DELETE');
      const guarded = spyOn(name);

      // When
      const { data, errors } = await executeAsUser(
        userId,
        OPERATIONS[name].operation,
        OPERATIONS[name].variables(scene.serviceInstanceId)
      );

      // Then
      expect(errors).toBeUndefined();
      expect(data).toMatchObject({ [name]: expectedDocument });
      expect(guarded).toHaveBeenCalledTimes(1);
    }
  );

  it.each(Object.keys(OPERATIONS) as OperationName[])(
    'should refuse %s to a member holding only ACCESS on the service',
    async (name) => {
      // Given
      const scene = await givenScene();
      const userId = await givenServiceUser(scene, 'ACCESS_ONLY');
      const guarded = spyOn(name);

      // When
      const { errors } = await executeAsUser(
        userId,
        OPERATIONS[name].operation,
        OPERATIONS[name].variables(scene.serviceInstanceId)
      );

      // Then
      expect(errors?.[0]?.message).toBe(
        ForbiddenErrorCode.MissingCapabilityOnService
      );
      expect(guarded).not.toHaveBeenCalled();
    }
  );
});
