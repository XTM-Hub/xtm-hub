import { toGlobalId } from 'graphql-relay/node/node.js';
import { v4 as uuidv4 } from 'uuid';
import {
  db,
  NEWS_FEED_CREATION_DATE_ORDERING,
  paginate,
} from '../../../knexfile';
import {
  NewsFeedItemConnection,
  NewsFeedItemMetadataKey,
  NewsFeedItemType,
  PlatformIdentifier,
  ServiceDefinitionIdentifier,
} from '../../__generated__/resolvers-types';
import { withTransaction } from '../../context/database.context';
import Document from '../../model/kanel/public/Document';
import NewsFeedItem, {
  NewsFeedItemId,
  NewsFeedItemInitializer,
} from '../../model/kanel/public/NewsFeedItem';
import NewsFeedItemMetadata from '../../model/kanel/public/NewsFeedItemMetadata';
import { ProductReleaseId } from '../../model/kanel/public/ProductRelease';
import type { BlogFeedItem } from '../../thirdparty/blog-api/schema';
import { ErrorCode } from '../../utils/error/error.code';
import { isLtsVersion } from '../../utils/versioning';
import {
  doesPlatformSupportBlogpostNewsFeed,
  doesPlatformSupportGithubReleaseNewsFeed,
  doesPlatformSupportProductReleaseNewsFeed,
  NewsFeedHelper,
} from './news-feed.helper';
import {
  blogpostProductMapping,
  githubReleaseRepositoryMapping,
  NEWS_FEED_INTERNAL_METADATA_KEYS,
  newsFeedConfigurationMapping,
  productReleaseNewsFeedProductMapping,
} from './news-feed.model';

export interface NewsFeedItemWithMetadata extends NewsFeedItem {
  metadata: NewsFeedItemMetadata[];
}

export interface BlogpostReconciliation {
  created: NewsFeedItemId[];
  updated: NewsFeedItemId[];
  dropped: NewsFeedItemId[];
  restored: NewsFeedItemId[];
  // The final titles of all the active items of the product once reconciled: the posts kept (created, updated and
  // restored) and the items without key, which the synchronization leaves untouched. Newest first.
  titles: string[];
}

interface BlogpostMetadataRow {
  news_feed_item_id: NewsFeedItemId;
  key: NewsFeedItemMetadataKey;
  value: string;
}

// Metadata of a blogpost item. A value that is absent is omitted, so that rewriting an item makes it disappear.
const buildBlogpostMetadata = (
  newsFeedItemId: NewsFeedItemId,
  post: BlogFeedItem
): BlogpostMetadataRow[] => {
  const authorNames = post.authors.map((author) => author.name);
  const entries: [NewsFeedItemMetadataKey, string | null | undefined][] = [
    [
      NewsFeedItemMetadataKey.UrlPath,
      NewsFeedHelper.buildRedirectUrlPath(newsFeedItemId),
    ],
    [
      NewsFeedItemMetadataKey.Description,
      post.summary?.trim() ? post.summary : undefined,
    ],
    // The thumbnail is the lighter image to display, the full image is the fallback
    [
      NewsFeedItemMetadataKey.ImageUrl,
      post.image?.thumbnail?.url ?? post.image?.url,
    ],
    [NewsFeedItemMetadataKey.ImageAlt, post.image ? post.image.alt : undefined],
    [
      NewsFeedItemMetadataKey.AuthorNames,
      authorNames.length > 0 ? JSON.stringify(authorNames) : undefined,
    ],
    [
      NewsFeedItemMetadataKey.ReadMinutes,
      post.read_minutes != null ? String(post.read_minutes) : undefined,
    ],
    [NewsFeedItemMetadataKey.BlogPostSlug, post.slug],
  ];

  return entries.flatMap(([key, value]) =>
    value == null || value === ''
      ? []
      : [
          {
            news_feed_item_id: newsFeedItemId,
            key,
            value,
          },
        ]
  );
};

// The id is generated first, so that a metadata value such as the url_path can be built from it
const insertNewsFeedItem = async ({
  item,
  buildMetadata,
  creationDate = new Date(),
}: {
  item: Pick<
    NewsFeedItemInitializer,
    'type' | 'platform_identifier' | 'title' | 'tags' | 'key'
  >;
  buildMetadata: (
    id: NewsFeedItemId
  ) => { key: NewsFeedItemMetadataKey; value: string }[];
  creationDate?: Date;
}): Promise<NewsFeedItem> => {
  const id = uuidv4() as NewsFeedItemId;
  const [newsFeedItem] = await db<NewsFeedItem>('NewsFeedItem')
    .insert({ id, ...item, creation_date: creationDate })
    .returning('*');

  if (!newsFeedItem) {
    throw new Error(ErrorCode.NewsFeedItemNotFound);
  }

  await db('NewsFeedItemMetadata').insert(
    buildMetadata(id).map((metadata) => ({
      news_feed_item_id: id,
      ...metadata,
    }))
  );

  return newsFeedItem;
};

export const NewsFeedDomain = {
  // BLOG_POST, GITHUB_RELEASE and PRODUCT_RELEASE are listed only for platforms whose version supports them: BLOG_POST
  // is also what shows the OpenCTI See all link
  loadAvailableNewsFeedTypes: (
    platformIdentifier: PlatformIdentifier,
    platformVersion?: string | null
  ): NewsFeedItemType[] => {
    const resourceTypes = Object.values(newsFeedConfigurationMapping)
      .filter((config) => config.platformIdentifier === platformIdentifier)
      .map((config) => config.newsFeedType);

    const supportsBlogpost =
      Object.values(blogpostProductMapping).includes(platformIdentifier) &&
      doesPlatformSupportBlogpostNewsFeed(platformIdentifier, platformVersion);

    const supportsGithubRelease =
      githubReleaseRepositoryMapping[platformIdentifier] !== undefined &&
      doesPlatformSupportGithubReleaseNewsFeed(
        platformIdentifier,
        platformVersion
      );

    const supportsProductRelease =
      Object.values(productReleaseNewsFeedProductMapping).includes(
        platformIdentifier
      ) &&
      doesPlatformSupportProductReleaseNewsFeed(
        platformIdentifier,
        platformVersion
      ) &&
      !isLtsVersion(platformVersion ?? '');

    return [
      ...resourceTypes,
      ...(supportsBlogpost ? [NewsFeedItemType.BlogPost] : []),
      ...(supportsGithubRelease ? [NewsFeedItemType.GithubRelease] : []),
      ...(supportsProductRelease ? [NewsFeedItemType.ProductRelease] : []),
    ];
  },

  loadAndConsumeProvisionedNewsFeedItems: async (
    platformId: string
  ): Promise<NewsFeedItemWithMetadata[]> => {
    return withTransaction(async () => {
      const deletedRows: { news_feed_item_id: NewsFeedItemId }[] = await db(
        'ProvisionedNewsFeedItem'
      )
        .where('platform_id', platformId)
        .delete()
        .returning('news_feed_item_id');
      if (deletedRows.length === 0) {
        return [];
      }

      const newsFeedItemIds = deletedRows.map(
        ({ news_feed_item_id }) => news_feed_item_id
      );

      const newsFeedItems: NewsFeedItem[] = await db<NewsFeedItem[]>(
        'NewsFeedItem'
      )
        .whereIn('id', newsFeedItemIds)
        .select('*');

      const allMetadata: NewsFeedItemMetadata[] = await db<
        NewsFeedItemMetadata[]
      >('NewsFeedItemMetadata')
        .whereIn('news_feed_item_id', newsFeedItemIds)
        .select('*');

      const metadataByItemId = allMetadata.reduce((acc, current) => {
        const existingMetadata = acc.get(current.news_feed_item_id);
        acc.set(current.news_feed_item_id, [
          ...(existingMetadata ?? []),
          current,
        ]);
        return acc;
      }, new Map<NewsFeedItemId, NewsFeedItemMetadata[]>());

      // Auto-cleanup: hard-delete is_deleted items with no remaining provisioned rows. A release row is kept: it keeps
      // the version from being created again.
      const deletedItemIds = newsFeedItems
        .filter(
          (item) =>
            item.is_deleted && item.type !== NewsFeedItemType.GithubRelease
        )
        .map((item) => item.id);
      if (deletedItemIds.length > 0) {
        await db('NewsFeedItem')
          .whereIn('id', deletedItemIds)
          .whereNotExists(
            db('ProvisionedNewsFeedItem')
              .whereRaw('?? = ??', [
                'ProvisionedNewsFeedItem.news_feed_item_id',
                'NewsFeedItem.id',
              ])
              .select('news_feed_item_id')
          )
          .delete();
      }

      return newsFeedItems.map((item) => ({
        ...item,
        metadata: metadataByItemId.get(item.id) ?? [],
      }));
    });
  },

  createResourceNewsFeedItem: async ({
    document,
    serviceDefinitionIdentifier,
    type,
    platformIdentifier,
    tags,
  }: {
    document: Document;
    serviceDefinitionIdentifier: ServiceDefinitionIdentifier;
    type: NewsFeedItemType;
    platformIdentifier: PlatformIdentifier;
    tags: string[];
  }): Promise<NewsFeedItem> => {
    if (!document.name) {
      throw new Error(ErrorCode.NewsFeedItemMissingTitle);
    }
    const globalDocumentId = toGlobalId('Document', document.id);

    return insertNewsFeedItem({
      item: {
        type,
        platform_identifier: platformIdentifier,
        title: document.name,
        tags,
      },
      buildMetadata: () => [
        {
          key: NewsFeedItemMetadataKey.UrlPath,
          value: `redirect/${serviceDefinitionIdentifier}?document_id=${globalDocumentId}`,
        },
        { key: NewsFeedItemMetadataKey.DocumentId, value: document.id },
      ],
    });
  },

  // Deleted items included, so that a deleted release is never created again
  loadGithubReleaseItemByProductVersion: ({
    platformIdentifier,
    productVersion,
  }: {
    platformIdentifier: PlatformIdentifier;
    productVersion: string;
  }): Promise<NewsFeedItem | undefined> =>
    db<NewsFeedItem>('NewsFeedItem')
      .where({
        type: NewsFeedItemType.GithubRelease,
        platform_identifier: platformIdentifier,
        key: productVersion,
      })
      .first(),

  // Runs in the current transaction, the caller owns it. The key is the identity of the release (lookup, unique index);
  // product_version is what the consumers display and what the redirect reads.
  createGithubReleaseNewsFeedItem: ({
    platformIdentifier,
    title,
    productVersion,
    creationDate,
  }: {
    platformIdentifier: PlatformIdentifier;
    title: string;
    productVersion: string;
    creationDate?: Date;
  }): Promise<NewsFeedItem> =>
    insertNewsFeedItem({
      creationDate,
      item: {
        type: NewsFeedItemType.GithubRelease,
        platform_identifier: platformIdentifier,
        key: productVersion,
        title,
        tags: [],
      },
      buildMetadata: (id) => [
        {
          key: NewsFeedItemMetadataKey.UrlPath,
          value: NewsFeedHelper.buildRedirectUrlPath(id),
        },
        {
          key: NewsFeedItemMetadataKey.ProductVersion,
          value: productVersion,
        },
      ],
    }),

  createProductReleaseNewsFeedItem: ({
    platformIdentifier,
    productReleaseId,
    title,
    productVersions,
    creationDate,
  }: {
    platformIdentifier: PlatformIdentifier;
    productReleaseId: ProductReleaseId;
    title: string;
    productVersions: string[];
    creationDate: Date;
  }): Promise<NewsFeedItem> =>
    insertNewsFeedItem({
      creationDate,
      item: {
        type: NewsFeedItemType.ProductRelease,
        platform_identifier: platformIdentifier,
        key: productReleaseId,
        title,
        tags: [],
      },
      buildMetadata: (id) => [
        {
          key: NewsFeedItemMetadataKey.UrlPath,
          value: NewsFeedHelper.buildRedirectUrlPath(id),
        },
        {
          key: NewsFeedItemMetadataKey.ProductReleaseId,
          value: productReleaseId,
        },
        ...(productVersions.length > 0
          ? [
              {
                key: NewsFeedItemMetadataKey.ProductVersions,
                value: JSON.stringify(productVersions),
              },
            ]
          : []),
      ],
    }),

  loadMetadataByNewsFeedItemIds: async (
    newsFeedItemIds: readonly NewsFeedItemId[]
  ): Promise<NewsFeedItemMetadata[]> => {
    return db<NewsFeedItemMetadata[]>('NewsFeedItemMetadata')
      .whereIn('news_feed_item_id', newsFeedItemIds)
      .whereNotIn('key', NEWS_FEED_INTERNAL_METADATA_KEYS)
      .select('*');
  },

  loadNewsFeedItemWithMetadataById: async (
    id: NewsFeedItemId
  ): Promise<NewsFeedItemWithMetadata | undefined> => {
    const newsFeedItem = await db<NewsFeedItem>('NewsFeedItem')
      .where({ id })
      .first();
    if (!newsFeedItem) {
      return undefined;
    }
    const metadata = await db<NewsFeedItemMetadata[]>('NewsFeedItemMetadata')
      .where('news_feed_item_id', id)
      .select('*');
    return { ...newsFeedItem, metadata };
  },

  loadNewsFeedItemTypeById: async (
    id: NewsFeedItemId
  ): Promise<NewsFeedItemType | undefined> => {
    const newsFeedItem = await db<NewsFeedItem>('NewsFeedItem')
      .where({ id })
      .first('type');
    return newsFeedItem?.type as NewsFeedItemType | undefined;
  },

  loadNewsFeedItemByDocumentId: async (
    documentId: string
  ): Promise<NewsFeedItem | undefined> => {
    return db<NewsFeedItem>('NewsFeedItem')
      .innerJoin(
        'NewsFeedItemMetadata',
        'NewsFeedItemMetadata.news_feed_item_id',
        'NewsFeedItem.id'
      )
      .where({
        'NewsFeedItemMetadata.key': NewsFeedItemMetadataKey.DocumentId,
        'NewsFeedItemMetadata.value': documentId,
        'NewsFeedItem.is_deleted': false,
      })
      .orderBy('NewsFeedItem.creation_date', 'desc')
      .orderBy('NewsFeedItem.id', 'desc')
      .select('NewsFeedItem.*')
      .first();
  },

  updateNewsFeedItem: async (
    id: NewsFeedItemId,
    { title, tags }: { title: string; tags: string[] }
  ): Promise<NewsFeedItem | undefined> => {
    const [updated] = await db<NewsFeedItem>('NewsFeedItem')
      .where({ id })
      .update({ title, tags })
      .returning('*');
    return updated;
  },

  markNewsFeedItemAsDeleted: async (
    id: NewsFeedItemId
  ): Promise<NewsFeedItem> => {
    const [updated] = await db<NewsFeedItem>('NewsFeedItem')
      .where({ id })
      .update({ is_deleted: true })
      .returning('*');
    if (!updated) {
      throw new Error(ErrorCode.NewsFeedItemNotFound);
    }
    return updated;
  },

  loadPaginatedNewsFeedItems: async ({
    first,
    after,
  }: {
    first: number;
    after?: string | null;
  }): Promise<NewsFeedItemConnection> => {
    return paginate<NewsFeedItem, NewsFeedItemConnection>('NewsFeedItem', {
      first,
      after: after ?? undefined,
      orderBy: NEWS_FEED_CREATION_DATE_ORDERING,
      orderMode: 'desc',
    });
  },

  countActiveBlogpostItems: async (
    platformIdentifier: PlatformIdentifier
  ): Promise<number> => {
    // pg returns the count as a string
    const [row]: { count: string | number }[] = await db('NewsFeedItem')
      .where({
        platform_identifier: platformIdentifier,
        type: NewsFeedItemType.BlogPost,
        is_deleted: false,
      })
      // Same scope as reconcileBlogposts: an item without key is not managed by the synchronization
      .whereNotNull('key')
      .count('* as count');
    return Number(row?.count ?? 0);
  },

  // Applies the desired blogposts of one product in the current transaction, the caller owns the transaction. Existing
  // items are matched by platform identifier, type and key (the slug). The unique index on these three columns makes an
  // overlapping call fail instead of creating a duplicate.
  reconcileBlogposts: async ({
    platformIdentifier,
    posts,
  }: {
    platformIdentifier: PlatformIdentifier;
    posts: BlogFeedItem[];
  }): Promise<BlogpostReconciliation> => {
    const desiredSlugs = posts.map((post) => post.slug);

    // The active items to compare with the desired set, and the dropped ones that may come back
    const existingItems = (await db<NewsFeedItem[]>('NewsFeedItem')
      .where('platform_identifier', platformIdentifier)
      .where('type', NewsFeedItemType.BlogPost)
      .whereNotNull('key')
      .andWhere((builder) =>
        builder.where('is_deleted', false).orWhereIn('key', desiredSlugs)
      )
      // The key is never null here: whereNotNull('key') above
      .select('*')) as (NewsFeedItem & { key: string })[];
    const existingItemBySlug = new Map(
      existingItems.map((item) => [item.key, item])
    );

    const created: NewsFeedItemId[] = [];
    const updated: NewsFeedItemId[] = [];
    const restored: NewsFeedItemId[] = [];
    const itemsToInsert: Pick<
      NewsFeedItem,
      | 'id'
      | 'type'
      | 'platform_identifier'
      | 'key'
      | 'title'
      | 'creation_date'
      | 'tags'
    >[] = [];
    const itemsToUpdate: {
      id: NewsFeedItemId;
      title: string;
      creation_date: Date;
      tags: string[];
    }[] = [];
    const metadataToInsert: BlogpostMetadataRow[] = [];

    for (const post of posts) {
      const existingItem = existingItemBySlug.get(post.slug);
      const id = existingItem?.id ?? (uuidv4() as NewsFeedItemId);
      const fields = {
        title: post.title,
        creation_date: new Date(post.published_at),
        tags: [...new Set(post.categories.map((category) => category.label))],
      };

      if (existingItem) {
        itemsToUpdate.push({ id, ...fields });
        (existingItem.is_deleted ? restored : updated).push(id);
      } else {
        itemsToInsert.push({
          id,
          type: NewsFeedItemType.BlogPost,
          platform_identifier: platformIdentifier,
          key: post.slug,
          ...fields,
        });
        created.push(id);
      }
      metadataToInsert.push(...buildBlogpostMetadata(id, post));
    }

    const desiredSlugSet = new Set(desiredSlugs);
    const dropped = existingItems
      .filter((item) => !item.is_deleted && !desiredSlugSet.has(item.key))
      .map((item) => item.id);

    if (itemsToInsert.length > 0) {
      await db('NewsFeedItem').insert(itemsToInsert);
    }
    for (const { id, ...fields } of itemsToUpdate) {
      await db('NewsFeedItem')
        .where({ id })
        .update({ ...fields, is_deleted: false });
    }
    if (dropped.length > 0) {
      await db('NewsFeedItem')
        .whereIn('id', dropped)
        .update({ is_deleted: true });
    }

    // Replaced as a whole, so that a removed value disappears
    const rewrittenItemIds = itemsToUpdate.map(({ id }) => id);
    if (rewrittenItemIds.length > 0) {
      await db('NewsFeedItemMetadata')
        .whereIn('news_feed_item_id', rewrittenItemIds)
        .delete();
    }
    if (metadataToInsert.length > 0) {
      await db('NewsFeedItemMetadata').insert(metadataToInsert);
    }

    // Read once the changes are applied, so that the items without key (not managed by the synchronization, yet still
    // active and given to a platform by the backfill) are listed too. Same order as the backfill.
    const activeItems: Pick<NewsFeedItem, 'title'>[] = await db<NewsFeedItem>(
      'NewsFeedItem'
    )
      .where({
        platform_identifier: platformIdentifier,
        type: NewsFeedItemType.BlogPost,
        is_deleted: false,
      })
      .orderBy('creation_date', 'desc')
      .orderBy('id', 'desc')
      .select('title');

    return {
      created,
      updated,
      dropped,
      restored,
      titles: activeItems.map(({ title }) => title),
    };
  },

  provisionNewsFeedItem: async (
    newsFeedItemId: NewsFeedItemId,
    platformIds: string[]
  ): Promise<void> => {
    const uniquePlatformIds = [...new Set(platformIds)];
    if (uniquePlatformIds.length === 0) {
      return;
    }

    await db('ProvisionedNewsFeedItem')
      .insert(
        uniquePlatformIds.map((platformId) => ({
          news_feed_item_id: newsFeedItemId,
          platform_id: platformId,
        }))
      )
      .onConflict(['news_feed_item_id', 'platform_id'])
      .ignore();
  },

  // Provisions the newest active blogpost items of a product to one platform, the source being the Hub database.
  // Idempotent: an item already provisioned to the platform is left untouched. No lock: a concurrent
  // synchronization that drops one of these items provisions it too, so the platform still deletes it.
  provisionLatestBlogpostsToPlatform: async ({
    platformId,
    platformIdentifier,
    limit,
  }: {
    platformId: string;
    platformIdentifier: PlatformIdentifier;
    limit: number;
  }): Promise<NewsFeedItemId[]> => {
    const newsFeedItems: Pick<NewsFeedItem, 'id'>[] = await db<NewsFeedItem>(
      'NewsFeedItem'
    )
      .where({
        platform_identifier: platformIdentifier,
        type: NewsFeedItemType.BlogPost,
        is_deleted: false,
      })
      .orderBy('creation_date', 'desc')
      .orderBy('id', 'desc')
      .limit(limit)
      .select('id');
    if (newsFeedItems.length === 0) {
      return [];
    }

    await db('ProvisionedNewsFeedItem')
      .insert(
        newsFeedItems.map(({ id }) => ({
          news_feed_item_id: id,
          platform_id: platformId,
        }))
      )
      .onConflict(['news_feed_item_id', 'platform_id'])
      .ignore();

    return newsFeedItems.map(({ id }) => id);
  },

  // The creation date of a blogpost is its publication date, so a post of the latest ones can be older than the
  // cutoff: an active blogpost is kept as long as the blog feed holds it, its redirect and its UUID depend on it.
  deleteNewsFeedItemsOlderThan: async (cutoffDate: Date): Promise<number> => {
    // Live blog items are only removed by the blogpost synchronization, whatever their age.
    // A dropped one is kept while platforms still have to consume its deletion: the hard
    // delete cascades to ProvisionedNewsFeedItem, so they would never be notified.
    // Release items are never removed: they keep a version from being created again.
    const deletedRows: { id: NewsFeedItemId }[] = await db('NewsFeedItem')
      .where('creation_date', '<', cutoffDate)
      .whereNot('type', NewsFeedItemType.GithubRelease)
      .where((builder) =>
        builder
          .whereNot('type', NewsFeedItemType.BlogPost)
          .orWhere((droppedBlogPost) =>
            droppedBlogPost
              .where('is_deleted', true)
              .whereNotExists(
                db('ProvisionedNewsFeedItem')
                  .whereRaw('?? = ??', [
                    'ProvisionedNewsFeedItem.news_feed_item_id',
                    'NewsFeedItem.id',
                  ])
                  .select('news_feed_item_id')
              )
          )
      )
      .delete()
      .returning('id');
    return deletedRows.length;
  },
};
