import { toGlobalId } from 'graphql-relay/node/node.js';
import { v4 as uuidv4 } from 'uuid';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  DocumentConnection,
  DocumentMetadataKeyCode,
  DocumentOrdering,
  DocumentStatus,
  FilterKey,
  Integration,
  IntegrationType,
  LogicalFilterInput,
  LogicalOperator,
  OrderingMode,
  ServiceRestriction,
} from '../../../__generated__/resolvers-types';
import type { DocumentMetadataKey } from '../../../model/kanel/public/DocumentMetadata';
import { PgBossProducer } from '../../../thirdparty/pgboss/producer';
import {
  ManifestFragmentHelper,
  TAG_DECOUPLING,
  TAG_LATEST,
  TAG_LATEST_LTS,
} from '../../shareable-resource/manifest-fragment/manifest-fragment.helper';
import { OPENAEV_SCENARIO_DOCUMENT_TYPE } from '../../shareable-resource/openaev/scenario/scenario.model';
import { OPENCTI_CUSTOM_VIEW_DOCUMENT_TYPE } from '../../shareable-resource/opencti/custom-view/custom-view.model';
import { IngestManifestDomain } from '../../shareable-resource/opencti/integration/ingest-manifest/ingest-manifest.domain';
import { ManifestInformation } from '../../shareable-resource/opencti/integration/ingest-manifest/ingest-manifest.model';
import sampleExtractedManifest from '../../shareable-resource/opencti/integration/ingest-manifest/test/sample-extracted-manifest.json';
import {
  Connector,
  INTEGRATION_CONNECTOR_METADATA_KEYS,
  INTEGRATION_METADATA_KEYS,
  INTEGRATION_SERVICE_INSTANCE_ID,
  OPENCTI_INTEGRATION_DOCUMENT_TYPE,
} from '../../shareable-resource/opencti/integration/integration.model';

import { TestHelper } from '../../../../tests/helper/test.helper';
import {
  // eslint-disable-next-line no-restricted-imports
  requestContextAdminUser,
  requestContextRegistererUserSecondOrga,
  SERVICES,
  TEST_ORGANIZATIONS,
} from '../../../../tests/tests.const';
import { requestContext } from '../../../context/request.context';
import Document from '../../../model/kanel/public/Document';
import { ObjectSolutionCategoryObjectId } from '../../../model/kanel/public/ObjectSolutionCategory';
import { ObjectUseCaseObjectId } from '../../../model/kanel/public/ObjectUseCase';
import { ServiceInstanceId } from '../../../model/kanel/public/ServiceInstance';
import { SolutionCategoryId } from '../../../model/kanel/public/SolutionCategory';
import { UseCaseId } from '../../../model/kanel/public/UseCase';
import {
  ADMIN_UUID,
  PLATFORM_ORGANIZATION_UUID,
  SYSTEM_USER_UUID,
} from '../../../portal.const';
import { isFeatureEnabled } from '../../../utils/feature-flag.util';
import { UserServiceCapabilityHelper } from '../../security-management/user-service-capability/user-service-capability.helper';
import { ServiceDefinitionDomain } from '../../service/definition/service-definition.domain';
import { objectSolutionCategoryDomain } from '../../solution-category/object-solution-category/object-solution-category.domain';
import { solutionCategoryDomain } from '../../solution-category/solution-category.domain';
import { DocumentListOptions } from '../document.model';
import { DocumentUploadsHelper } from '../document.uploads.helper';
import { DocumentChildrenDomain } from './document.children.domain';
import { DocumentDomain } from './document.domain';

// isFeatureEnabled is mocked (defaulting to disabled) so that tests are deterministic and
// independent of the local `enabled_features` config (which may enable everything, e.g. via a
// wildcard in a developer's local.json).
vi.mock('../../../utils/feature-flag.util', () => ({
  isFeatureEnabled: vi.fn(() => false),
}));

describe('document domain', () => {
  const minioFileMock = {
    minioName: 'minioFile',
    mimeType: 'mimeType',
    fileName: 'filename',
  };

  beforeEach(async () => {
    vi.spyOn(DocumentUploadsHelper, 'processUploads').mockResolvedValue([
      minioFileMock,
    ]);
    await TestHelper.document.delete({});
  });

  describe('reassignUserDocumentsToSystemUser', () => {
    it('should reassign every user reference of the documents to the system user', async () => {
      const userId = TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.ID;
      const uploaded = await DocumentDomain.createDocument(
        {
          name: 'reassign-uploaded',
          slug: 'reassign-uploaded',
          type: 'test-type',
          uploader_id: userId,
          uploader_organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        },
        []
      );
      const touched = await DocumentDomain.createDocument(
        {
          name: 'reassign-touched',
          slug: 'reassign-touched',
          type: 'test-type',
          uploader_id: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID,
          remover_id: userId,
          updater_id: userId,
        },
        []
      );

      await DocumentDomain.reassignUserDocumentsToSystemUser(userId);

      expect(await TestHelper.document.load({ id: uploaded.id })).toMatchObject(
        {
          uploader_id: SYSTEM_USER_UUID,
          uploader_organization_id: PLATFORM_ORGANIZATION_UUID,
        }
      );
      expect(await TestHelper.document.load({ id: touched.id })).toMatchObject({
        uploader_id: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID,
        remover_id: SYSTEM_USER_UUID,
        updater_id: SYSTEM_USER_UUID,
      });
    });

    it('should leave documents of other users untouched', async () => {
      const otherDocument = await DocumentDomain.createDocument(
        {
          name: 'reassign-other',
          slug: 'reassign-other',
          type: 'test-type',
          uploader_id: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID,
        },
        []
      );

      await DocumentDomain.reassignUserDocumentsToSystemUser(
        TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.ID
      );

      expect(
        await TestHelper.document.load({ id: otherDocument.id })
      ).toMatchObject({
        uploader_id: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID,
      });
    });
  });

  describe('loadParentDocumentsByServiceInstance with draft documents', () => {
    const PAGE_SIZE = 3;
    const DRAFT_NAME = 'm-draft';
    const IN_VALIDATION_NAME = 'n-in-validation';
    const PUBLISHED_NAMES = [
      'a-published',
      'b-published',
      'y-published',
      'z-published',
    ];

    beforeEach(async () => {
      vi.spyOn(PgBossProducer, 'send').mockResolvedValue('job-id');
      await TestHelper.document.delete({
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
      });

      for (const name of [...PUBLISHED_NAMES, DRAFT_NAME]) {
        await TestHelper.document.createWholeDocument({
          name,
          slug: name,
          status:
            name === DRAFT_NAME
              ? DocumentStatus.Draft
              : DocumentStatus.Published,
        });
      }
      await TestHelper.document.createWholeDocument({
        name: IN_VALIDATION_NAME,
        slug: IN_VALIDATION_NAME,
        status: DocumentStatus.InValidation,
      });
      requestContext.set(requestContextAdminUser);
    });

    afterEach(() => {
      vi.restoreAllMocks();
      requestContext.set(undefined);
    });

    const loadPage = (pageIndex: number, orderMode: OrderingMode) =>
      DocumentDomain.loadParentDocumentsByServiceInstance(
        OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        {
          orderBy: DocumentOrdering.Name,
          orderMode,
          first: PAGE_SIZE,
          after: pageIndex > 0 ? btoa(String(PAGE_SIZE * pageIndex)) : null,
          serviceInstanceId: INTEGRATION_SERVICE_INSTANCE_ID,
        },
        INTEGRATION_METADATA_KEYS
      );

    const namesOf = (connection: DocumentConnection) =>
      connection.edges.map(({ node }) => node.name);

    const loadAll = (options: DocumentListOptions = {}) =>
      DocumentDomain.loadParentDocumentsByServiceInstance(
        OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        {
          orderBy: DocumentOrdering.Name,
          orderMode: OrderingMode.Asc,
          first: 10,
          serviceInstanceId: INTEGRATION_SERVICE_INSTANCE_ID,
          ...options,
        },
        INTEGRATION_METADATA_KEYS
      );

    it.each`
      orderMode            | expectedNames
      ${OrderingMode.Asc}  | ${['m-draft', 'n-in-validation', 'a-published', 'b-published', 'y-published', 'z-published']}
      ${OrderingMode.Desc} | ${['m-draft', 'n-in-validation', 'z-published', 'y-published', 'b-published', 'a-published']}
    `(
      'should put the draft and in validation documents first, then follow the requested $orderMode order',
      async ({
        orderMode,
        expectedNames,
      }: {
        orderMode: OrderingMode;
        expectedNames: string[];
      }) => {
        const firstPage = await loadPage(0, orderMode);

        expect(namesOf(firstPage)).toEqual(expectedNames.slice(0, PAGE_SIZE));
      }
    );

    it('should page through every document exactly once with the draft first', async () => {
      const pages = await Promise.all(
        [0, 1].map((pageIndex) => loadPage(pageIndex, OrderingMode.Asc))
      );

      expect(pages.flatMap(namesOf)).toEqual([
        DRAFT_NAME,
        IN_VALIDATION_NAME,
        ...PUBLISHED_NAMES,
      ]);
      pages.forEach((page) => expect(Number(page.totalCount)).toBe(6));
    });

    it.each`
      description                                                         | options                    | expectedNames                                                                                 | expectedTotal
      ${'drops the draft and in validation documents when publishedOnly'} | ${{ publishedOnly: true }} | ${['a-published', 'b-published', 'y-published', 'z-published']}                               | ${4}
      ${'keeps the draft and in validation documents otherwise'}          | ${{}}                      | ${['m-draft', 'n-in-validation', 'a-published', 'b-published', 'y-published', 'z-published']} | ${6}
    `(
      'should $description',
      async ({
        options,
        expectedNames,
        expectedTotal,
      }: {
        options: DocumentListOptions;
        expectedNames: string[];
        expectedTotal: number;
      }) => {
        const connection = await loadAll(options);

        expect(namesOf(connection)).toEqual(expectedNames);
        expect(Number(connection.totalCount)).toBe(expectedTotal);
      }
    );

    it.each`
      description                                                                           | serviceCapabilities            | expectedNames                                                                                 | expectedTotal
      ${'hide the draft and in validation documents from a user without upload capability'} | ${[]}                          | ${['a-published', 'b-published', 'y-published', 'z-published']}                               | ${4}
      ${'return the draft and in validation documents to a user with upload capability'}    | ${[ServiceRestriction.Upload]} | ${['m-draft', 'n-in-validation', 'a-published', 'b-published', 'y-published', 'z-published']} | ${6}
    `(
      'should $description',
      async ({
        serviceCapabilities,
        expectedNames,
        expectedTotal,
      }: {
        serviceCapabilities: ServiceRestriction[];
        expectedNames: string[];
        expectedTotal: number;
      }) => {
        requestContext.set(undefined);
        vi.spyOn(
          UserServiceCapabilityHelper,
          'loadCapabilities'
        ).mockResolvedValue(serviceCapabilities);

        const connection = await loadAll();

        expect(namesOf(connection)).toEqual(expectedNames);
        expect(Number(connection.totalCount)).toBe(expectedTotal);
      }
    );
  });

  describe(`loadParentDocumentsByServiceInstance`, () => {
    let csvFeed: Document;
    beforeEach(async () => {
      await TestHelper.document.delete({
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
      });

      csvFeed = await TestHelper.document.createWholeDocument({});
    });

    it('should return CSV Feeds along with connectors when fetching integration feeds', async () => {
      await IngestManifestDomain.upsertConnectors([
        sampleExtractedManifest[0],
      ] as ManifestInformation[]);

      const connection: { edges: { node: Integration }[] } =
        await DocumentDomain.loadParentDocumentsByServiceInstance(
          OPENCTI_INTEGRATION_DOCUMENT_TYPE,
          {
            orderBy: DocumentOrdering.CreatedAt,
            orderMode: OrderingMode.Desc,
            first: 10,
            serviceInstanceId: INTEGRATION_SERVICE_INSTANCE_ID,
          },
          INTEGRATION_METADATA_KEYS
        );

      const csvFeeds = connection.edges
        .filter(
          (feed) => feed.node.integration_type === IntegrationType.CsvFeed
        )
        .map((feed) => feed.node);
      expect(csvFeeds.length).toBeTruthy();

      const connectors = connection.edges.filter(
        (feed) => feed.node.integration_type === IntegrationType.Connector
      );

      expect(connectors.length).toBeTruthy();
      const connector: Connector = connectors[0]?.node as Connector;
      INTEGRATION_CONNECTOR_METADATA_KEYS.forEach((metadata) => {
        expect(connector[metadata]).toBeDefined();
      });
    });

    it('should filter an integration feed with a metadata type', async () => {
      const [connector] = await IngestManifestDomain.upsertConnectors([
        sampleExtractedManifest[0],
      ] as ManifestInformation[]);

      expect(connector).toBeDefined();

      // Fetch csv feeds only
      const csvFeedConnection: { edges: { node: Integration }[] } =
        await DocumentDomain.loadParentDocumentsByServiceInstance(
          OPENCTI_INTEGRATION_DOCUMENT_TYPE,
          {
            orderBy: DocumentOrdering.CreatedAt,
            orderMode: OrderingMode.Desc,
            first: 10,
            serviceInstanceId: INTEGRATION_SERVICE_INSTANCE_ID,
            logicalFilters: {
              operator: LogicalOperator.And,
              children: [
                {
                  leaf: {
                    key: FilterKey.IntegrationType,
                    value: [IntegrationType.CsvFeed],
                  },
                },
              ],
            },
          },
          INTEGRATION_METADATA_KEYS
        );

      expect(csvFeedConnection.edges).toHaveLength(1);
      expect(csvFeedConnection.edges[0]?.node.id).toBe(csvFeed!.id);
      expect(csvFeedConnection.edges[0]?.node.integration_type).toBe(
        IntegrationType.CsvFeed
      );

      // Fetch connectors only
      const connectorConnection: { edges: { node: Integration }[] } =
        await DocumentDomain.loadParentDocumentsByServiceInstance(
          OPENCTI_INTEGRATION_DOCUMENT_TYPE,
          {
            orderBy: DocumentOrdering.CreatedAt,
            orderMode: OrderingMode.Desc,
            first: 10,
            serviceInstanceId: INTEGRATION_SERVICE_INSTANCE_ID,
            logicalFilters: {
              operator: LogicalOperator.And,
              children: [
                {
                  leaf: {
                    key: FilterKey.IntegrationType,
                    value: [IntegrationType.Connector],
                  },
                },
              ],
            },
          },
          INTEGRATION_METADATA_KEYS
        );

      expect(connectorConnection.edges).toHaveLength(1);
      expect(connectorConnection.edges[0]?.node).toMatchObject({
        id: connector?.id,
        integration_type: IntegrationType.Connector,
      });

      // fetch both
      const integrationConnection: DocumentConnection =
        await DocumentDomain.loadParentDocumentsByServiceInstance(
          OPENCTI_INTEGRATION_DOCUMENT_TYPE,
          {
            orderBy: DocumentOrdering.CreatedAt,
            orderMode: OrderingMode.Desc,
            first: 10,
            serviceInstanceId: INTEGRATION_SERVICE_INSTANCE_ID,
            logicalFilters: {
              operator: LogicalOperator.And,
              children: [
                {
                  leaf: {
                    key: FilterKey.IntegrationType,
                    value: [IntegrationType.Connector, IntegrationType.CsvFeed],
                  },
                },
              ],
            },
          },
          INTEGRATION_METADATA_KEYS
        );

      expect(integrationConnection.edges).toHaveLength(2);
    });

    describe('multiple filters', () => {
      it('should handle type and version', async () => {
        const connectors = await IngestManifestDomain.upsertConnectors(
          sampleExtractedManifest as ManifestInformation[]
        );

        expect(connectors).toHaveLength(2);

        // Fetch connectors with version
        const connectorConnection: { edges: { node: Integration }[] } =
          await DocumentDomain.loadParentDocumentsByServiceInstance(
            OPENCTI_INTEGRATION_DOCUMENT_TYPE,
            {
              orderBy: DocumentOrdering.CreatedAt,
              orderMode: OrderingMode.Desc,
              first: 10,
              serviceInstanceId: INTEGRATION_SERVICE_INSTANCE_ID,
              logicalFilters: {
                operator: LogicalOperator.And,
                children: [
                  {
                    leaf: {
                      key: FilterKey.IntegrationType,
                      value: [IntegrationType.Connector],
                    },
                  },
                  {
                    leaf: {
                      key: FilterKey.ProductVersion,
                      value: ['1.0.0'],
                    },
                  },
                ],
              },
            },
            INTEGRATION_METADATA_KEYS
          );

        expect(connectorConnection.edges).toHaveLength(1);
        expect(connectorConnection.edges[0]?.node).toMatchObject({
          id: connectors[0]?.id,
          integration_type: IntegrationType.Connector,
        });
      });

      it('should handle type', async () => {
        const connectors = await IngestManifestDomain.upsertConnectors(
          sampleExtractedManifest as ManifestInformation[]
        );

        expect(connectors).toHaveLength(2);

        // Fetch connectors with version
        const connectorConnection: DocumentConnection =
          await DocumentDomain.loadParentDocumentsByServiceInstance(
            OPENCTI_INTEGRATION_DOCUMENT_TYPE,
            {
              orderBy: DocumentOrdering.CreatedAt,
              orderMode: OrderingMode.Desc,
              first: 10,
              serviceInstanceId: INTEGRATION_SERVICE_INSTANCE_ID,
              logicalFilters: {
                operator: LogicalOperator.Or,
                children: [
                  {
                    operator: LogicalOperator.And,
                    children: [
                      {
                        leaf: {
                          key: FilterKey.IntegrationType,
                          value: [IntegrationType.Connector],
                        },
                      },
                    ],
                  },
                  {
                    leaf: {
                      key: FilterKey.IntegrationType,
                      value: [IntegrationType.CsvFeed],
                    },
                  },
                ],
              },
            },
            INTEGRATION_METADATA_KEYS
          );

        expect(connectorConnection.edges).toHaveLength(3);

        expect(connectorConnection.edges).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              node: expect.objectContaining({
                integration_type: IntegrationType.CsvFeed,
              }),
            }),
            expect.objectContaining({
              node: expect.objectContaining({
                integration_type: IntegrationType.Connector,
              }),
            }),
          ])
        );
      });
    });

    describe('decoupling connectors feature flag', () => {
      beforeEach(() => {
        vi.mocked(isFeatureEnabled).mockReturnValue(true);
      });

      afterEach(() => {
        vi.mocked(isFeatureEnabled).mockReturnValue(false);
      });

      let connectorSlugCounter = 0;
      const createConnector = async (tags: string[]): Promise<Document> => {
        connectorSlugCounter += 1;
        const doc = await TestHelper.document.create({
          type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
          service_instance_id: INTEGRATION_SERVICE_INSTANCE_ID,
          slug: `decoupling-connector-${connectorSlugCounter}`,
          status: DocumentStatus.Published,
          tags,
        });
        await TestHelper.documentMetadata.create({
          document_id: doc.id,
          key: DocumentMetadataKeyCode.IntegrationType as unknown as DocumentMetadataKey,
          value: IntegrationType.Connector,
        });
        return doc;
      };

      it('should only return connectors tagged with both latest and decoupling when the flag is enabled, leaving other integration types untouched', async () => {
        const latestDecoupledConnector = await createConnector([
          TAG_LATEST,
          TAG_DECOUPLING,
        ]);
        const decoupledOnlyConnector = await createConnector([TAG_DECOUPLING]);
        const legacyConnector = await createConnector([]);

        const connection =
          await DocumentDomain.loadParentDocumentsByServiceInstance(
            OPENCTI_INTEGRATION_DOCUMENT_TYPE,
            {
              orderBy: DocumentOrdering.CreatedAt,
              orderMode: OrderingMode.Desc,
              first: 10,
              serviceInstanceId: INTEGRATION_SERVICE_INSTANCE_ID,
            },
            INTEGRATION_METADATA_KEYS
          );

        const ids = connection.edges.map((edge) => edge.node.id);
        expect(ids).toContain(latestDecoupledConnector.id);
        expect(ids).not.toContain(decoupledOnlyConnector.id);
        expect(ids).not.toContain(legacyConnector.id);
        // Non-connector integration types are unaffected by the flag.
        expect(ids).toContain(csvFeed.id);
      });
    });

    describe('product version filtering', () => {
      it('should filter an integration feed with a product version', async () => {
        // Create data
        const connectors = await IngestManifestDomain.upsertConnectors(
          sampleExtractedManifest as ManifestInformation[]
        );

        expect(connectors).toBeDefined();
        expect(connectors).toHaveLength(2);

        const secondContractConnection: DocumentConnection =
          await DocumentDomain.loadParentDocumentsByServiceInstance(
            OPENCTI_INTEGRATION_DOCUMENT_TYPE,
            {
              orderBy: DocumentOrdering.CreatedAt,
              orderMode: OrderingMode.Desc,
              first: 10,
              serviceInstanceId: INTEGRATION_SERVICE_INSTANCE_ID,
              logicalFilters: {
                operator: LogicalOperator.And,
                children: [
                  {
                    leaf: {
                      key: FilterKey.ProductVersion,
                      value: ['1.0.0'],
                    },
                  },
                ],
              },
            },
            INTEGRATION_METADATA_KEYS
          );

        expect(secondContractConnection.edges).toHaveLength(2);
        expect(secondContractConnection.edges[0]?.node.id).toBe(
          connectors[0]?.id
        );
      });

      it('should handle multiple product version filters', async () => {
        // Create data
        const connectors = await IngestManifestDomain.upsertConnectors(
          sampleExtractedManifest as ManifestInformation[]
        );

        expect(connectors).toBeDefined();
        expect(connectors).toHaveLength(2);

        const allContractsConnection: DocumentConnection =
          await DocumentDomain.loadParentDocumentsByServiceInstance(
            OPENCTI_INTEGRATION_DOCUMENT_TYPE,
            {
              orderBy: DocumentOrdering.CreatedAt,
              orderMode: OrderingMode.Desc,
              first: 10,
              serviceInstanceId: INTEGRATION_SERVICE_INSTANCE_ID,
              logicalFilters: {
                operator: LogicalOperator.And,
                children: [
                  {
                    leaf: {
                      key: FilterKey.ProductVersion,
                      value: ['1.0.54', '1.0.1'],
                    },
                  },
                ],
              },
            },
            INTEGRATION_METADATA_KEYS
          );

        expect(allContractsConnection.edges).toHaveLength(3);
      });
    });

    describe('entity type filtering', () => {
      const CUSTOM_VIEW_SERVICE_INSTANCE_ID =
        SERVICES.INSTANCES.CUSTOM_VIEWS.ID;

      const createCustomViewWithEntityTypes = async (
        name: string,
        entityTypes: string[]
      ): Promise<Document> => {
        const document = await TestHelper.document.create({
          name,
          type: OPENCTI_CUSTOM_VIEW_DOCUMENT_TYPE,
          service_instance_id: CUSTOM_VIEW_SERVICE_INSTANCE_ID,
          status: DocumentStatus.Published,
        });
        await TestHelper.documentMetadata.create({
          document_id: document.id,
          key: DocumentMetadataKeyCode.EntityTypes as DocumentMetadataKey,
          value: JSON.stringify(entityTypes),
        });
        return document;
      };

      const loadCustomViewsFilteredByEntityTypes = (entityTypes: string[]) =>
        DocumentDomain.loadParentDocumentsByServiceInstance(
          OPENCTI_CUSTOM_VIEW_DOCUMENT_TYPE,
          {
            orderBy: DocumentOrdering.CreatedAt,
            orderMode: OrderingMode.Desc,
            first: 10,
            serviceInstanceId: CUSTOM_VIEW_SERVICE_INSTANCE_ID,
            logicalFilters: {
              operator: LogicalOperator.And,
              children: [
                {
                  leaf: {
                    key: FilterKey.EntityType,
                    value: entityTypes,
                  },
                },
              ],
            },
          },
          [DocumentMetadataKeyCode.EntityTypes]
        );

      beforeEach(async () => {
        await TestHelper.document.delete({
          type: OPENCTI_CUSTOM_VIEW_DOCUMENT_TYPE,
        });
      });

      it('should filter custom views by a single entity type', async () => {
        const malwareReport = await createCustomViewWithEntityTypes(
          'malware-report',
          ['Malware', 'Report']
        );
        await createCustomViewWithEntityTypes('report-only', ['Report']);

        const connection = await loadCustomViewsFilteredByEntityTypes([
          'Malware',
        ]);

        expect(connection.edges).toHaveLength(1);
        expect(connection.edges[0]?.node.id).toBe(malwareReport.id);
      });

      it('should return every custom view sharing a selected entity type', async () => {
        await createCustomViewWithEntityTypes('malware-report', [
          'Malware',
          'Report',
        ]);
        await createCustomViewWithEntityTypes('report-only', ['Report']);

        const connection = await loadCustomViewsFilteredByEntityTypes([
          'Report',
        ]);

        expect(connection.edges).toHaveLength(2);
      });

      it('should return no custom views when none match the selected entity type', async () => {
        await createCustomViewWithEntityTypes('malware-report', [
          'Malware',
          'Report',
        ]);

        const connection = await loadCustomViewsFilteredByEntityTypes(['Tool']);

        expect(connection.edges).toHaveLength(0);
      });
    });
  });

  describe('createDocument', () => {
    it.each`
      typeOfDocument            | overwriteField                                                   | expected
      ${'minimal fields'}       | ${{}}                                                            | ${{}}
      ${'uploader id'}          | ${{ uploader_id: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.ID }} | ${{ uploader_id: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.ID }}
      ${'draft status'}         | ${{ status: DocumentStatus.Draft }}                              | ${{ status: DocumentStatus.Draft }}
      ${'in validation status'} | ${{ status: DocumentStatus.InValidation }}                       | ${{ status: DocumentStatus.InValidation }}
    `(
      'it should create a document with $typeOfDocument',
      async ({ typeOfDocument, overwriteField, expected }) => {
        // Given
        const docData = {
          name: typeOfDocument,
          slug: typeOfDocument.toLowerCase().replace(/\s/g, '-'),
          type: 'test-type',
          ...overwriteField,
        };

        // When
        const document = await DocumentDomain.createDocument(docData, []);
        const dbDocument = await TestHelper.document.load({
          id: document!.id,
        });

        // Then
        const baseExpected = {
          name: docData.name,
          type: docData.type,
          slug: docData.slug,
          uploader_id: TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.ID,
          uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
          status: DocumentStatus.Published,
        };

        const expectedDocument = {
          ...baseExpected,
          ...expected,
        };
        expect(document).toMatchObject(expectedDocument);
        expect(dbDocument).toMatchObject(expectedDocument);
      }
    );

    it('should throw if required fields are missing', async () => {
      await expect(DocumentDomain.createDocument({}, [])).rejects.toThrow();
    });
  });

  describe('loadDocumentWithMetadataById', () => {
    it('should load a document with metadata keys', async () => {
      const inserted = await TestHelper.document.create({
        name: 'DocMeta2',
        type: 'meta-type',
        slug: 'doc-meta2',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        status: DocumentStatus.Published,
      });

      await TestHelper.documentMetadata.create({
        document_id: inserted.id,
        key: DocumentMetadataKeyCode.ProductVersion,
        value: '1.2.3',
      });
      const loaded = await DocumentDomain.loadDocumentWithMetadataById(
        inserted.id,
        [DocumentMetadataKeyCode.ProductVersion]
      );
      expect(loaded).toMatchObject({
        id: inserted.id,
        name: 'DocMeta2',
        product_version: '1.2.3',
      });
    });

    it('should return undefined if document does not exist', async () => {
      const loaded = await DocumentDomain.loadDocumentWithMetadataById(
        '00000000-0000-0000-0000-000000000000'
      );
      expect(loaded).toBeUndefined();
    });
  });

  describe('loadDocumentsWithMetadataByIds', () => {
    let doc1: Document;
    let doc2: Document;
    let doc3: Document;
    const TEST_KEY = DocumentMetadataKeyCode.ProductVersion;
    const TEST_VALUE = '2.0.0';

    beforeEach(async () => {
      await TestHelper.documentMetadata.delete({});
      await TestHelper.document.delete({});

      doc1 = await TestHelper.document.create({
        name: 'Doc One',
        slug: 'doc-one',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        status: DocumentStatus.Published,
      });
      doc2 = await TestHelper.document.create({
        name: 'Doc Two',
        slug: 'doc-two',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        status: DocumentStatus.Published,
      });
      doc3 = await TestHelper.document.create({
        name: 'Doc Three',
        slug: 'doc-three',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        status: DocumentStatus.Published,
      });

      await TestHelper.documentMetadata.create({
        document_id: doc1.id,
        key: TEST_KEY,
        value: TEST_VALUE,
      });
    });

    it.each`
      description                       | getIds                                                     | expectedLength | getExpectedIds
      ${'empty array (early return)'}   | ${() => []}                                                | ${0}           | ${() => []}
      ${'single matching id'}           | ${() => [doc1.id]}                                         | ${1}           | ${() => [doc1.id]}
      ${'multiple matching ids'}        | ${() => [doc1.id, doc2.id, doc3.id]}                       | ${3}           | ${() => [doc1.id, doc2.id, doc3.id]}
      ${'no matching id'}               | ${() => ['00000000-0000-0000-0000-000000000000']}          | ${0}           | ${() => []}
      ${'mix of valid and unknown ids'} | ${() => [doc1.id, '00000000-0000-0000-0000-000000000000']} | ${1}           | ${() => [doc1.id]}
    `(
      'should return $expectedLength document(s) for $description',
      async ({
        getIds,
        expectedLength,
        getExpectedIds,
      }: {
        getIds: () => string[];
        expectedLength: number;
        getExpectedIds: () => string[];
      }) => {
        const result =
          await DocumentDomain.loadDocumentsWithMetadataByIds(getIds());
        expect(result).toHaveLength(expectedLength);
        const resultIds = result.map((d) => d.id as string);
        for (const expectedId of getExpectedIds()) {
          expect(resultIds).toContain(expectedId);
        }
      }
    );

    const METADATA_ABSENT = 'METADATA_ABSENT' as const;

    it.each`
      description                | includeMetadata                             | expectedValue
      ${'no metadata requested'} | ${[]}                                       | ${METADATA_ABSENT}
      ${'metadata requested'}    | ${[DocumentMetadataKeyCode.ProductVersion]} | ${TEST_VALUE}
    `(
      'should handle metadata correctly when $description',
      async ({
        includeMetadata,
        expectedValue,
      }: {
        includeMetadata: DocumentMetadataKeyCode[];
        expectedValue: string;
      }) => {
        const result = await DocumentDomain.loadDocumentsWithMetadataByIds(
          [doc1.id],
          includeMetadata
        );
        expect(result).toHaveLength(1);
        const actual = (
          result[0] as unknown as Partial<
            Record<DocumentMetadataKeyCode, string>
          >
        )[TEST_KEY];
        expect(actual).toBe(
          expectedValue === METADATA_ABSENT ? undefined : expectedValue
        );
      }
    );
  });

  describe('loadUploader', () => {
    it('should return the user who uploaded document', async () => {
      const inserted = await TestHelper.document.create({
        name: 'DocMeta2',
        type: 'meta-type',
        slug: 'doc-meta2',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        status: DocumentStatus.Published,
      });

      const uploader = await DocumentDomain.loadUploader(inserted.id);

      expect(uploader).toMatchObject({
        id: ADMIN_UUID,
      });
    });

    it('should return undefined when document does not exist', async () => {
      const uploader = await DocumentDomain.loadUploader(
        '00000000-0000-0000-0000-000000000000'
      );

      expect(uploader).toBeUndefined();
    });
  });

  describe('loadUploaderOrganization', () => {
    it('should return the organization which uploaded document', async () => {
      const inserted = await TestHelper.document.createWholeDocument({});

      const uploaderOrganization =
        await DocumentDomain.loadUploaderOrganization(inserted.id);

      expect(uploaderOrganization).toBeDefined();
      expect(uploaderOrganization!.id).toBe(TEST_ORGANIZATIONS.FILIGRAN.ID);
    });

    it('should return undefined when document does not exist', async () => {
      const uploader = await DocumentDomain.loadUploaderOrganization(
        '00000000-0000-0000-0000-000000000000'
      );

      expect(uploader).toBeUndefined();
    });
  });

  describe('loadSeoDocumentsByServiceSlug', () => {
    const TEST_SERVICE_SLUG = 'opencti-integrations';
    const TEST_METADATA_KEY = DocumentMetadataKeyCode.FeedUrl;
    const TEST_METADATA_VALUE = 'meta_value';

    let parentDoc: Document;
    let childDoc: Document;
    let unpublishedDoc: Document;
    let inValidationDoc: Document;
    let otherServiceDoc: Document;

    beforeEach(async () => {
      await TestHelper.documentChildren.delete({});
      await TestHelper.documentMetadata.delete({});
      await TestHelper.document.delete({});

      parentDoc = await TestHelper.document.create({
        name: 'Parent SEO Doc',
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        slug: 'parent-seo',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
        status: DocumentStatus.Published,
        created_at: new Date('2023-01-01T10:00:00Z'),
        updated_at: new Date('2023-01-02T10:00:00Z'),
      });
      childDoc = await TestHelper.document.create({
        name: 'Child SEO Doc',
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        slug: 'child-seo',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
        status: DocumentStatus.Published,
        created_at: new Date('2023-01-01T11:00:00Z'),
        updated_at: new Date('2023-01-02T11:00:00Z'),
      });
      await TestHelper.documentChildren.create({
        parent_document_id: parentDoc.id,
        child_document_id: childDoc.id,
      });

      unpublishedDoc = await TestHelper.document.create({
        name: 'Unpublished SEO Doc',
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        slug: 'unpublished-seo',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
        status: DocumentStatus.Draft,
        created_at: new Date('2023-01-01T12:00:00Z'),
        updated_at: new Date('2023-01-02T12:00:00Z'),
      });

      inValidationDoc = await TestHelper.document.create({
        name: 'In validation SEO Doc',
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        slug: 'in-validation-seo',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
        status: DocumentStatus.InValidation,
        created_at: new Date('2023-01-01T12:30:00Z'),
        updated_at: new Date('2023-01-02T12:30:00Z'),
      });

      otherServiceDoc = await TestHelper.document.create({
        name: 'Other Service Doc',
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        slug: 'other-service-doc',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        service_instance_id: SERVICES.INSTANCES.EPIC.ID,
        status: DocumentStatus.Published,
        created_at: new Date('2023-01-01T13:00:00Z'),
        updated_at: new Date('2023-01-02T13:00:00Z'),
      });

      await TestHelper.documentMetadata.create({
        document_id: parentDoc.id,
        key: TEST_METADATA_KEY,
        value: TEST_METADATA_VALUE,
      });
    });

    it('should return only published parent documents for the given service slug and type', async () => {
      const docs = await DocumentDomain.loadSeoDocumentsByServiceSlug(
        OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        TEST_SERVICE_SLUG
      );

      expect(docs).toHaveLength(1);
      expect(docs[0]).toMatchObject({
        id: parentDoc.id,
        status: DocumentStatus.Published,
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
      });
    });

    it('should not return in validation documents when loading the SEO documents', async () => {
      // Given a published parent and an in validation document of the same service

      // When
      const docs = await DocumentDomain.loadSeoDocumentsByServiceSlug(
        OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        TEST_SERVICE_SLUG
      );

      // Then
      expect(docs.map((d: Document) => d.id)).not.toContain(inValidationDoc.id);
    });

    it('should not return child, unpublished, or other-service documents', async () => {
      const docs = await DocumentDomain.loadSeoDocumentsByServiceSlug(
        OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        TEST_SERVICE_SLUG
      );
      const ids = docs.map((d: Document) => d.id);
      expect(ids).not.toContain(childDoc.id);
      expect(ids).not.toContain(unpublishedDoc.id);
      expect(ids).not.toContain(otherServiceDoc.id);
    });

    it('should order results by updated_at and created_at descending when orderResults is true', async () => {
      // Insert a second parent doc with later updated_at
      const secondParent = await TestHelper.document.create({
        name: 'Second Parent',
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        slug: 'second-parent',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
        status: DocumentStatus.Published,
        created_at: new Date('2023-01-01T14:00:00Z'),
        updated_at: new Date('2023-01-03T10:00:00Z'),
      });
      const docs = await DocumentDomain.loadSeoDocumentsByServiceSlug(
        OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        TEST_SERVICE_SLUG,
        [],
        true
      );
      expect(docs).toHaveLength(2);
      expect(docs[0].id).toBe(secondParent.id);
      expect(docs[1].id).toBe(parentDoc.id);
    });

    it('should include metadata if requested', async () => {
      const docs = await DocumentDomain.loadSeoDocumentsByServiceSlug(
        OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        TEST_SERVICE_SLUG,
        [TEST_METADATA_KEY]
      );
      expect(docs).toHaveLength(1);
      expect(docs[0][TEST_METADATA_KEY]).toBe(TEST_METADATA_VALUE);
    });

    it('should return empty array if no documents match', async () => {
      const docs = await DocumentDomain.loadSeoDocumentsByServiceSlug(
        'nonexistent-type',
        'nonexistent-slug'
      );
      expect(Array.isArray(docs)).toBe(true);
      expect(docs).toHaveLength(0);
    });
  });

  describe('loadSeoDocumentSlugsByServiceSlug', () => {
    const TEST_SERVICE_SLUG = 'opencti-integrations';

    let parentDoc: Document;
    let childDoc: Document;
    let unpublishedDoc: Document;
    let inValidationDoc: Document;
    let otherServiceDoc: Document;

    beforeEach(async () => {
      await TestHelper.documentChildren.delete({});
      await TestHelper.documentMetadata.delete({});
      await TestHelper.document.delete({});

      parentDoc = await TestHelper.document.create({
        name: 'Parent SEO Doc',
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        slug: 'parent-seo',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
        status: DocumentStatus.Published,
        created_at: new Date('2023-01-01T10:00:00Z'),
        updated_at: new Date('2023-01-02T10:00:00Z'),
      });
      childDoc = await TestHelper.document.create({
        name: 'Child SEO Doc',
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        slug: 'child-seo',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
        status: DocumentStatus.Published,
        created_at: new Date('2023-01-01T11:00:00Z'),
        updated_at: new Date('2023-01-02T11:00:00Z'),
      });
      await TestHelper.documentChildren.create({
        parent_document_id: parentDoc.id,
        child_document_id: childDoc.id,
      });

      unpublishedDoc = await TestHelper.document.create({
        name: 'Unpublished SEO Doc',
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        slug: 'unpublished-seo',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
        status: DocumentStatus.Draft,
        created_at: new Date('2023-01-01T12:00:00Z'),
        updated_at: new Date('2023-01-02T12:00:00Z'),
      });

      inValidationDoc = await TestHelper.document.create({
        name: 'In validation SEO Doc',
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        slug: 'in-validation-seo',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
        status: DocumentStatus.InValidation,
        created_at: new Date('2023-01-01T12:30:00Z'),
        updated_at: new Date('2023-01-02T12:30:00Z'),
      });

      otherServiceDoc = await TestHelper.document.create({
        name: 'Other Service Doc',
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        slug: 'other-service-doc',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        service_instance_id: SERVICES.INSTANCES.EPIC.ID,
        status: DocumentStatus.Published,
        created_at: new Date('2023-01-01T13:00:00Z'),
        updated_at: new Date('2023-01-02T13:00:00Z'),
      });
    });

    it('should return only slug/created_at/updated_at of published parent documents', async () => {
      const docs = await DocumentDomain.loadSeoDocumentSlugsByServiceSlug(
        OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        TEST_SERVICE_SLUG
      );

      expect(docs).toHaveLength(1);
      // `__typename` is injected by the shared `db()` helper's postProcessResponse
      // regardless of the selected columns; assert it alongside the projected
      // fields to confirm no other Document columns (e.g. name, description) leak in.
      expect(Object.keys(docs[0]).sort()).toEqual(
        ['__typename', 'created_at', 'slug', 'updated_at'].sort()
      );
      expect(docs[0]).toMatchObject({
        slug: parentDoc.slug,
        created_at: parentDoc.created_at,
        updated_at: parentDoc.updated_at,
      });
    });

    it('should not return in validation documents when loading the SEO slugs', async () => {
      // Given a published parent and an in validation document of the same service

      // When
      const docs = await DocumentDomain.loadSeoDocumentSlugsByServiceSlug(
        OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        TEST_SERVICE_SLUG
      );

      // Then
      expect(docs.map(({ slug }) => slug)).not.toContain(inValidationDoc.slug);
    });

    it('should not return child, unpublished, or other-service documents', async () => {
      const docs = await DocumentDomain.loadSeoDocumentSlugsByServiceSlug(
        OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        TEST_SERVICE_SLUG
      );
      const slugs = docs.map((d) => d.slug);
      expect(slugs).not.toContain(childDoc.slug);
      expect(slugs).not.toContain(unpublishedDoc.slug);
      expect(slugs).not.toContain(otherServiceDoc.slug);
    });

    it('should return empty array if no documents match', async () => {
      const docs = await DocumentDomain.loadSeoDocumentSlugsByServiceSlug(
        'nonexistent-type',
        'nonexistent-slug'
      );
      expect(Array.isArray(docs)).toBe(true);
      expect(docs).toHaveLength(0);
    });
  });

  describe('loadDocumentsByMetadata', () => {
    let doc1: Document;
    let doc2: Document;
    let doc3: Document;
    const TEST_KEY = DocumentMetadataKeyCode.ProductVersion;
    const TEST_VALUE = 'test_value';
    const OTHER_VALUE = 'other_value';

    beforeEach(async () => {
      await TestHelper.document.delete({});
      await TestHelper.documentMetadata.delete({});
      doc1 = await TestHelper.document.create();
      doc2 = await TestHelper.document.create({ slug: 'doc2-slug' });
      doc3 = await TestHelper.document.create({ slug: 'doc3-slug' });
      await TestHelper.documentMetadata.create({
        document_id: doc1.id,
        key: TEST_KEY,
        value: TEST_VALUE,
      });
      await TestHelper.documentMetadata.create({
        document_id: doc2.id,
        key: TEST_KEY,
        value: OTHER_VALUE,
      });
    });

    it('should return documents matching the metadata key and value', async () => {
      const docs = await DocumentDomain.loadDocumentsByMetadata(
        TEST_KEY,
        TEST_VALUE
      );
      expect(Array.isArray(docs)).toBe(true);
      expect(docs).toHaveLength(1);
      expect(docs[0]!.id).toBe(doc1.id);
    });

    it('should return multiple documents if multiple match', async () => {
      await TestHelper.documentMetadata.create({
        document_id: doc3.id,
        key: TEST_KEY,
        value: TEST_VALUE,
      });
      const docs = await DocumentDomain.loadDocumentsByMetadata(
        TEST_KEY,
        TEST_VALUE
      );
      expect(docs).toHaveLength(2);
      const ids = docs.map((d) => d.id);
      expect(ids).toContain(doc1.id);
      expect(ids).toContain(doc3.id);
    });

    it('should return empty array if no documents match', async () => {
      const docs = await DocumentDomain.loadDocumentsByMetadata(
        TEST_KEY,
        'nonexistent'
      );
      expect(Array.isArray(docs)).toBe(true);
      expect(docs).toHaveLength(0);
    });

    it('should include requested metadata fields', async () => {
      const docs = await DocumentDomain.loadDocumentsByMetadata(
        TEST_KEY,
        TEST_VALUE,
        [TEST_KEY]
      );
      expect(docs).toHaveLength(1);
      expect(
        (
          docs[0] as unknown as Partial<Record<DocumentMetadataKeyCode, string>>
        )[TEST_KEY]
      ).toBe(TEST_VALUE);
    });

    describe('when documentFilters are provided', () => {
      it.each`
        description                             | filters                                    | expectedCount
        ${'status: published — matches'}        | ${{ status: DocumentStatus.Published }}    | ${1}
        ${'status: draft — excludes'}           | ${{ status: DocumentStatus.Draft }}        | ${0}
        ${'status: in_validation — excludes'}   | ${{ status: DocumentStatus.InValidation }} | ${0}
        ${'is_decommissioned: true — excludes'} | ${{ is_decommissioned: true }}             | ${0}
      `(
        'should apply scalar filter: $description',
        async ({
          filters,
          expectedCount,
        }: {
          filters: Partial<Document>;
          expectedCount: number;
        }) => {
          const docs = await DocumentDomain.loadDocumentsByMetadata(
            TEST_KEY,
            TEST_VALUE,
            [],
            filters
          );
          expect(docs).toHaveLength(expectedCount);
        }
      );

      it('should return document when tag matches', async () => {
        await TestHelper.document.update({ id: doc1.id }, { tags: ['latest'] });

        const docs = await DocumentDomain.loadDocumentsByMetadata(
          TEST_KEY,
          TEST_VALUE,
          [],
          { tags: ['latest'] }
        );
        expect(docs).toHaveLength(1);
        expect(docs[0]!.id).toBe(doc1.id);
      });

      it('should return no results when tag does not match', async () => {
        await TestHelper.document.update({ id: doc1.id }, { tags: ['latest'] });

        const docs = await DocumentDomain.loadDocumentsByMetadata(
          TEST_KEY,
          TEST_VALUE,
          [],
          { tags: ['latest_lts'] }
        );
        expect(docs).toHaveLength(0);
      });

      it.each`
        doc1Tags          | doc1Status                     | filterTags    | filterStatus                | expectedCount | description
        ${['latest']}     | ${DocumentStatus.Published}    | ${['latest']} | ${DocumentStatus.Published} | ${1}          | ${'tag matches, status matches'}
        ${['latest']}     | ${DocumentStatus.Draft}        | ${['latest']} | ${DocumentStatus.Published} | ${0}          | ${'tag matches, status does not match'}
        ${['latest_lts']} | ${DocumentStatus.Published}    | ${['latest']} | ${DocumentStatus.Published} | ${0}          | ${'tag does not match, status matches'}
        ${['latest']}     | ${DocumentStatus.InValidation} | ${['latest']} | ${DocumentStatus.Published} | ${0}          | ${'tag matches, status in validation does not match'}
        ${['latest_lts']} | ${DocumentStatus.Draft}        | ${['latest']} | ${DocumentStatus.Published} | ${0}          | ${'nothing matches'}
      `(
        'should combine tag and scalar filters: $description',
        async ({
          doc1Tags,
          doc1Status,
          filterTags,
          filterStatus,
          expectedCount,
        }: {
          doc1Tags: string[];
          doc1Status: DocumentStatus;
          filterTags: string[];
          filterStatus: DocumentStatus;
          expectedCount: number;
        }) => {
          await TestHelper.document.update(
            { id: doc1.id },
            { tags: doc1Tags, status: doc1Status }
          );

          const docs = await DocumentDomain.loadDocumentsByMetadata(
            TEST_KEY,
            TEST_VALUE,
            [],
            { status: filterStatus, tags: filterTags }
          );
          expect(docs).toHaveLength(expectedCount);
        }
      );
    });
  });

  describe('loadDocumentBy', () => {
    it('should return a document when it exists', async () => {
      // Given
      const doc = await TestHelper.document.create();

      // When
      const result = await DocumentDomain.loadDocumentBy({ id: doc.id });

      // Then
      expect(result).toMatchObject({ id: doc.id, type: 'image' });
    });

    it('should return undefined when document is not found', async () => {
      // Given
      const nonExistentId = '00000000-0000-0000-0000-000000000001';

      // When
      const result = await DocumentDomain.loadDocumentBy({
        id: nonExistentId as Document['id'],
      });

      // Then
      expect(result).toBeUndefined();
    });

    it('should filter by multiple fields', async () => {
      // Given
      const doc = await TestHelper.document.create({
        status: DocumentStatus.Published,
      });

      // When
      const resultFound = await DocumentDomain.loadDocumentBy({
        id: doc.id,
        status: DocumentStatus.Published,
      });
      const resultNotFound = await DocumentDomain.loadDocumentBy({
        id: doc.id,
        status: DocumentStatus.Draft,
      });

      // Then
      expect(resultFound).toMatchObject({ id: doc.id });
      expect(resultNotFound).toBeUndefined();
    });
  });

  describe('loadDocumentBy with accessibleOnly', () => {
    const publicInstanceId = SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID;

    beforeEach(() => {
      requestContext.set(requestContextRegistererUserSecondOrga);
    });

    afterEach(async () => {
      await TestHelper.serviceInstanceScene.cleanupAll();
    });

    it('should return a document of the given public service instance', async () => {
      // Given
      const doc = await TestHelper.document.create({
        service_instance_id: publicInstanceId,
        status: DocumentStatus.Published,
      });

      // When
      const result = await DocumentDomain.loadDocumentBy(
        {
          id: doc.id,
          service_instance_id: publicInstanceId,
        },
        { accessibleOnly: true }
      );

      // Then
      expect(result).toMatchObject({
        id: doc.id,
        service_instance_id: publicInstanceId,
      });
    });

    it('should return a document of a private service instance the organization is subscribed to', async () => {
      // Given
      const { serviceInstance } = await TestHelper.serviceInstanceScene.create({
        isPublic: false,
        subscribedBy: [TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID],
      });
      const doc = await TestHelper.document.create({
        service_instance_id: serviceInstance.id,
        status: DocumentStatus.Published,
      });

      // When
      const result = await DocumentDomain.loadDocumentBy(
        {
          id: doc.id,
          service_instance_id: serviceInstance.id,
        },
        { accessibleOnly: true }
      );

      // Then
      expect(result).toMatchObject({ id: doc.id });
      await TestHelper.document.delete({ id: doc.id });
    });

    it('should return undefined for a private service instance the organization is not subscribed to', async () => {
      // Given
      const { serviceInstance } = await TestHelper.serviceInstanceScene.create({
        isPublic: false,
        subscribedBy: [TEST_ORGANIZATIONS.FILIGRAN.ID],
      });
      const doc = await TestHelper.document.create({
        service_instance_id: serviceInstance.id,
        status: DocumentStatus.Published,
      });

      // When
      const result = await DocumentDomain.loadDocumentBy(
        {
          id: doc.id,
          service_instance_id: serviceInstance.id,
        },
        { accessibleOnly: true }
      );

      // Then
      expect(result).toBeUndefined();
      await TestHelper.document.delete({ id: doc.id });
    });

    it('should return undefined when the document belongs to another service instance', async () => {
      // Given
      const doc = await TestHelper.document.create({
        service_instance_id: publicInstanceId,
        status: DocumentStatus.Published,
      });

      // When
      const result = await DocumentDomain.loadDocumentBy(
        {
          id: doc.id,
          service_instance_id: SERVICES.INSTANCES.CUSTOM_VIEWS.ID,
        },
        { accessibleOnly: true }
      );

      // Then
      expect(result).toBeUndefined();
    });

    it('should return undefined for a document without service instance', async () => {
      // Given
      const doc = await TestHelper.document.create({
        service_instance_id: null,
        status: DocumentStatus.Published,
      });

      // When
      const result = await DocumentDomain.loadDocumentBy(
        {
          id: doc.id,
          service_instance_id: publicInstanceId,
        },
        { accessibleOnly: true }
      );

      // Then
      expect(result).toBeUndefined();
    });

    it.each`
      status                         | publishedOnly | expectedFound
      ${DocumentStatus.Draft}        | ${true}       | ${false}
      ${DocumentStatus.InValidation} | ${true}       | ${false}
      ${DocumentStatus.Published}    | ${true}       | ${true}
      ${DocumentStatus.Draft}        | ${false}      | ${true}
    `(
      'should return $expectedFound for a $status document with publishedOnly $publishedOnly',
      async ({
        status,
        publishedOnly,
        expectedFound,
      }: {
        status: DocumentStatus;
        publishedOnly: boolean;
        expectedFound: boolean;
      }) => {
        // Given
        const doc = await TestHelper.document.create({
          service_instance_id: publicInstanceId,
          status,
        });

        // When
        const result = await DocumentDomain.loadDocumentBy(
          { id: doc.id },
          { publishedOnly }
        );

        // Then
        expect(result !== undefined).toBe(expectedFound);
      }
    );
  });

  describe('loadNewestDocuments', () => {
    beforeEach(async () => {
      await TestHelper.documentChildren.delete({});
      await TestHelper.documentMetadata.delete({});
      await TestHelper.document.delete({});
    });

    it('should return published documents sorted by creation date newest first', async () => {
      // Given
      const olderDoc = await TestHelper.document.create({
        name: 'Older document',
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        slug: 'older-document',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
        status: DocumentStatus.Published,
        created_at: new Date('2024-01-01T10:00:00Z'),
      });
      const newerDoc = await TestHelper.document.create({
        name: 'Newer document',
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        slug: 'newer-document',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
        status: DocumentStatus.Published,
        created_at: new Date('2025-01-01T10:00:00Z'),
      });

      // When
      const result = await DocumentDomain.loadNewestDocuments(10);

      // Then
      expect(result[0]?.id).toBe(newerDoc.id);
      expect(result[1]?.id).toBe(olderDoc.id);
    });

    it('should exclude unpublished documents', async () => {
      // Given
      const publishedDoc = await TestHelper.document.create({
        name: 'Published document',
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        slug: 'published-document',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
        status: DocumentStatus.Published,
      });
      await TestHelper.document.create({
        name: 'Draft document',
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        slug: 'draft-document',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
        status: DocumentStatus.Draft,
      });

      // When
      const result = await DocumentDomain.loadNewestDocuments(10);

      // Then
      expect(result).toHaveLength(1);
      expect(result[0]?.id).toBe(publishedDoc.id);
    });

    it('should not return in validation documents when loading the newest documents', async () => {
      // Given
      const publishedDoc = await TestHelper.document.create({
        name: 'Published document',
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        slug: 'published-document',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
        status: DocumentStatus.Published,
      });
      await TestHelper.document.create({
        name: 'In validation document',
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        slug: 'in-validation-document',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
        status: DocumentStatus.InValidation,
      });

      // When
      const result = await DocumentDomain.loadNewestDocuments(10);

      // Then
      expect(result.map(({ id }) => id)).toEqual([publishedDoc.id]);
    });

    it('should filter documents by documentTypes', async () => {
      // Given
      const integrationDoc = await TestHelper.document.create({
        name: 'Integration document',
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        slug: 'integration-document',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
        status: DocumentStatus.Published,
      });
      await TestHelper.document.create({
        name: 'Scenario document',
        type: OPENAEV_SCENARIO_DOCUMENT_TYPE,
        slug: 'scenario-document',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        service_instance_id: SERVICES.INSTANCES.OPENAEV_SCENARIOS.ID,
        status: DocumentStatus.Published,
      });

      // When
      const result = await DocumentDomain.loadNewestDocuments(
        10,
        [],
        [OPENCTI_INTEGRATION_DOCUMENT_TYPE]
      );

      // Then
      expect(result).toHaveLength(1);
      expect(result[0]?.id).toBe(integrationDoc.id);
    });

    it('should exclude service_picture documents when documentTypes filter does not include it', async () => {
      // Given
      const integrationDoc = await TestHelper.document.create({
        name: 'Integration document',
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        slug: 'integration-document',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
        status: DocumentStatus.Published,
      });
      await TestHelper.document.create({
        name: 'Service logo',
        type: 'service_picture',
        slug: 'service-logo',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
        status: DocumentStatus.Published,
      });

      // When
      const result = await DocumentDomain.loadNewestDocuments(
        10,
        [],
        [OPENCTI_INTEGRATION_DOCUMENT_TYPE]
      );

      // Then
      expect(result).toHaveLength(1);
      expect(result[0]?.id).toBe(integrationDoc.id);
    });

    it('should exclude documents tagged with decoupling', async () => {
      // Given
      const normalDoc = await TestHelper.document.create({
        name: 'Normal document',
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        slug: 'normal-document',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
        status: DocumentStatus.Published,
        tags: [],
      });
      await TestHelper.document.create({
        name: 'Decoupling document',
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        slug: 'decoupling-document',
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        service_instance_id: SERVICES.INSTANCES.INTEGRATIONS.ID,
        status: DocumentStatus.Published,
        tags: ['decoupling'],
      });

      // When
      const result = await DocumentDomain.loadNewestDocuments(10);

      // Then
      expect(result).toHaveLength(1);
      expect(result[0]?.id).toBe(normalDoc.id);
    });
  });

  describe('search by use case name', () => {
    let docWithThreatHunting: Document;
    let docWithIncidentResponse: Document;
    let threatHuntingUseCaseId: UseCaseId;
    let incidentResponseUseCaseId: UseCaseId;

    beforeAll(async () => {
      // Use cases are not wiped by the outer beforeEach, so create them once.
      const uc1 = await TestHelper.useCase.create({
        name: 'threat-hunting-label',
        color: '#ff0000',
      });
      const uc2 = await TestHelper.useCase.create({
        name: 'incident-response-label',
        color: '#0000ff',
      });
      threatHuntingUseCaseId = uc1.id;
      incidentResponseUseCaseId = uc2.id;
    });

    beforeEach(async () => {
      docWithThreatHunting = await TestHelper.document.create({
        slug: 'doc-alpha-uc-search',
        name: 'doc-alpha-uc-search',
        status: DocumentStatus.Published,
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
      });
      docWithIncidentResponse = await TestHelper.document.create({
        slug: 'doc-beta-uc-search',
        name: 'doc-beta-uc-search',
        status: DocumentStatus.Published,
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
      });
      await TestHelper.objectUseCase.insert([
        {
          object_id:
            docWithThreatHunting.id as unknown as ObjectUseCaseObjectId,
          use_case_id: threatHuntingUseCaseId,
        },
        {
          object_id:
            docWithIncidentResponse.id as unknown as ObjectUseCaseObjectId,
          use_case_id: incidentResponseUseCaseId,
        },
      ]);
    });

    afterAll(async () => {
      await TestHelper.objectUseCase.delete({
        use_case_id: threatHuntingUseCaseId,
      });
      await TestHelper.objectUseCase.delete({
        use_case_id: incidentResponseUseCaseId,
      });
      await TestHelper.useCase.delete({ id: threatHuntingUseCaseId });
      await TestHelper.useCase.delete({ id: incidentResponseUseCaseId });
    });

    it.each`
      description                                   | searchTerm                   | expectedCount | getExpectedId
      ${'exact use case name match'}                | ${'threat-hunting-label'}    | ${1}          | ${() => docWithThreatHunting.id}
      ${'partial use case name match'}              | ${'hunting-label'}           | ${1}          | ${() => docWithThreatHunting.id}
      ${'case-insensitive use case name match'}     | ${'THREAT-HUNTING-LABEL'}    | ${1}          | ${() => docWithThreatHunting.id}
      ${'no match returns no test documents'}       | ${'no-match-label-zzz'}      | ${0}          | ${() => null}
      ${'other use case does not leak into result'} | ${'incident-response-label'} | ${1}          | ${() => docWithIncidentResponse.id}
    `(
      'should return $expectedCount test document(s) when searching "$searchTerm" ($description)',
      async ({
        searchTerm,
        expectedCount,
        getExpectedId,
      }: {
        searchTerm: string;
        expectedCount: number;
        getExpectedId: () => string | null;
      }) => {
        const result = await DocumentDomain.loadDocuments(
          {
            searchTerm,
            first: 100,
            orderBy: DocumentOrdering.CreatedAt,
            orderMode: OrderingMode.Desc,
          },
          {}
        );

        const ids = result.edges.map((e) => e.node.id as string);

        expect(ids).toHaveLength(expectedCount);
        if (expectedCount > 0) {
          expect(ids).toContain(getExpectedId());
        }
      }
    );
  });

  describe('search by document name', () => {
    const MULTI_WORD_DOCUMENT_NAME = 'Google Safe Browsing';
    const OTHER_MULTI_WORD_DOCUMENT_NAME = 'Google Cloud Storage';
    let document: Document;

    beforeEach(async () => {
      document = await TestHelper.document.create({
        slug: 'google-safe-browsing-search',
        name: MULTI_WORD_DOCUMENT_NAME,
        status: DocumentStatus.Published,
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
      });
      await TestHelper.document.create({
        slug: 'google-cloud-storage-search',
        name: OTHER_MULTI_WORD_DOCUMENT_NAME,
        status: DocumentStatus.Published,
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
      });
    });

    it.each`
      description                    | searchTerm                  | getExpectedIds
      ${'full name with spaces'}     | ${MULTI_WORD_DOCUMENT_NAME} | ${() => [document.id]}
      ${'partial name with spaces'}  | ${'safe browsing'}          | ${() => [document.id]}
      ${'no name match with spaces'} | ${'safe storage'}           | ${() => []}
    `(
      'should return only the matching documents when searching "$searchTerm" ($description)',
      async ({
        searchTerm,
        getExpectedIds,
      }: {
        searchTerm: string;
        getExpectedIds: () => string[];
      }) => {
        // Given
        const input = {
          searchTerm,
          first: 100,
          orderBy: DocumentOrdering.CreatedAt,
          orderMode: OrderingMode.Desc,
        };

        // When
        const result = await DocumentDomain.loadDocuments(input, {});

        // Then
        expect(result.edges.map((e) => e.node.id)).toStrictEqual(
          getExpectedIds()
        );
      }
    );
  });

  describe('loadBestCompatibleConnectorsBySlugs', () => {
    // Mirrors the real ingestion path (manifest-fragment.domain.ts): `Document.version`
    // stores the raw manifest version (e.g. `7.260309.0-lts.1`), while the zero-padded,
    // uppercased form used for filtering/ordering is written separately as
    // `Document_Metadata.version_padded`.
    const createConnector = async ({
      manifestFragmentId,
      slug,
      version,
      minimumDeployableVersionPadded,
      status = DocumentStatus.Published,
      isDecommissioned = false,
      integrationType = IntegrationType.Connector,
    }: {
      manifestFragmentId: string;
      slug: string;
      version: string;
      minimumDeployableVersionPadded?: string;
      status?: DocumentStatus;
      isDecommissioned?: boolean;
      integrationType?: IntegrationType;
    }) => {
      const doc = await TestHelper.document.create({
        status,
        is_decommissioned: isDecommissioned,
        slug,
        version,
      });
      await TestHelper.documentMetadata.create({
        document_id: doc.id,
        key: DocumentMetadataKeyCode.IntegrationType as unknown as DocumentMetadataKey,
        value: integrationType,
      });
      await TestHelper.documentMetadata.create({
        document_id: doc.id,
        key: DocumentMetadataKeyCode.ManifestFragmentId as unknown as DocumentMetadataKey,
        value: manifestFragmentId,
      });
      await TestHelper.documentMetadata.create({
        document_id: doc.id,
        key: DocumentMetadataKeyCode.VersionPadded as unknown as DocumentMetadataKey,
        value: ManifestFragmentHelper.validateAndFormatManifestVersion(version),
      });
      if (minimumDeployableVersionPadded) {
        await TestHelper.documentMetadata.create({
          document_id: doc.id,
          key: DocumentMetadataKeyCode.MinimumDeployableVersionPadded as unknown as DocumentMetadataKey,
          value: minimumDeployableVersionPadded,
        });
      }
      return doc;
    };

    afterEach(async () => {
      await TestHelper.documentMetadata.delete({});
      await TestHelper.document.delete({});
    });

    it('returns an empty array when the slug list is empty', async () => {
      const result = await DocumentDomain.loadBestCompatibleConnectorsBySlugs(
        [],
        '7.260309.0'
      );
      expect(result).toHaveLength(0);
    });

    it.each([
      {
        description: 'no minimum_deployable_version_padded set',
        minimumDeployableVersionPadded: undefined,
        manifestVersion: '7.260309.0',
      },
      {
        description: 'minimum_deployable_version_padded equals manifestVersion',
        minimumDeployableVersionPadded: '007.260309.000',
        manifestVersion: '7.260309.0',
      },
      {
        description:
          'minimum_deployable_version_padded is below manifestVersion',
        minimumDeployableVersionPadded: '007.260101.000',
        manifestVersion: '7.260309.0',
      },
    ])(
      'returns the connector when $description',
      async ({
        minimumDeployableVersionPadded,
        manifestVersion,
      }: {
        minimumDeployableVersionPadded: string | undefined;
        manifestVersion: string;
      }) => {
        const doc = await createConnector({
          manifestFragmentId: 'fragment-a',
          slug: 'connector-a',
          version: '7.260309.0',
          minimumDeployableVersionPadded,
        });

        const result = await DocumentDomain.loadBestCompatibleConnectorsBySlugs(
          ['connector-a'],
          manifestVersion
        );

        expect(result).toHaveLength(1);
        expect(result[0]!.id).toBe(doc.id);
      }
    );

    it('excludes the connector when minimum_deployable_version_padded is above manifestVersion', async () => {
      await createConnector({
        manifestFragmentId: 'fragment-a',
        slug: 'connector-a',
        version: '7.260309.0',
        minimumDeployableVersionPadded: '007.260601.000',
      });

      const result = await DocumentDomain.loadBestCompatibleConnectorsBySlugs(
        ['connector-a'],
        '7.260309.0'
      );

      expect(result).toHaveLength(0);
    });

    it.each([DocumentStatus.Draft, DocumentStatus.InValidation])(
      'excludes the connectors whose status is %s',
      async (status) => {
        await createConnector({
          manifestFragmentId: 'fragment-a',
          slug: 'connector-a',
          version: '7.260309.0',
          status,
        });

        const result = await DocumentDomain.loadBestCompatibleConnectorsBySlugs(
          ['connector-a'],
          '7.260309.0'
        );

        expect(result).toHaveLength(0);
      }
    );

    it('excludes decommissioned connectors', async () => {
      await createConnector({
        manifestFragmentId: 'fragment-a',
        slug: 'connector-a',
        version: '7.260309.0',
        isDecommissioned: true,
      });

      const result = await DocumentDomain.loadBestCompatibleConnectorsBySlugs(
        ['connector-a'],
        '7.260309.0'
      );

      expect(result).toHaveLength(0);
    });

    it('excludes documents whose integration_type is not connector', async () => {
      await createConnector({
        manifestFragmentId: 'fragment-a',
        slug: 'connector-a',
        version: '7.260309.0',
        integrationType: IntegrationType.CsvFeed,
      });

      const result = await DocumentDomain.loadBestCompatibleConnectorsBySlugs(
        ['connector-a'],
        '7.260309.0'
      );

      expect(result).toHaveLength(0);
    });

    it('only returns connectors whose slug is in the provided list', async () => {
      await createConnector({
        manifestFragmentId: 'fragment-a',
        slug: 'connector-a',
        version: '7.260309.0',
      });
      await createConnector({
        manifestFragmentId: 'fragment-b',
        slug: 'connector-b',
        version: '7.260309.0',
      });

      const result = await DocumentDomain.loadBestCompatibleConnectorsBySlugs(
        ['connector-a'],
        '7.260309.0'
      );

      expect(result).toHaveLength(1);
      expect(result[0]!.slug).toBe('connector-a');
    });

    it('returns one compatible result per slug and skips incompatible ones', async () => {
      await createConnector({
        manifestFragmentId: 'fragment-a',
        slug: 'connector-a',
        version: '7.260309.0',
        minimumDeployableVersionPadded: '007.260101.000',
      });
      await createConnector({
        manifestFragmentId: 'fragment-b',
        slug: 'connector-b',
        version: '7.260309.0',
        minimumDeployableVersionPadded: '007.260601.000',
      });
      await createConnector({
        manifestFragmentId: 'fragment-c',
        slug: 'connector-c',
        version: '7.260101.0',
      });

      const result = await DocumentDomain.loadBestCompatibleConnectorsBySlugs(
        ['connector-a', 'connector-b', 'connector-c'],
        '7.260309.0'
      );

      expect(result).toHaveLength(2);
      const slugs = result.map((r) => r.slug);
      expect(slugs).toContain('connector-a');
      expect(slugs).toContain('connector-c');
      expect(slugs).not.toContain('connector-b');
    });

    it('returns the highest compatible connector version for a slug', async () => {
      await createConnector({
        manifestFragmentId: 'fragment-a-newest-incompatible',
        slug: 'connector-a',
        version: '7.260701.0',
        minimumDeployableVersionPadded: '007.260601.000',
      });
      const expected = await createConnector({
        manifestFragmentId: 'fragment-a-newest-compatible',
        slug: 'connector-a',
        version: '7.260401.0',
        minimumDeployableVersionPadded: '007.260101.000',
      });
      await createConnector({
        manifestFragmentId: 'fragment-a-older-compatible',
        slug: 'connector-a',
        version: '7.260101.0',
      });

      const result = await DocumentDomain.loadBestCompatibleConnectorsBySlugs(
        ['connector-a'],
        '7.260309.0'
      );

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({ id: expected.id, slug: 'connector-a' });
    });

    it('excludes LTS connectors when manifest version is not LTS', async () => {
      await createConnector({
        manifestFragmentId: 'fragment-a',
        slug: 'connector-a',
        version: '7.260309.0-lts.5',
        minimumDeployableVersionPadded: '007.260101.000.LTS.001',
      });

      const result = await DocumentDomain.loadBestCompatibleConnectorsBySlugs(
        ['connector-a'],
        '7.260309.0'
      );

      expect(result).toHaveLength(0);
    });

    it('excludes non-LTS connectors when manifest version is LTS', async () => {
      await createConnector({
        manifestFragmentId: 'fragment-a',
        slug: 'connector-a',
        version: '7.260309.0',
      });

      const result = await DocumentDomain.loadBestCompatibleConnectorsBySlugs(
        ['connector-a'],
        '7.260309.0-lts.5'
      );

      expect(result).toHaveLength(0);
    });

    it('returns LTS connector when manifest version is LTS and connector is compatible', async () => {
      const doc = await createConnector({
        manifestFragmentId: 'fragment-a',
        slug: 'connector-a',
        version: '7.260101.0-lts.1',
        minimumDeployableVersionPadded: '007.260101.000.LTS.001',
      });

      const result = await DocumentDomain.loadBestCompatibleConnectorsBySlugs(
        ['connector-a'],
        '7.260309.0-lts.5'
      );

      expect(result).toHaveLength(1);
      expect(result[0]!.id).toBe(doc.id);
    });

    // LTS versions must only ever be ranked against other LTS versions (and
    // vice versa for non-LTS): the LTS filter partitions the set before
    // ordering, so a newer non-LTS build must never outrank an older LTS one
    // when the requested manifest version is LTS.
    it('returns the latest LTS version among several compatible LTS versions of the same slug', async () => {
      const expected = await createConnector({
        manifestFragmentId: 'fragment-a-lts-newer',
        slug: 'connector-a',
        version: '7.260207.0-lts.2',
      });
      await createConnector({
        manifestFragmentId: 'fragment-a-lts-older',
        slug: 'connector-a',
        version: '7.260101.0-lts.1',
      });

      // Newer than both LTS builds, but not LTS: must not win an LTS request.
      await createConnector({
        manifestFragmentId: 'fragment-a-non-lts-newest',
        slug: 'connector-a',
        version: '7.260904.0',
      });

      const result = await DocumentDomain.loadBestCompatibleConnectorsBySlugs(
        ['connector-a'],
        '7.260309.0-lts.5'
      );

      expect(result).toHaveLength(1);
      expect(result[0]!.id).toBe(expected.id);
    });

    it('excludes a raw lowercase-suffixed LTS connector when manifest version is not LTS', async () => {
      await createConnector({
        manifestFragmentId: 'fragment-a',
        slug: 'connector-a',
        version: '7.260309.0-lts.5',
      });

      const result = await DocumentDomain.loadBestCompatibleConnectorsBySlugs(
        ['connector-a'],
        '7.260904.0'
      );

      expect(result).toHaveLength(0);
    });

    // Regression test for #3575: ordering used to be lexicographic over the
    // raw, unpadded `Document.version` column, so `7.260309.9` (a string)
    // sorted above `7.260309.10`. Comparing the zero-padded `version_padded`
    // metadata instead makes the ordering numeric.
    it('returns the highest padded version even when the raw patch has fewer digits (10 vs 9)', async () => {
      const expected = await createConnector({
        manifestFragmentId: 'fragment-a-patch-10',
        slug: 'connector-a',
        version: '7.260309.10',
      });

      await createConnector({
        manifestFragmentId: 'fragment-a-patch-9',
        slug: 'connector-a',
        version: '7.260309.9',
      });

      await createConnector({
        manifestFragmentId: 'fragment-a-lts-older',
        slug: 'connector-a',
        version: '7.260401.0-lts.1',
      });

      const result = await DocumentDomain.loadBestCompatibleConnectorsBySlugs(
        ['connector-a'],
        '7.260309.10'
      );

      expect(result).toHaveLength(1);
      expect(result[0]!.id).toBe(expected.id);
    });
  });

  describe('loadDistinctConnectorSlugs', () => {
    const REQUESTED_VERSION = '7.260904.0';
    const REQUESTED_LTS_VERSION = '7.260309.0-lts.5';
    const REQUESTED_PADDED_VERSION = '007.260309.000';

    const createConnector = async ({
      slug,
      version,
      status = DocumentStatus.Published,
      isDecommissioned = false,
      integrationType = IntegrationType.Connector,
      tags = [TAG_LATEST, TAG_DECOUPLING],
    }: {
      slug: string;
      version: string;
      status?: DocumentStatus;
      isDecommissioned?: boolean;
      integrationType?: IntegrationType;
      tags?: string[];
    }) => {
      const doc = await TestHelper.document.create({
        status,
        is_decommissioned: isDecommissioned,
        slug,
        version,
        tags,
      });
      await TestHelper.documentMetadata.create({
        document_id: doc.id,
        key: DocumentMetadataKeyCode.IntegrationType as unknown as DocumentMetadataKey,
        value: integrationType,
      });
      return doc;
    };

    afterEach(async () => {
      await TestHelper.documentMetadata.delete({});
      await TestHelper.document.delete({});
    });

    it('returns an empty array when there are no connectors', async () => {
      const result =
        await DocumentDomain.loadDistinctConnectorSlugs(REQUESTED_VERSION);
      expect(result).toHaveLength(0);
    });

    it('returns the distinct slugs of the TAG_LATEST connectors', async () => {
      await createConnector({
        slug: 'connector-a',
        version: REQUESTED_PADDED_VERSION,
      });
      await createConnector({
        slug: 'connector-b',
        version: REQUESTED_PADDED_VERSION,
      });
      // An older version of the same connector, no longer tagged TAG_LATEST,
      // must not surface as a separate/duplicate slug.
      await createConnector({
        slug: 'connector-a',
        version: '007.260101.000',
        tags: [TAG_DECOUPLING],
      });

      const result =
        await DocumentDomain.loadDistinctConnectorSlugs(REQUESTED_VERSION);

      expect(result.sort()).toEqual(['connector-a', 'connector-b']);
    });

    it('uses TAG_LATEST_LTS instead of TAG_LATEST when the requested version is LTS', async () => {
      await createConnector({
        slug: 'connector-a',
        version: '007.260309.000.LTS.5',
        tags: [TAG_LATEST_LTS, TAG_DECOUPLING],
      });
      // Regular (non-LTS) latest connector must not be considered known for an LTS request.
      await createConnector({
        slug: 'connector-b',
        version: REQUESTED_PADDED_VERSION,
      });

      const result = await DocumentDomain.loadDistinctConnectorSlugs(
        REQUESTED_LTS_VERSION
      );

      expect(result).toEqual(['connector-a']);
    });

    it.each([DocumentStatus.Draft, DocumentStatus.InValidation])(
      'excludes the connectors whose status is %s',
      async (status) => {
        await createConnector({
          slug: 'connector-a',
          version: REQUESTED_PADDED_VERSION,
          status,
        });

        const result =
          await DocumentDomain.loadDistinctConnectorSlugs(REQUESTED_VERSION);

        expect(result).toHaveLength(0);
      }
    );

    it('excludes decommissioned connectors', async () => {
      await createConnector({
        slug: 'connector-a',
        version: REQUESTED_PADDED_VERSION,
        isDecommissioned: true,
      });

      const result =
        await DocumentDomain.loadDistinctConnectorSlugs(REQUESTED_VERSION);

      expect(result).toHaveLength(0);
    });

    it('excludes connectors that are not tagged as decoupled', async () => {
      await createConnector({
        slug: 'connector-a',
        version: REQUESTED_PADDED_VERSION,
        tags: [TAG_LATEST],
      });

      const result =
        await DocumentDomain.loadDistinctConnectorSlugs(REQUESTED_VERSION);

      expect(result).toHaveLength(0);
    });

    it('excludes connectors that are not tagged as latest', async () => {
      await createConnector({
        slug: 'connector-a',
        version: REQUESTED_PADDED_VERSION,
        tags: [TAG_DECOUPLING],
      });

      const result =
        await DocumentDomain.loadDistinctConnectorSlugs(REQUESTED_VERSION);

      expect(result).toHaveLength(0);
    });

    it('excludes documents whose integration_type is not connector', async () => {
      await createConnector({
        slug: 'connector-a',
        version: REQUESTED_PADDED_VERSION,
        integrationType: IntegrationType.CsvFeed,
      });

      const result =
        await DocumentDomain.loadDistinctConnectorSlugs(REQUESTED_VERSION);

      expect(result).toHaveLength(0);
    });
  });

  describe('loadMostDeployedDocuments', () => {
    const createDeployableDocument = (
      name: string,
      type: string,
      service_instance_id: ServiceInstanceId
    ): Promise<Document> =>
      TestHelper.document.create({ name, type, service_instance_id });

    // One deployment per platform: each platform counts once in the ranking
    const deployResource = async (resourceId: string, times: number) => {
      for (let i = 0; i < times; i += 1) {
        await TestHelper.oneClickDeployment.insert({
          resource_id: resourceId,
          platform_id: uuidv4(),
        });
      }
    };

    beforeEach(async () => {
      await TestHelper.oneClickDeployment.deleteAll();
      await TestHelper.document.delete({});
    });

    it('returns documents ordered by deploy count desc and excludes non-deployed ones', async () => {
      const mostDeployed = await createDeployableDocument(
        'most-deployed',
        OPENCTI_CUSTOM_VIEW_DOCUMENT_TYPE,
        SERVICES.INSTANCES.CUSTOM_VIEWS.ID
      );
      const middle = await createDeployableDocument(
        'middle',
        OPENAEV_SCENARIO_DOCUMENT_TYPE,
        SERVICES.INSTANCES.OPENAEV_SCENARIOS.ID
      );
      const leastDeployed = await createDeployableDocument(
        'least-deployed',
        OPENCTI_CUSTOM_VIEW_DOCUMENT_TYPE,
        SERVICES.INSTANCES.CUSTOM_VIEWS.ID
      );
      await createDeployableDocument(
        'never-deployed',
        OPENCTI_CUSTOM_VIEW_DOCUMENT_TYPE,
        SERVICES.INSTANCES.CUSTOM_VIEWS.ID
      );

      await deployResource(mostDeployed.id, 3);
      await deployResource(middle.id, 2);
      await deployResource(leastDeployed.id, 1);

      const result = await DocumentDomain.loadMostDeployedDocuments(10);

      expect(result.map((d) => d.id)).toEqual([
        mostDeployed.id,
        middle.id,
        leastDeployed.id,
      ]);
    });

    it('counts a platform once per document, however many times it deploys it', async () => {
      // Given a document deployed many times by one platform and one deployed by two platforms
      const repeated = await createDeployableDocument(
        'repeated',
        OPENCTI_CUSTOM_VIEW_DOCUMENT_TYPE,
        SERVICES.INSTANCES.CUSTOM_VIEWS.ID
      );
      const sharedByTwoPlatforms = await createDeployableDocument(
        'shared',
        OPENCTI_CUSTOM_VIEW_DOCUMENT_TYPE,
        SERVICES.INSTANCES.CUSTOM_VIEWS.ID
      );
      const forgingPlatformId = uuidv4();
      for (let i = 0; i < 5; i += 1) {
        await TestHelper.oneClickDeployment.insert({
          resource_id: repeated.id,
          platform_id: forgingPlatformId,
        });
      }
      await deployResource(sharedByTwoPlatforms.id, 2);

      // When
      const result = await DocumentDomain.loadMostDeployedDocuments(10);

      // Then
      expect(result.map((d) => d.id)).toEqual([
        sharedByTwoPlatforms.id,
        repeated.id,
      ]);
    });

    it('counts distinct (platform, tenant) pairs, a platform without tenant once', async () => {
      // Given X: 3 tenants of one platform, Y: 2 platforms without tenant, Z: 1 platform without tenant deployed 3 times
      const [x, y, z] = await Promise.all(
        ['three-tenants', 'two-platforms', 'repeated-no-tenant'].map((name) =>
          createDeployableDocument(
            name,
            OPENCTI_CUSTOM_VIEW_DOCUMENT_TYPE,
            SERVICES.INSTANCES.CUSTOM_VIEWS.ID
          )
        )
      );
      const sharedPlatform = uuidv4();
      for (let i = 0; i < 3; i += 1) {
        await TestHelper.oneClickDeployment.insert({
          resource_id: x!.id,
          platform_id: sharedPlatform,
          tenant_id: uuidv4(),
        });
      }
      for (let i = 0; i < 2; i += 1) {
        await TestHelper.oneClickDeployment.insert({
          resource_id: y!.id,
          platform_id: uuidv4(),
          tenant_id: null,
        });
      }
      const repeatedPlatform = uuidv4();
      for (let i = 0; i < 3; i += 1) {
        await TestHelper.oneClickDeployment.insert({
          resource_id: z!.id,
          platform_id: repeatedPlatform,
          tenant_id: null,
        });
      }

      // When
      const result = await DocumentDomain.loadMostDeployedDocuments(10);

      // Then
      expect(result.map((d) => d.id)).toEqual([x!.id, y!.id, z!.id]);
    });

    it('filters by documentTypes', async () => {
      const customView = await createDeployableDocument(
        'custom-view',
        OPENCTI_CUSTOM_VIEW_DOCUMENT_TYPE,
        SERVICES.INSTANCES.CUSTOM_VIEWS.ID
      );
      const scenario = await createDeployableDocument(
        'scenario',
        OPENAEV_SCENARIO_DOCUMENT_TYPE,
        SERVICES.INSTANCES.OPENAEV_SCENARIOS.ID
      );

      await deployResource(customView.id, 1);
      await deployResource(scenario.id, 5);

      const result = await DocumentDomain.loadMostDeployedDocuments(
        10,
        [],
        [OPENCTI_CUSTOM_VIEW_DOCUMENT_TYPE]
      );

      expect(result.map((d) => d.id)).toEqual([customView.id]);
    });

    it('respects the limit', async () => {
      const first = await createDeployableDocument(
        'first',
        OPENCTI_CUSTOM_VIEW_DOCUMENT_TYPE,
        SERVICES.INSTANCES.CUSTOM_VIEWS.ID
      );
      const second = await createDeployableDocument(
        'second',
        OPENCTI_CUSTOM_VIEW_DOCUMENT_TYPE,
        SERVICES.INSTANCES.CUSTOM_VIEWS.ID
      );

      await deployResource(first.id, 3);
      await deployResource(second.id, 2);

      const result = await DocumentDomain.loadMostDeployedDocuments(1);

      expect(result.map((d) => d.id)).toEqual([first.id]);
    });

    it('excludes draft and in_validation documents even when deployed', async () => {
      const published = await createDeployableDocument(
        'published',
        OPENCTI_CUSTOM_VIEW_DOCUMENT_TYPE,
        SERVICES.INSTANCES.CUSTOM_VIEWS.ID
      );
      const draft = await TestHelper.document.create({
        name: 'draft',
        type: OPENCTI_CUSTOM_VIEW_DOCUMENT_TYPE,
        service_instance_id: SERVICES.INSTANCES.CUSTOM_VIEWS.ID,
        status: DocumentStatus.Draft,
      });
      const inValidation = await TestHelper.document.create({
        name: 'in-validation',
        type: OPENCTI_CUSTOM_VIEW_DOCUMENT_TYPE,
        service_instance_id: SERVICES.INSTANCES.CUSTOM_VIEWS.ID,
        status: DocumentStatus.InValidation,
      });

      await deployResource(published.id, 1);
      await deployResource(draft.id, 5);
      await deployResource(inValidation.id, 4);

      const result = await DocumentDomain.loadMostDeployedDocuments(10);

      expect(result.map((d) => d.id)).toEqual([published.id]);
    });

    it('breaks ties on equal deploy counts deterministically by document id', async () => {
      const docA = await createDeployableDocument(
        'tie-a',
        OPENCTI_CUSTOM_VIEW_DOCUMENT_TYPE,
        SERVICES.INSTANCES.CUSTOM_VIEWS.ID
      );
      const docB = await createDeployableDocument(
        'tie-b',
        OPENCTI_CUSTOM_VIEW_DOCUMENT_TYPE,
        SERVICES.INSTANCES.CUSTOM_VIEWS.ID
      );

      await deployResource(docA.id, 1);
      await deployResource(docB.id, 1);

      const result = await DocumentDomain.loadMostDeployedDocuments(10);

      const expected = [docA.id, docB.id].sort();
      expect(result.map((d) => d.id)).toEqual(expected);
    });
  });

  describe('service instance visibility', () => {
    const privateServiceInstanceId = uuidv4() as ServiceInstanceId;

    const createDocumentIn = (serviceInstanceId: ServiceInstanceId) =>
      TestHelper.document.create({
        name: `doc-${uuidv4()}`,
        type: OPENCTI_CUSTOM_VIEW_DOCUMENT_TYPE,
        slug: `doc-${uuidv4()}`,
        uploader_id: ADMIN_UUID,
        service_instance_id: serviceInstanceId,
        status: DocumentStatus.Published,
      });

    beforeAll(async () => {
      await TestHelper.serviceInstance.create({
        id: privateServiceInstanceId,
        name: 'private-library',
        slug: 'private-library',
        public: false,
      });
    });

    beforeEach(async () => {
      requestContext.set(undefined);
      await TestHelper.oneClickDeployment.deleteAll();
      await TestHelper.document.delete({});
    });

    afterEach(async () => {
      await TestHelper.subscription.delete({
        service_instance_id: privateServiceInstanceId,
      });
    });

    afterAll(async () => {
      requestContext.set(undefined);
      await TestHelper.subscription.delete({});
      await TestHelper.serviceInstance.delete({ id: privateServiceInstanceId });
    });

    it('should hide newest documents of a non public service instance', async () => {
      const visible = await createDocumentIn(
        SERVICES.INSTANCES.CUSTOM_VIEWS.ID
      );
      const hidden = await createDocumentIn(privateServiceInstanceId);

      const ids = (await DocumentDomain.loadNewestDocuments(50)).map(
        ({ id }) => id
      );

      expect(ids).toContain(visible.id);
      expect(ids).not.toContain(hidden.id);
    });

    it('should hide most deployed documents of a non public service instance', async () => {
      const hidden = await createDocumentIn(privateServiceInstanceId);
      await TestHelper.oneClickDeployment.insert({ resource_id: hidden.id });

      const ids = (await DocumentDomain.loadMostDeployedDocuments(50)).map(
        ({ id }) => id
      );

      expect(ids).not.toContain(hidden.id);
    });

    it('should expose documents of a non public service instance to a subscribed organization', async () => {
      const hidden = await createDocumentIn(privateServiceInstanceId);
      await TestHelper.subscription.create({
        service_instance_id: privateServiceInstanceId,
        organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
      });
      requestContext.set(requestContextRegistererUserSecondOrga);

      const ids = (await DocumentDomain.loadNewestDocuments(50)).map(
        ({ id }) => id
      );

      expect(ids).toContain(hidden.id);
    });

    it('should keep hiding documents on the anonymous SEO surface even when an organization is subscribed', async () => {
      const hidden = await createDocumentIn(privateServiceInstanceId);
      await TestHelper.subscription.create({
        service_instance_id: privateServiceInstanceId,
        organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
      });
      requestContext.set(requestContextRegistererUserSecondOrga);

      const result = await DocumentDomain.loadSeoDocumentBySlug(
        OPENCTI_CUSTOM_VIEW_DOCUMENT_TYPE,
        hidden.slug as string
      );

      expect(result).toBeUndefined();
    });

    describe('loadDocuments of a service instance nobody subscribes to', () => {
      const loadDocumentIds = async () =>
        (
          await DocumentDomain.loadDocuments(
            {
              first: 50,
              orderBy: DocumentOrdering.CreatedAt,
              orderMode: OrderingMode.Asc,
            },
            { 'Document.service_instance_id': privateServiceInstanceId }
          )
        ).edges.map(({ node }) => node.id);

      it('should list its documents for a platform admin', async () => {
        const hidden = await createDocumentIn(privateServiceInstanceId);
        requestContext.set(requestContextAdminUser);

        const ids = await loadDocumentIds();

        expect(ids).toEqual([hidden.id]);
      });

      it('should not list its documents for a user of an organization that does not subscribe to it', async () => {
        await createDocumentIn(privateServiceInstanceId);
        requestContext.set(requestContextRegistererUserSecondOrga);

        const ids = await loadDocumentIds();

        expect(ids).toEqual([]);
      });
    });

    it('should keep hiding newest documents of a non public service instance from a platform admin', async () => {
      const hidden = await createDocumentIn(privateServiceInstanceId);
      requestContext.set(requestContextAdminUser);

      const ids = (await DocumentDomain.loadNewestDocuments(50)).map(
        ({ id }) => id
      );

      expect(ids).not.toContain(hidden.id);
    });

    it('should keep documents that belong to no service instance', async () => {
      const orphan = await TestHelper.document.create({
        name: 'orphan',
        type: OPENCTI_CUSTOM_VIEW_DOCUMENT_TYPE,
        slug: `orphan-${uuidv4()}`,
        uploader_id: ADMIN_UUID,
        status: DocumentStatus.Published,
      });

      const ids = (await DocumentDomain.loadNewestDocuments(50)).map(
        ({ id }) => id
      );

      expect(ids).toContain(orphan.id);
    });
  });

  describe('loadPaginatedSeoDocumentsByServiceSlug - relation filters without duplicate edges', () => {
    type UseCaseKey = 'A' | 'B';
    type SolutionCategoryKey = 'X' | 'Y';

    let useCaseIds: Record<UseCaseKey, UseCaseId>;
    let solutionCategoryIds: Record<SolutionCategoryKey, SolutionCategoryId>;
    let visibleDocument: Document;
    let controlDocument: Document;

    beforeAll(async () => {
      const [useCaseA, useCaseB] = await Promise.all([
        TestHelper.useCase.create({
          name: `dup-edges-use-case-a-${uuidv4()}`,
          color: '#ff0000',
        }),
        TestHelper.useCase.create({
          name: `dup-edges-use-case-b-${uuidv4()}`,
          color: '#00ff00',
        }),
      ]);
      useCaseIds = { A: useCaseA.id, B: useCaseB.id };

      const [solutionCategoryX, solutionCategoryY] = await Promise.all([
        solutionCategoryDomain.insertSolutionCategory({
          name: `dup-edges-solution-category-x-${uuidv4()}`,
        }),
        solutionCategoryDomain.insertSolutionCategory({
          name: `dup-edges-solution-category-y-${uuidv4()}`,
        }),
      ]);
      solutionCategoryIds = {
        X: solutionCategoryX.id,
        Y: solutionCategoryY.id,
      };
    });

    beforeEach(async () => {
      const publicIntegrationFields = {
        type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
        uploader_id: ADMIN_UUID,
        uploader_organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
        service_instance_id: INTEGRATION_SERVICE_INSTANCE_ID,
        status: DocumentStatus.Published,
        tags: [],
      };

      visibleDocument = await TestHelper.document.create({
        ...publicIntegrationFields,
        name: 'dup-edges-visible',
        slug: `dup-edges-visible-${uuidv4()}`,
      });
      controlDocument = await TestHelper.document.create({
        ...publicIntegrationFields,
        name: 'dup-edges-control',
        slug: `dup-edges-control-${uuidv4()}`,
      });

      const visibleObjectId =
        visibleDocument.id as unknown as ObjectUseCaseObjectId;
      const visibleSolutionCategoryObjectId =
        visibleDocument.id as unknown as ObjectSolutionCategoryObjectId;
      await TestHelper.objectUseCase.insert([
        { object_id: visibleObjectId, use_case_id: useCaseIds.A },
        { object_id: visibleObjectId, use_case_id: useCaseIds.B },
      ]);
      await objectSolutionCategoryDomain.insertObjectSolutionCategory([
        {
          object_id: visibleSolutionCategoryObjectId,
          solution_category_id: solutionCategoryIds.X,
        },
        {
          object_id: visibleSolutionCategoryObjectId,
          solution_category_id: solutionCategoryIds.Y,
        },
      ]);
    });

    afterEach(async () => {
      await TestHelper.objectUseCase.delete({
        object_id: visibleDocument.id as unknown as ObjectUseCaseObjectId,
      });
      await TestHelper.objectSolutionCategory.delete({
        object_id:
          visibleDocument.id as unknown as ObjectSolutionCategoryObjectId,
      });
    });

    afterAll(async () => {
      await Promise.all([
        TestHelper.useCase.delete({ id: useCaseIds.A }),
        TestHelper.useCase.delete({ id: useCaseIds.B }),
        solutionCategoryDomain.deleteSolutionCategory({
          id: solutionCategoryIds.X,
        }),
        solutionCategoryDomain.deleteSolutionCategory({
          id: solutionCategoryIds.Y,
        }),
      ]);
    });

    const buildIntegrationsLogicalFilters = (
      useCaseKeys: UseCaseKey[],
      solutionCategoryKeys: SolutionCategoryKey[]
    ): LogicalFilterInput => ({
      operator: LogicalOperator.And,
      children: [
        {
          leaf: {
            key: FilterKey.Label,
            value: useCaseKeys.map((k) => toGlobalId('UseCase', useCaseIds[k])),
          },
        },
        { leaf: { key: FilterKey.ManagerSupported, value: [] } },
        { leaf: { key: FilterKey.Verified, value: [] } },
        { leaf: { key: FilterKey.IntegrationType, value: [] } },
        { leaf: { key: FilterKey.ProductVersion, value: [] } },
        {
          leaf: {
            key: FilterKey.SolutionCategory,
            value: solutionCategoryKeys.map((k) =>
              toGlobalId('SolutionCategory', solutionCategoryIds[k])
            ),
          },
        },
        { leaf: { key: FilterKey.LicenseType, value: [] } },
      ],
    });

    it.each<{
      description: string;
      useCaseKeys: UseCaseKey[];
      solutionCategoryKeys: SolutionCategoryKey[];
      controlVisible: boolean;
    }>([
      {
        description: 'all leaves empty (production case)',
        useCaseKeys: [],
        solutionCategoryKeys: [],
        controlVisible: true,
      },
      {
        description: 'use case filter matching two use cases',
        useCaseKeys: ['A', 'B'],
        solutionCategoryKeys: [],
        controlVisible: false,
      },
      {
        description: 'use case filter with empty solution category leaf',
        useCaseKeys: ['A'],
        solutionCategoryKeys: [],
        controlVisible: false,
      },
      {
        description: 'use case and solution category filters both narrowed',
        useCaseKeys: ['A'],
        solutionCategoryKeys: ['X'],
        controlVisible: false,
      },
    ])(
      'should return each matching document exactly once ($description)',
      async ({ useCaseKeys, solutionCategoryKeys, controlVisible }) => {
        const result =
          await DocumentDomain.loadPaginatedSeoDocumentsByServiceSlug(
            OPENCTI_INTEGRATION_DOCUMENT_TYPE,
            'opencti-integrations',
            {
              first: 100,
              logicalFilters: buildIntegrationsLogicalFilters(
                useCaseKeys,
                solutionCategoryKeys
              ),
            }
          );

        const edgeIds = result.edges.map(({ node }) => node.id);

        expect(edgeIds).toContain(visibleDocument.id);

        const expectedTotalCount = controlVisible ? 2 : 1;
        expect(Number(result.totalCount)).toBe(expectedTotalCount);
        expect(edgeIds).toHaveLength(expectedTotalCount);

        expect(new Set(edgeIds).size).toBe(edgeIds.length);

        if (controlVisible) {
          expect(edgeIds).toContain(controlDocument.id);
        } else {
          expect(edgeIds).not.toContain(controlDocument.id);
        }
      }
    );
  });

  describe('loadNotPublishedForReminder', () => {
    const LIMIT_PER_STATUS = 5;
    const FIRST_CREATION = new Date('2026-01-01T00:00:00Z').getTime();
    const ONE_DAY = 24 * 60 * 60 * 1000;

    const createDocuments = (
      serviceInstanceId: ServiceInstanceId,
      status: DocumentStatus,
      count: number
    ) =>
      Promise.all(
        Array.from({ length: count }, (_, index) =>
          TestHelper.document.create({
            name: `${serviceInstanceId}-${status}-${index}`,
            status,
            service_instance_id: serviceInstanceId,
            created_at: new Date(FIRST_CREATION + index * ONE_DAY),
          })
        )
      );

    beforeEach(async () => {
      await TestHelper.document.delete({});
    });

    afterEach(async () => {
      await TestHelper.document.delete({});
    });

    it('should keep the oldest 5 documents of each status for a library', async () => {
      // Given 7 drafts and 6 documents in validation in the integrations library
      const instanceId = SERVICES.INSTANCES.INTEGRATIONS.ID;
      await createDocuments(instanceId, DocumentStatus.Draft, 7);
      await createDocuments(instanceId, DocumentStatus.InValidation, 6);

      // When
      const result =
        await DocumentDomain.loadNotPublishedForReminder(LIMIT_PER_STATUS);

      // Then
      const names = (status: DocumentStatus) =>
        result
          .filter(({ document }) => document.status === status)
          .map(({ document }) => document.name);
      expect(names(DocumentStatus.Draft)).toEqual(
        [0, 1, 2, 3, 4].map(
          (index) => `${instanceId}-${DocumentStatus.Draft}-${index}`
        )
      );
      expect(names(DocumentStatus.InValidation)).toEqual(
        [0, 1, 2, 3, 4].map(
          (index) => `${instanceId}-${DocumentStatus.InValidation}-${index}`
        )
      );
      expect(result).toHaveLength(10);
      const totals = (status: DocumentStatus) => [
        ...new Set(
          result
            .filter(({ document }) => document.status === status)
            .map(({ statusTotal }) => statusTotal)
        ),
      ];
      expect(totals(DocumentStatus.Draft)).toEqual([7]);
      expect(totals(DocumentStatus.InValidation)).toEqual([6]);
    });

    it('should ignore published documents and group the documents by library with its definition', async () => {
      // Given not published documents in two libraries and a published one
      const integrations = SERVICES.INSTANCES.INTEGRATIONS.ID;
      const dashboards = SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID;
      await createDocuments(integrations, DocumentStatus.Draft, 2);
      await createDocuments(integrations, DocumentStatus.Published, 1);
      await createDocuments(dashboards, DocumentStatus.InValidation, 3);
      await createDocuments(dashboards, DocumentStatus.Draft, 1);
      const [integrationsDefinition, dashboardsDefinition] = await Promise.all([
        ServiceDefinitionDomain.loadServiceDefinitionByServiceInstance(
          integrations
        ),
        ServiceDefinitionDomain.loadServiceDefinitionByServiceInstance(
          dashboards
        ),
      ]);

      // When
      const result =
        await DocumentDomain.loadNotPublishedForReminder(LIMIT_PER_STATUS);

      // Then
      expect(result).toHaveLength(6);
      expect(result.map(({ document }) => document.status)).not.toContain(
        DocumentStatus.Published
      );
      const libraryIds = result.map(
        ({ serviceDefinition }) => serviceDefinition.id
      );
      expect(new Set(libraryIds).size).toBe(2);
      expect(
        libraryIds.filter((id, index) => id !== libraryIds[index - 1])
      ).toHaveLength(2);
      expect(result).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            document: expect.objectContaining({
              service_instance_id: integrations,
              status: DocumentStatus.Draft,
            }),
            serviceDefinition: {
              id: integrationsDefinition!.id,
              name: integrationsDefinition!.name,
              identifier: integrationsDefinition!.identifier,
            },
            statusTotal: 2,
          }),
          expect.objectContaining({
            document: expect.objectContaining({
              service_instance_id: dashboards,
              status: DocumentStatus.InValidation,
            }),
            serviceDefinition: {
              id: dashboardsDefinition!.id,
              name: dashboardsDefinition!.name,
              identifier: dashboardsDefinition!.identifier,
            },
            statusTotal: 3,
          }),
          expect.objectContaining({
            document: expect.objectContaining({
              service_instance_id: dashboards,
              status: DocumentStatus.Draft,
            }),
            serviceDefinition: {
              id: dashboardsDefinition!.id,
              name: dashboardsDefinition!.name,
              identifier: dashboardsDefinition!.identifier,
            },
            statusTotal: 1,
          }),
        ])
      );
    });

    it('should list drafts before documents in validation even when the latter are older', async () => {
      // Given documents in validation created before the drafts
      const instanceId = SERVICES.INSTANCES.INTEGRATIONS.ID;
      const inValidation = await createDocuments(
        instanceId,
        DocumentStatus.InValidation,
        2
      );
      const drafts = await createDocuments(instanceId, DocumentStatus.Draft, 2);
      const olderThanDrafts = new Date(FIRST_CREATION - 10 * ONE_DAY);
      await Promise.all(
        inValidation.map(({ id }) =>
          TestHelper.document.update({ id }, { created_at: olderThanDrafts })
        )
      );

      // When
      const result =
        await DocumentDomain.loadNotPublishedForReminder(LIMIT_PER_STATUS);

      // Then
      expect(result.map(({ document }) => document.status)).toEqual([
        DocumentStatus.Draft,
        DocumentStatus.Draft,
        DocumentStatus.InValidation,
        DocumentStatus.InValidation,
      ]);
      expect(result.slice(0, 2).map(({ document }) => document.id)).toEqual(
        drafts.map(({ id }) => id)
      );
    });

    it('should ignore the child documents of a resource', async () => {
      // Given a draft resource with a draft image child
      const instanceId = SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID;
      const [parent, child] = await createDocuments(
        instanceId,
        DocumentStatus.Draft,
        2
      );
      await DocumentChildrenDomain.insertChildRelationship({
        parentDocumentId: parent.id,
        childDocumentId: child.id,
      });

      // When
      const result =
        await DocumentDomain.loadNotPublishedForReminder(LIMIT_PER_STATUS);

      // Then
      expect(result.map(({ document }) => document.id)).toEqual([parent.id]);
      expect(result[0]?.statusTotal).toBe(1);
    });

    it('should return nothing when every document is published', async () => {
      // Given only a published document
      await createDocuments(
        SERVICES.INSTANCES.INTEGRATIONS.ID,
        DocumentStatus.Published,
        1
      );

      // When
      const result =
        await DocumentDomain.loadNotPublishedForReminder(LIMIT_PER_STATUS);

      // Then
      expect(result).toEqual([]);
    });
  });
});
