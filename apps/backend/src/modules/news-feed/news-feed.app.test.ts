import config from 'config';
import { v4 as uuidv4 } from 'uuid';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import {
  requestContextSimpleUserSecondOrga,
  SERVICES,
  TEST_ORGANIZATIONS,
} from '../../../tests/tests.const';
import {
  DocumentStatus,
  FiligranProduct,
  IntegrationType,
  NewsFeedItemMetadataKey,
  NewsFeedItemType,
  PlatformConfigurationStatus,
  PlatformContract,
  PlatformIdentifier,
  ServiceDefinitionIdentifier,
} from '../../__generated__/resolvers-types';
import { requestContext } from '../../context/request.context';
import Document from '../../model/kanel/public/Document';
import { NewsFeedItemId } from '../../model/kanel/public/NewsFeedItem';
import { ObjectUseCaseObjectId } from '../../model/kanel/public/ObjectUseCase';
import { OrganizationId } from '../../model/kanel/public/Organization';
import PlatformConfigurationModel from '../../model/kanel/public/PlatformConfiguration';
import { ProductReleaseId } from '../../model/kanel/public/ProductRelease';
import { ProvisionedNewsFeedItemPlatformId } from '../../model/kanel/public/ProvisionedNewsFeedItem';
import { ServiceDefinitionId } from '../../model/kanel/public/ServiceDefinition';
import { ServiceInstanceId } from '../../model/kanel/public/ServiceInstance';
import { BlogApiClient } from '../../thirdparty/blog-api/client';
import {
  BlogApiError,
  BlogApiErrorCode,
} from '../../thirdparty/blog-api/errors';
import type { BlogFeedItem } from '../../thirdparty/blog-api/schema';
import { logApp } from '../../utils/app-logger.util';
import { ErrorCode } from '../../utils/error/error.code';
import { RequiredPlatformVersions } from '../../utils/required-platform-version';
import { PlatformConfigurationDomain } from '../registration/platform-configuration/platform-configuration.domain';
import { RegistrationDomain } from '../registration/registration.domain';
import { objectUseCaseDomain } from '../use-case/object-use-case/object-use-case.domain';
import { useCaseDomain } from '../use-case/use-case.domain';
import { NewsFeedApp } from './news-feed.app';
import { NewsFeedDomain } from './news-feed.domain';
import { NewsFeedHelper } from './news-feed.helper';
import { BlogpostProduct, blogpostProductMapping } from './news-feed.model';

vi.mock('config', async (importOriginal) => {
  const mod = await importOriginal<{ default: typeof config }>();
  return {
    default: {
      get: vi.fn(mod.default.get.bind(mod.default)),
      has: mod.default.has.bind(mod.default),
      util: mod.default.util,
    },
  };
});

const mockConfigGet = vi.mocked(config.get);

const loadConsumeInput = async (platformId: string, token: string) => {
  const registration =
    await PlatformConfigurationDomain.loadResolvedConfigurationByPlatformAndToken(
      {
        platform_id: platformId,
        token,
      }
    );
  expect(registration).toBeDefined();
  return { registration: registration! };
};

const GITHUB_RELEASE_VERSION = '7.261201.0';
const GITHUB_RELEASE_TITLE = `OpenCTI ${GITHUB_RELEASE_VERSION}`;
const OPENAEV_VERSION = '3.261104.0';

describe('newsFeedApp', () => {
  const createdServiceInstanceIds: ServiceInstanceId[] = [];

  const subscribeToCustomDashboards = async () => {
    await TestHelper.subscription.create({
      service_instance_id: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
      organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
    });
  };

  const createPlatformForOrganization = async (
    serviceDefinitionId: ServiceDefinitionId,
    platformId: string,
    organizationId: OrganizationId,
    configOverrides: Partial<PlatformConfigurationModel> = {}
  ) => {
    const serviceInstance = await TestHelper.serviceInstance.create({
      service_definition_id: serviceDefinitionId,
    });
    createdServiceInstanceIds.push(serviceInstance.id);
    await TestHelper.platformConfiguration.create({
      service_instance_id: serviceInstance.id,
      platform_id: platformId,
      platform_version: '7.260529.0',
      ...configOverrides,
    });
    await TestHelper.subscription.create({
      service_instance_id: serviceInstance.id,
      organization_id: organizationId,
    });
    return serviceInstance;
  };

  const createOpenCTIPlatformForOrganization = (
    platformId: string,
    organizationId: OrganizationId,
    configOverrides: Partial<PlatformConfigurationModel> = {}
  ) =>
    createPlatformForOrganization(
      SERVICES.DEFINITIONS.OPENCTI_REGISTRATION.ID,
      platformId,
      organizationId,
      configOverrides
    );

  const createOpenAEVPlatformForOrganization = (
    platformId: string,
    organizationId: OrganizationId,
    configOverrides: Partial<PlatformConfigurationModel> = {}
  ) =>
    createPlatformForOrganization(
      SERVICES.DEFINITIONS.OPENAEV_REGISTRATION.ID,
      platformId,
      organizationId,
      configOverrides
    );

  const subscribeToPlaybooks = async () => {
    await TestHelper.subscription.create({
      service_instance_id: SERVICES.INSTANCES.OPENCTI_PLAYBOOKS.ID,
      organization_id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
    });
  };

  const cleanupCreatedServiceInstances = async () => {
    for (const id of createdServiceInstanceIds) {
      await TestHelper.subscription.delete({ service_instance_id: id });
      await TestHelper.platformConfiguration.delete({
        service_instance_id: id,
      });
      await TestHelper.serviceInstance.delete({ id });
    }
    createdServiceInstanceIds.length = 0;
  };

  describe('consumeProvisionedNewsFeedItems', () => {
    let platformId: string;
    let token: string;
    let registrationServiceInstanceId: ServiceInstanceId;

    beforeEach(async () => {
      const serviceInstance = await TestHelper.serviceInstance.create({
        service_definition_id: SERVICES.DEFINITIONS.OPENCTI_REGISTRATION.ID,
      });
      registrationServiceInstanceId = serviceInstance.id;
      const platformConfiguration =
        await TestHelper.platformConfiguration.create({
          service_instance_id: registrationServiceInstanceId,
        });
      platformId = platformConfiguration.platform_id;
      token = platformConfiguration.token;
    });

    afterEach(async () => {
      await TestHelper.newsFeed.deleteItem();
      await TestHelper.platformConfiguration.delete({
        service_instance_id: registrationServiceInstanceId,
      });
      await TestHelper.serviceInstance.delete({
        id: registrationServiceInstanceId,
      });
    });

    it('should return empty news feed items and available types when nothing is provisioned', async () => {
      const result = await NewsFeedApp.consumeProvisionedNewsFeedItems(
        await loadConsumeInput(platformId, token)
      );

      expect(result.news_feed_items).toHaveLength(0);
      expect(result.available_news_feed_types).toContain(
        NewsFeedItemType.ResourceCustomDashboard
      );
    });

    it('should return provisioned items and consume them (remove from provisioned table)', async () => {
      const item = await TestHelper.newsFeed.createItem({
        type: NewsFeedItemType.ResourceCustomDashboard,
        platform_identifier: PlatformIdentifier.Opencti,
        title: 'Dashboard A',
        creation_date: new Date(),
        tags: ['tag1'],
      });
      const item2 = await TestHelper.newsFeed.createItem({
        type: NewsFeedItemType.ResourceCustomDashboard,
        platform_identifier: PlatformIdentifier.Opencti,
        title: 'Dashboard B',
        creation_date: new Date(),
        tags: [],
      });

      await NewsFeedDomain.provisionNewsFeedItem(item.id, [platformId]);
      await NewsFeedDomain.provisionNewsFeedItem(item2.id, [platformId]);

      const result = await NewsFeedApp.consumeProvisionedNewsFeedItems(
        await loadConsumeInput(platformId, token)
      );

      expect(result.news_feed_items).toHaveLength(2);
      expect(result.news_feed_items.map((i) => i.title)).toEqual(
        expect.arrayContaining(['Dashboard A', 'Dashboard B'])
      );

      const remaining = await TestHelper.newsFeed.loadProvisioned({});
      expect(remaining).toHaveLength(0);
    });

    it('should return correct tags and metadata for provisioned items', async () => {
      const item = await TestHelper.newsFeed.createItem({
        type: NewsFeedItemType.ResourceCustomDashboard,
        platform_identifier: PlatformIdentifier.Opencti,
        title: 'Tagged Dashboard',
        creation_date: new Date(),
        tags: ['threat-intel', 'malware'],
      });
      await NewsFeedDomain.provisionNewsFeedItem(item.id, [platformId]);

      const result = await NewsFeedApp.consumeProvisionedNewsFeedItems(
        await loadConsumeInput(platformId, token)
      );

      expect(result.news_feed_items).toHaveLength(1);
      expect(result.news_feed_items[0]).toMatchObject({
        title: 'Tagged Dashboard',
        type: NewsFeedItemType.ResourceCustomDashboard,
        tags: expect.arrayContaining(['threat-intel', 'malware']),
        metadata: [],
      });
    });

    it('should only return items provisioned for the requesting platform', async () => {
      const otherPlatformId = uuidv4();
      const itemForOther = await TestHelper.newsFeed.createItem({
        type: NewsFeedItemType.ResourceCustomDashboard,
        platform_identifier: PlatformIdentifier.Opencti,
        title: 'Other Platform Dashboard',
        creation_date: new Date(),
        tags: [],
      });
      const itemForCurrent = await TestHelper.newsFeed.createItem({
        type: NewsFeedItemType.ResourceCustomDashboard,
        platform_identifier: PlatformIdentifier.Opencti,
        title: 'Current Platform Dashboard',
        creation_date: new Date(),
        tags: [],
      });
      await NewsFeedDomain.provisionNewsFeedItem(itemForOther.id, [
        otherPlatformId,
      ]);
      await NewsFeedDomain.provisionNewsFeedItem(itemForCurrent.id, [
        platformId,
      ]);

      const result = await NewsFeedApp.consumeProvisionedNewsFeedItems(
        await loadConsumeInput(platformId, token)
      );

      expect(result.news_feed_items).toHaveLength(1);
      expect(result.news_feed_items[0]?.title).toBe(
        'Current Platform Dashboard'
      );

      const remainingOther = await TestHelper.newsFeed.loadProvisioned({
        platform_id: otherPlatformId as ProvisionedNewsFeedItemPlatformId,
      });
      expect(remainingOther).toHaveLength(1);
    });

    it('should return available_news_feed_types for the OpenCTI platform', async () => {
      const result = await NewsFeedApp.consumeProvisionedNewsFeedItems(
        await loadConsumeInput(platformId, token)
      );

      expect(result.available_news_feed_types).toEqual(
        expect.arrayContaining([
          NewsFeedItemType.ResourceCustomDashboard,
          NewsFeedItemType.ResourcePlaybook,
          NewsFeedItemType.ResourceCustomView,
        ])
      );
    });

    describe('available_news_feed_types and the blogpost version gate', () => {
      const BLOGPOST_REQUIRED_VERSION = '7.260901.0';
      const originalBlogpostSupport =
        RequiredPlatformVersions.NewsFeedBlogpostSupport;

      afterEach(async () => {
        RequiredPlatformVersions.NewsFeedBlogpostSupport =
          originalBlogpostSupport;
        await cleanupCreatedServiceInstances();
      });

      it.each`
        description                 | version         | expected
        ${'below the shipped gate'} | ${'7.261105.0'} | ${false}
        ${'at the shipped gate'}    | ${'7.261106.0'} | ${true}
      `(
        'should list BLOG_POST with the shipped gate only when the OpenCTI version is $description ($version): $expected',
        async ({ version, expected }) => {
          // Given the shipped required version, left untouched
          const gatedPlatformId = uuidv4();
          const gatedToken = uuidv4();
          await createOpenCTIPlatformForOrganization(
            gatedPlatformId,
            TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
            { token: gatedToken, platform_version: version }
          );

          // When
          const result = await NewsFeedApp.consumeProvisionedNewsFeedItems(
            await loadConsumeInput(gatedPlatformId, gatedToken)
          );

          // Then
          expect(
            result.available_news_feed_types.includes(NewsFeedItemType.BlogPost)
          ).toBe(expected);
        }
      );

      it.each`
        description                 | version         | expected
        ${'below the shipped gate'} | ${'3.261209.0'} | ${false}
        ${'at the shipped gate'}    | ${'3.261210.0'} | ${true}
      `(
        'should list BLOG_POST with the shipped gate only when the OpenAEV version is $description ($version): $expected',
        async ({ version, expected }) => {
          // Given the shipped required version, left untouched
          const gatedPlatformId = uuidv4();
          const gatedToken = uuidv4();
          await createOpenAEVPlatformForOrganization(
            gatedPlatformId,
            TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
            { token: gatedToken, platform_version: version }
          );

          // When
          const result = await NewsFeedApp.consumeProvisionedNewsFeedItems(
            await loadConsumeInput(gatedPlatformId, gatedToken)
          );

          // Then
          expect(
            result.available_news_feed_types.includes(NewsFeedItemType.BlogPost)
          ).toBe(expected);
        }
      );

      it.each`
        description  | version                      | expected
        ${'below'}   | ${'7.260831.0'}              | ${false}
        ${'equal'}   | ${BLOGPOST_REQUIRED_VERSION} | ${true}
        ${'above'}   | ${'7.260902.0'}              | ${true}
        ${'invalid'} | ${'not-a-version'}           | ${false}
        ${'missing'} | ${null}                      | ${false}
      `(
        'should list BLOG_POST only when the platform version is $description ($expected)',
        async ({ version, expected }) => {
          // Given
          RequiredPlatformVersions.NewsFeedBlogpostSupport = {
            [PlatformIdentifier.Opencti]: BLOGPOST_REQUIRED_VERSION,
            [PlatformIdentifier.Openaev]: null,
            [PlatformIdentifier.Xtmone]: null,
          };
          const gatedPlatformId = uuidv4();
          const gatedToken = uuidv4();
          await createOpenCTIPlatformForOrganization(
            gatedPlatformId,
            TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
            { token: gatedToken, platform_version: version }
          );

          // When
          const result = await NewsFeedApp.consumeProvisionedNewsFeedItems(
            await loadConsumeInput(gatedPlatformId, gatedToken)
          );

          // Then
          expect(
            result.available_news_feed_types.includes(NewsFeedItemType.BlogPost)
          ).toBe(expected);
        }
      );
    });

    it('should not return document_id metadata key in consumed response', async () => {
      const document = await TestHelper.document.create({
        name: 'Metadata Filter Dashboard',
      });

      try {
        const item = await NewsFeedDomain.createResourceNewsFeedItem({
          document,
          serviceDefinitionIdentifier:
            ServiceDefinitionIdentifier.OpenctiCustomDashboards,
          type: NewsFeedItemType.ResourceCustomDashboard,
          platformIdentifier: PlatformIdentifier.Opencti,
          tags: [],
        });
        await NewsFeedDomain.provisionNewsFeedItem(item.id, [platformId]);

        const result = await NewsFeedApp.consumeProvisionedNewsFeedItems(
          await loadConsumeInput(platformId, token)
        );

        expect(result.news_feed_items).toHaveLength(1);
        expect(result.news_feed_items[0]?.metadata).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ key: NewsFeedItemMetadataKey.UrlPath }),
          ])
        );
        expect(
          result.news_feed_items[0]?.metadata.find(
            (m) => m.key === NewsFeedItemMetadataKey.UrlPath
          )?.value
        ).toContain(
          'utm_source=opencti&utm_medium=newsfeed&utm_campaign=hub_resources&utm_content=custom_dashboard'
        );
        expect(result.news_feed_items[0]?.metadata).toEqual(
          expect.not.arrayContaining([
            expect.objectContaining({
              key: NewsFeedItemMetadataKey.DocumentId,
            }),
          ])
        );
      } finally {
        await TestHelper.document.delete({ id: document.id });
      }
    });

    it('should not return blog_post_slug metadata key in consumed response', async () => {
      const item = await TestHelper.newsFeed.createItem({
        type: NewsFeedItemType.BlogPost,
        title: 'Blog post',
      });
      await TestHelper.newsFeed.createMetadata({
        news_feed_item_id: item.id,
        key: NewsFeedItemMetadataKey.UrlPath,
        value: `redirect/news-feed/${item.id}`,
      });
      await TestHelper.newsFeed.createMetadata({
        news_feed_item_id: item.id,
        key: NewsFeedItemMetadataKey.BlogPostSlug,
        value: 'threat-report-2026',
      });
      await NewsFeedDomain.provisionNewsFeedItem(item.id, [platformId]);

      const result = await NewsFeedApp.consumeProvisionedNewsFeedItems(
        await loadConsumeInput(platformId, token)
      );

      expect(result.news_feed_items[0]?.metadata.map((m) => m.key)).toEqual([
        NewsFeedItemMetadataKey.UrlPath,
      ]);
    });

    it('should return the blog post display metadata keys in consumed response', async () => {
      const item = await TestHelper.newsFeed.createItem({
        type: NewsFeedItemType.BlogPost,
        title: 'Blog post',
      });
      const displayMetadata = [
        {
          key: NewsFeedItemMetadataKey.Description,
          value: 'How the integration works',
        },
        {
          key: NewsFeedItemMetadataKey.ImageUrl,
          value: 'https://filigran.io/image.png',
        },
        { key: NewsFeedItemMetadataKey.ImageAlt, value: 'Featured image' },
        {
          key: NewsFeedItemMetadataKey.AuthorNames,
          value: '["Romain Guignard"]',
        },
        { key: NewsFeedItemMetadataKey.ReadMinutes, value: '7' },
      ];
      for (const metadata of displayMetadata) {
        await TestHelper.newsFeed.createMetadata({
          news_feed_item_id: item.id,
          ...metadata,
        });
      }
      await TestHelper.newsFeed.createMetadata({
        news_feed_item_id: item.id,
        key: NewsFeedItemMetadataKey.BlogPostSlug,
        value: 'threat-report-2026',
      });
      await NewsFeedDomain.provisionNewsFeedItem(item.id, [platformId]);

      const result = await NewsFeedApp.consumeProvisionedNewsFeedItems(
        await loadConsumeInput(platformId, token)
      );

      expect(result.news_feed_items).toHaveLength(1);
      expect(result.news_feed_items[0]?.metadata).toHaveLength(
        displayMetadata.length
      );
      expect(result.news_feed_items[0]?.metadata).toEqual(
        expect.arrayContaining(
          displayMetadata.map((metadata) => expect.objectContaining(metadata))
        )
      );
    });

    it('should give the GitHub release url_path without utm parameters while the blog post one keeps them', async () => {
      // Given
      const githubReleaseItem =
        await NewsFeedDomain.createGithubReleaseNewsFeedItem({
          platformIdentifier: PlatformIdentifier.Opencti,
          title: GITHUB_RELEASE_TITLE,
          productVersion: GITHUB_RELEASE_VERSION,
        });
      const blogpostItem = await TestHelper.newsFeed.createItem({
        type: NewsFeedItemType.BlogPost,
        title: 'Blog post',
      });
      await TestHelper.newsFeed.createMetadata({
        news_feed_item_id: blogpostItem.id,
        key: NewsFeedItemMetadataKey.UrlPath,
        value: `redirect/news-feed/${blogpostItem.id}`,
      });
      await NewsFeedDomain.provisionNewsFeedItem(githubReleaseItem.id, [
        platformId,
      ]);
      await NewsFeedDomain.provisionNewsFeedItem(blogpostItem.id, [platformId]);

      // When
      const result = await NewsFeedApp.consumeProvisionedNewsFeedItems(
        await loadConsumeInput(platformId, token)
      );

      // Then
      const urlPathByTitle = Object.fromEntries(
        result.news_feed_items.map((item) => [
          item.title,
          item.metadata.find((m) => m.key === NewsFeedItemMetadataKey.UrlPath)
            ?.value,
        ])
      );
      expect(urlPathByTitle).toEqual({
        [GITHUB_RELEASE_TITLE]: `redirect/news-feed/${githubReleaseItem.id}`,
        'Blog post': `redirect/news-feed/${blogpostItem.id}?utm_source=opencti&utm_medium=newsfeed&utm_campaign=blog_posts&utm_content=blog_posts`,
      });
    });

    it('should return the product_version metadata of a GitHub release item', async () => {
      // Given
      const githubReleaseItem =
        await NewsFeedDomain.createGithubReleaseNewsFeedItem({
          platformIdentifier: PlatformIdentifier.Opencti,
          title: GITHUB_RELEASE_TITLE,
          productVersion: GITHUB_RELEASE_VERSION,
        });
      await NewsFeedDomain.provisionNewsFeedItem(githubReleaseItem.id, [
        platformId,
      ]);

      // When
      const result = await NewsFeedApp.consumeProvisionedNewsFeedItems(
        await loadConsumeInput(platformId, token)
      );

      // Then
      expect(result.news_feed_items[0]?.metadata).toEqual(
        expect.arrayContaining([
          {
            key: NewsFeedItemMetadataKey.ProductVersion,
            value: GITHUB_RELEASE_VERSION,
          },
        ])
      );
    });

    it('should use the consuming platform as utm_source of the url_path', async () => {
      const document = await TestHelper.document.create({
        name: 'Cross Platform Dashboard',
      });

      try {
        const item = await NewsFeedDomain.createResourceNewsFeedItem({
          document,
          serviceDefinitionIdentifier:
            ServiceDefinitionIdentifier.OpenctiCustomDashboards,
          type: NewsFeedItemType.ResourceCustomDashboard,
          platformIdentifier: PlatformIdentifier.Openaev,
          tags: [],
        });
        await NewsFeedDomain.provisionNewsFeedItem(item.id, [platformId]);

        const result = await NewsFeedApp.consumeProvisionedNewsFeedItems(
          await loadConsumeInput(platformId, token)
        );

        const urlPath = result.news_feed_items[0]?.metadata.find(
          (m) => m.key === NewsFeedItemMetadataKey.UrlPath
        )?.value;
        expect(urlPath).toContain('utm_source=opencti');
        expect(urlPath).not.toContain('utm_source=openaev');
      } finally {
        await TestHelper.document.delete({ id: document.id });
      }
    });
  });

  describe('resource news feed item', () => {
    let document: Document;

    beforeEach(async () => {
      document = await TestHelper.document.create({
        name: 'My Custom Dashboard',
      });
    });

    afterEach(async () => {
      await objectUseCaseDomain.deleteObjectUseCaseBy({});
      await TestHelper.useCase.delete({});
      await TestHelper.newsFeed.deleteItem();
      await TestHelper.subscription.delete({
        service_instance_id: SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID,
      });
      await TestHelper.subscription.delete({
        service_instance_id: SERVICES.INSTANCES.OPENCTI_PLAYBOOKS.ID,
      });
      await cleanupCreatedServiceInstances();
      await TestHelper.document.delete({});
    });

    describe('createResourceNewsFeedItem', () => {
      const createCustomDashboardNewsFeedItem = async () => {
        await NewsFeedApp.createResourceNewsFeedItem({
          document,
          serviceDefinitionIdentifier:
            ServiceDefinitionIdentifier.OpenctiCustomDashboards,
        });
      };

      it('should do nothing when the service definition is not configured', async () => {
        await NewsFeedApp.createResourceNewsFeedItem({
          document,
          serviceDefinitionIdentifier:
            ServiceDefinitionIdentifier.OpenctiRegistration,
        });

        const items = await TestHelper.newsFeed.loadItems();
        expect(items).toHaveLength(0);
      });

      it('should create a news feed item with the correct type and platform identifier', async () => {
        const platformId = uuidv4();
        await subscribeToCustomDashboards();
        await createOpenCTIPlatformForOrganization(
          platformId,
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
        );

        await createCustomDashboardNewsFeedItem();

        const items = await TestHelper.newsFeed.loadItems();
        expect(items).toHaveLength(1);
        expect(items[0]).toMatchObject({
          type: NewsFeedItemType.ResourceCustomDashboard,
          platform_identifier: PlatformIdentifier.Opencti,
          title: document.name,
        });
      });

      it('should provision the news feed item to all platforms with a platform_id', async () => {
        const firstPlatformId = uuidv4();
        const secondPlatformId = uuidv4();
        await subscribeToCustomDashboards();
        await createOpenCTIPlatformForOrganization(
          firstPlatformId,
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
        );
        await createOpenCTIPlatformForOrganization(
          secondPlatformId,
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
        );

        await createCustomDashboardNewsFeedItem();

        const newsFeedItem = await TestHelper.newsFeed.loadFirstItem();
        const provisioned = await TestHelper.newsFeed.loadProvisioned({
          news_feed_item_id: newsFeedItem!.id,
        });

        expect(provisioned).toHaveLength(2);
        expect(provisioned.map((p) => p.platform_id)).toEqual(
          expect.arrayContaining([firstPlatformId, secondPlatformId])
        );
      });

      it('should provision the news feed item to the OpenAEV platforms only when the document is a scenario', async () => {
        // Given
        const openAEVPlatformId = uuidv4();
        const openAEVServiceInstance = await TestHelper.serviceInstance.create({
          service_definition_id: SERVICES.DEFINITIONS.OPENAEV_REGISTRATION.ID,
        });
        createdServiceInstanceIds.push(openAEVServiceInstance.id);
        await TestHelper.platformConfiguration.create({
          service_instance_id: openAEVServiceInstance.id,
          platform_id: openAEVPlatformId,
          platform_version: '2.4.0',
        });
        await createOpenCTIPlatformForOrganization(
          uuidv4(),
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
        );

        // When
        await NewsFeedApp.createResourceNewsFeedItem({
          document,
          serviceDefinitionIdentifier:
            ServiceDefinitionIdentifier.OpenaevScenarios,
        });

        // Then
        const newsFeedItem = await TestHelper.newsFeed.loadFirstItem();
        expect(newsFeedItem).toMatchObject({
          type: NewsFeedItemType.ResourceScenario,
          platform_identifier: PlatformIdentifier.Openaev,
          title: document.name,
        });
        const provisioned = await TestHelper.newsFeed.loadProvisioned({
          news_feed_item_id: newsFeedItem!.id,
        });
        expect(provisioned.map((p) => p.platform_id)).toEqual([
          openAEVPlatformId,
        ]);
      });

      it('should create the news feed item but no provisioned records when no platforms are registered', async () => {
        await createCustomDashboardNewsFeedItem();

        const newsFeedItem = await TestHelper.newsFeed.loadFirstItem();
        expect(newsFeedItem).toBeDefined();

        const provisioned = await TestHelper.newsFeed.loadProvisioned({});
        expect(provisioned).toHaveLength(0);
      });

      it('should populate tags from use cases linked to the document', async () => {
        const platformId = uuidv4();
        // Given
        await subscribeToCustomDashboards();
        await createOpenCTIPlatformForOrganization(
          platformId,
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
        );

        const useCaseA = await useCaseDomain.insertUseCase({
          name: 'Use Case Alpha',
          color: '#FF0000',
        });
        const useCaseB = await useCaseDomain.insertUseCase({
          name: 'Use Case Beta',
          color: '#00FF00',
        });

        await objectUseCaseDomain.insertObjectUseCase({
          object_id: document.id as unknown as ObjectUseCaseObjectId,
          use_case_id: useCaseA.id,
        });
        await objectUseCaseDomain.insertObjectUseCase({
          object_id: document.id as unknown as ObjectUseCaseObjectId,
          use_case_id: useCaseB.id,
        });

        // When
        await createCustomDashboardNewsFeedItem();

        // Then
        const newsFeedItem = await TestHelper.newsFeed.loadFirstItem();
        expect(newsFeedItem).toMatchObject({
          tags: expect.arrayContaining(['Use Case Alpha', 'Use Case Beta']),
        });
      });

      it('should create a news feed item for a non-connector integration document', async () => {
        await createOpenCTIPlatformForOrganization(
          uuidv4(),
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
        );

        const integrationDocument = {
          ...document,
          integration_type: IntegrationType.CsvFeed,
        } as Document & { integration_type: IntegrationType };

        await NewsFeedApp.createResourceNewsFeedItem({
          document: integrationDocument,
          serviceDefinitionIdentifier:
            ServiceDefinitionIdentifier.OpenctiIntegrations,
        });

        const items = await TestHelper.newsFeed.loadItems();
        expect(items).toHaveLength(1);
        expect(items[0]).toMatchObject({
          type: NewsFeedItemType.ResourceIntegration,
        });
      });

      it('should not create a news feed item for a connector document', async () => {
        const connectorDocument = {
          ...document,
          integration_type: IntegrationType.Connector,
        } as Document & { integration_type: IntegrationType };

        await NewsFeedApp.createResourceNewsFeedItem({
          document: connectorDocument,
          serviceDefinitionIdentifier:
            ServiceDefinitionIdentifier.OpenctiIntegrations,
        });

        const items = await TestHelper.newsFeed.loadItems();
        expect(items).toHaveLength(0);
      });
    });

    describe('updateResourceNewsFeedItem', () => {
      const updateCustomDashboardNewsFeedItem = async () => {
        await NewsFeedApp.updateResourceNewsFeedItem({
          document,
          serviceDefinitionIdentifier:
            ServiceDefinitionIdentifier.OpenctiCustomDashboards,
        });
      };

      it('should do nothing when the service definition is not configured', async () => {
        await NewsFeedApp.createResourceNewsFeedItem({
          document,
          serviceDefinitionIdentifier:
            ServiceDefinitionIdentifier.OpenctiCustomDashboards,
        });

        await NewsFeedApp.updateResourceNewsFeedItem({
          document,
          serviceDefinitionIdentifier:
            ServiceDefinitionIdentifier.OpenctiRegistration,
        });

        const items = await TestHelper.newsFeed.loadItems();
        expect(items).toHaveLength(1);
        expect(items[0]?.title).toBe('My Custom Dashboard');
      });

      it('should do nothing when no existing news feed item is found for the document', async () => {
        await updateCustomDashboardNewsFeedItem();

        const items = await TestHelper.newsFeed.loadItems();
        expect(items).toHaveLength(0);
      });

      it.each`
        updatedName                 | expectedTitle               | description
        ${'Updated Dashboard Name'} | ${'Updated Dashboard Name'} | ${'uses the new document name when provided'}
        ${null}                     | ${'My Custom Dashboard'}    | ${'falls back to the existing title when document name is null'}
      `(
        'should update title: $description',
        async ({
          updatedName,
          expectedTitle,
        }: {
          updatedName: string | null;
          expectedTitle: string;
        }) => {
          // Given
          await NewsFeedApp.createResourceNewsFeedItem({
            document,
            serviceDefinitionIdentifier:
              ServiceDefinitionIdentifier.OpenctiCustomDashboards,
          });
          document = { ...document, name: updatedName };

          // When
          await updateCustomDashboardNewsFeedItem();

          // Then
          const updatedItem = await TestHelper.newsFeed.loadFirstItem();
          expect(updatedItem?.title).toBe(expectedTitle);
        }
      );

      it('should provision the updated news feed item to all actively registered platforms', async () => {
        const firstPlatformId = uuidv4();
        const secondPlatformId = uuidv4();
        // Given
        await subscribeToCustomDashboards();
        await createOpenCTIPlatformForOrganization(
          firstPlatformId,
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
        );
        await createOpenCTIPlatformForOrganization(
          secondPlatformId,
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
        );

        await NewsFeedApp.createResourceNewsFeedItem({
          document,
          serviceDefinitionIdentifier:
            ServiceDefinitionIdentifier.OpenctiCustomDashboards,
        });

        // Consume provisioned items so the table is empty before update
        const existingItem = await TestHelper.newsFeed.loadFirstItem();
        await TestHelper.newsFeed.loadProvisioned({
          news_feed_item_id: existingItem!.id,
        });

        // When
        await updateCustomDashboardNewsFeedItem();

        // Then
        const provisioned = await TestHelper.newsFeed.loadProvisioned({
          news_feed_item_id: existingItem!.id,
        });
        expect(provisioned).toHaveLength(2);
        expect(provisioned.map((p) => p.platform_id)).toEqual(
          expect.arrayContaining([firstPlatformId, secondPlatformId])
        );
      });

      it('should update tags from use cases linked to the document', async () => {
        const platformId = uuidv4();
        // Given
        await subscribeToCustomDashboards();
        await createOpenCTIPlatformForOrganization(
          platformId,
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
        );

        const useCaseA = await useCaseDomain.insertUseCase({
          name: 'Use Case Gamma',
          color: '#FF0000',
        });
        const useCaseB = await useCaseDomain.insertUseCase({
          name: 'Use Case Delta',
          color: '#00FF00',
        });

        await NewsFeedApp.createResourceNewsFeedItem({
          document,
          serviceDefinitionIdentifier:
            ServiceDefinitionIdentifier.OpenctiCustomDashboards,
        });

        await objectUseCaseDomain.insertObjectUseCase({
          object_id: document.id as unknown as ObjectUseCaseObjectId,
          use_case_id: useCaseA.id,
        });
        await objectUseCaseDomain.insertObjectUseCase({
          object_id: document.id as unknown as ObjectUseCaseObjectId,
          use_case_id: useCaseB.id,
        });

        // When
        await updateCustomDashboardNewsFeedItem();

        // Then
        const updatedItem = await TestHelper.newsFeed.loadFirstItem();
        expect(updatedItem).toMatchObject({
          tags: expect.arrayContaining(['Use Case Gamma', 'Use Case Delta']),
        });
      });

      it('should not provision when no platforms are registered', async () => {
        // Given
        await NewsFeedApp.createResourceNewsFeedItem({
          document,
          serviceDefinitionIdentifier:
            ServiceDefinitionIdentifier.OpenctiCustomDashboards,
        });

        // When
        await updateCustomDashboardNewsFeedItem();

        // Then
        const provisioned = await TestHelper.newsFeed.loadProvisioned({});
        expect(provisioned).toHaveLength(0);
      });

      it('should not reprovision or update a soft-deleted item linked to the document', async () => {
        const platformId = uuidv4();
        // Given
        await subscribeToCustomDashboards();
        await createOpenCTIPlatformForOrganization(
          platformId,
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
        );

        const softDeletedItem = await NewsFeedDomain.createResourceNewsFeedItem(
          {
            document,
            serviceDefinitionIdentifier:
              ServiceDefinitionIdentifier.OpenctiCustomDashboards,
            type: NewsFeedItemType.ResourceCustomDashboard,
            platformIdentifier: PlatformIdentifier.Opencti,
            tags: ['before-delete'],
          }
        );
        await NewsFeedDomain.markNewsFeedItemAsDeleted(softDeletedItem.id);
        document = { ...document, name: 'Name after delete' };

        // When
        await updateCustomDashboardNewsFeedItem();

        // Then
        const itemAfterUpdate = await TestHelper.newsFeed.loadFirstItem({
          id: softDeletedItem.id,
        });
        expect(itemAfterUpdate).toMatchObject({
          id: softDeletedItem.id,
          is_deleted: true,
          title: softDeletedItem.title,
          tags: ['before-delete'],
        });

        const provisioned = await TestHelper.newsFeed.loadProvisioned({
          news_feed_item_id: softDeletedItem.id,
        });
        expect(provisioned).toHaveLength(0);
      });

      it('should not update a news feed item for a connector document', async () => {
        const integrationDocument = {
          ...document,
          integration_type: IntegrationType.CsvFeed,
        } as Document & { integration_type: IntegrationType };

        await NewsFeedApp.createResourceNewsFeedItem({
          document: integrationDocument,
          serviceDefinitionIdentifier:
            ServiceDefinitionIdentifier.OpenctiIntegrations,
        });

        const connectorDocument = {
          ...document,
          name: 'Updated name',
          integration_type: IntegrationType.Connector,
        } as Document & { integration_type: IntegrationType };

        await NewsFeedApp.updateResourceNewsFeedItem({
          document: connectorDocument,
          serviceDefinitionIdentifier:
            ServiceDefinitionIdentifier.OpenctiIntegrations,
        });

        const items = await TestHelper.newsFeed.loadItems();
        expect(items[0]?.title).not.toBe('Updated name');
      });
    });

    describe('playbook provisioning compatibility', () => {
      const SUPPORTED_VERSION = '7.260529.0';
      const UNSUPPORTED_VERSION = '7.260512.0';

      const createPlaybookNewsFeedItem = async () => {
        await NewsFeedApp.createResourceNewsFeedItem({
          document,
          serviceDefinitionIdentifier:
            ServiceDefinitionIdentifier.OpenctiPlaybooks,
        });
      };

      const loadProvisionedForCreatedItem = async () => {
        const newsFeedItem = await TestHelper.newsFeed.loadFirstItem();
        expect(newsFeedItem).toBeDefined();
        return TestHelper.newsFeed.loadProvisioned({
          news_feed_item_id: newsFeedItem!.id,
        });
      };

      it('should provision to a platform on a supported version', async () => {
        const platformId = uuidv4();
        await subscribeToPlaybooks();
        await createOpenCTIPlatformForOrganization(
          platformId,
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          { platform_version: SUPPORTED_VERSION }
        );

        await createPlaybookNewsFeedItem();

        const provisioned = await loadProvisionedForCreatedItem();
        expect(provisioned).toHaveLength(1);
        expect(provisioned[0]?.platform_id).toBe(platformId);
      });

      it('should provision to a Community Edition platform on a supported version', async () => {
        const platformId = uuidv4();
        await subscribeToPlaybooks();
        await createOpenCTIPlatformForOrganization(
          platformId,
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          {
            platform_version: SUPPORTED_VERSION,
            platform_contract: PlatformContract.Ce,
          }
        );

        await createPlaybookNewsFeedItem();

        const provisioned = await loadProvisionedForCreatedItem();
        expect(provisioned).toHaveLength(1);
        expect(provisioned[0]?.platform_id).toBe(platformId);
      });

      it.each`
        version         | description
        ${'7.260526.0'} | ${'just below the supported version'}
        ${'6.8.0'}      | ${'an older major.minor version'}
        ${'1.0.0'}      | ${'a far older version'}
      `(
        'should not provision to a platform with $description ($version)',
        async ({ version }: { version: string }) => {
          await subscribeToPlaybooks();
          await createOpenCTIPlatformForOrganization(
            uuidv4(),
            TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
            { platform_version: version }
          );

          await createPlaybookNewsFeedItem();

          const provisioned = await loadProvisionedForCreatedItem();
          expect(provisioned).toHaveLength(0);
        }
      );

      it('should only provision to the supported platforms among several', async () => {
        const supportedPlatformId = uuidv4();
        await subscribeToPlaybooks();
        await createOpenCTIPlatformForOrganization(
          supportedPlatformId,
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          { platform_version: SUPPORTED_VERSION }
        );
        await createOpenCTIPlatformForOrganization(
          uuidv4(),
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          { platform_version: UNSUPPORTED_VERSION }
        );

        await createPlaybookNewsFeedItem();

        const provisioned = await loadProvisionedForCreatedItem();
        expect(provisioned).toHaveLength(1);
        expect(provisioned[0]?.platform_id).toBe(supportedPlatformId);
      });

      it('should provision a deletion to supported platforms but skip unsupported versions', async () => {
        const supportedPlatformId = uuidv4();
        const unsupportedPlatformId = uuidv4();
        await createOpenCTIPlatformForOrganization(
          supportedPlatformId,
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          { platform_version: SUPPORTED_VERSION }
        );
        await createOpenCTIPlatformForOrganization(
          unsupportedPlatformId,
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          { platform_version: UNSUPPORTED_VERSION }
        );

        const item = await NewsFeedDomain.createResourceNewsFeedItem({
          document,
          serviceDefinitionIdentifier:
            ServiceDefinitionIdentifier.OpenctiPlaybooks,
          type: NewsFeedItemType.ResourcePlaybook,
          platformIdentifier: PlatformIdentifier.Opencti,
          tags: [],
        });

        await NewsFeedApp.deleteNewsFeedItem({ newsFeedItemId: item.id });

        const provisioned = await TestHelper.newsFeed.loadProvisioned({
          news_feed_item_id: item.id,
        });
        const provisionedPlatformIds = provisioned.map((p) => p.platform_id);
        expect(provisionedPlatformIds).toContain(supportedPlatformId);
        expect(provisionedPlatformIds).not.toContain(unsupportedPlatformId);
      });
    });

    describe('deleteResourceNewsFeed', () => {
      it.each`
        serviceDefinitionIdentifier                            | type                                        | platformIdentifier
        ${ServiceDefinitionIdentifier.OpenaevScenarios}        | ${NewsFeedItemType.ResourceScenario}        | ${PlatformIdentifier.Openaev}
        ${ServiceDefinitionIdentifier.OpenctiCustomDashboards} | ${NewsFeedItemType.ResourceCustomDashboard} | ${PlatformIdentifier.Opencti}
      `(
        'should mark the $type news feed item as deleted when the document has one',
        async ({
          serviceDefinitionIdentifier,
          type,
          platformIdentifier,
        }: {
          serviceDefinitionIdentifier: ServiceDefinitionIdentifier;
          type: NewsFeedItemType;
          platformIdentifier: PlatformIdentifier;
        }) => {
          // Given
          const item = await NewsFeedDomain.createResourceNewsFeedItem({
            document,
            serviceDefinitionIdentifier,
            type,
            platformIdentifier,
            tags: [],
          });

          // When
          await NewsFeedApp.deleteResourceNewsFeed({
            documentId: document.id,
          });

          // Then
          const deletedItem = await TestHelper.newsFeed.loadFirstItem({
            id: item.id,
          });
          expect(deletedItem?.is_deleted).toBe(true);
        }
      );

      it('should log the failure instead of throwing when the deletion fails', async () => {
        // Given
        const error = new Error('delete-failed');
        vi.spyOn(
          NewsFeedDomain,
          'loadNewsFeedItemByDocumentId'
        ).mockRejectedValue(error);
        const logErrorSpy = vi.spyOn(logApp, 'error').mockImplementation(() => {
          return;
        });

        // When
        await NewsFeedApp.deleteResourceNewsFeed({
          documentId: document.id,
        });

        // Then
        expect(logErrorSpy).toHaveBeenCalledWith(
          'Unable to delete news feed item',
          { error, documentId: document.id }
        );
      });
    });

    describe('upsertResourceNewsFeed', () => {
      it('should do nothing when the service definition is not configured', async () => {
        // Given
        vi.spyOn(NewsFeedHelper, 'getNewsFeedConfiguration').mockReturnValue(
          undefined
        );
        const createResourceNewsFeedItemSpy = vi
          .spyOn(NewsFeedApp, 'createResourceNewsFeedItem')
          .mockResolvedValue();
        const updateResourceNewsFeedItemSpy = vi
          .spyOn(NewsFeedApp, 'updateResourceNewsFeedItem')
          .mockResolvedValue();

        // When
        await NewsFeedApp.upsertResourceNewsFeed({
          documentBeforeUpdate: {
            ...document,
            status: DocumentStatus.InValidation,
          },
          updatedDocument: { ...document, status: DocumentStatus.Published },
          serviceDefinitionIdentifier:
            ServiceDefinitionIdentifier.OpenctiIntegrations,
        });

        // Then
        expect(createResourceNewsFeedItemSpy).not.toHaveBeenCalled();
        expect(updateResourceNewsFeedItemSpy).not.toHaveBeenCalled();
      });

      it('should update the existing news feed item when document stays published', async () => {
        // Given
        vi.spyOn(NewsFeedHelper, 'getNewsFeedConfiguration').mockReturnValue({
          newsFeedType: NewsFeedItemType.ResourceCustomDashboard,
          platformIdentifier: PlatformIdentifier.Opencti,
        });
        const createResourceNewsFeedItemSpy = vi
          .spyOn(NewsFeedApp, 'createResourceNewsFeedItem')
          .mockResolvedValue();
        const updateResourceNewsFeedItemSpy = vi
          .spyOn(NewsFeedApp, 'updateResourceNewsFeedItem')
          .mockResolvedValue();

        const updatedDocument = {
          ...document,
          status: DocumentStatus.Published,
        };

        // When
        await NewsFeedApp.upsertResourceNewsFeed({
          documentBeforeUpdate: {
            ...document,
            status: DocumentStatus.Published,
          },
          updatedDocument,
          serviceDefinitionIdentifier:
            ServiceDefinitionIdentifier.OpenctiCustomDashboards,
        });

        // Then
        expect(updateResourceNewsFeedItemSpy).toHaveBeenCalledOnce();
        expect(updateResourceNewsFeedItemSpy).toHaveBeenCalledWith({
          document: updatedDocument,
          serviceDefinitionIdentifier:
            ServiceDefinitionIdentifier.OpenctiCustomDashboards,
        });
        expect(createResourceNewsFeedItemSpy).not.toHaveBeenCalled();
      });

      it('should do nothing when updated document stays a draft', async () => {
        // Given
        vi.spyOn(NewsFeedHelper, 'getNewsFeedConfiguration').mockReturnValue({
          newsFeedType: NewsFeedItemType.ResourceCustomDashboard,
          platformIdentifier: PlatformIdentifier.Opencti,
        });
        const createResourceNewsFeedItemSpy = vi
          .spyOn(NewsFeedApp, 'createResourceNewsFeedItem')
          .mockResolvedValue();
        const updateResourceNewsFeedItemSpy = vi
          .spyOn(NewsFeedApp, 'updateResourceNewsFeedItem')
          .mockResolvedValue();
        const deleteResourceNewsFeedSpy = vi
          .spyOn(NewsFeedApp, 'deleteResourceNewsFeed')
          .mockResolvedValue();

        // When
        await NewsFeedApp.upsertResourceNewsFeed({
          documentBeforeUpdate: { ...document, status: DocumentStatus.Draft },
          updatedDocument: { ...document, status: DocumentStatus.Draft },
          serviceDefinitionIdentifier:
            ServiceDefinitionIdentifier.OpenctiCustomDashboards,
        });

        // Then
        expect(createResourceNewsFeedItemSpy).not.toHaveBeenCalled();
        expect(updateResourceNewsFeedItemSpy).not.toHaveBeenCalled();
        expect(deleteResourceNewsFeedSpy).not.toHaveBeenCalled();
      });

      it.each([
        [DocumentStatus.Draft, DocumentStatus.InValidation],
        [DocumentStatus.InValidation, DocumentStatus.InValidation],
      ])(
        'should not touch the news feed when the document status goes from %s to %s',
        async (statusBeforeUpdate, statusAfterUpdate) => {
          // Given
          vi.spyOn(NewsFeedHelper, 'getNewsFeedConfiguration').mockReturnValue({
            newsFeedType: NewsFeedItemType.ResourceCustomDashboard,
            platformIdentifier: PlatformIdentifier.Opencti,
          });
          const createResourceNewsFeedItemSpy = vi
            .spyOn(NewsFeedApp, 'createResourceNewsFeedItem')
            .mockResolvedValue();
          const updateResourceNewsFeedItemSpy = vi
            .spyOn(NewsFeedApp, 'updateResourceNewsFeedItem')
            .mockResolvedValue();
          const deleteResourceNewsFeedSpy = vi
            .spyOn(NewsFeedApp, 'deleteResourceNewsFeed')
            .mockResolvedValue();

          // When
          await NewsFeedApp.upsertResourceNewsFeed({
            documentBeforeUpdate: {
              ...document,
              status: statusBeforeUpdate,
            },
            updatedDocument: { ...document, status: statusAfterUpdate },
            serviceDefinitionIdentifier:
              ServiceDefinitionIdentifier.OpenctiCustomDashboards,
          });

          // Then
          expect(createResourceNewsFeedItemSpy).not.toHaveBeenCalled();
          expect(updateResourceNewsFeedItemSpy).not.toHaveBeenCalled();
          expect(deleteResourceNewsFeedSpy).not.toHaveBeenCalled();
        }
      );

      it('should create a news feed item when the document goes from in validation to published', async () => {
        // Given
        vi.spyOn(NewsFeedHelper, 'getNewsFeedConfiguration').mockReturnValue({
          newsFeedType: NewsFeedItemType.ResourceCustomDashboard,
          platformIdentifier: PlatformIdentifier.Opencti,
        });
        const createResourceNewsFeedItemSpy = vi
          .spyOn(NewsFeedApp, 'createResourceNewsFeedItem')
          .mockResolvedValue();
        const updatedDocument = {
          ...document,
          status: DocumentStatus.Published,
        };

        // When
        await NewsFeedApp.upsertResourceNewsFeed({
          documentBeforeUpdate: {
            ...document,
            status: DocumentStatus.InValidation,
          },
          updatedDocument,
          serviceDefinitionIdentifier:
            ServiceDefinitionIdentifier.OpenctiCustomDashboards,
        });

        // Then
        expect(createResourceNewsFeedItemSpy).toHaveBeenCalledOnce();
        expect(createResourceNewsFeedItemSpy).toHaveBeenCalledWith({
          document: updatedDocument,
          serviceDefinitionIdentifier:
            ServiceDefinitionIdentifier.OpenctiCustomDashboards,
        });
      });

      it('should log creation failure message when create branch fails during creation flow', async () => {
        // Given
        const error = new Error('create-failed');
        vi.spyOn(NewsFeedHelper, 'getNewsFeedConfiguration').mockReturnValue({
          newsFeedType: NewsFeedItemType.ResourceCustomDashboard,
          platformIdentifier: PlatformIdentifier.Opencti,
        });
        vi.spyOn(NewsFeedApp, 'createResourceNewsFeedItem').mockRejectedValue(
          error
        );
        const logErrorSpy = vi.spyOn(logApp, 'error').mockImplementation(() => {
          return;
        });

        // When
        await NewsFeedApp.upsertResourceNewsFeed({
          documentBeforeUpdate: {
            ...document,
            status: DocumentStatus.InValidation,
          },
          updatedDocument: { ...document, status: DocumentStatus.Published },
          serviceDefinitionIdentifier:
            ServiceDefinitionIdentifier.OpenctiCustomDashboards,
        });

        // Then
        expect(logErrorSpy).toHaveBeenCalledWith(
          'Unable to create news feed item',
          {
            error,
            documentId: document.id,
            source: 'update',
          }
        );
      });

      it('should log update-branch failure message when update fails during update flow', async () => {
        // Given
        const error = new Error('update-failed');
        vi.spyOn(NewsFeedHelper, 'getNewsFeedConfiguration').mockReturnValue({
          newsFeedType: NewsFeedItemType.ResourceCustomDashboard,
          platformIdentifier: PlatformIdentifier.Opencti,
        });
        vi.spyOn(NewsFeedApp, 'updateResourceNewsFeedItem').mockRejectedValue(
          error
        );
        const logErrorSpy = vi.spyOn(logApp, 'error').mockImplementation(() => {
          return;
        });

        // When
        await NewsFeedApp.upsertResourceNewsFeed({
          documentBeforeUpdate: {
            ...document,
            status: DocumentStatus.Published,
          },
          updatedDocument: { ...document, status: DocumentStatus.Published },
          serviceDefinitionIdentifier:
            ServiceDefinitionIdentifier.OpenctiCustomDashboards,
        });

        // Then
        expect(logErrorSpy).toHaveBeenCalledWith(
          'Unable to update news feed item',
          {
            error,
            documentId: document.id,
            source: 'update',
          }
        );
      });
    });
  });

  describe('cleanExpiredNewsFeedItems', () => {
    const monthsAgo = (months: number): Date => {
      const date = new Date();
      date.setMonth(date.getMonth() - months);
      return date;
    };

    afterEach(async () => {
      await TestHelper.newsFeed.deleteItem();
      mockConfigGet.mockReset();
    });

    it('should delete items older than configured interval and keep recent ones', async () => {
      // Given
      const oldItem = await TestHelper.newsFeed.createItem({
        type: NewsFeedItemType.ResourceCustomDashboard,
        platform_identifier: PlatformIdentifier.Opencti,
        title: 'old item',
        creation_date: monthsAgo(7),
        tags: [],
      });
      const recentItem = await TestHelper.newsFeed.createItem({
        type: NewsFeedItemType.ResourceCustomDashboard,
        platform_identifier: PlatformIdentifier.Opencti,
        title: 'recent item',
        creation_date: monthsAgo(1),
        tags: [],
      });

      // When
      await NewsFeedApp.cleanExpiredNewsFeedItems();

      // Then
      const remaining = await TestHelper.newsFeed.loadItems();
      const remainingIds = remaining.map((i) => i.id);
      expect(remainingIds).not.toContain(oldItem.id);
      expect(remainingIds).toContain(recentItem.id);
    });

    it('should keep the active blogposts, whatever their publication date', async () => {
      // Given
      const activeBlogpost = await TestHelper.newsFeed.createItem({
        type: NewsFeedItemType.BlogPost,
        platform_identifier: PlatformIdentifier.Opencti,
        title: 'old active blogpost',
        creation_date: monthsAgo(7),
        tags: [],
      });
      const droppedBlogpost = await TestHelper.newsFeed.createItem({
        type: NewsFeedItemType.BlogPost,
        platform_identifier: PlatformIdentifier.Opencti,
        title: 'old dropped blogpost',
        creation_date: monthsAgo(7),
        is_deleted: true,
        tags: [],
      });

      // When
      await NewsFeedApp.cleanExpiredNewsFeedItems();

      // Then
      const remainingIds = (await TestHelper.newsFeed.loadItems()).map(
        (item) => item.id
      );
      expect(remainingIds).toContain(activeBlogpost.id);
      expect(remainingIds).not.toContain(droppedBlogpost.id);
    });

    it('should not throw when no items exist', async () => {
      await expect(
        NewsFeedApp.cleanExpiredNewsFeedItems()
      ).resolves.not.toThrow();
    });

    it('should throw when cleanup_interval_value is not a positive number', async () => {
      mockConfigGet.mockImplementation((key: string) => {
        if (key === 'news_feed.cleanup_interval_value') return 'not-a-number';
        if (key === 'news_feed.cleanup_interval_unit') return 'days';
        return undefined;
      });

      await expect(NewsFeedApp.cleanExpiredNewsFeedItems()).rejects.toThrow(
        /Invalid config "news_feed.cleanup_interval_value"/
      );
    });

    it('should throw when cleanup_interval_unit is not a supported unit', async () => {
      mockConfigGet.mockImplementation((key: string) => {
        if (key === 'news_feed.cleanup_interval_value') return 30;
        if (key === 'news_feed.cleanup_interval_unit') return 'weeks';
        return undefined;
      });

      await expect(NewsFeedApp.cleanExpiredNewsFeedItems()).rejects.toThrow(
        /Invalid config "news_feed.cleanup_interval_unit"/
      );
    });
  });

  describe('createProductReleaseNewsFeedItems', () => {
    const REQUIRED_VERSION = '7.270101.0';
    const PUBLISHED_AT = new Date('2026-12-21T09:00:00.000Z');
    let closeGates: (() => void) | undefined;

    const createPlatform = async (
      create: typeof createOpenCTIPlatformForOrganization,
      configOverrides: Partial<PlatformConfigurationModel>
    ): Promise<string> => {
      const platformId = uuidv4();
      await create(
        platformId,
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        configOverrides
      );
      return platformId;
    };

    const publish = () =>
      NewsFeedApp.createProductReleaseNewsFeedItems({
        productReleaseId: uuidv4() as ProductReleaseId,
        title: 'December release',
        publishedAt: PUBLISHED_AT,
        productVersions: [],
      });

    const loadProvisionedPlatformIds = async (
      platformIdentifier: PlatformIdentifier
    ): Promise<string[]> => {
      const item = await TestHelper.newsFeed.loadFirstItem({
        type: NewsFeedItemType.ProductRelease,
        platform_identifier: platformIdentifier,
      });
      expect(item).toMatchObject({ title: 'December release' });
      return (
        await TestHelper.newsFeed.loadProvisioned({
          news_feed_item_id: item!.id,
        })
      ).map(({ platform_id }) => platform_id);
    };

    beforeEach(() => {
      requestContext.set(requestContextSimpleUserSecondOrga);
    });

    afterEach(async () => {
      closeGates?.();
      await TestHelper.newsFeed.deleteItem();
      await cleanupCreatedServiceInstances();
    });

    it('should provision nobody when the version gates are closed', async () => {
      // Given
      await createPlatform(createOpenCTIPlatformForOrganization, {
        platform_version: '99.0.0',
      });
      await createPlatform(createOpenAEVPlatformForOrganization, {
        platform_version: '99.0.0',
      });

      // When
      await publish();

      // Then
      expect(
        await loadProvisionedPlatformIds(PlatformIdentifier.Opencti)
      ).toEqual([]);
      expect(
        await loadProvisionedPlatformIds(PlatformIdentifier.Openaev)
      ).toEqual([]);
    });

    it('should provision only the active standard platforms of the product that support the item', async () => {
      // Given
      closeGates =
        TestHelper.newsFeed.openProductReleaseGates(REQUIRED_VERSION);
      const openCtiPlatformId = await createPlatform(
        createOpenCTIPlatformForOrganization,
        { platform_version: REQUIRED_VERSION }
      );
      const openAevPlatformId = await createPlatform(
        createOpenAEVPlatformForOrganization,
        { platform_version: '7.270102.0' }
      );
      await createPlatform(createOpenCTIPlatformForOrganization, {
        platform_version: '7.261231.0',
      });
      await createPlatform(createOpenCTIPlatformForOrganization, {
        platform_version: '7.270101.0-lts.1',
      });
      await createPlatform(createOpenCTIPlatformForOrganization, {
        platform_version: REQUIRED_VERSION,
        status: PlatformConfigurationStatus.Inactive,
      });

      // When
      await publish();

      // Then
      expect(
        await loadProvisionedPlatformIds(PlatformIdentifier.Opencti)
      ).toEqual([openCtiPlatformId]);
      expect(
        await loadProvisionedPlatformIds(PlatformIdentifier.Openaev)
      ).toEqual([openAevPlatformId]);
    });

    it('should tell only the supporting standard platforms when an admin deletes a product release item', async () => {
      // Given
      closeGates =
        TestHelper.newsFeed.openProductReleaseGates(REQUIRED_VERSION);
      const platformId = await createPlatform(
        createOpenCTIPlatformForOrganization,
        { platform_version: REQUIRED_VERSION }
      );
      await createPlatform(createOpenCTIPlatformForOrganization, {
        platform_version: '7.270101.0-lts.1',
      });
      await publish();
      await TestHelper.newsFeed.deleteProvisioned();
      const item = await TestHelper.newsFeed.loadFirstItem({
        type: NewsFeedItemType.ProductRelease,
        platform_identifier: PlatformIdentifier.Opencti,
      });

      // When
      await NewsFeedApp.deleteNewsFeedItem({ newsFeedItemId: item!.id });

      // Then
      expect(
        await TestHelper.newsFeed.loadFirstItem({ id: item!.id })
      ).toMatchObject({ id: item!.id, is_deleted: true });
      expect(
        await TestHelper.newsFeed.loadProvisioned({
          news_feed_item_id: item!.id,
        })
      ).toMatchObject([{ platform_id: platformId }]);
    });
  });

  describe('deleteNewsFeedItem', () => {
    beforeEach(() => {
      requestContext.set(requestContextSimpleUserSecondOrga);
    });

    afterEach(async () => {
      await TestHelper.newsFeed.deleteItem();
      await cleanupCreatedServiceInstances();
    });

    it('should throw when the news feed item does not exist', async () => {
      await expect(
        NewsFeedApp.deleteNewsFeedItem({ newsFeedItemId: uuidv4() })
      ).rejects.toThrow(ErrorCode.NewsFeedItemNotFound);
    });

    it.each`
      description                 | isDeleted
      ${'a live blog post'}       | ${false}
      ${'an already deleted one'} | ${true}
    `(
      'should refuse to delete $description and leave it untouched',
      async ({ isDeleted }: { isDeleted: boolean }) => {
        // Given
        const platformId = uuidv4();
        await createOpenCTIPlatformForOrganization(
          platformId,
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
        );
        const item = await TestHelper.newsFeed.createItem({
          type: NewsFeedItemType.BlogPost,
          platform_identifier: PlatformIdentifier.Opencti,
          title: 'Blog post to keep',
          is_deleted: isDeleted,
        });

        // When
        const call = NewsFeedApp.deleteNewsFeedItem({
          newsFeedItemId: item.id,
        });

        // Then
        await expect(call).rejects.toThrow(
          ErrorCode.CantDeleteBlogpostNewsFeedItem
        );
        expect(
          await TestHelper.newsFeed.loadFirstItem({ id: item.id })
        ).toMatchObject({ id: item.id, is_deleted: isDeleted });
        expect(
          await TestHelper.newsFeed.loadProvisioned({
            news_feed_item_id: item.id,
          })
        ).toHaveLength(0);
      }
    );

    it('should mark the news feed item as deleted', async () => {
      // Given
      const item = await TestHelper.newsFeed.createItem({
        type: NewsFeedItemType.ResourceCustomDashboard,
        platform_identifier: PlatformIdentifier.Opencti,
        title: 'Dashboard to delete',
        creation_date: new Date(),
        tags: [],
      });

      // When
      await NewsFeedApp.deleteNewsFeedItem({ newsFeedItemId: item.id });

      // Then
      const updated = await TestHelper.newsFeed.loadFirstItem({ id: item.id });
      expect(updated?.is_deleted).toBe(true);
    });

    it('should provision the deleted item to all registered OpenCTI platforms', async () => {
      const firstPlatformId = uuidv4();
      const secondPlatformId = uuidv4();
      // Given
      await createOpenCTIPlatformForOrganization(
        firstPlatformId,
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
      );
      await createOpenCTIPlatformForOrganization(
        secondPlatformId,
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
      );
      const item = await TestHelper.newsFeed.createItem({
        type: NewsFeedItemType.ResourceCustomDashboard,
        platform_identifier: PlatformIdentifier.Opencti,
        title: 'Dashboard to delete',
        creation_date: new Date(),
        tags: [],
      });

      // When
      await NewsFeedApp.deleteNewsFeedItem({ newsFeedItemId: item.id });

      // Then
      const provisioned = await TestHelper.newsFeed.loadProvisioned({
        news_feed_item_id: item.id,
      });
      expect(provisioned).toHaveLength(2);
      expect(provisioned.map((p) => p.platform_id)).toEqual(
        expect.arrayContaining([firstPlatformId, secondPlatformId])
      );
    });

    it('should not provision when no registered platforms exist', async () => {
      // Given
      const item = await TestHelper.newsFeed.createItem({
        type: NewsFeedItemType.ResourceCustomDashboard,
        platform_identifier: PlatformIdentifier.Opencti,
        title: 'Dashboard with no platforms',
        creation_date: new Date(),
        tags: [],
      });

      // When
      await NewsFeedApp.deleteNewsFeedItem({ newsFeedItemId: item.id });

      // Then
      const provisioned = await TestHelper.newsFeed.loadProvisioned({
        news_feed_item_id: item.id,
      });
      expect(provisioned).toHaveLength(0);
    });

    it('should provision the deleted item to a platform belonging to a different organization than the context one', async () => {
      const otherOrganizationPlatformId = uuidv4();
      // Given — context is SECOND_ORGANIZATION, but the platform is registered under FILIGRAN
      await createOpenCTIPlatformForOrganization(
        otherOrganizationPlatformId,
        TEST_ORGANIZATIONS.FILIGRAN.ID
      );
      const item = await TestHelper.newsFeed.createItem({
        type: NewsFeedItemType.ResourceCustomDashboard,
        platform_identifier: PlatformIdentifier.Opencti,
        title: 'Dashboard for other org',
        creation_date: new Date(),
        tags: [],
      });

      // When
      await NewsFeedApp.deleteNewsFeedItem({ newsFeedItemId: item.id });

      // Then — the item is provisioned cross-org because deleteNewsFeedItem targets all registered platforms
      const provisioned = await TestHelper.newsFeed.loadProvisioned({
        news_feed_item_id: item.id,
      });
      expect(provisioned).toHaveLength(1);
      expect(provisioned[0]?.platform_id).toBe(otherOrganizationPlatformId);
    });
  });
  describe('resolveExternalRedirect', () => {
    const BLOG_POST_SLUG = 'threat-report-2026';
    const BLOG_POST_URL = `${config.get<string>('blog_api.base_url')}/blog/${BLOG_POST_SLUG}`;
    const PLATFORM_ID = '9b0c7a3e-1111-4a9e-8d6f-0d4f5a7c9e10';
    const UNMAPPED_PRODUCT_VERSION = '1.0.0';

    const createBlogPostItem = async ({
      slug,
      isDeleted = false,
      type = NewsFeedItemType.BlogPost,
      platformIdentifier = PlatformIdentifier.Opencti,
    }: {
      slug?: string;
      isDeleted?: boolean;
      type?: NewsFeedItemType;
      platformIdentifier?: PlatformIdentifier;
    } = {}) => {
      const item = await TestHelper.newsFeed.createItem({
        type,
        title: 'Blog post',
        is_deleted: isDeleted,
        platform_identifier: platformIdentifier,
      });
      if (slug !== undefined) {
        await TestHelper.newsFeed.createMetadata({
          news_feed_item_id: item.id,
          key: NewsFeedItemMetadataKey.BlogPostSlug,
          value: slug,
        });
      }
      return item;
    };

    afterEach(async () => {
      await TestHelper.newsFeed.deleteItem();
    });

    it.each([PlatformIdentifier.Opencti, PlatformIdentifier.Openaev])(
      'should resolve the blog destination of a blog post item of %s, with the product of the item',
      async (platformIdentifier) => {
        // Given
        const item = await createBlogPostItem({
          slug: BLOG_POST_SLUG,
          platformIdentifier,
        });

        // When
        const result = await NewsFeedApp.resolveExternalRedirect({
          newsFeedItemId: item.id,
          query: {},
        });

        // Then
        expect(result).toEqual({
          newsFeedItemId: item.id,
          newsFeedItemType: NewsFeedItemType.BlogPost,
          platformIdentifier,
          host: new URL(config.get<string>('blog_api.base_url')).hostname,
          url: BLOG_POST_URL,
        });
      }
    );

    it('should resolve the GitHub release tag of a GitHub release item without forwarding the utm parameters', async () => {
      // Given
      const item = await NewsFeedDomain.createGithubReleaseNewsFeedItem({
        platformIdentifier: PlatformIdentifier.Opencti,
        title: GITHUB_RELEASE_TITLE,
        productVersion: GITHUB_RELEASE_VERSION,
      });

      // When
      const result = await NewsFeedApp.resolveExternalRedirect({
        newsFeedItemId: item.id,
        query: { utm_source: 'opencti', utm_medium: 'newsfeed' },
      });

      // Then
      expect(result).toEqual({
        newsFeedItemId: item.id,
        newsFeedItemType: NewsFeedItemType.GithubRelease,
        platformIdentifier: PlatformIdentifier.Opencti,
        host: 'github.com',
        url: `https://github.com/OpenCTI-Platform/opencti/releases/tag/${GITHUB_RELEASE_VERSION}`,
      });
    });

    it('should resolve the OpenAEV GitHub release tag of an OpenAEV release item, with the product of the item for telemetry', async () => {
      // Given
      const item = await NewsFeedDomain.createGithubReleaseNewsFeedItem({
        platformIdentifier: PlatformIdentifier.Openaev,
        title: `OpenAEV ${OPENAEV_VERSION}`,
        productVersion: OPENAEV_VERSION,
      });

      // When
      const result = await NewsFeedApp.resolveExternalRedirect({
        newsFeedItemId: item.id,
        query: { utm_source: 'openaev', utm_medium: 'newsfeed' },
      });

      // Then
      expect(result).toEqual({
        newsFeedItemId: item.id,
        newsFeedItemType: NewsFeedItemType.GithubRelease,
        platformIdentifier: PlatformIdentifier.Openaev,
        host: 'github.com',
        url: `https://github.com/OpenAEV-Platform/openaev/releases/tag/${OPENAEV_VERSION}`,
      });
    });

    it('should not resolve a GitHub release item of a platform identifier without GitHub repository', async () => {
      // Given
      const item = await TestHelper.newsFeed.createItem({
        type: NewsFeedItemType.GithubRelease,
        platform_identifier: PlatformIdentifier.Xtmone,
        title: `XTM One ${UNMAPPED_PRODUCT_VERSION}`,
        key: UNMAPPED_PRODUCT_VERSION,
      });
      await TestHelper.newsFeed.createMetadata({
        news_feed_item_id: item.id,
        key: NewsFeedItemMetadataKey.ProductVersion,
        value: UNMAPPED_PRODUCT_VERSION,
      });

      // When
      const result = await NewsFeedApp.resolveExternalRedirect({
        newsFeedItemId: item.id,
        query: {},
      });

      // Then
      expect(result).toBeUndefined();
    });

    it('should forward the utm parameters only, never platform_id nor any other parameter', async () => {
      // Given
      const item = await createBlogPostItem({ slug: BLOG_POST_SLUG });

      // When
      const result = await NewsFeedApp.resolveExternalRedirect({
        newsFeedItemId: item.id,
        query: {
          utm_source: 'opencti',
          utm_medium: 'newsfeed',
          utm_campaign: 'blog_posts',
          utm_content: 'blog_posts',
          platform_id: PLATFORM_ID,
          next: 'https://evil.example',
        },
      });

      // Then
      expect(result?.url).toBe(
        `${BLOG_POST_URL}?utm_source=opencti&utm_medium=newsfeed&utm_campaign=blog_posts&utm_content=blog_posts`
      );
    });

    it.each([
      ['a malformed id', 'not-a-uuid'],
      ['an id with a path', '../../etc/passwd'],
      ['an unknown item', '3f8d0c1e-2b7a-4d65-8e19-5a4c6b7d8e90'],
    ])('should not resolve %s', async (_description, newsFeedItemId) => {
      // When
      const result = await NewsFeedApp.resolveExternalRedirect({
        newsFeedItemId,
        query: {},
      });

      // Then
      expect(result).toBeUndefined();
    });

    // The unsafe slugs are exhaustively covered by the redirect helper tests
    it.each([
      [
        'a deleted item',
        () => createBlogPostItem({ slug: BLOG_POST_SLUG, isDeleted: true }),
      ],
      [
        'an item whose type has no destination builder',
        () =>
          createBlogPostItem({
            slug: BLOG_POST_SLUG,
            type: NewsFeedItemType.ResourcePlaybook,
          }),
      ],
      [
        'an item without the blog_post_slug metadata',
        () => createBlogPostItem(),
      ],
      [
        'an item with an unsafe blog_post_slug',
        () => createBlogPostItem({ slug: 'a/b' }),
      ],
    ])('should not resolve %s', async (_description, createItem) => {
      // Given
      const item = await createItem();

      // When
      const result = await NewsFeedApp.resolveExternalRedirect({
        newsFeedItemId: item.id,
        query: {},
      });

      // Then
      expect(result).toBeUndefined();
    });
  });

  describe('createGithubReleaseNewsFeedItem', () => {
    const GITHUB_RELEASE_REQUIRED_VERSION = '7.261201.0';
    const GITHUB_RELEASE_LTS_REQUIRED_VERSION = '7.260309.0-lts.8';
    const LTS_RELEASE_VERSION = '7.260309.0-lts.9';
    const NON_LTS_RELEASE_VERSION = '7.261202.0';
    const NOW = new Date('2026-11-18T10:00:00.000Z');

    // Saved once and restored in afterEach, so that a failing test cannot leak the override
    const originalGithubReleaseSupport =
      RequiredPlatformVersions.NewsFeedGithubReleaseSupport;
    const originalGithubReleaseLtsSupport =
      RequiredPlatformVersions.NewsFeedGithubReleaseLtsSupport;
    const setRequiredGithubReleaseVersions = ({
      nonLts,
      lts,
      openaev = null,
      openaevLts = null,
    }: {
      nonLts: string | null;
      lts: string | null;
      openaev?: string | null;
      openaevLts?: string | null;
    }) => {
      RequiredPlatformVersions.NewsFeedGithubReleaseSupport = {
        [PlatformIdentifier.Opencti]: nonLts,
        [PlatformIdentifier.Openaev]: openaev,
        [PlatformIdentifier.Xtmone]: null,
      };
      RequiredPlatformVersions.NewsFeedGithubReleaseLtsSupport = {
        [PlatformIdentifier.Opencti]: lts,
        [PlatformIdentifier.Openaev]: openaevLts,
        [PlatformIdentifier.Xtmone]: null,
      };
    };

    const createPlatformWithVersion = async (
      platformVersion: string | null
    ): Promise<string> => {
      const platformId = uuidv4();
      await createOpenCTIPlatformForOrganization(
        platformId,
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        { platform_version: platformVersion }
      );
      return platformId;
    };

    const createOpenAEVPlatformWithVersion = async (
      platformVersion: string | null
    ): Promise<string> => {
      const platformId = uuidv4();
      await createOpenAEVPlatformForOrganization(
        platformId,
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        { platform_version: platformVersion }
      );
      return platformId;
    };

    const loadGithubReleaseItems = () =>
      TestHelper.newsFeed.loadItems({ type: NewsFeedItemType.GithubRelease });

    const loadProvisionedPlatformIds = async (
      newsFeedItemId: NewsFeedItemId
    ): Promise<string[]> =>
      (
        await TestHelper.newsFeed.loadProvisioned({
          news_feed_item_id: newsFeedItemId,
        })
      ).map(({ platform_id }) => platform_id);

    beforeEach(() => {
      setRequiredGithubReleaseVersions({
        nonLts: GITHUB_RELEASE_REQUIRED_VERSION,
        lts: GITHUB_RELEASE_LTS_REQUIRED_VERSION,
      });
    });

    afterEach(async () => {
      vi.useRealTimers();
      RequiredPlatformVersions.NewsFeedGithubReleaseSupport =
        originalGithubReleaseSupport;
      RequiredPlatformVersions.NewsFeedGithubReleaseLtsSupport =
        originalGithubReleaseLtsSupport;
      await TestHelper.newsFeed.deleteItem();
      await cleanupCreatedServiceInstances();
    });

    it('should create the OpenCTI release item with its version and redirect url_path when the version has no item yet', async () => {
      // Given
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(NOW);

      // When
      await NewsFeedApp.createGithubReleaseNewsFeedItem({
        product: PlatformIdentifier.Opencti,
        version: NON_LTS_RELEASE_VERSION,
      });

      // Then
      const [item] = await loadGithubReleaseItems();
      expect(item).toMatchObject({
        type: NewsFeedItemType.GithubRelease,
        platform_identifier: PlatformIdentifier.Opencti,
        key: NON_LTS_RELEASE_VERSION,
        title: `OpenCTI ${NON_LTS_RELEASE_VERSION}`,
        tags: [],
        creation_date: NOW,
        is_deleted: false,
      });
      const metadata = await TestHelper.newsFeed.loadMetadata({
        news_feed_item_id: item?.id,
      });
      expect(
        Object.fromEntries(metadata.map(({ key, value }) => [key, value]))
      ).toEqual({
        [NewsFeedItemMetadataKey.UrlPath]: `redirect/news-feed/${item?.id}`,
        [NewsFeedItemMetadataKey.ProductVersion]: NON_LTS_RELEASE_VERSION,
      });
    });

    it('should use the release date, not the call time, as the creation date of the item', async () => {
      // Given
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(NOW);
      const releasedAt = new Date('2026-11-17T09:30:41.123Z');

      // When
      await NewsFeedApp.createGithubReleaseNewsFeedItem({
        product: PlatformIdentifier.Opencti,
        version: NON_LTS_RELEASE_VERSION,
        releasedAt,
      });

      // Then
      const [item] = await loadGithubReleaseItems();
      expect(item).toMatchObject({
        key: NON_LTS_RELEASE_VERSION,
        creation_date: releasedAt,
      });
    });

    it('should store the release date given with an offset as the matching instant', async () => {
      // When
      await NewsFeedApp.createGithubReleaseNewsFeedItem({
        product: PlatformIdentifier.Opencti,
        version: NON_LTS_RELEASE_VERSION,
        releasedAt: new Date('2026-11-17T11:30:00+02:00'),
      });

      // Then
      const [item] = await loadGithubReleaseItems();
      expect(item?.creation_date.toISOString()).toBe(
        '2026-11-17T09:30:00.000Z'
      );
    });

    it('should not update the creation date of an existing item when the version is sent again with a release date', async () => {
      // Given
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(NOW);
      await NewsFeedApp.createGithubReleaseNewsFeedItem({
        product: PlatformIdentifier.Opencti,
        version: NON_LTS_RELEASE_VERSION,
      });

      // When
      await NewsFeedApp.createGithubReleaseNewsFeedItem({
        product: PlatformIdentifier.Opencti,
        version: NON_LTS_RELEASE_VERSION,
        releasedAt: new Date('2026-11-17T09:30:00.000Z'),
      });

      // Then
      const items = await loadGithubReleaseItems();
      expect(items).toHaveLength(1);
      expect(items[0]).toMatchObject({ creation_date: NOW });
    });

    it('should neither duplicate the item nor provision it again when the version is sent twice', async () => {
      // Given
      await createPlatformWithVersion(GITHUB_RELEASE_REQUIRED_VERSION);
      await NewsFeedApp.createGithubReleaseNewsFeedItem({
        product: PlatformIdentifier.Opencti,
        version: NON_LTS_RELEASE_VERSION,
      });
      const [firstItem] = await loadGithubReleaseItems();
      // The platform consumed the first provisioning
      await TestHelper.newsFeed.deleteProvisioned({
        news_feed_item_id: firstItem?.id,
      });

      // When
      await NewsFeedApp.createGithubReleaseNewsFeedItem({
        product: PlatformIdentifier.Opencti,
        version: NON_LTS_RELEASE_VERSION,
      });

      // Then
      const items = await loadGithubReleaseItems();
      expect(items.map(({ id }) => id)).toEqual([firstItem?.id]);
      expect(
        await TestHelper.newsFeed.loadProvisioned({
          news_feed_item_id: firstItem?.id,
        })
      ).toEqual([]);
    });

    it('should neither create the item again nor restore it when the item of the version was deleted', async () => {
      // Given
      await NewsFeedApp.createGithubReleaseNewsFeedItem({
        product: PlatformIdentifier.Opencti,
        version: NON_LTS_RELEASE_VERSION,
      });
      const [deletedItem] = await loadGithubReleaseItems();
      await NewsFeedApp.deleteNewsFeedItem({
        newsFeedItemId: deletedItem!.id,
      });

      // When
      await NewsFeedApp.createGithubReleaseNewsFeedItem({
        product: PlatformIdentifier.Opencti,
        version: NON_LTS_RELEASE_VERSION,
      });

      // Then
      const items = await loadGithubReleaseItems();
      expect(items).toHaveLength(1);
      expect(items[0]).toMatchObject({
        id: deletedItem?.id,
        is_deleted: true,
      });
    });

    const consumeAs = async (platformId: string) => {
      const platformConfiguration = await TestHelper.platformConfiguration.load(
        { platform_id: platformId }
      );
      return NewsFeedApp.consumeProvisionedNewsFeedItems(
        await loadConsumeInput(platformId, platformConfiguration!.token)
      );
    };

    it('should give the deletion of a consumed release to its platform after a change of release track', async () => {
      // Given
      const platformId = await createPlatformWithVersion(
        GITHUB_RELEASE_REQUIRED_VERSION
      );
      await NewsFeedApp.createGithubReleaseNewsFeedItem({
        product: PlatformIdentifier.Opencti,
        version: NON_LTS_RELEASE_VERSION,
      });
      const [consumedItem] = (await consumeAs(platformId)).news_feed_items;
      await TestHelper.platformConfiguration.update(
        { platform_id: platformId },
        { platform_version: GITHUB_RELEASE_LTS_REQUIRED_VERSION }
      );

      // When
      await NewsFeedApp.deleteNewsFeedItem({
        newsFeedItemId: consumedItem!.id,
      });

      // Then
      expect((await consumeAs(platformId)).news_feed_items).toEqual([
        expect.objectContaining({ id: consumedItem!.id, is_deleted: true }),
      ]);
    });

    it.each([
      [
        'its deletion was consumed by every platform',
        async (platformId: string, newsFeedItemId: NewsFeedItemId) => {
          await NewsFeedApp.deleteNewsFeedItem({ newsFeedItemId });
          await consumeAs(platformId);
        },
      ],
      [
        'the expired items were cleaned',
        async () => {
          await NewsFeedDomain.deleteNewsFeedItemsOlderThan(
            new Date(Date.now() + 60_000)
          );
        },
      ],
    ])(
      'should keep the item of the version and create nothing when the version is sent again once %s',
      async (_description, cleanUp) => {
        // Given
        const platformId = await createPlatformWithVersion(
          GITHUB_RELEASE_REQUIRED_VERSION
        );
        await NewsFeedApp.createGithubReleaseNewsFeedItem({
          product: PlatformIdentifier.Opencti,
          version: NON_LTS_RELEASE_VERSION,
        });
        const [item] = (await consumeAs(platformId)).news_feed_items;
        await cleanUp(platformId, item!.id);

        // When
        await NewsFeedApp.createGithubReleaseNewsFeedItem({
          product: PlatformIdentifier.Opencti,
          version: NON_LTS_RELEASE_VERSION,
        });

        // Then
        const items = await loadGithubReleaseItems();
        expect(items.map(({ id }) => id)).toEqual([item!.id]);
        expect(await loadProvisionedPlatformIds(item!.id)).toEqual([]);
      }
    );

    it.each([
      ['an LTS', LTS_RELEASE_VERSION, 'lts'],
      ['a non-LTS', NON_LTS_RELEASE_VERSION, 'nonLts'],
    ])(
      'should only provision the platforms of the release track when %s version is released',
      async (_description, releaseVersion, expectedTrack) => {
        // Given
        const platformIdByTrack: Record<string, string> = {
          lts: await createPlatformWithVersion(
            GITHUB_RELEASE_LTS_REQUIRED_VERSION
          ),
          nonLts: await createPlatformWithVersion(
            GITHUB_RELEASE_REQUIRED_VERSION
          ),
        };

        // When
        await NewsFeedApp.createGithubReleaseNewsFeedItem({
          product: PlatformIdentifier.Opencti,
          version: releaseVersion,
        });

        // Then
        const [item] = await loadGithubReleaseItems();
        expect(await loadProvisionedPlatformIds(item!.id)).toEqual([
          platformIdByTrack[expectedTrack],
        ]);
      }
    );

    it.each([
      [
        'an LTS platform below the LTS gate',
        {
          nonLts: GITHUB_RELEASE_REQUIRED_VERSION,
          lts: GITHUB_RELEASE_LTS_REQUIRED_VERSION,
        },
        '7.260309.0-lts.7',
        LTS_RELEASE_VERSION,
        false,
      ],
      [
        'an LTS platform at the LTS gate while the non-LTS gate is null',
        { nonLts: null, lts: GITHUB_RELEASE_LTS_REQUIRED_VERSION },
        GITHUB_RELEASE_LTS_REQUIRED_VERSION,
        LTS_RELEASE_VERSION,
        true,
      ],
    ])(
      'should apply the gate of the release track for %s',
      async (
        _description,
        requiredVersions,
        platformVersion,
        releaseVersion,
        expectedProvisioned
      ) => {
        // Given
        setRequiredGithubReleaseVersions(requiredVersions);
        const platformId = await createPlatformWithVersion(platformVersion);

        // When
        await NewsFeedApp.createGithubReleaseNewsFeedItem({
          product: PlatformIdentifier.Opencti,
          version: releaseVersion,
        });

        // Then
        const [item] = await loadGithubReleaseItems();
        expect(
          (await loadProvisionedPlatformIds(item!.id)).includes(platformId)
        ).toBe(expectedProvisioned);
      }
    );

    it('should provision a non-LTS release only to the platforms at the shipped non-LTS gate when the shipped gates are used', async () => {
      // Given
      RequiredPlatformVersions.NewsFeedGithubReleaseSupport =
        originalGithubReleaseSupport;
      RequiredPlatformVersions.NewsFeedGithubReleaseLtsSupport =
        originalGithubReleaseLtsSupport;
      await createPlatformWithVersion('7.261203.0');
      const platformAtGateId = await createPlatformWithVersion('7.261204.0');
      await createPlatformWithVersion('99.0.0-lts.1');

      // When
      await NewsFeedApp.createGithubReleaseNewsFeedItem({
        product: PlatformIdentifier.Opencti,
        version: NON_LTS_RELEASE_VERSION,
      });

      // Then
      const [item] = await loadGithubReleaseItems();
      expect(await loadProvisionedPlatformIds(item!.id)).toEqual([
        platformAtGateId,
      ]);
    });

    it('should create an LTS release but provision no platform when the shipped LTS gate is null', async () => {
      // Given
      RequiredPlatformVersions.NewsFeedGithubReleaseSupport =
        originalGithubReleaseSupport;
      RequiredPlatformVersions.NewsFeedGithubReleaseLtsSupport =
        originalGithubReleaseLtsSupport;
      await createPlatformWithVersion('7.261204.0');
      await createPlatformWithVersion('99.0.0-lts.1');

      // When
      await NewsFeedApp.createGithubReleaseNewsFeedItem({
        product: PlatformIdentifier.Opencti,
        version: LTS_RELEASE_VERSION,
      });

      // Then
      const [item] = await loadGithubReleaseItems();
      expect(await loadProvisionedPlatformIds(item!.id)).toEqual([]);
    });

    it('should leave no item of the version when the provisioning fails', async () => {
      // Given
      await createPlatformWithVersion(GITHUB_RELEASE_REQUIRED_VERSION);
      vi.spyOn(
        RegistrationDomain,
        'loadAllActiveRegisteredPlatformsByPlatformIdentifier'
      ).mockRejectedValueOnce(new Error('provisioning-failed'));

      // When
      const creation = NewsFeedApp.createGithubReleaseNewsFeedItem({
        product: PlatformIdentifier.Opencti,
        version: NON_LTS_RELEASE_VERSION,
      });

      // Then
      await expect(creation).rejects.toThrow('provisioning-failed');
      expect(await loadGithubReleaseItems()).toEqual([]);
    });

    it('should create and provision the item when the version is sent again after a failed provisioning', async () => {
      // Given
      const platformId = await createPlatformWithVersion(
        GITHUB_RELEASE_REQUIRED_VERSION
      );
      vi.spyOn(
        RegistrationDomain,
        'loadAllActiveRegisteredPlatformsByPlatformIdentifier'
      ).mockRejectedValueOnce(new Error('provisioning-failed'));
      await expect(
        NewsFeedApp.createGithubReleaseNewsFeedItem({
          product: PlatformIdentifier.Opencti,
          version: NON_LTS_RELEASE_VERSION,
        })
      ).rejects.toThrow('provisioning-failed');

      // When
      await NewsFeedApp.createGithubReleaseNewsFeedItem({
        product: PlatformIdentifier.Opencti,
        version: NON_LTS_RELEASE_VERSION,
      });

      // Then
      const items = await loadGithubReleaseItems();
      expect(items).toHaveLength(1);
      expect(await loadProvisionedPlatformIds(items[0]!.id)).toEqual([
        platformId,
      ]);
    });

    it('should create nothing when the product has no GitHub release mapping', async () => {
      // Given
      await createPlatformWithVersion(GITHUB_RELEASE_REQUIRED_VERSION);

      // When
      await NewsFeedApp.createGithubReleaseNewsFeedItem({
        product: PlatformIdentifier.Xtmone,
        version: NON_LTS_RELEASE_VERSION,
      });

      // Then
      expect(await loadGithubReleaseItems()).toEqual([]);
    });

    describe('with an openaev release', () => {
      const OPENAEV_LTS_VERSION = '3.260309.0-lts.9';
      const OPENAEV_LTS_REQUIRED_VERSION = '3.260309.0-lts.8';

      beforeEach(() => {
        setRequiredGithubReleaseVersions({
          nonLts: GITHUB_RELEASE_REQUIRED_VERSION,
          lts: GITHUB_RELEASE_LTS_REQUIRED_VERSION,
          openaev: OPENAEV_VERSION,
        });
      });

      it('should create the OpenAEV release item with its version and redirect url_path, provisioned to OpenAEV platforms only', async () => {
        // Given
        const openaevPlatformId =
          await createOpenAEVPlatformWithVersion(OPENAEV_VERSION);
        await createPlatformWithVersion(GITHUB_RELEASE_REQUIRED_VERSION);

        // When
        await NewsFeedApp.createGithubReleaseNewsFeedItem({
          product: PlatformIdentifier.Openaev,
          version: OPENAEV_VERSION,
        });

        // Then
        const items = await loadGithubReleaseItems();
        expect(items).toHaveLength(1);
        const [item] = items;
        expect(item).toMatchObject({
          type: NewsFeedItemType.GithubRelease,
          platform_identifier: PlatformIdentifier.Openaev,
          key: OPENAEV_VERSION,
          title: `OpenAEV ${OPENAEV_VERSION}`,
          tags: [],
          is_deleted: false,
        });
        const metadata = await TestHelper.newsFeed.loadMetadata({
          news_feed_item_id: item?.id,
        });
        expect(
          Object.fromEntries(metadata.map(({ key, value }) => [key, value]))
        ).toEqual({
          [NewsFeedItemMetadataKey.UrlPath]: `redirect/news-feed/${item?.id}`,
          [NewsFeedItemMetadataKey.ProductVersion]: OPENAEV_VERSION,
        });
        expect(await loadProvisionedPlatformIds(item!.id)).toEqual([
          openaevPlatformId,
        ]);
      });

      it('should not provision an OpenAEV platform with an OpenCTI release', async () => {
        // Given
        await createOpenAEVPlatformWithVersion(OPENAEV_VERSION);
        const openctiPlatformId = await createPlatformWithVersion(
          GITHUB_RELEASE_REQUIRED_VERSION
        );

        // When
        await NewsFeedApp.createGithubReleaseNewsFeedItem({
          product: PlatformIdentifier.Opencti,
          version: NON_LTS_RELEASE_VERSION,
        });

        // Then
        const [item] = await loadGithubReleaseItems();
        expect(await loadProvisionedPlatformIds(item!.id)).toEqual([
          openctiPlatformId,
        ]);
      });

      it('should create one item per product when the same version is released for OpenCTI and OpenAEV', async () => {
        // Given
        const releasedProducts = [
          PlatformIdentifier.Opencti,
          PlatformIdentifier.Openaev,
        ];

        // When
        for (const product of releasedProducts) {
          await NewsFeedApp.createGithubReleaseNewsFeedItem({
            product,
            version: OPENAEV_VERSION,
          });
        }

        // Then
        const items = await loadGithubReleaseItems();
        expect(items).toHaveLength(2);
        expect(
          items.map(({ platform_identifier, key, title }) => ({
            platform_identifier,
            key,
            title,
          }))
        ).toEqual(
          expect.arrayContaining([
            {
              platform_identifier: PlatformIdentifier.Opencti,
              key: OPENAEV_VERSION,
              title: `OpenCTI ${OPENAEV_VERSION}`,
            },
            {
              platform_identifier: PlatformIdentifier.Openaev,
              key: OPENAEV_VERSION,
              title: `OpenAEV ${OPENAEV_VERSION}`,
            },
          ])
        );
      });

      it('should neither duplicate the OpenAEV item nor restore it when the version is sent again', async () => {
        // Given
        await NewsFeedApp.createGithubReleaseNewsFeedItem({
          product: PlatformIdentifier.Openaev,
          version: OPENAEV_VERSION,
        });
        const [deletedItem] = await loadGithubReleaseItems();
        await NewsFeedApp.deleteNewsFeedItem({
          newsFeedItemId: deletedItem!.id,
        });

        // When
        await NewsFeedApp.createGithubReleaseNewsFeedItem({
          product: PlatformIdentifier.Openaev,
          version: OPENAEV_VERSION,
        });

        // Then
        const items = await loadGithubReleaseItems();
        expect(items).toHaveLength(1);
        expect(items[0]).toMatchObject({
          id: deletedItem?.id,
          is_deleted: true,
        });
      });

      it('should provision only the OpenAEV platforms of the LTS track that pass the LTS gate when an openaev lts version is released', async () => {
        // Given
        setRequiredGithubReleaseVersions({
          nonLts: GITHUB_RELEASE_REQUIRED_VERSION,
          lts: GITHUB_RELEASE_LTS_REQUIRED_VERSION,
          openaev: OPENAEV_VERSION,
          openaevLts: OPENAEV_LTS_REQUIRED_VERSION,
        });
        const ltsPlatformId = await createOpenAEVPlatformWithVersion(
          OPENAEV_LTS_REQUIRED_VERSION
        );
        await createOpenAEVPlatformWithVersion('3.260309.0-lts.7');
        await createOpenAEVPlatformWithVersion(OPENAEV_VERSION);

        // When
        await NewsFeedApp.createGithubReleaseNewsFeedItem({
          product: PlatformIdentifier.Openaev,
          version: OPENAEV_LTS_VERSION,
        });

        // Then
        const [item] = await loadGithubReleaseItems();
        expect(item).toMatchObject({
          platform_identifier: PlatformIdentifier.Openaev,
          key: OPENAEV_LTS_VERSION,
        });
        expect(await loadProvisionedPlatformIds(item!.id)).toEqual([
          ltsPlatformId,
        ]);
      });

      it('should create the item but provision no platform when the OpenAEV required version is null', async () => {
        // Given
        setRequiredGithubReleaseVersions({
          nonLts: GITHUB_RELEASE_REQUIRED_VERSION,
          lts: GITHUB_RELEASE_LTS_REQUIRED_VERSION,
          openaev: null,
        });
        await createOpenAEVPlatformWithVersion('99.0.0');

        // When
        await NewsFeedApp.createGithubReleaseNewsFeedItem({
          product: PlatformIdentifier.Openaev,
          version: OPENAEV_VERSION,
        });

        // Then
        const [item] = await loadGithubReleaseItems();
        expect(item).toMatchObject({
          platform_identifier: PlatformIdentifier.Openaev,
          key: OPENAEV_VERSION,
        });
        expect(await loadProvisionedPlatformIds(item!.id)).toEqual([]);
      });
    });
  });

  describe('syncBlogposts', () => {
    const SUPPORTED_VERSION = '7.260529.0';
    const ABOVE_VERSION = '7.260601.0';
    const BELOW_VERSION = '7.260101.0';

    // The higher the number, the older the post: post 1 is the newest
    const buildPost = (
      number: number,
      overrides: Partial<BlogFeedItem> = {}
    ): BlogFeedItem => ({
      id: `post-${number}`,
      slug: `blog-post-${number}`,
      title: `Blog post ${number}`,
      summary: `Summary of the blog post ${number}`,
      image: {
        url: `https://filigran.io/api/media/file/blog-post-${number}.png`,
        alt: `Image of the blog post ${number}`,
        thumbnail: {
          url: `https://filigran.io/api/feeds/blog/thumbnail/${number}?v=1787561132754`,
        },
      },
      authors: [{ name: 'Romain Guignard' }],
      categories: [
        { slug: 'threat-intelligence', label: 'Threat Intelligence' },
      ],
      products: ['opencti'],
      read_minutes: 7,
      published_at: new Date(Date.UTC(2026, 8, 30 - number, 8)).toISOString(),
      ...overrides,
    });
    const buildFeed = (...numbers: number[]): BlogFeedItem[] =>
      numbers.map((number) => buildPost(number));

    const NO_CHANGE = {
      created: 0,
      updated: 0,
      dropped: 0,
      provisionedPlatforms: 0,
    };

    // Saved once and restored in afterEach, so that a failing test cannot leak the override
    const originalBlogpostSupport =
      RequiredPlatformVersions.NewsFeedBlogpostSupport;
    const setRequiredBlogpostVersion = (
      requiredVersion: string | null,
      openaevRequiredVersion: string | null = null
    ) => {
      RequiredPlatformVersions.NewsFeedBlogpostSupport = {
        [PlatformIdentifier.Opencti]: requiredVersion,
        [PlatformIdentifier.Openaev]: openaevRequiredVersion,
        [PlatformIdentifier.Xtmone]: null,
      };
    };

    let fetchBlogFeedSpy: MockInstance<typeof BlogApiClient.fetchBlogFeed>;
    let provisionSpy:
      MockInstance<typeof NewsFeedDomain.provisionNewsFeedItem> | undefined;

    // What the blog API answers for each product: the posts, or the error that it fails with. A product that is not
    // given has an empty feed.
    type ProductFeed = BlogFeedItem[] | Error;
    const mockFeeds = ({
      opencti = [],
      openaev = [],
    }: Partial<Record<BlogpostProduct, ProductFeed>>) =>
      fetchBlogFeedSpy.mockImplementation(async ({ product }) => {
        const feed = product === FiligranProduct.Openaev ? openaev : opencti;
        if (feed instanceof Error) {
          throw feed;
        }
        return feed;
      });
    // The posts of OpenCTI, the feed of OpenAEV being empty
    const mockFeed = (posts: BlogFeedItem[]) => mockFeeds({ opencti: posts });

    const loadBlogpostItem = async (slug: string) => {
      const [slugMetadata] = await TestHelper.newsFeed.loadMetadata({
        key: NewsFeedItemMetadataKey.BlogPostSlug,
        value: slug,
      });
      if (!slugMetadata) {
        return undefined;
      }
      return TestHelper.newsFeed.loadFirstItem({
        id: slugMetadata.news_feed_item_id,
      });
    };

    const loadMetadataValues = async (newsFeedItemId: NewsFeedItemId) => {
      const metadata = await TestHelper.newsFeed.loadMetadata({
        news_feed_item_id: newsFeedItemId,
      });
      return Object.fromEntries(metadata.map(({ key, value }) => [key, value]));
    };

    // Everything the sync writes, in a stable order, to compare two states of the database
    const loadBlogpostState = async () => {
      const items = await TestHelper.newsFeed.loadItems({
        type: NewsFeedItemType.BlogPost,
      });
      const state = await Promise.all(
        items.map(async (item) => ({
          item,
          metadata: await loadMetadataValues(item.id),
          provisioned: (
            await TestHelper.newsFeed.loadProvisioned({
              news_feed_item_id: item.id,
            })
          )
            .map(({ platform_id }) => platform_id)
            .sort(),
        }))
      );
      return state.sort((a, b) => a.item.title.localeCompare(b.item.title));
    };

    beforeEach(() => {
      fetchBlogFeedSpy = vi.spyOn(BlogApiClient, 'fetchBlogFeed');
      setRequiredBlogpostVersion(SUPPORTED_VERSION);
    });

    afterEach(async () => {
      RequiredPlatformVersions.NewsFeedBlogpostSupport =
        originalBlogpostSupport;
      fetchBlogFeedSpy.mockRestore();
      provisionSpy?.mockRestore();
      provisionSpy = undefined;
      await TestHelper.newsFeed.deleteItem();
      await cleanupCreatedServiceInstances();
    });

    it('should ask the blog API for the newest posts of each mapped product', async () => {
      // Given
      mockFeed([]);

      // When
      await NewsFeedApp.syncBlogposts();

      // Then
      expect(fetchBlogFeedSpy).toHaveBeenCalledTimes(2);
      expect(fetchBlogFeedSpy).toHaveBeenCalledWith({
        product: 'opencti',
        limit: 6,
      });
      expect(fetchBlogFeedSpy).toHaveBeenCalledWith({
        product: 'openaev',
        limit: 6,
      });
    });

    it('should import the posts of the first call as blogpost items', async () => {
      // Given
      mockFeed(buildFeed(1, 2, 3));

      // When
      const result = await NewsFeedApp.syncBlogposts();

      // Then
      expect(result).toEqual({
        created: 3,
        updated: 0,
        dropped: 0,
        provisionedPlatforms: 0,
        products: {
          opencti: {
            created: 3,
            updated: 0,
            dropped: 0,
            provisionedPlatforms: 0,
          },
          openaev: NO_CHANGE,
        },
        titles: ['Blog post 1', 'Blog post 2', 'Blog post 3'],
      });
      expect(await TestHelper.newsFeed.loadItems()).toHaveLength(3);
      const firstPost = buildPost(1);
      const firstItem = await loadBlogpostItem(firstPost.slug);
      expect(firstItem).toMatchObject({
        type: NewsFeedItemType.BlogPost,
        platform_identifier: PlatformIdentifier.Opencti,
        title: 'Blog post 1',
        creation_date: new Date(firstPost.published_at),
        tags: ['Threat Intelligence'],
        is_deleted: false,
      });
      expect(await loadMetadataValues(firstItem!.id)).toEqual({
        [NewsFeedItemMetadataKey.UrlPath]: NewsFeedHelper.buildRedirectUrlPath(
          firstItem!.id
        ),
        [NewsFeedItemMetadataKey.Description]: 'Summary of the blog post 1',
        [NewsFeedItemMetadataKey.ImageUrl]:
          'https://filigran.io/api/feeds/blog/thumbnail/1?v=1787561132754',
        [NewsFeedItemMetadataKey.ImageAlt]: 'Image of the blog post 1',
        [NewsFeedItemMetadataKey.AuthorNames]: '["Romain Guignard"]',
        [NewsFeedItemMetadataKey.ReadMinutes]: '7',
        [NewsFeedItemMetadataKey.BlogPostSlug]: 'blog-post-1',
      });
    });

    it('should use the image url when the post has no thumbnail', async () => {
      // Given
      mockFeed([
        buildPost(1, {
          image: {
            url: 'https://filigran.io/api/media/file/blog-post-1.png',
            alt: 'Image of the blog post 1',
          },
        }),
      ]);

      // When
      await NewsFeedApp.syncBlogposts();

      // Then
      const item = await loadBlogpostItem('blog-post-1');
      expect(await loadMetadataValues(item!.id)).toMatchObject({
        [NewsFeedItemMetadataKey.ImageUrl]:
          'https://filigran.io/api/media/file/blog-post-1.png',
      });
    });

    it('should keep the distinct category labels as tags', async () => {
      // Given
      mockFeed([
        buildPost(1, {
          categories: [
            { slug: 'threat-intelligence', label: 'Threat Intelligence' },
            { slug: 'partnership', label: 'Partnership' },
            { slug: 'threat-intel', label: 'Threat Intelligence' },
          ],
        }),
      ]);

      // When
      await NewsFeedApp.syncBlogposts();

      // Then
      const item = await loadBlogpostItem('blog-post-1');
      expect(item?.tags).toEqual(['Threat Intelligence', 'Partnership']);
    });

    it('should omit the metadata that the post does not have', async () => {
      // Given
      mockFeed([
        buildPost(1, {
          summary: '',
          image: null,
          authors: [],
          read_minutes: null,
          categories: [],
        }),
      ]);

      // When
      await NewsFeedApp.syncBlogposts();

      // Then
      const item = await loadBlogpostItem('blog-post-1');
      expect(item?.tags).toEqual([]);
      expect(await loadMetadataValues(item!.id)).toEqual({
        [NewsFeedItemMetadataKey.UrlPath]: NewsFeedHelper.buildRedirectUrlPath(
          item!.id
        ),
        [NewsFeedItemMetadataKey.BlogPostSlug]: 'blog-post-1',
      });
    });

    it('should store the names of all the authors as a JSON array', async () => {
      // Given
      mockFeed([
        buildPost(1, {
          authors: [{ name: 'Romain Guignard' }, { name: 'Ada Lovelace' }],
        }),
      ]);

      // When
      await NewsFeedApp.syncBlogposts();

      // Then
      const item = await loadBlogpostItem('blog-post-1');
      const metadata = await loadMetadataValues(item!.id);
      expect(metadata[NewsFeedItemMetadataKey.AuthorNames]).toBe(
        '["Romain Guignard","Ada Lovelace"]'
      );
    });

    it('should add a new post and keep the existing ones', async () => {
      // Given
      mockFeed(buildFeed(2, 3));
      await NewsFeedApp.syncBlogposts();
      const existingItem = await loadBlogpostItem('blog-post-2');
      mockFeed(buildFeed(1, 2, 3));

      // When
      const result = await NewsFeedApp.syncBlogposts();

      // Then
      expect(result).toMatchObject({ created: 1, updated: 2, dropped: 0 });
      expect(await TestHelper.newsFeed.loadItems()).toHaveLength(3);
      expect(await loadBlogpostItem('blog-post-2')).toMatchObject({
        id: existingItem!.id,
        is_deleted: false,
      });
      expect(await loadBlogpostItem('blog-post-1')).toMatchObject({
        title: 'Blog post 1',
        is_deleted: false,
      });
    });

    it('should rewrite an updated post, including the metadata that disappeared', async () => {
      // Given
      mockFeed(buildFeed(1, 2));
      await NewsFeedApp.syncBlogposts();
      const existingItem = await loadBlogpostItem('blog-post-1');
      mockFeed([
        buildPost(1, {
          title: 'A new title',
          summary: 'A new summary',
          image: null,
          authors: [],
          read_minutes: 9,
          categories: [{ slug: 'partnership', label: 'Partnership' }],
        }),
        buildPost(2),
      ]);

      // When
      const result = await NewsFeedApp.syncBlogposts();

      // Then
      expect(result).toMatchObject({ created: 0, updated: 2, dropped: 0 });
      expect(await loadBlogpostItem('blog-post-1')).toMatchObject({
        id: existingItem!.id,
        title: 'A new title',
        tags: ['Partnership'],
        is_deleted: false,
      });
      expect(await loadMetadataValues(existingItem!.id)).toEqual({
        [NewsFeedItemMetadataKey.UrlPath]: NewsFeedHelper.buildRedirectUrlPath(
          existingItem!.id
        ),
        [NewsFeedItemMetadataKey.Description]: 'A new summary',
        [NewsFeedItemMetadataKey.ReadMinutes]: '9',
        [NewsFeedItemMetadataKey.BlogPostSlug]: 'blog-post-1',
      });
    });

    it('should drop the post that leaves the latest posts when a 7th post appears', async () => {
      // Given
      mockFeed(buildFeed(1, 2, 3, 4, 5, 6));
      await NewsFeedApp.syncBlogposts();
      mockFeed(buildFeed(0, 1, 2, 3, 4, 5));

      // When
      const result = await NewsFeedApp.syncBlogposts();

      // Then
      expect(result).toMatchObject({ created: 1, updated: 5, dropped: 1 });
      expect(await loadBlogpostItem('blog-post-6')).toMatchObject({
        is_deleted: true,
      });
      const activeItems = await TestHelper.newsFeed.loadItems({
        is_deleted: false,
      });
      expect(activeItems.map(({ title }) => title).sort()).toEqual([
        'Blog post 0',
        'Blog post 1',
        'Blog post 2',
        'Blog post 3',
        'Blog post 4',
        'Blog post 5',
      ]);
    });

    it('should drop an unpublished post and keep its metadata for a later restore', async () => {
      // Given
      mockFeed(buildFeed(1, 2, 3));
      await NewsFeedApp.syncBlogposts();
      mockFeed(buildFeed(1, 3));

      // When
      const result = await NewsFeedApp.syncBlogposts();

      // Then
      expect(result).toMatchObject({ created: 0, updated: 2, dropped: 1 });
      const droppedItem = await loadBlogpostItem('blog-post-2');
      expect(droppedItem).toMatchObject({ is_deleted: true });
      expect(await loadMetadataValues(droppedItem!.id)).toMatchObject({
        [NewsFeedItemMetadataKey.BlogPostSlug]: 'blog-post-2',
      });
    });

    it('should list the titles of the posts kept active, without the dropped one', async () => {
      // Given
      mockFeed(buildFeed(1, 2, 3));
      await NewsFeedApp.syncBlogposts();
      mockFeed([buildPost(1, { title: 'A new title' }), buildPost(3)]);

      // When
      const result = await NewsFeedApp.syncBlogposts();

      // Then
      expect(result).toMatchObject({
        dropped: 1,
        titles: ['A new title', 'Blog post 3'],
      });
      expect(await loadBlogpostItem('blog-post-2')).toMatchObject({
        title: 'Blog post 2',
        is_deleted: true,
      });
    });

    it('should restore a post that returns instead of creating a new item', async () => {
      // Given
      mockFeed(buildFeed(1, 2, 3));
      await NewsFeedApp.syncBlogposts();
      const initialItem = await loadBlogpostItem('blog-post-2');
      mockFeed(buildFeed(1, 3));
      await NewsFeedApp.syncBlogposts();
      mockFeed([
        buildPost(1),
        buildPost(2, { title: 'Back again' }),
        buildPost(3),
      ]);

      // When
      const result = await NewsFeedApp.syncBlogposts();

      // Then
      expect(result).toMatchObject({ created: 0, updated: 3, dropped: 0 });
      expect(await TestHelper.newsFeed.loadItems()).toHaveLength(3);
      expect(await loadBlogpostItem('blog-post-2')).toMatchObject({
        id: initialItem!.id,
        title: 'Back again',
        is_deleted: false,
      });
    });

    it('should leave the data identical when the same feed is synchronized again', async () => {
      // Given
      await createOpenCTIPlatformForOrganization(
        uuidv4(),
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
      );
      await createOpenCTIPlatformForOrganization(
        uuidv4(),
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
      );
      mockFeed(buildFeed(1, 2, 3, 4, 5, 6));
      const firstResult = await NewsFeedApp.syncBlogposts();
      const stateAfterFirstCall = await loadBlogpostState();

      // When
      const secondResult = await NewsFeedApp.syncBlogposts();

      // Then
      expect(firstResult).toEqual({
        created: 6,
        updated: 0,
        dropped: 0,
        provisionedPlatforms: 2,
        products: {
          opencti: {
            created: 6,
            updated: 0,
            dropped: 0,
            provisionedPlatforms: 2,
          },
          openaev: NO_CHANGE,
        },
        titles: [
          'Blog post 1',
          'Blog post 2',
          'Blog post 3',
          'Blog post 4',
          'Blog post 5',
          'Blog post 6',
        ],
      });
      expect(secondResult).toEqual({
        created: 0,
        updated: 6,
        dropped: 0,
        provisionedPlatforms: 2,
        products: {
          opencti: {
            created: 0,
            updated: 6,
            dropped: 0,
            provisionedPlatforms: 2,
          },
          openaev: NO_CHANGE,
        },
        titles: [
          'Blog post 1',
          'Blog post 2',
          'Blog post 3',
          'Blog post 4',
          'Blog post 5',
          'Blog post 6',
        ],
      });
      expect(await loadBlogpostState()).toEqual(stateAfterFirstCall);
    });

    it('should provision every item of the feed to the platforms that support blogposts', async () => {
      // Given
      const supportedPlatformId = uuidv4();
      const newerPlatformId = uuidv4();
      const organizationId = TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID;
      await createOpenCTIPlatformForOrganization(
        supportedPlatformId,
        organizationId,
        { platform_version: SUPPORTED_VERSION }
      );
      await createOpenCTIPlatformForOrganization(
        newerPlatformId,
        organizationId,
        { platform_version: ABOVE_VERSION }
      );
      await createOpenCTIPlatformForOrganization(uuidv4(), organizationId, {
        platform_version: BELOW_VERSION,
      });
      await createOpenCTIPlatformForOrganization(uuidv4(), organizationId, {
        platform_version: null,
      });
      await createOpenCTIPlatformForOrganization(uuidv4(), organizationId, {
        platform_version: 'not-a-version',
      });
      mockFeed(buildFeed(1, 2));

      // When
      const result = await NewsFeedApp.syncBlogposts();

      // Then
      expect(result.provisionedPlatforms).toBe(2);
      const provisioned = await TestHelper.newsFeed.loadProvisioned({});
      expect(provisioned).toHaveLength(4);
      expect(
        new Set(provisioned.map(({ platform_id }) => platform_id))
      ).toEqual(new Set([supportedPlatformId, newerPlatformId]));
      const items = await TestHelper.newsFeed.loadItems();
      expect(
        new Set(provisioned.map(({ news_feed_item_id }) => news_feed_item_id))
      ).toEqual(new Set(items.map(({ id }) => id)));
    });

    it('should not provision any platform when the blogpost gate is disabled', async () => {
      // Given
      setRequiredBlogpostVersion(null);
      await createOpenCTIPlatformForOrganization(
        uuidv4(),
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
      );
      mockFeed(buildFeed(1, 2));

      // When
      const result = await NewsFeedApp.syncBlogposts();

      // Then
      expect(result).toEqual({
        created: 2,
        updated: 0,
        dropped: 0,
        provisionedPlatforms: 0,
        products: {
          opencti: {
            created: 2,
            updated: 0,
            dropped: 0,
            provisionedPlatforms: 0,
          },
          openaev: NO_CHANGE,
        },
        titles: ['Blog post 1', 'Blog post 2'],
      });
      expect(await TestHelper.newsFeed.loadProvisioned({})).toHaveLength(0);
    });

    it('should provision a restored item to the platforms that support blogposts', async () => {
      // Given
      const platformId = uuidv4();
      await createOpenCTIPlatformForOrganization(
        platformId,
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
      );
      mockFeed(buildFeed(1, 2));
      await NewsFeedApp.syncBlogposts();
      mockFeed(buildFeed(1));
      await NewsFeedApp.syncBlogposts();
      await TestHelper.newsFeed.deleteProvisioned();
      mockFeed(buildFeed(1, 2));

      // When
      await NewsFeedApp.syncBlogposts();

      // Then
      const restoredItem = await loadBlogpostItem('blog-post-2');
      expect(restoredItem?.is_deleted).toBe(false);
      expect(
        await TestHelper.newsFeed.loadProvisioned({
          news_feed_item_id: restoredItem!.id,
        })
      ).toMatchObject([{ platform_id: platformId }]);
    });

    it('should provision the dropped items so that the platforms delete them', async () => {
      // Given
      const platformId = uuidv4();
      await createOpenCTIPlatformForOrganization(
        platformId,
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
      );
      mockFeed(buildFeed(1, 2));
      await NewsFeedApp.syncBlogposts();
      await TestHelper.newsFeed.deleteProvisioned();
      mockFeed(buildFeed(1));

      // When
      await NewsFeedApp.syncBlogposts();

      // Then
      const droppedItem = await loadBlogpostItem('blog-post-2');
      expect(droppedItem?.is_deleted).toBe(true);
      expect(
        await TestHelper.newsFeed.loadProvisioned({
          news_feed_item_id: droppedItem!.id,
        })
      ).toMatchObject([{ platform_id: platformId }]);
    });

    it('should only provision the actively registered platforms', async () => {
      // Given
      const activePlatformId = uuidv4();
      await createOpenCTIPlatformForOrganization(
        activePlatformId,
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
      );
      await createOpenCTIPlatformForOrganization(
        uuidv4(),
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        { status: PlatformConfigurationStatus.Inactive }
      );
      mockFeed(buildFeed(1));

      // When
      const result = await NewsFeedApp.syncBlogposts();

      // Then
      expect(result.provisionedPlatforms).toBe(1);
      expect(await TestHelper.newsFeed.loadProvisioned({})).toMatchObject([
        { platform_id: activePlatformId },
      ]);
    });

    it('should leave the other products and the other types of items untouched', async () => {
      // Given
      const openAevPlatformId = uuidv4();
      const openAevServiceInstance = await TestHelper.serviceInstance.create({
        service_definition_id: SERVICES.DEFINITIONS.OPENAEV_REGISTRATION.ID,
      });
      createdServiceInstanceIds.push(openAevServiceInstance.id);
      await TestHelper.platformConfiguration.create({
        service_instance_id: openAevServiceInstance.id,
        platform_id: openAevPlatformId,
        platform_version: SUPPORTED_VERSION,
      });
      const dashboardItem = await TestHelper.newsFeed.createItem({
        type: NewsFeedItemType.ResourceCustomDashboard,
        platform_identifier: PlatformIdentifier.Opencti,
        title: 'A dashboard',
      });
      const otherProductBlogpostItem = await TestHelper.newsFeed.createItem({
        type: NewsFeedItemType.BlogPost,
        platform_identifier: PlatformIdentifier.Xtmone,
        title: 'An XTM One blogpost',
        key: 'xtmone-blog-post',
      });
      await TestHelper.newsFeed.createMetadata({
        news_feed_item_id: otherProductBlogpostItem.id,
        key: NewsFeedItemMetadataKey.BlogPostSlug,
        value: 'xtmone-blog-post',
      });
      mockFeed(buildFeed(1));

      // When
      const result = await NewsFeedApp.syncBlogposts();

      // Then
      expect(result).toMatchObject({ created: 1, updated: 0, dropped: 0 });
      expect(
        await TestHelper.newsFeed.loadFirstItem({ id: dashboardItem.id })
      ).toMatchObject({ title: 'A dashboard', is_deleted: false });
      expect(
        await TestHelper.newsFeed.loadFirstItem({
          id: otherProductBlogpostItem.id,
        })
      ).toMatchObject({ title: 'An XTM One blogpost', is_deleted: false });
      expect(
        await TestHelper.newsFeed.loadProvisioned({
          platform_id: openAevPlatformId,
        })
      ).toHaveLength(0);
    });

    it('should refuse an empty feed while blogpost items are active, and change nothing', async () => {
      // Given
      await createOpenCTIPlatformForOrganization(
        uuidv4(),
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
      );
      mockFeed(buildFeed(1, 2));
      await NewsFeedApp.syncBlogposts();
      const stateBefore = await loadBlogpostState();
      mockFeed([]);

      // When
      const sync = NewsFeedApp.syncBlogposts();

      // Then
      await expect(sync).rejects.toThrow(ErrorCode.NewsFeedBlogpostSyncFailed);
      await expect(sync).rejects.toHaveProperty(
        'cause.message',
        ErrorCode.NewsFeedBlogpostEmptyFeed
      );
      expect(await loadBlogpostState()).toEqual(stateBefore);
    });

    it('should accept an empty feed when the Hub holds no active blogpost item', async () => {
      // Given
      const droppedItem = await TestHelper.newsFeed.createItem({
        type: NewsFeedItemType.BlogPost,
        title: 'A dropped blogpost',
        is_deleted: true,
      });
      await TestHelper.newsFeed.createMetadata({
        news_feed_item_id: droppedItem.id,
        key: NewsFeedItemMetadataKey.BlogPostSlug,
        value: 'a-dropped-blog-post',
      });
      mockFeed([]);

      // When
      const result = await NewsFeedApp.syncBlogposts();

      // Then
      expect(result).toEqual({
        created: 0,
        updated: 0,
        dropped: 0,
        provisionedPlatforms: 0,
        products: {
          opencti: {
            created: 0,
            updated: 0,
            dropped: 0,
            provisionedPlatforms: 0,
          },
          openaev: NO_CHANGE,
        },
        titles: [],
      });
      expect(
        await TestHelper.newsFeed.loadFirstItem({ id: droppedItem.id })
      ).toMatchObject({ is_deleted: true });
    });

    it('should change nothing when the blog API fails', async () => {
      // Given
      mockFeed(buildFeed(1, 2));
      await NewsFeedApp.syncBlogposts();
      const stateBefore = await loadBlogpostState();
      fetchBlogFeedSpy.mockRejectedValue(
        new BlogApiError(BlogApiErrorCode.Unreachable, 'Blog API unreachable')
      );

      // When
      const sync = NewsFeedApp.syncBlogposts();

      // Then
      await expect(sync).rejects.toThrow(ErrorCode.NewsFeedBlogpostSyncFailed);
      await expect(sync).rejects.toHaveProperty(
        'cause.message',
        'Blog API unreachable'
      );
      expect(await loadBlogpostState()).toEqual(stateBefore);
    });

    it('should roll back everything when the feed holds two posts with the same slug', async () => {
      // Given
      await createOpenCTIPlatformForOrganization(
        uuidv4(),
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
      );
      mockFeed(buildFeed(1, 2));
      await NewsFeedApp.syncBlogposts();
      const stateBefore = await loadBlogpostState();
      mockFeed([
        buildPost(1, { title: 'A new title' }),
        buildPost(3),
        buildPost(3, { id: 'post-3-duplicate', title: 'Duplicate of post 3' }),
      ]);

      // When
      const sync = NewsFeedApp.syncBlogposts();

      // Then
      await expect(sync).rejects.toThrow(ErrorCode.NewsFeedBlogpostSyncFailed);
      expect(await loadBlogpostItem('blog-post-3')).toBeUndefined();
      expect(await loadBlogpostState()).toEqual(stateBefore);
    });

    it('should roll back the reconciliation when the provisioning fails', async () => {
      // Given
      await createOpenCTIPlatformForOrganization(
        uuidv4(),
        TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
      );
      mockFeed(buildFeed(1, 2));
      await NewsFeedApp.syncBlogposts();
      await TestHelper.newsFeed.deleteProvisioned();
      const stateBefore = await loadBlogpostState();
      // The post 0 is created, the post 1 rewritten and the post 2 dropped
      mockFeed([buildPost(0), buildPost(1, { title: 'A new title' })]);
      const droppedItemId = (await loadBlogpostItem('blog-post-2'))!.id;
      // The real provisioning writes the created and the updated items, the dropped one is the failure
      const provisionNewsFeedItem = NewsFeedDomain.provisionNewsFeedItem;
      provisionSpy = vi
        .spyOn(NewsFeedDomain, 'provisionNewsFeedItem')
        .mockImplementation(async (newsFeedItemId, platformIds) => {
          if (newsFeedItemId === droppedItemId) {
            throw new Error('provisioning failed');
          }
          await provisionNewsFeedItem(newsFeedItemId, platformIds);
        });

      // When
      const sync = NewsFeedApp.syncBlogposts();

      // Then
      await expect(sync).rejects.toThrow(ErrorCode.NewsFeedBlogpostSyncFailed);
      await expect(sync).rejects.toHaveProperty(
        'cause.message',
        'provisioning failed'
      );
      expect(await loadBlogpostItem('blog-post-0')).toBeUndefined();
      expect(await loadBlogpostState()).toEqual(stateBefore);
    });

    describe('several products', () => {
      const OPENCTI = FiligranProduct.Opencti as BlogpostProduct;
      const OPENAEV = FiligranProduct.Openaev as BlogpostProduct;
      const BOTH_PRODUCTS = [FiligranProduct.Opencti, FiligranProduct.Openaev];
      const buildSharedPost = (number: number) =>
        buildPost(number, { products: BOTH_PRODUCTS });
      const buildOpenAevPost = (number: number) =>
        buildPost(number, { products: [FiligranProduct.Openaev] });

      const loadItemOfProduct = (product: BlogpostProduct, slug: string) =>
        TestHelper.newsFeed.loadFirstItem({
          platform_identifier: blogpostProductMapping[product],
          type: NewsFeedItemType.BlogPost,
          key: slug,
        });

      const loadKeysOfProduct = async (product: BlogpostProduct) =>
        (
          await TestHelper.newsFeed.loadItems({
            platform_identifier: blogpostProductMapping[product],
            type: NewsFeedItemType.BlogPost,
          })
        )
          .map(({ key }) => key)
          .sort();

      const loadProvisionedItemIds = async (platformId: string) =>
        (await TestHelper.newsFeed.loadProvisioned({ platform_id: platformId }))
          .map(({ news_feed_item_id }) => news_feed_item_id)
          .sort();

      it('should give two items to a post tagged for both products, one for each of them', async () => {
        // Given
        const sharedPost = buildSharedPost(1);
        mockFeeds({ opencti: [sharedPost], openaev: [sharedPost] });

        // When
        const result = await NewsFeedApp.syncBlogposts();

        // Then
        const openCtiItem = await loadItemOfProduct(OPENCTI, sharedPost.slug);
        const openAevItem = await loadItemOfProduct(OPENAEV, sharedPost.slug);
        expect(openCtiItem).toMatchObject({
          platform_identifier: PlatformIdentifier.Opencti,
          type: NewsFeedItemType.BlogPost,
          key: 'blog-post-1',
          title: 'Blog post 1',
        });
        expect(openAevItem).toMatchObject({
          platform_identifier: PlatformIdentifier.Openaev,
          type: NewsFeedItemType.BlogPost,
          key: 'blog-post-1',
          title: 'Blog post 1',
        });
        expect(openAevItem!.id).not.toBe(openCtiItem!.id);
        expect(await loadMetadataValues(openAevItem!.id)).toMatchObject({
          [NewsFeedItemMetadataKey.UrlPath]:
            NewsFeedHelper.buildRedirectUrlPath(openAevItem!.id),
          [NewsFeedItemMetadataKey.BlogPostSlug]: 'blog-post-1',
        });
        expect(result.created).toBe(2);
      });

      it.each([
        [
          'an OpenCTI post never reaches OpenAEV',
          { opencti: [buildPost(1)], openaev: [] },
          { opencti: ['blog-post-1'], openaev: [] },
        ],
        [
          'an OpenAEV post never reaches OpenCTI',
          { opencti: [], openaev: [buildOpenAevPost(2)] },
          { opencti: [], openaev: ['blog-post-2'] },
        ],
        [
          'each product only keeps the posts of its own feed',
          { opencti: [buildPost(1)], openaev: [buildOpenAevPost(2)] },
          { opencti: ['blog-post-1'], openaev: ['blog-post-2'] },
        ],
      ])(
        'should make sure %s',
        async (_description, feeds, expectedKeysByProduct) => {
          // Given
          mockFeeds(feeds);

          // When
          await NewsFeedApp.syncBlogposts();

          // Then
          expect({
            opencti: await loadKeysOfProduct(OPENCTI),
            openaev: await loadKeysOfProduct(OPENAEV),
          }).toEqual(expectedKeysByProduct);
        }
      );

      it('should answer the totals and the counts of each product', async () => {
        // Given
        mockFeeds({
          opencti: buildFeed(1, 2, 3),
          openaev: [buildOpenAevPost(4), buildOpenAevPost(5)],
        });
        await NewsFeedApp.syncBlogposts();
        mockFeeds({
          opencti: buildFeed(1, 2),
          openaev: [
            buildOpenAevPost(4),
            buildOpenAevPost(5),
            buildOpenAevPost(6),
          ],
        });

        // When
        const result = await NewsFeedApp.syncBlogposts();

        // Then
        expect(result).toEqual({
          created: 1,
          updated: 4,
          dropped: 1,
          provisionedPlatforms: 0,
          products: {
            opencti: {
              created: 0,
              updated: 2,
              dropped: 1,
              provisionedPlatforms: 0,
            },
            openaev: {
              created: 1,
              updated: 2,
              dropped: 0,
              provisionedPlatforms: 0,
            },
          },
          titles: [
            'Blog post 1',
            'Blog post 2',
            'Blog post 4',
            'Blog post 5',
            'Blog post 6',
          ],
        });
      });

      it('should list a post kept for both products once, in the order of the products then of their feeds', async () => {
        // Given
        const sharedPost = buildSharedPost(1);
        mockFeeds({
          opencti: [sharedPost, buildPost(3)],
          openaev: [sharedPost, buildOpenAevPost(2)],
        });

        // When
        const result = await NewsFeedApp.syncBlogposts();

        // Then
        expect(result).toMatchObject({
          created: 4,
          titles: ['Blog post 1', 'Blog post 3', 'Blog post 2'],
        });
      });

      it('should drop a post for one product only when it leaves the feed of that product', async () => {
        // Given
        const sharedPost = buildSharedPost(1);
        mockFeeds({ opencti: [sharedPost], openaev: [sharedPost] });
        await NewsFeedApp.syncBlogposts();
        mockFeeds({ opencti: [buildPost(2)], openaev: [sharedPost] });

        // When
        const result = await NewsFeedApp.syncBlogposts();

        // Then
        expect(await loadItemOfProduct(OPENCTI, sharedPost.slug)).toMatchObject(
          { is_deleted: true }
        );
        expect(await loadItemOfProduct(OPENAEV, sharedPost.slug)).toMatchObject(
          { is_deleted: false }
        );
        expect(result.products).toMatchObject({
          opencti: { created: 1, dropped: 1 },
          openaev: { created: 0, updated: 1, dropped: 0 },
        });
      });

      it('should provision the items of a product to its own platforms only', async () => {
        // Given
        setRequiredBlogpostVersion(SUPPORTED_VERSION, SUPPORTED_VERSION);
        const openCtiPlatformId = uuidv4();
        const openAevPlatformId = uuidv4();
        await createOpenCTIPlatformForOrganization(
          openCtiPlatformId,
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
        );
        await createOpenAEVPlatformForOrganization(
          openAevPlatformId,
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
        );
        mockFeeds({
          opencti: buildFeed(1, 2),
          openaev: [buildOpenAevPost(3)],
        });

        // When
        const result = await NewsFeedApp.syncBlogposts();

        // Then
        const openCtiItems = await TestHelper.newsFeed.loadItems({
          platform_identifier: PlatformIdentifier.Opencti,
          type: NewsFeedItemType.BlogPost,
        });
        const openAevItems = await TestHelper.newsFeed.loadItems({
          platform_identifier: PlatformIdentifier.Openaev,
          type: NewsFeedItemType.BlogPost,
        });
        expect(openCtiItems).toHaveLength(2);
        expect(openAevItems).toHaveLength(1);
        expect(await loadProvisionedItemIds(openCtiPlatformId)).toEqual(
          openCtiItems.map(({ id }) => id).sort()
        );
        expect(await loadProvisionedItemIds(openAevPlatformId)).toEqual(
          openAevItems.map(({ id }) => id).sort()
        );
        expect(result).toMatchObject({
          provisionedPlatforms: 2,
          products: {
            opencti: { provisionedPlatforms: 1 },
            openaev: { provisionedPlatforms: 1 },
          },
        });
      });

      it('should give an OpenAEV platform that consumes the news feed the items of OpenAEV only', async () => {
        // Given
        setRequiredBlogpostVersion(SUPPORTED_VERSION, SUPPORTED_VERSION);
        const openAevPlatformId = uuidv4();
        await createOpenCTIPlatformForOrganization(
          uuidv4(),
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
        );
        await createOpenAEVPlatformForOrganization(
          openAevPlatformId,
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
        );
        const { token } = (await TestHelper.platformConfiguration.load({
          platform_id: openAevPlatformId,
        }))!;
        mockFeeds({
          opencti: buildFeed(1),
          openaev: [buildOpenAevPost(2)],
        });
        await NewsFeedApp.syncBlogposts();

        // When
        const result = await NewsFeedApp.consumeProvisionedNewsFeedItems(
          await loadConsumeInput(openAevPlatformId, token)
        );

        // Then
        expect(result.available_news_feed_types).toContain(
          NewsFeedItemType.BlogPost
        );
        expect(result.news_feed_items).toMatchObject([
          {
            title: 'Blog post 2',
            type: NewsFeedItemType.BlogPost,
            metadata: expect.arrayContaining([
              {
                key: NewsFeedItemMetadataKey.UrlPath,
                value: expect.stringMatching(
                  /utm_source=openaev&utm_medium=newsfeed&utm_campaign=blog_posts/
                ),
              },
            ]),
          },
        ]);
      });

      it.each([
        [
          'the blog API of OpenAEV fails',
          OPENAEV,
          OPENCTI,
          (healthyFeed: BlogFeedItem[]) => ({
            opencti: healthyFeed,
            openaev: new BlogApiError(
              BlogApiErrorCode.Unreachable,
              'Blog API unreachable'
            ),
          }),
        ],
        [
          'the blog API of OpenCTI fails',
          OPENCTI,
          OPENAEV,
          (healthyFeed: BlogFeedItem[]) => ({
            opencti: new BlogApiError(
              BlogApiErrorCode.Timeout,
              'Blog API timed out'
            ),
            openaev: healthyFeed,
          }),
        ],
        [
          'the feed of OpenAEV holds an invalid item',
          OPENAEV,
          OPENCTI,
          (healthyFeed: BlogFeedItem[]) => ({
            opencti: healthyFeed,
            openaev: new BlogApiError(
              BlogApiErrorCode.InvalidItem,
              'Blog API item post-614 is invalid',
              { postId: 'post-614' }
            ),
          }),
        ],
        [
          'the feed of OpenAEV is empty while it holds active items',
          OPENAEV,
          OPENCTI,
          (healthyFeed: BlogFeedItem[]) => ({
            opencti: healthyFeed,
            openaev: [],
          }),
        ],
        [
          'the feed of OpenCTI is empty while it holds active items',
          OPENCTI,
          OPENAEV,
          (healthyFeed: BlogFeedItem[]) => ({
            opencti: [],
            openaev: healthyFeed,
          }),
        ],
      ])(
        'should keep the other product applied and report the failure when %s',
        async (_description, failingProduct, healthyProduct, buildFeeds) => {
          // Given
          mockFeeds({
            opencti: [buildSharedPost(1), buildSharedPost(2)],
            openaev: [buildSharedPost(1), buildSharedPost(2)],
          });
          await NewsFeedApp.syncBlogposts();
          const failingItemsBefore = await TestHelper.newsFeed.loadItems({
            platform_identifier: blogpostProductMapping[failingProduct],
          });
          // The healthy product gets a new post and drops the post 2
          mockFeeds(buildFeeds([buildSharedPost(0), buildSharedPost(1)]));
          const logError = vi
            .spyOn(logApp, 'error')
            .mockImplementation(() => logApp);

          // When
          const sync = NewsFeedApp.syncBlogposts();

          // Then
          await expect(sync).rejects.toThrow(
            ErrorCode.NewsFeedBlogpostSyncFailed
          );
          expect(
            await loadItemOfProduct(healthyProduct, 'blog-post-0')
          ).toMatchObject({ is_deleted: false });
          expect(
            await loadItemOfProduct(healthyProduct, 'blog-post-2')
          ).toMatchObject({ is_deleted: true });
          expect(
            await TestHelper.newsFeed.loadItems({
              platform_identifier: blogpostProductMapping[failingProduct],
            })
          ).toEqual(failingItemsBefore);
          expect(logError).toHaveBeenCalledWith(
            'Unable to synchronize the blog posts of a product',
            expect.objectContaining({ product: failingProduct })
          );
        }
      );

      it('should accept an empty feed when the product only holds active items without key', async () => {
        // Given
        const itemWithoutKey = await TestHelper.newsFeed.createItem({
          type: NewsFeedItemType.BlogPost,
          platform_identifier: PlatformIdentifier.Openaev,
          title: 'A blog post without key',
        });
        mockFeeds({ opencti: [], openaev: [] });

        // When
        const result = await NewsFeedApp.syncBlogposts();

        // Then
        expect(result).toMatchObject({
          created: 0,
          dropped: 0,
          products: { openaev: { created: 0, dropped: 0 } },
          titles: ['A blog post without key'],
        });
        expect(
          await TestHelper.newsFeed.loadFirstItem({ id: itemWithoutKey.id })
        ).toMatchObject({ is_deleted: false, key: null });
      });

      it('should log the post id of the invalid item with the failing product', async () => {
        // Given
        mockFeeds({
          opencti: buildFeed(1),
          openaev: new BlogApiError(
            BlogApiErrorCode.InvalidItem,
            'Blog API item post-614 is invalid',
            { postId: 'post-614' }
          ),
        });
        const logError = vi
          .spyOn(logApp, 'error')
          .mockImplementation(() => logApp);

        // When
        const sync = NewsFeedApp.syncBlogposts();

        // Then
        await expect(sync).rejects.toThrow(
          ErrorCode.NewsFeedBlogpostSyncFailed
        );
        expect(logError).toHaveBeenCalledWith(
          'Unable to synchronize the blog posts of a product',
          expect.objectContaining({ product: 'openaev', postId: 'post-614' })
        );
      });

      it('should throw the sync failure with the first failure as cause, and name the failing products in the logs', async () => {
        // Given
        const failure = new Error('blog down');
        mockFeeds({
          opencti: buildFeed(1),
          openaev: failure,
        });
        const logError = vi
          .spyOn(logApp, 'error')
          .mockImplementation(() => logApp);
        const logWarn = vi
          .spyOn(logApp, 'warn')
          .mockImplementation(() => logApp);

        // When
        const sync = NewsFeedApp.syncBlogposts();

        // Then
        await expect(sync).rejects.toThrow(
          ErrorCode.NewsFeedBlogpostSyncFailed
        );
        await expect(sync).rejects.toHaveProperty('cause', failure);
        expect(logError).toHaveBeenCalledWith(
          'Unable to synchronize the blog posts of a product',
          expect.objectContaining({ product: 'openaev', error: failure })
        );
        expect(logWarn).toHaveBeenCalledWith(
          'Synchronized the blog posts of some products only',
          {
            synchronized: {
              opencti: {
                created: 1,
                updated: 0,
                dropped: 0,
                provisionedPlatforms: 0,
              },
            },
            failedProducts: ['openaev'],
          }
        );
      });

      it('should roll back only the product whose provisioning fails', async () => {
        // Given
        setRequiredBlogpostVersion(SUPPORTED_VERSION, SUPPORTED_VERSION);
        await createOpenCTIPlatformForOrganization(
          uuidv4(),
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
        );
        await createOpenAEVPlatformForOrganization(
          uuidv4(),
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
        );
        mockFeeds({
          opencti: buildFeed(1),
          openaev: [buildOpenAevPost(2)],
        });
        // The items of OpenAEV fail to be provisioned, the ones of OpenCTI are provisioned for real
        const provisionNewsFeedItem = NewsFeedDomain.provisionNewsFeedItem;
        provisionSpy = vi
          .spyOn(NewsFeedDomain, 'provisionNewsFeedItem')
          .mockImplementation(async (newsFeedItemId, platformIds) => {
            const item = await TestHelper.newsFeed.loadFirstItem({
              id: newsFeedItemId,
            });
            if (item?.platform_identifier === PlatformIdentifier.Openaev) {
              throw new Error('provisioning failed');
            }
            await provisionNewsFeedItem(newsFeedItemId, platformIds);
          });
        vi.spyOn(logApp, 'error').mockImplementation(() => logApp);

        // When
        const sync = NewsFeedApp.syncBlogposts();

        // Then
        await expect(sync).rejects.toThrow(
          ErrorCode.NewsFeedBlogpostSyncFailed
        );
        await expect(sync).rejects.toHaveProperty(
          'cause.message',
          'provisioning failed'
        );
        expect(await loadItemOfProduct(OPENCTI, 'blog-post-1')).toMatchObject({
          is_deleted: false,
        });
        expect(await loadItemOfProduct(OPENAEV, 'blog-post-2')).toBeUndefined();
      });
    });
  });

  describe('blogpost backfill', () => {
    const BLOGPOST_REQUIRED_VERSION = '7.260901.0';
    // Default of news_feed.blogpost_limit
    const DEFAULT_BLOGPOST_LIMIT = 6;
    const BELOW_VERSION = '7.260831.0';
    const ABOVE_VERSION = '7.260902.0';
    const BACKFILL_ERROR_MESSAGE =
      'Unable to backfill blogpost news feed items';
    const originalBlogpostSupport =
      RequiredPlatformVersions.NewsFeedBlogpostSupport;

    const enableBlogpostGate = () => {
      RequiredPlatformVersions.NewsFeedBlogpostSupport = {
        [PlatformIdentifier.Opencti]: BLOGPOST_REQUIRED_VERSION,
        [PlatformIdentifier.Openaev]: BLOGPOST_REQUIRED_VERSION,
        [PlatformIdentifier.Xtmone]: null,
      };
    };

    // The blogpost number 1 is the newest one
    const createBlogposts = async (
      count: number,
      platformIdentifier: PlatformIdentifier = PlatformIdentifier.Opencti
    ) => {
      const blogposts = [];
      for (let number = 1; number <= count; number++) {
        blogposts.push(
          await TestHelper.newsFeed.createItem({
            title: `Blogpost ${number}`,
            type: NewsFeedItemType.BlogPost,
            platform_identifier: platformIdentifier,
            creation_date: new Date(Date.now() - number * 24 * 60 * 60 * 1000),
          })
        );
      }
      return blogposts;
    };

    const loadProvisionedItemIds = async (platformId: string) =>
      (await TestHelper.newsFeed.loadProvisioned({ platform_id: platformId }))
        .map((row) => row.news_feed_item_id)
        .sort();

    afterEach(async () => {
      RequiredPlatformVersions.NewsFeedBlogpostSupport =
        originalBlogpostSupport;
      await TestHelper.newsFeed.deleteItem();
      await cleanupCreatedServiceInstances();
    });

    describe('backfillBlogpostsForPlatform', () => {
      it('should provision the newest blogposts up to the configured limit when the version supports blogposts', async () => {
        // Given
        enableBlogpostGate();
        const blogposts = await createBlogposts(8);
        const platformId = uuidv4();

        // When
        await NewsFeedApp.backfillBlogpostsForPlatform({
          platformId,
          platformIdentifier: PlatformIdentifier.Opencti,
          platformVersion: BLOGPOST_REQUIRED_VERSION,
        });

        // Then
        expect(await loadProvisionedItemIds(platformId)).toEqual(
          blogposts
            .slice(0, DEFAULT_BLOGPOST_LIMIT)
            .map(({ id }) => id)
            .sort()
        );
      });

      it.each`
        description  | version
        ${'below'}   | ${BELOW_VERSION}
        ${'invalid'} | ${'not-a-version'}
        ${'missing'} | ${null}
      `(
        'should not provision anything when the platform version is $description the required version',
        async ({ version }) => {
          // Given
          enableBlogpostGate();
          await createBlogposts(2);
          const platformId = uuidv4();

          // When
          await NewsFeedApp.backfillBlogpostsForPlatform({
            platformId,
            platformIdentifier: PlatformIdentifier.Opencti,
            platformVersion: version,
          });

          // Then
          expect(await loadProvisionedItemIds(platformId)).toEqual([]);
        }
      );

      it('should provision the blogposts of an OpenCTI already on the shipped gate version, and nothing below it', async () => {
        // Given the shipped required version, left untouched
        const blogposts = await createBlogposts(2);
        const previousVersionPlatformId = uuidv4();
        const releaseVersionPlatformId = uuidv4();

        // When
        await NewsFeedApp.backfillBlogpostsForPlatform({
          platformId: previousVersionPlatformId,
          platformIdentifier: PlatformIdentifier.Opencti,
          platformVersion: '7.261105.0',
        });
        await NewsFeedApp.backfillBlogpostsForPlatform({
          platformId: releaseVersionPlatformId,
          platformIdentifier: PlatformIdentifier.Opencti,
          platformVersion: '7.261106.0',
        });

        // Then
        expect(await loadProvisionedItemIds(previousVersionPlatformId)).toEqual(
          []
        );
        expect(await loadProvisionedItemIds(releaseVersionPlatformId)).toEqual(
          blogposts.map(({ id }) => id).sort()
        );
      });

      it('should not provision anything to an OpenAEV platform, whose gate is disabled', async () => {
        // Given the shipped required version, left untouched
        await createBlogposts(2);
        const platformId = uuidv4();

        // When
        await NewsFeedApp.backfillBlogpostsForPlatform({
          platformId,
          platformIdentifier: PlatformIdentifier.Openaev,
          platformVersion: '99.0.0',
        });

        // Then
        expect(await loadProvisionedItemIds(platformId)).toEqual([]);
      });

      it('should not provision anything to a platform of a product without blogposts', async () => {
        // Given
        enableBlogpostGate();
        RequiredPlatformVersions.NewsFeedBlogpostSupport = {
          ...RequiredPlatformVersions.NewsFeedBlogpostSupport,
          [PlatformIdentifier.Xtmone]: BLOGPOST_REQUIRED_VERSION,
        };
        await createBlogposts(2);
        const platformId = uuidv4();

        // When
        await NewsFeedApp.backfillBlogpostsForPlatform({
          platformId,
          platformIdentifier: PlatformIdentifier.Xtmone,
          platformVersion: ABOVE_VERSION,
        });

        // Then
        expect(await loadProvisionedItemIds(platformId)).toEqual([]);
      });

      it.each([
        [PlatformIdentifier.Opencti, PlatformIdentifier.Openaev],
        [PlatformIdentifier.Openaev, PlatformIdentifier.Opencti],
      ])(
        'should provision the blogposts of %s to its platform and not the ones of %s',
        async (platformIdentifier, otherPlatformIdentifier) => {
          // Given
          enableBlogpostGate();
          const ownBlogposts = await createBlogposts(2, platformIdentifier);
          await createBlogposts(3, otherPlatformIdentifier);
          const platformId = uuidv4();

          // When
          await NewsFeedApp.backfillBlogpostsForPlatform({
            platformId,
            platformIdentifier,
            platformVersion: ABOVE_VERSION,
          });

          // Then
          expect(await loadProvisionedItemIds(platformId)).toEqual(
            ownBlogposts.map(({ id }) => id).sort()
          );
        }
      );

      it('should not provision the blogposts of OpenAEV to a platform below its required version', async () => {
        // Given
        enableBlogpostGate();
        await createBlogposts(2, PlatformIdentifier.Openaev);
        const platformId = uuidv4();

        // When
        await NewsFeedApp.backfillBlogpostsForPlatform({
          platformId,
          platformIdentifier: PlatformIdentifier.Openaev,
          platformVersion: BELOW_VERSION,
        });

        // Then
        expect(await loadProvisionedItemIds(platformId)).toEqual([]);
      });

      it('should be idempotent when the platform is backfilled twice', async () => {
        // Given
        enableBlogpostGate();
        const blogposts = await createBlogposts(3);
        const platformId = uuidv4();
        const input = {
          platformId,
          platformIdentifier: PlatformIdentifier.Opencti,
          platformVersion: ABOVE_VERSION,
        };
        await NewsFeedApp.backfillBlogpostsForPlatform(input);

        // When
        await NewsFeedApp.backfillBlogpostsForPlatform(input);

        // Then
        expect(await loadProvisionedItemIds(platformId)).toEqual(
          blogposts.map(({ id }) => id).sort()
        );
      });

      it('should log the error and not throw when the provisioning fails', async () => {
        // Given
        enableBlogpostGate();
        const platformId = uuidv4();
        const failure = new Error('database unavailable');
        const provisionSpy = vi
          .spyOn(NewsFeedDomain, 'provisionLatestBlogpostsToPlatform')
          .mockRejectedValue(failure);
        const logErrorSpy = vi.spyOn(logApp, 'error').mockImplementation(() => {
          return logApp;
        });

        // When
        const call = NewsFeedApp.backfillBlogpostsForPlatform({
          platformId,
          platformIdentifier: PlatformIdentifier.Opencti,
          platformVersion: ABOVE_VERSION,
        });

        // Then
        await expect(call).resolves.toBeUndefined();
        expect(logErrorSpy).toHaveBeenCalledWith(BACKFILL_ERROR_MESSAGE, {
          error: failure,
          platformId,
          platformIdentifier: PlatformIdentifier.Opencti,
        });
        provisionSpy.mockRestore();
        logErrorSpy.mockRestore();
      });
    });

    describe('backfillBlogpostsOnVersionChange', () => {
      it.each`
        description                     | previousVersion              | newVersion                   | expectedBackfill
        ${'below to above'}             | ${BELOW_VERSION}             | ${ABOVE_VERSION}             | ${true}
        ${'below to equal'}             | ${BELOW_VERSION}             | ${BLOGPOST_REQUIRED_VERSION} | ${true}
        ${'missing to above'}           | ${null}                      | ${ABOVE_VERSION}             | ${true}
        ${'invalid to above'}           | ${'not-a-version'}           | ${ABOVE_VERSION}             | ${true}
        ${'below to below'}             | ${'7.260801.0'}              | ${BELOW_VERSION}             | ${false}
        ${'above to above'}             | ${BLOGPOST_REQUIRED_VERSION} | ${ABOVE_VERSION}             | ${false}
        ${'above to below (downgrade)'} | ${ABOVE_VERSION}             | ${BELOW_VERSION}             | ${false}
      `(
        'should backfill: $expectedBackfill when the version goes $description',
        async ({ previousVersion, newVersion, expectedBackfill }) => {
          // Given
          enableBlogpostGate();
          const blogposts = await createBlogposts(2);
          const platformId = uuidv4();
          const serviceInstance = await createOpenCTIPlatformForOrganization(
            platformId,
            TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
            { platform_version: newVersion }
          );

          // When
          await NewsFeedApp.backfillBlogpostsOnVersionChange({
            serviceInstanceId: serviceInstance.id,
            platformId,
            previousVersion,
            newVersion,
          });

          // Then
          expect(await loadProvisionedItemIds(platformId)).toEqual(
            expectedBackfill ? blogposts.map(({ id }) => id).sort() : []
          );
        }
      );

      it('should backfill the blogposts of OpenAEV when the platform of OpenAEV reaches its required version', async () => {
        // Given
        enableBlogpostGate();
        const openAevBlogposts = await createBlogposts(
          2,
          PlatformIdentifier.Openaev
        );
        await createBlogposts(2, PlatformIdentifier.Opencti);
        const platformId = uuidv4();
        const serviceInstance = await createOpenAEVPlatformForOrganization(
          platformId,
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          { platform_version: ABOVE_VERSION }
        );

        // When
        await NewsFeedApp.backfillBlogpostsOnVersionChange({
          serviceInstanceId: serviceInstance.id,
          platformId,
          previousVersion: BELOW_VERSION,
          newVersion: ABOVE_VERSION,
        });

        // Then
        expect(await loadProvisionedItemIds(platformId)).toEqual(
          openAevBlogposts.map(({ id }) => id).sort()
        );
      });

      it('should use the platform identifier given by the caller instead of resolving it', async () => {
        // Given
        enableBlogpostGate();
        const blogposts = await createBlogposts(1);
        const platformId = uuidv4();

        // When
        await NewsFeedApp.backfillBlogpostsOnVersionChange({
          serviceInstanceId: uuidv4() as ServiceInstanceId,
          platformId,
          platformIdentifier: PlatformIdentifier.Opencti,
          previousVersion: BELOW_VERSION,
          newVersion: ABOVE_VERSION,
        });

        // Then
        expect(await loadProvisionedItemIds(platformId)).toEqual(
          blogposts.map(({ id }) => id)
        );
      });

      it('should not provision anything nor throw when the platform identifier cannot be resolved', async () => {
        // Given
        enableBlogpostGate();
        await createBlogposts(1);
        const platformId = uuidv4();

        // When
        const call = NewsFeedApp.backfillBlogpostsOnVersionChange({
          serviceInstanceId: uuidv4() as ServiceInstanceId,
          platformId,
          previousVersion: BELOW_VERSION,
          newVersion: ABOVE_VERSION,
        });

        // Then
        await expect(call).resolves.toBeUndefined();
        expect(await loadProvisionedItemIds(platformId)).toEqual([]);
      });
    });
  });
});
