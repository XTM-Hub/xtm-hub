import { v4 as uuidv4 } from 'uuid';
import { db } from './db-connection';

// The id as the Hub puts it in its urls: the Relay global id of the service instance
export const loadServiceInstanceGlobalIdByDefinitionIdentifier = async (
  identifier: string
): Promise<string> => {
  const serviceInstance = await db('ServiceInstance')
    .join(
      'ServiceDefinition',
      'ServiceDefinition.id',
      'ServiceInstance.service_definition_id'
    )
    .where('ServiceDefinition.identifier', identifier)
    .first('ServiceInstance.id');
  return btoa(`ServiceInstance:${serviceInstance.id}`);
};

export const addBlogPostNewsFeedItem = async (
  slug: string,
  { isDeleted = false }: { isDeleted?: boolean } = {}
): Promise<string> => {
  const id = uuidv4();
  await db('NewsFeedItem').insert({
    id,
    type: 'BLOG_POST',
    title: 'e2e blog post',
    platform_identifier: 'opencti',
    is_deleted: isDeleted,
  });
  await db('NewsFeedItemMetadata').insert({
    news_feed_item_id: id,
    key: 'blog_post_slug',
    value: slug,
  });
  return id;
};

// The metadata of the item is removed with it (ON DELETE CASCADE)
export const deleteNewsFeedItem = async (id: string): Promise<void> => {
  await db('NewsFeedItem').where({ id }).del();
};

export const OPENCTI_RESOURCE_NEWS_FEED_TYPES = {
  RESOURCE_CUSTOM_DASHBOARD: 'opencti_custom_dashboards',
  RESOURCE_CUSTOM_VIEW: 'opencti_custom_views',
} as const;
export type OpenctiResourceNewsFeedType =
  keyof typeof OPENCTI_RESOURCE_NEWS_FEED_TYPES;

// Gives the OpenCTI connected at `platformUrl` a news feed item to pull, as XTM Hub does when a resource is
// published. XTM Hub provisions a published item after the publication request returned, so an item that is not
// provisioned yet cannot be told from one that was pulled: here the item and its provisioning are inserted
// together, and isNewsFeedItemPulled is reliable.
export const addOpenctiNewsFeedItemToPull = async ({
  platformUrl,
  type,
  title,
}: {
  platformUrl: string;
  type: OpenctiResourceNewsFeedType;
  title: string;
}): Promise<string> => {
  const platform = await db('PlatformConfiguration')
    .where('platform_url', 'like', `${platformUrl}%`)
    .first('platform_id');
  if (!platform) {
    throw new Error(`No platform is connected to XTM Hub at ${platformUrl}`);
  }

  const id = uuidv4();
  await db.transaction(async (transaction) => {
    await transaction('NewsFeedItem').insert({
      id,
      type,
      title,
      platform_identifier: 'opencti',
    });
    await transaction('NewsFeedItemMetadata').insert({
      news_feed_item_id: id,
      key: 'url_path',
      value: `redirect/${OPENCTI_RESOURCE_NEWS_FEED_TYPES[type]}`,
    });
    await transaction('ProvisionedNewsFeedItem').insert({
      news_feed_item_id: id,
      platform_id: platform.platform_id,
    });
  });
  return id;
};

// XTM Hub deletes the provisioning of an item when the platform pulls it: OpenCTI then decides, user by user,
// who receives it.
export const isNewsFeedItemPulled = async (id: string): Promise<boolean> => {
  const pending = await db('ProvisionedNewsFeedItem')
    .where({ news_feed_item_id: id })
    .first();
  return !pending;
};

// The OpenAEV connected to XTM Hub at `platformUrl`, the one an item is provisioned to.
const loadConnectedPlatformId = async (
  platformUrl: string
): Promise<string> => {
  const platform = await db('PlatformConfiguration')
    .where('platform_url', 'like', `${platformUrl}%`)
    .first('platform_id');
  if (!platform) {
    throw new Error(`No platform is connected to XTM Hub at ${platformUrl}`);
  }
  return platform.platform_id;
};

const OPENAEV_BLOGPOST_DEFAULT_SUMMARY = 'A blogpost of the e2e news feed';
const OPENAEV_BLOGPOST_AUTHORS = ['E2E Author'];
const OPENAEV_BLOGPOST_READ_MINUTES = 3;
const OPENAEV_BLOGPOST_TAGS = ['e2e'];

// The metadata the blogpost synchronization writes (buildBlogpostMetadata in news-feed.domain.ts) for a post with
// authors, a reading time and no image: the same keys, the url_path built from the id of the item.
const buildOpenaevBlogpostMetadata = (
  id: string,
  slug: string,
  summary: string
) =>
  [
    { key: 'url_path', value: `redirect/news-feed/${encodeURIComponent(id)}` },
    { key: 'description', value: summary },
    { key: 'author_names', value: JSON.stringify(OPENAEV_BLOGPOST_AUTHORS) },
    { key: 'read_minutes', value: String(OPENAEV_BLOGPOST_READ_MINUTES) },
    { key: 'blog_post_slug', value: slug },
  ].map((metadata) => ({ news_feed_item_id: id, ...metadata }));

// What the blogpost synchronization stores for a new post of the OpenAEV product (reconcileBlogposts in
// news-feed.domain.ts): the item matched by its key, which is the slug, and its metadata. The synchronization fetches
// the real blog API, which no test calls: the item is inserted here instead. Nothing is provisioned yet: see
// provisionNewsFeedItem. The slug and the title must be unique per attempt, OpenAEV keeps the items of earlier ones.
export const addOpenaevBlogpost = async ({
  slug,
  title,
  summary = OPENAEV_BLOGPOST_DEFAULT_SUMMARY,
}: {
  slug: string;
  title: string;
  summary?: string;
}): Promise<string> => {
  const id = uuidv4();
  await db.transaction(async (transaction) => {
    await transaction('NewsFeedItem').insert({
      id,
      type: 'BLOG_POST',
      platform_identifier: 'openaev',
      key: slug,
      title,
      creation_date: new Date(),
      tags: OPENAEV_BLOGPOST_TAGS,
    });
    await transaction('NewsFeedItemMetadata').insert(
      buildOpenaevBlogpostMetadata(id, slug, summary)
    );
  });
  return id;
};

// Gives the platform connected at `platformUrl` an item to pull, as XTM Hub does after the synchronization of the
// blogposts. A provisioned item is not delivered again once pulled, so provisioning it again is how an update or a
// drop reaches the platform. isNewsFeedItemPulled tells when the platform pulled it.
export const provisionNewsFeedItem = async ({
  platformUrl,
  id,
}: {
  platformUrl: string;
  id: string;
}): Promise<void> => {
  const platformId = await loadConnectedPlatformId(platformUrl);
  await db('ProvisionedNewsFeedItem')
    .insert({ news_feed_item_id: id, platform_id: platformId })
    .onConflict(['news_feed_item_id', 'platform_id'])
    .ignore();
};

// What the synchronization does with a post it already holds that changed at the source: the item is rewritten, its
// metadata is replaced as a whole, and a dropped item comes back. Provision it for the platform to receive the change.
export const updateOpenaevBlogpost = async ({
  id,
  slug,
  title,
  summary = OPENAEV_BLOGPOST_DEFAULT_SUMMARY,
}: {
  id: string;
  slug: string;
  title: string;
  summary?: string;
}): Promise<void> => {
  await db.transaction(async (transaction) => {
    await transaction('NewsFeedItem')
      .where({ id })
      .update({ title, tags: OPENAEV_BLOGPOST_TAGS, is_deleted: false });
    await transaction('NewsFeedItemMetadata')
      .where({ news_feed_item_id: id })
      .del();
    await transaction('NewsFeedItemMetadata').insert(
      buildOpenaevBlogpostMetadata(id, slug, summary)
    );
  });
};

// What the synchronization does with a post that is no longer at the source: the item is kept, marked deleted. It is
// provisioned too, so that the platforms delete it: provision it for the platform to receive the deletion.
export const dropOpenaevBlogpost = async (id: string): Promise<void> => {
  await db('NewsFeedItem').where({ id }).update({ is_deleted: true });
};

// The item XTM Hub creates for a release of OpenAEV, found by the version it announced. XTM Hub creates it after the
// announcement of the release returned, so it may not exist yet.
export const loadGithubReleaseItem = async (
  version: string
): Promise<{ id: string; title: string } | undefined> =>
  db('NewsFeedItem')
    .where({
      type: 'GITHUB_RELEASE',
      platform_identifier: 'openaev',
      key: version,
    })
    .first('id', 'title');
