import { toGlobalId } from 'graphql-relay/node/node.js';
import { v4 as uuidv4 } from 'uuid';
import { afterEach, describe, vi } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import { TEST_ORGANIZATIONS } from '../../../tests/tests.const';
import { DocumentStatus } from '../../__generated__/resolvers-types';
import { ServiceCapabilityId } from '../../model/kanel/public/ServiceCapability';
import { ServiceInstanceId } from '../../model/kanel/public/ServiceInstance';
import { SubscriptionId } from '../../model/kanel/public/Subscription';
import { SubscriptionCapabilityId } from '../../model/kanel/public/SubscriptionCapability';
import { UserId } from '../../model/kanel/public/User';
import { UserServiceId } from '../../model/kanel/public/UserService';
import {
  ForbiddenErrorCode,
  NotFoundErrorCode,
  UnauthenticatedErrorCode,
} from '../../utils/error/error.code';
import { GenericServiceCapabilityIds } from '../security-management/service-capability/generic-service-capability.const';
import { DocumentApp } from './document.app';

const { serviceManager: MANAGER_USER_ID, serviceMember: MEMBER_USER_ID } =
  TestHelper.serviceRowUserIds;

type Cleanup = () => Promise<void>;

// A service the Filigran organization subscribes to, where the manager holds UPLOAD and DELETE and the member
// only ACCESS. Nothing is granted to the stranger, nor to the other users of the matrix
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
    const serviceCapabilityIds: ServiceCapabilityId[] = [];
    cleanups.push(async () => {
      await TestHelper.user_Service.delete({
        subscription_id: subscription.id,
      });
      await TestHelper.subscriptionCapability.delete({
        subscription_id: subscription.id,
      });
      await TestHelper.subscription.delete({ id: subscription.id });
      for (const id of serviceCapabilityIds) {
        await TestHelper.serviceCapability.delete({ id });
      }
    });

    const manager = await TestHelper.user_Service.create({
      user_id: MANAGER_USER_ID as UserId,
      subscription_id: subscription.id as SubscriptionId,
    });
    for (const name of ['UPLOAD', 'DELETE']) {
      const serviceCapability = await TestHelper.serviceCapability.create({
        name,
      });
      serviceCapabilityIds.push(serviceCapability.id);
      const subscriptionCapability =
        await TestHelper.subscriptionCapability.create({
          subscription_id: subscription.id,
          service_capability_id: serviceCapability.id,
        });
      await TestHelper.user_ServiceCapability.create({
        user_service_id: manager!.id as UserServiceId,
        subscription_capability_id:
          subscriptionCapability.id as SubscriptionCapabilityId,
      });
    }
    await TestHelper.user_Service.createWithGenericCapabilities({
      user_id: MEMBER_USER_ID as UserId,
      subscription_id: subscription.id as SubscriptionId,
      capabilities: [GenericServiceCapabilityIds.AccessId],
    });

    return {
      serviceInstanceId: serviceInstance.id as ServiceInstanceId,
      cleanup,
    };
  } catch (error) {
    await cleanup();
    throw error;
  }
};

const GUARDED_ROWS = {
  anonymous: UnauthenticatedErrorCode.Unauthenticated,
  user: NotFoundErrorCode.NotFound,
  admin: 'allowed',
  serviceManager: 'allowed',
  serviceMember: ForbiddenErrorCode.MissingCapabilityOnService,
  serviceStranger: NotFoundErrorCode.NotFound,
  tokenRead: ForbiddenErrorCode.ReadOnlyApiToken,
  tokenReadWrite: NotFoundErrorCode.NotFound,
  tokenAdmin: NotFoundErrorCode.NotFound,
  tokenOtherOrganization: NotFoundErrorCode.NotFound,
  tokenServiceManager: 'allowed',
  tokenServiceMember: ForbiddenErrorCode.MissingCapabilityOnService,
} as const;

const DOCUMENT_ID = uuidv4();
const mockedDocument = { id: DOCUMENT_ID, type: 'image' } as never;
const expectedDocumentId = toGlobalId('Document', DOCUMENT_ID);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('createDocument mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($input: CreateDocumentInput!, $serviceInstanceId: ServiceInstanceId!) {
      createDocument(input: $input, metadata: [], serviceInstanceId: $serviceInstanceId) { id }
    }`,
    guarded: () =>
      vi.spyOn(DocumentApp, 'createDocument').mockResolvedValue(mockedDocument),
    expected: GUARDED_ROWS,
    prepare: async () => {
      const scene = await buildScene();
      return {
        variables: {
          serviceInstanceId: toGlobalId(
            'ServiceInstance',
            scene.serviceInstanceId
          ),
          input: {
            name: 'name',
            slug: 'slug',
            short_description: 'short_description',
            meta_description: 'meta_description',
            description: 'description',
            status: DocumentStatus.Draft,
            use_cases: [],
            solution_categories: [],
          },
        },
        expectedData: { createDocument: { id: expectedDocumentId } },
        cleanup: scene.cleanup,
      };
    },
  });
});

describe('updateDocument mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($documentId: DocumentId!, $serviceInstanceId: ServiceInstanceId!) {
      updateDocument(documentId: $documentId, input: {}, metadata: [], serviceInstanceId: $serviceInstanceId) { id }
    }`,
    guarded: () =>
      vi.spyOn(DocumentApp, 'updateDocument').mockResolvedValue(mockedDocument),
    expected: GUARDED_ROWS,
    prepare: async () => {
      const scene = await buildScene();
      return {
        variables: {
          documentId: expectedDocumentId,
          serviceInstanceId: toGlobalId(
            'ServiceInstance',
            scene.serviceInstanceId
          ),
        },
        expectedData: { updateDocument: { id: expectedDocumentId } },
        cleanup: scene.cleanup,
      };
    },
  });
});

describe('deleteDocument mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($documentId: DocumentId!, $serviceInstanceId: ServiceInstanceId!) {
      deleteDocument(documentId: $documentId, service_instance_id: $serviceInstanceId) { id }
    }`,
    guarded: () =>
      vi.spyOn(DocumentApp, 'deleteDocument').mockResolvedValue(mockedDocument),
    expected: GUARDED_ROWS,
    prepare: async () => {
      const scene = await buildScene();
      return {
        variables: {
          documentId: expectedDocumentId,
          serviceInstanceId: toGlobalId(
            'ServiceInstance',
            scene.serviceInstanceId
          ),
        },
        expectedData: { deleteDocument: { id: expectedDocumentId } },
        cleanup: scene.cleanup,
      };
    },
  });
});
