import { GraphQLInterfaceType, GraphQLResolveInfo } from 'graphql';
import { toGlobalId } from 'graphql-relay/node/node.js';
import { v4 as uuidv4 } from 'uuid';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import {
  SERVICES,
  TEST_DATA_LOADERS,
  TEST_ORGANIZATIONS,
} from '../../../tests/tests.const';
import {
  DocumentMetadataKeyCode,
  DocumentStatus,
  IntegrationType,
  ServiceRestriction,
} from '../../__generated__/resolvers-types';
import { OrganizationId } from '../../model/kanel/public/Organization';
import { ServiceInstanceId } from '../../model/kanel/public/ServiceInstance';
import { UserId } from '../../model/kanel/public/User';
import {
  ForbiddenErrorCode,
  NotFoundErrorCode,
  UnauthenticatedErrorCode,
} from '../../utils/error/error.code';
import { ErrorType } from '../../utils/error/error.type';
import { shareCountRateLimiter } from '../../utils/rate-limit.util';
import { GenericServiceCapabilityIds } from '../security-management/service-capability/generic-service-capability.const';
import { ServiceInstanceDataLoader } from '../service/instance/service-instance.dataloader';
import { OPENCTI_CUSTOM_DASHBOARD_DOCUMENT_TYPE } from '../shareable-resource/opencti/custom-dashboard/custom-dashboard.model';
import { TelemetryApp } from '../telemetry/telemetry.app';
import { DocumentApp } from './document.app';
import { DocumentDataLoader } from './document.dataloader';
import { PERSONAL_SPACE_NAME } from './document.model';
import { DocumentUploadsHelper } from './document.uploads.helper';

type Cleanup = () => Promise<void>;

// A service the Filigran organization subscribes to, where no persona of the matrix has an access row. Public unless
// `isPublic` is false: then only the members of a subscribing organization see it
const buildScene = async ({ isPublic = true }: { isPublic?: boolean } = {}) => {
  const cleanups: Cleanup[] = [];
  const cleanup = async () => {
    for (const run of cleanups.splice(0).reverse()) {
      await run();
    }
  };
  try {
    const serviceInstance = await TestHelper.serviceInstance.create({
      name: `document-access-${uuidv4()}`,
      service_definition_id: SERVICES.DEFINITIONS.OPENCTI_INTEGRATIONS.ID,
      public: isPublic,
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
      serviceInstanceName: serviceInstance.name,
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
  // Rows go before what they reference: the access row, the capabilities of the subscription, then the user
  scene.onCleanup(async () => {
    await TestHelper.user_Service.delete({ user_id: user.id });
    await TestHelper.subscriptionCapability.delete({
      subscription_id: scene.subscription.id,
    });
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
  await TestHelper.user_Service.createWithServiceCapabilities({
    user_id: user.id,
    subscription_id: scene.subscription.id,
    capabilityNames: [ServiceRestriction.Upload, ServiceRestriction.Delete],
  });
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

const serviceInstanceGlobalId = () => toGlobalId('ServiceInstance', uuidv4());

const emptyConnection = {
  totalCount: 0,
  edges: [],
  pageInfo: { hasNextPage: false, hasPreviousPage: false },
};

const noCleanup = () => Promise.resolve();

describe('publicDocuments query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query ($serviceInstanceId: ServiceInstanceId!) {
      publicDocuments(slug: "slug", first: 1, orderBy: name, orderMode: asc, serviceInstanceId: $serviceInstanceId) { totalCount }
    }`,
    guarded: () =>
      vi
        .spyOn(DocumentApp, 'loadPublicDocuments')
        .mockResolvedValue(emptyConnection),
    expected: TestHelper.expectedAccess.PUBLIC,
    prepare: async () => ({
      variables: { serviceInstanceId: serviceInstanceGlobalId() },
      expectedData: { publicDocuments: { totalCount: 0 } },
      cleanup: noCleanup,
    }),
  });
});

describe('publicDocumentsByServiceSlug query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query { publicDocumentsByServiceSlug(serviceInstanceSlug: "slug") { type } }`,
    guarded: () =>
      vi
        .spyOn(DocumentApp, 'loadPublicDocumentsByServiceSlug')
        .mockResolvedValue([mockedDocument]),
    expected: TestHelper.expectedAccess.PUBLIC,
    prepare: async () => ({
      variables: {},
      expectedData: { publicDocumentsByServiceSlug: [expectedDocument] },
      cleanup: noCleanup,
    }),
  });
});

describe('publicDocumentSlugsByServiceSlug query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query { publicDocumentSlugsByServiceSlug(serviceInstanceSlug: "slug") { slug } }`,
    guarded: () =>
      vi
        .spyOn(DocumentApp, 'loadPublicDocumentSlugsByServiceSlug')
        .mockResolvedValue([
          {
            slug: 'document-slug',
            created_at: new Date('2024-01-01'),
            updated_at: new Date('2024-01-01'),
          },
        ]),
    expected: TestHelper.expectedAccess.PUBLIC,
    prepare: async () => ({
      variables: {},
      expectedData: {
        publicDocumentSlugsByServiceSlug: [{ slug: 'document-slug' }],
      },
      cleanup: noCleanup,
    }),
  });
});

describe('publicDocumentBySlug query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query ($serviceInstanceId: ServiceInstanceId!) {
      publicDocumentBySlug(serviceInstanceId: $serviceInstanceId, slug: "slug") { type }
    }`,
    guarded: () =>
      vi
        .spyOn(DocumentApp, 'loadPublicDocumentBySlug')
        .mockResolvedValue(mockedDocument),
    expected: TestHelper.expectedAccess.PUBLIC,
    prepare: async () => ({
      variables: { serviceInstanceId: serviceInstanceGlobalId() },
      expectedData: { publicDocumentBySlug: expectedDocument },
      cleanup: noCleanup,
    }),
  });
});

describe('mostDeployedDocuments query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query { mostDeployedDocuments(limit: 1) { type } }`,
    guarded: () =>
      vi
        .spyOn(DocumentApp, 'loadMostDeployedDocuments')
        .mockResolvedValue([mockedDocument]),
    expected: TestHelper.expectedAccess.PUBLIC,
    prepare: async () => ({
      variables: {},
      expectedData: { mostDeployedDocuments: [expectedDocument] },
      cleanup: noCleanup,
    }),
  });
});

describe('newestDocuments query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query { newestDocuments(limit: 1) { type } }`,
    guarded: () =>
      vi
        .spyOn(DocumentApp, 'loadNewestDocuments')
        .mockResolvedValue([mockedDocument]),
    expected: TestHelper.expectedAccess.PUBLIC,
    prepare: async () => ({
      variables: {},
      expectedData: { newestDocuments: [expectedDocument] },
      cleanup: noCleanup,
    }),
  });
});

describe('incrementShareNumberDocument mutation access', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($documentId: DocumentId!) {
      incrementShareNumberDocument(documentId: $documentId) { type }
    }`,
    guarded: () =>
      vi.spyOn(DocumentApp, 'shareDocument').mockResolvedValue(mockedDocument),
    expected: TestHelper.expectedAccess.PUBLIC,
    prepare: async () => ({
      variables: { documentId: DOCUMENT_GLOBAL_ID },
      expectedData: { incrementShareNumberDocument: expectedDocument },
      cleanup: noCleanup,
    }),
  });
});

describe('documents query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query ($serviceInstanceId: ServiceInstanceId!) {
      documents(first: 1, orderBy: name, orderMode: asc, serviceInstanceId: $serviceInstanceId) { totalCount }
    }`,
    guarded: () =>
      vi.spyOn(DocumentApp, 'loadDocuments').mockResolvedValue(emptyConnection),
    expected: TestHelper.expectedAccess.LOGGED_IN,
    prepare: async () => ({
      variables: { serviceInstanceId: serviceInstanceGlobalId() },
      expectedData: { documents: { totalCount: 0 } },
      cleanup: noCleanup,
    }),
  });
});

describe('document query access', () => {
  TestHelper.expectAccessMatrix({
    operation: `query ($documentId: DocumentId!, $serviceInstanceId: ServiceInstanceId!) {
      document(documentId: $documentId, serviceInstanceId: $serviceInstanceId) { type }
    }`,
    guarded: () =>
      vi.spyOn(DocumentApp, 'loadDocument').mockResolvedValue(mockedDocument),
    expected: TestHelper.expectedAccess.LOGGED_IN,
    prepare: async () => ({
      variables: {
        documentId: DOCUMENT_GLOBAL_ID,
        serviceInstanceId: serviceInstanceGlobalId(),
      },
      expectedData: { document: expectedDocument },
      cleanup: noCleanup,
    }),
  });
});

describe('lastDeployedOverview query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query ($serviceInstanceId: ServiceInstanceId!) {
      lastDeployedOverview(limit: 1, serviceInstanceId: $serviceInstanceId) { resources { deployedAt } }
    }`,
    guarded: () =>
      vi
        .spyOn(DocumentApp, 'loadLastDeployedOverview')
        .mockResolvedValue({ resources: [] }),
    expected: TestHelper.expectedAccess.LOGGED_IN,
    prepare: async () => ({
      variables: { serviceInstanceId: serviceInstanceGlobalId() },
      expectedData: { lastDeployedOverview: { resources: [] } },
      cleanup: noCleanup,
    }),
  });
});

const PROTECTED_FIELDS = [
  'file_name',
  'updater_id',
  'service_instance',
  'subscription',
] as const;

describe('protected fields of a document', () => {
  const executeAs = TestHelper.useGraphqlAs();
  const cleanups: Cleanup[] = [];
  const { document, serviceInstance } = TEST_DATA_LOADERS;
  const FILE_NAME = 'resource.json';
  const UPDATER_ID = uuidv4();
  const SELECTIONS: Record<(typeof PROTECTED_FIELDS)[number], string> = {
    file_name: 'file_name',
    updater_id: 'updater_id',
    service_instance: 'service_instance { name }',
    subscription: 'subscription { organization_id }',
  };

  beforeEach(() => {
    // The loaders of a test context answer empty: these fields are read through the real ones
    Object.assign(TEST_DATA_LOADERS, {
      document: DocumentDataLoader.create(),
      serviceInstance: ServiceInstanceDataLoader.create(),
    });
  });

  afterEach(async () => {
    Object.assign(TEST_DATA_LOADERS, { document, serviceInstance });
    for (const cleanup of cleanups.splice(0).reverse()) {
      await cleanup();
    }
  });

  // The document is served by the public query: only the guard of the field can refuse it
  const givenPublicResource = async () => {
    const scene = await buildScene();
    cleanups.push(scene.cleanup);
    vi.spyOn(DocumentApp, 'loadPublicDocumentBySlug').mockResolvedValue({
      id: DOCUMENT_ID,
      type: OPENCTI_CUSTOM_DASHBOARD_DOCUMENT_TYPE,
      file_name: FILE_NAME,
      updater_id: UPDATER_ID,
      service_instance_id: scene.serviceInstanceId,
    } as unknown as Awaited<
      ReturnType<typeof DocumentApp.loadPublicDocumentBySlug>
    >);
    return scene;
  };

  const queryOf = (field: (typeof PROTECTED_FIELDS)[number]) =>
    `query ($serviceInstanceId: ServiceInstanceId!) {
      publicDocumentBySlug(serviceInstanceId: $serviceInstanceId, slug: "slug") { ${SELECTIONS[field]} }
    }`;

  it.each(PROTECTED_FIELDS)(
    'should refuse %s to an anonymous caller',
    async (field) => {
      // Given
      const scene = await givenPublicResource();

      // When
      const { errors } = await executeAs('anonymous', queryOf(field), {
        serviceInstanceId: toGlobalId(
          'ServiceInstance',
          scene.serviceInstanceId
        ),
      });

      // Then
      expect(errors).toMatchObject([
        {
          message: UnauthenticatedErrorCode.Unauthenticated,
          path: ['publicDocumentBySlug', field],
          extensions: { code: ErrorType.Unauthenticated },
        },
      ]);
    }
  );

  it('should serve every protected field to a logged-in member', async () => {
    // Given
    const scene = await givenPublicResource();

    // When
    const { data, errors } = await executeAs(
      'filigranMember',
      `query ($serviceInstanceId: ServiceInstanceId!) {
        publicDocumentBySlug(serviceInstanceId: $serviceInstanceId, slug: "slug") { ${Object.values(SELECTIONS).join(' ')} }
      }`,
      {
        serviceInstanceId: toGlobalId(
          'ServiceInstance',
          scene.serviceInstanceId
        ),
      }
    );

    // Then
    expect(errors).toBeUndefined();
    expect(data).toMatchObject({
      publicDocumentBySlug: {
        file_name: FILE_NAME,
        updater_id: UPDATER_ID,
        service_instance: { name: scene.serviceInstanceName },
        subscription: {
          organization_id: toGlobalId(
            'Organization',
            TEST_ORGANIZATIONS.FILIGRAN.ID
          ),
        },
      },
    });
  });

  it('should guard the protected fields of every type implementing Document', async () => {
    // Given
    const { default: createSchema } =
      await import('../../server/graphql-schema');
    const schema = createSchema();
    const types = schema.getImplementations(
      schema.getType('Document') as GraphQLInterfaceType
    ).objects;
    const fields = types.flatMap((type) =>
      PROTECTED_FIELDS.map((field) => ({
        name: `${type.name}.${field}`,
        resolve: type.getFields()[field]?.resolve,
      }))
    );

    // When
    const outcomes = await Promise.all(
      fields.map(async ({ name, resolve }) => {
        try {
          await resolve?.(
            {},
            {},
            { user: undefined },
            {} as GraphQLResolveInfo
          );
          return [name, 'allowed'];
        } catch (error) {
          return [name, (error as Error).message];
        }
      })
    );

    // Then
    expect(types.map(({ name }) => name)).toEqual(
      expect.arrayContaining(['CustomDashboard', 'CsvFeed', 'DefaultDocument'])
    );
    expect(Object.fromEntries(outcomes)).toEqual(
      Object.fromEntries(
        fields.map(({ name }) => [
          name,
          UnauthenticatedErrorCode.Unauthenticated,
        ])
      )
    );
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

// The documents of a service whose drafts only the holders of UPLOAD see
describe('document visibility by id', () => {
  const executeAsUser = TestHelper.useGraphqlAsUser();
  const executeAs = TestHelper.useGraphqlAs();
  const cleanups: Cleanup[] = [];

  const DOCUMENT_QUERY = `query ($documentId: DocumentId!, $serviceInstanceId: ServiceInstanceId!) {
    document(documentId: $documentId, serviceInstanceId: $serviceInstanceId) { name status }
  }`;
  const SHARE_MUTATION = `mutation ($documentId: DocumentId!) {
    incrementShareNumberDocument(documentId: $documentId) { name share_number }
  }`;

  let sendTelemetryEventSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    await shareCountRateLimiter.reset();
    vi.spyOn(DocumentUploadsHelper, 'processUploads').mockResolvedValue([]);
    vi.spyOn(TelemetryApp, 'countEventsByDocumentId').mockResolvedValue(0);
    sendTelemetryEventSpy = vi
      .spyOn(TelemetryApp, 'sendTelemetryEvent')
      .mockResolvedValue(undefined);
  });

  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse()) {
      await cleanup();
    }
  });

  const givenScene = async ({
    isPublic = true,
  }: { isPublic?: boolean } = {}) => {
    const scene = await buildScene({ isPublic });
    cleanups.push(scene.cleanup);
    // Runs before the cleanup of the scene: a document references its service instance
    scene.onCleanup(() =>
      TestHelper.document.delete({
        service_instance_id: scene.serviceInstanceId,
      })
    );
    const draft = await TestHelper.document.createWholeDocument({
      name: 'draft document',
      slug: `draft-${uuidv4()}`,
      status: DocumentStatus.Draft,
      serviceInstanceId: scene.serviceInstanceId,
    });
    const published = await TestHelper.document.createWholeDocument({
      name: 'published document',
      slug: `published-${uuidv4()}`,
      status: DocumentStatus.Published,
      serviceInstanceId: scene.serviceInstanceId,
    });
    // Creating the documents sends their own events: only the shares count below
    sendTelemetryEventSpy.mockClear();
    return { scene, draft, published };
  };

  const documentVariables = (
    documentId: string,
    serviceInstanceId: string
  ) => ({
    documentId: toGlobalId('Document', documentId),
    serviceInstanceId: toGlobalId('ServiceInstance', serviceInstanceId),
  });

  const shareVariables = (documentId: string) => ({
    documentId: toGlobalId('Document', documentId),
  });

  describe('document query', () => {
    it.each([DocumentStatus.Draft, DocumentStatus.Published])(
      'should not return a %s document requested under another service instance, even to a platform admin',
      async (status) => {
        // Given
        const { draft, published } = await givenScene();
        const document = status === DocumentStatus.Draft ? draft : published;

        // When
        const { data, errors } = await executeAs(
          'platformAdmin',
          DOCUMENT_QUERY,
          documentVariables(document.id, SERVICES.INSTANCES.INTEGRATIONS.ID)
        );

        // Then
        expect(errors?.[0]).toMatchObject({
          message: NotFoundErrorCode.DocumentNotFound,
          extensions: { code: ErrorType.NotFound },
        });
        expect(data?.document ?? null).toBeNull();
      }
    );

    it('should not return a draft to a member without UPLOAD, who still gets the published document', async () => {
      // Given
      const { scene, draft, published } = await givenScene();
      const userId = await givenServiceUser(scene, 'ACCESS_ONLY');

      // When
      const draftResult = await executeAsUser(
        userId,
        DOCUMENT_QUERY,
        documentVariables(draft.id, scene.serviceInstanceId)
      );
      const publishedResult = await executeAsUser(
        userId,
        DOCUMENT_QUERY,
        documentVariables(published.id, scene.serviceInstanceId)
      );

      // Then
      expect(draftResult.errors?.[0]).toMatchObject({
        message: NotFoundErrorCode.DocumentNotFound,
        extensions: { code: ErrorType.NotFound },
      });
      expect(draftResult.data?.document ?? null).toBeNull();
      expect(publishedResult.errors).toBeUndefined();
      expect(publishedResult.data).toMatchObject({
        document: {
          name: 'published document',
          status: DocumentStatus.Published,
        },
      });
    });

    it('should return a published document of a private service instance to a subscriber only', async () => {
      // Given a published document, which only the service instance's visibility can hide
      const { scene, published } = await givenScene({ isPublic: false });
      const subscriberId = await givenServiceUser(scene, 'ACCESS_ONLY');
      const variables = documentVariables(
        published.id,
        scene.serviceInstanceId
      );

      // When
      const outsiderResult = await executeAs(
        'secondOrgaAdmin',
        DOCUMENT_QUERY,
        variables
      );
      const subscriberResult = await executeAsUser(
        subscriberId,
        DOCUMENT_QUERY,
        variables
      );

      // Then
      expect(outsiderResult.errors?.[0]).toMatchObject({
        message: NotFoundErrorCode.DocumentNotFound,
        extensions: { code: ErrorType.NotFound },
      });
      expect(outsiderResult.data?.document ?? null).toBeNull();
      expect(subscriberResult.errors).toBeUndefined();
      expect(subscriberResult.data).toMatchObject({
        document: {
          name: 'published document',
          status: DocumentStatus.Published,
        },
      });
    });

    it('should return a draft to a member holding UPLOAD', async () => {
      // Given
      const { scene, draft } = await givenScene();
      const userId = await givenServiceUser(scene, 'UPLOAD_AND_DELETE');

      // When
      const { data, errors } = await executeAsUser(
        userId,
        DOCUMENT_QUERY,
        documentVariables(draft.id, scene.serviceInstanceId)
      );

      // Then
      expect(errors).toBeUndefined();
      expect(data).toMatchObject({
        document: { name: 'draft document', status: DocumentStatus.Draft },
      });
    });

    it('should not return a document requested under an unknown service instance', async () => {
      // Given a user who is not a platform admin, whose restrictions depend on the service instance
      const { published } = await givenScene();

      // When
      const { data, errors } = await executeAs(
        'filigranMember',
        DOCUMENT_QUERY,
        documentVariables(published.id, uuidv4())
      );

      // Then
      expect(errors?.[0]).toMatchObject({
        message: NotFoundErrorCode.ServiceDefinitionNotFound,
        extensions: { code: ErrorType.NotFound },
      });
      expect(data?.document ?? null).toBeNull();
    });
  });

  describe('incrementShareNumberDocument mutation', () => {
    it('should refuse a draft without a session, before counting the share', async () => {
      // Given
      const { draft } = await givenScene();

      // When
      const { data, errors } = await executeAs(
        'anonymous',
        SHARE_MUTATION,
        shareVariables(draft.id)
      );

      // Then
      expect(errors?.[0]?.message).toBe(NotFoundErrorCode.DocumentNotFound);
      expect(data?.incrementShareNumberDocument ?? null).toBeNull();
      expect(sendTelemetryEventSpy).not.toHaveBeenCalled();
    });

    it('should share a published document without a session', async () => {
      // Given
      const { published } = await givenScene();

      // When
      const { data, errors } = await executeAs(
        'anonymous',
        SHARE_MUTATION,
        shareVariables(published.id)
      );

      // Then
      expect(errors).toBeUndefined();
      expect(data).toMatchObject({
        incrementShareNumberDocument: {
          name: 'published document',
          share_number: 0,
        },
      });
      expect(sendTelemetryEventSpy).toHaveBeenCalledTimes(1);
    });

    it.each(['ACCESS_ONLY', 'UPLOAD_AND_DELETE'] as const)(
      'should refuse a draft to a member holding %s, before counting the share',
      async (capabilities) => {
        // Given
        const { scene, draft } = await givenScene();
        const userId = await givenServiceUser(scene, capabilities);

        // When
        const { data, errors } = await executeAsUser(
          userId,
          SHARE_MUTATION,
          shareVariables(draft.id)
        );

        // Then
        expect(errors?.[0]?.message).toBe(NotFoundErrorCode.DocumentNotFound);
        expect(data?.incrementShareNumberDocument ?? null).toBeNull();
        expect(sendTelemetryEventSpy).not.toHaveBeenCalled();
      }
    );

    it('should refuse a draft to a platform admin, before counting the share', async () => {
      // Given a platform admin, who can open the draft through the document query
      const { draft } = await givenScene();

      // When
      const { data, errors } = await executeAs(
        'platformAdmin',
        SHARE_MUTATION,
        shareVariables(draft.id)
      );

      // Then
      expect(errors?.[0]?.message).toBe(NotFoundErrorCode.DocumentNotFound);
      expect(data?.incrementShareNumberDocument ?? null).toBeNull();
      expect(sendTelemetryEventSpy).not.toHaveBeenCalled();
    });

    it.each(['anonymous', 'platformAdmin'] as const)(
      'should refuse %s a published document with no service instance',
      async (persona) => {
        // Given
        const document = await TestHelper.document.create({
          name: 'unattached document',
          status: DocumentStatus.Published,
        });
        cleanups.push(() => TestHelper.document.delete({ id: document.id }));

        // When
        const { data, errors } = await executeAs(
          persona,
          SHARE_MUTATION,
          shareVariables(document.id)
        );

        // Then
        expect(errors?.[0]?.message).toBe(NotFoundErrorCode.DocumentNotFound);
        expect(data?.incrementShareNumberDocument ?? null).toBeNull();
      }
    );

    it.each(['anonymous', 'secondOrgaAdmin'] as const)(
      'should refuse %s a published document of a private service instance, before counting the share',
      async (persona) => {
        // Given
        const { published } = await givenScene({ isPublic: false });

        // When
        const { data, errors } = await executeAs(
          persona,
          SHARE_MUTATION,
          shareVariables(published.id)
        );

        // Then
        expect(errors?.[0]?.message).toBe(NotFoundErrorCode.DocumentNotFound);
        expect(data?.incrementShareNumberDocument ?? null).toBeNull();
        expect(sendTelemetryEventSpy).not.toHaveBeenCalled();
      }
    );

    it('should share a published document of a private service instance with a subscriber', async () => {
      // Given
      const { scene, published } = await givenScene({ isPublic: false });
      const userId = await givenServiceUser(scene, 'ACCESS_ONLY');

      // When
      const { data, errors } = await executeAsUser(
        userId,
        SHARE_MUTATION,
        shareVariables(published.id)
      );

      // Then
      expect(errors).toBeUndefined();
      expect(data).toMatchObject({
        incrementShareNumberDocument: {
          name: 'published document',
          share_number: 0,
        },
      });
      expect(sendTelemetryEventSpy).toHaveBeenCalledTimes(1);
    });

    it('should share a published document of a private service instance as a platform admin', async () => {
      // Given a platform admin, unsubscribed to the service instance
      const { published } = await givenScene({ isPublic: false });

      // When
      const { data, errors } = await executeAs(
        'platformAdmin',
        SHARE_MUTATION,
        shareVariables(published.id)
      );

      // Then
      expect(errors).toBeUndefined();
      expect(data).toMatchObject({
        incrementShareNumberDocument: {
          name: 'published document',
          share_number: 0,
        },
      });
      expect(sendTelemetryEventSpy).toHaveBeenCalledTimes(1);
    });
  });
});

describe('publisher of a document', () => {
  const executeAsUser = TestHelper.useGraphqlAsUser();
  const executeAs = TestHelper.useGraphqlAs();
  const cleanups: Cleanup[] = [];
  const { document, serviceInstance } = TEST_DATA_LOADERS;

  const PUBLISHER = TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS;
  const PUBLISHER_QUERY = `query ($serviceInstanceId: ServiceInstanceId!, $slug: String!) {
    publicDocumentBySlug(serviceInstanceId: $serviceInstanceId, slug: $slug) {
      __typename
      uploader { id first_name last_name picture email }
      uploader_organization { id name personal_space }
    }
  }`;

  const INTEGRATION = 'opencti_integration';
  const RESOURCE_TYPES: {
    typename: string;
    type: string;
    integrationType?: IntegrationType;
  }[] = [
    { typename: 'CustomDashboard', type: 'opencti_custom_dashboard' },
    { typename: 'CustomView', type: 'opencti_custom_view' },
    { typename: 'OpenCTIPlaybook', type: 'opencti_playbook' },
    { typename: 'OpenAEVScenario', type: 'openaev_scenario' },
    {
      typename: 'Connector',
      type: INTEGRATION,
      integrationType: IntegrationType.Connector,
    },
    {
      typename: 'CsvFeed',
      type: INTEGRATION,
      integrationType: IntegrationType.CsvFeed,
    },
    {
      typename: 'TaxiiFeed',
      type: INTEGRATION,
      integrationType: IntegrationType.TaxiiFeed,
    },
    {
      typename: 'RssFeed',
      type: INTEGRATION,
      integrationType: IntegrationType.RssFeed,
    },
    {
      typename: 'Stream',
      type: INTEGRATION,
      integrationType: IntegrationType.Stream,
    },
    {
      typename: 'ThirdPartyIntegration',
      type: INTEGRATION,
      integrationType: IntegrationType.ThirdPartyIntegration,
    },
  ];

  beforeEach(() => {
    // The loaders of a test context answer empty: these fields are read through the real ones
    Object.assign(TEST_DATA_LOADERS, {
      document: DocumentDataLoader.create(),
      serviceInstance: ServiceInstanceDataLoader.create(),
    });
  });

  afterEach(async () => {
    Object.assign(TEST_DATA_LOADERS, { document, serviceInstance });
    for (const cleanup of cleanups.splice(0).reverse()) {
      await cleanup();
    }
  });

  const givenPublishedResource = async ({
    type,
    integrationType,
    organizationId = TEST_ORGANIZATIONS.FILIGRAN.ID,
  }: {
    type: string;
    integrationType?: IntegrationType;
    organizationId?: OrganizationId;
  }) => {
    const scene = await buildScene();
    cleanups.push(scene.cleanup);
    scene.onCleanup(() =>
      TestHelper.document.delete({
        service_instance_id: scene.serviceInstanceId,
      })
    );
    const document = await TestHelper.document.create({
      type,
      name: 'published resource',
      slug: `publisher-${uuidv4()}`,
      status: DocumentStatus.Published,
      service_instance_id: scene.serviceInstanceId,
      uploader_id: PUBLISHER.ID,
      uploader_organization_id: organizationId,
    });
    if (integrationType) {
      await TestHelper.documentMetadata.create({
        document_id: document.id,
        key: DocumentMetadataKeyCode.IntegrationType,
        value: integrationType,
      });
    }
    // The publisher is under test, not the lookup of the resource
    vi.spyOn(DocumentApp, 'loadPublicDocumentBySlug').mockResolvedValue(
      document as never
    );
    return {
      scene,
      variables: {
        serviceInstanceId: toGlobalId(
          'ServiceInstance',
          scene.serviceInstanceId
        ),
        slug: document.slug,
      },
    };
  };

  const expectedResource = (typename: string, email: string | null) => ({
    publicDocumentBySlug: {
      __typename: typename,
      uploader: {
        id: toGlobalId('User', PUBLISHER.ID),
        first_name: PUBLISHER.FIRST_NAME,
        last_name: PUBLISHER.LAST_NAME,
        email,
      },
      uploader_organization: {
        id: toGlobalId('Organization', TEST_ORGANIZATIONS.FILIGRAN.ID),
        name: TEST_ORGANIZATIONS.FILIGRAN.NAME,
        personal_space: false,
      },
    },
  });

  it.each(RESOURCE_TYPES)(
    'should return the displayed details of the publisher for $typename, with the author label for an editor only',
    async ({ typename, ...resource }) => {
      // Given
      const { scene, variables } = await givenPublishedResource(resource);
      const readerId = await givenServiceUser(scene, 'ACCESS_ONLY');
      const editorId = await givenServiceUser(scene, 'UPLOAD_AND_DELETE');

      // When
      const visitor = await executeAs('anonymous', PUBLISHER_QUERY, variables);
      const reader = await executeAsUser(readerId, PUBLISHER_QUERY, variables);
      const editor = await executeAsUser(editorId, PUBLISHER_QUERY, variables);

      // Then
      expect(visitor.errors).toBeUndefined();
      expect(visitor.data).toMatchObject(expectedResource(typename, null));
      expect(reader.errors).toBeUndefined();
      expect(reader.data).toMatchObject(expectedResource(typename, null));
      expect(editor.errors).toBeUndefined();
      expect(editor.data).toMatchObject(
        expectedResource(typename, PUBLISHER.EMAIL)
      );
    }
  );

  it('should return no author label to a holder of UPLOAD on a resource of another organization', async () => {
    // Given
    const { scene, variables } = await givenPublishedResource({
      type: OPENCTI_CUSTOM_DASHBOARD_DOCUMENT_TYPE,
      organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
    });
    const userId = await givenServiceUser(scene, 'UPLOAD_AND_DELETE');

    // When
    const { data, errors } = await executeAsUser(
      userId,
      PUBLISHER_QUERY,
      variables
    );

    // Then
    expect(errors).toBeUndefined();
    expect(data).toMatchObject({
      publicDocumentBySlug: { uploader: { email: null } },
    });
  });

  it.each(RESOURCE_TYPES)(
    'should return a neutral name for a personal space on $typename, and its own name to an editor only',
    async (resource) => {
      // Given
      const { ADMIN_ORGA } = TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS;
      const { scene, variables } = await givenPublishedResource({
        ...resource,
        organizationId: ADMIN_ORGA.PERSONAL_SPACE_ID,
      });
      const readerId = await givenServiceUser(scene, 'ACCESS_ONLY');
      const otherEditorId = await givenServiceUser(scene, 'UPLOAD_AND_DELETE');
      const personalSpace = (name: string) => ({
        publicDocumentBySlug: {
          uploader_organization: {
            id: toGlobalId('Organization', ADMIN_ORGA.PERSONAL_SPACE_ID),
            name,
            personal_space: true,
          },
        },
      });

      // When
      const visitor = await executeAs('anonymous', PUBLISHER_QUERY, variables);
      const reader = await executeAsUser(readerId, PUBLISHER_QUERY, variables);
      const otherEditor = await executeAsUser(
        otherEditorId,
        PUBLISHER_QUERY,
        variables
      );
      const admin = await executeAs(
        'platformAdmin',
        PUBLISHER_QUERY,
        variables
      );

      // Then
      for (const { data, errors } of [visitor, reader, otherEditor]) {
        expect(errors).toBeUndefined();
        expect(data).toMatchObject(personalSpace(PERSONAL_SPACE_NAME));
      }
      expect(admin.errors).toBeUndefined();
      expect(admin.data).toMatchObject(personalSpace(ADMIN_ORGA.EMAIL));
    }
  );

  it('should return the author label to a platform admin', async () => {
    // Given
    const { variables } = await givenPublishedResource({
      type: OPENCTI_CUSTOM_DASHBOARD_DOCUMENT_TYPE,
    });

    // When
    const { data, errors } = await executeAs(
      'platformAdmin',
      PUBLISHER_QUERY,
      variables
    );

    // Then
    expect(errors).toBeUndefined();
    expect(data).toMatchObject(
      expectedResource('CustomDashboard', PUBLISHER.EMAIL)
    );
  });
});
