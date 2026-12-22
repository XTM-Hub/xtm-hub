import {
  FiligranProduct,
  NewsFeedItemMetadataKey,
  NewsFeedItemType,
  NewsFeedUtmContent,
  NewsFeedUtmMedium,
  PlatformIdentifier,
  ServiceDefinitionIdentifier,
} from '../../__generated__/resolvers-types';

export interface NewsFeedConfiguration {
  newsFeedType: NewsFeedItemType;
  platformIdentifier: PlatformIdentifier;
}

export const newsFeedConfigurationMapping: Partial<
  Record<ServiceDefinitionIdentifier, NewsFeedConfiguration>
> = {
  [ServiceDefinitionIdentifier.OpenctiCustomDashboards]: {
    newsFeedType: NewsFeedItemType.ResourceCustomDashboard,
    platformIdentifier: PlatformIdentifier.Opencti,
  },
  [ServiceDefinitionIdentifier.OpenctiPlaybooks]: {
    newsFeedType: NewsFeedItemType.ResourcePlaybook,
    platformIdentifier: PlatformIdentifier.Opencti,
  },
  [ServiceDefinitionIdentifier.OpenctiCustomViews]: {
    newsFeedType: NewsFeedItemType.ResourceCustomView,
    platformIdentifier: PlatformIdentifier.Opencti,
  },
  [ServiceDefinitionIdentifier.OpenctiIntegrations]: {
    newsFeedType: NewsFeedItemType.ResourceIntegration,
    platformIdentifier: PlatformIdentifier.Opencti,
  },
  [ServiceDefinitionIdentifier.OpenaevScenarios]: {
    newsFeedType: NewsFeedItemType.ResourceScenario,
    platformIdentifier: PlatformIdentifier.Openaev,
  },
};

// Products of the blog API whose posts become news feed items. Each one is synchronized on its own, with the platform
// that consumes its items. The other products of the blog API are ignored.
export type BlogpostProduct = FiligranProduct.Opencti | FiligranProduct.Openaev;

export const blogpostProductMapping: Record<
  BlogpostProduct,
  PlatformIdentifier
> = {
  [FiligranProduct.Opencti]: PlatformIdentifier.Opencti,
  [FiligranProduct.Openaev]: PlatformIdentifier.Openaev,
};

export type ProductReleaseNewsFeedProduct =
  FiligranProduct.Opencti | FiligranProduct.Openaev;

export const productReleaseNewsFeedProductMapping: Record<
  ProductReleaseNewsFeedProduct,
  PlatformIdentifier
> = {
  [FiligranProduct.Opencti]: PlatformIdentifier.Opencti,
  [FiligranProduct.Openaev]: PlatformIdentifier.Openaev,
};

// GitHub repository (owner/name) of the releases of each product that gets a GITHUB_RELEASE item
export const githubReleaseRepositoryMapping: Partial<
  Record<PlatformIdentifier, string>
> = {
  [PlatformIdentifier.Opencti]: 'OpenCTI-Platform/opencti',
  [PlatformIdentifier.Openaev]: 'OpenAEV-Platform/openaev',
};

// Metadata keys that only serve the Hub (document lookup, external destination of a redirect): they are never
// returned to the consumers of the news feed, which only read url_path.
export const NEWS_FEED_INTERNAL_METADATA_KEYS: NewsFeedItemMetadataKey[] = [
  NewsFeedItemMetadataKey.DocumentId,
  NewsFeedItemMetadataKey.BlogPostSlug,
  NewsFeedItemMetadataKey.ProductReleaseId,
];

export const NEWS_FEED_UTM_MEDIUM = NewsFeedUtmMedium.Newsfeed;
export const NEWS_FEED_UTM_CAMPAIGN_FALLBACK = 'hub_resources';
export const NEWS_FEED_UTM_CAMPAIGN_BLOG_POST = 'blog_posts';
export const NEWS_FEED_UTM_CAMPAIGN_PRODUCT_RELEASE = 'product_releases';
export const NEWS_FEED_UTM_CONTENT_FALLBACK = NewsFeedUtmContent.Other;

// The Hub resource types fall back to hub_resources: blog posts and product releases are not Hub resources
export const newsFeedUtmCampaignMapping: Partial<
  Record<NewsFeedItemType, string>
> = {
  [NewsFeedItemType.BlogPost]: NEWS_FEED_UTM_CAMPAIGN_BLOG_POST,
  [NewsFeedItemType.ProductRelease]: NEWS_FEED_UTM_CAMPAIGN_PRODUCT_RELEASE,
};

// Typed with the GraphQL NewsFeedUtmContent enum: a value the schema does not know is a compile error, instead of a
// news_feed_redirect event that silently loses its utm_content
export const newsFeedUtmContentMapping: Partial<
  Record<NewsFeedItemType, NewsFeedUtmContent>
> = {
  [NewsFeedItemType.BlogPost]: NewsFeedUtmContent.BlogPosts,
  [NewsFeedItemType.ProductRelease]: NewsFeedUtmContent.ProductRelease,
  [NewsFeedItemType.ResourceCustomDashboard]:
    NewsFeedUtmContent.CustomDashboard,
  [NewsFeedItemType.ResourceCustomView]: NewsFeedUtmContent.CustomView,
  [NewsFeedItemType.ResourceIntegration]: NewsFeedUtmContent.Integration,
  [NewsFeedItemType.ResourcePlaybook]: NewsFeedUtmContent.Playbook,
  [NewsFeedItemType.ResourceScenario]: NewsFeedUtmContent.Scenario,
};

// Public route that redirects to the external destination of an item. The relative url_path given to OpenCTI
// is built from this prefix, so the endpoint and the producer cannot diverge.
export const NEWS_FEED_REDIRECT_PATH_PREFIX = 'redirect/news-feed';
