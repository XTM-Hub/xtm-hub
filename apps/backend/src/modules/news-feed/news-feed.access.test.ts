import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import { NewsFeedApp } from './news-feed.app';
import { NewsFeedDomain } from './news-feed.domain';

describe('consumeProvisionedNewsFeedItems mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation {
      consumeProvisionedNewsFeedItems { news_feed_items { id } }
    }`,
    guarded: () => vi.spyOn(NewsFeedApp, 'consumeProvisionedNewsFeedItems'),
    // A Bearer token is not a platform credential: the caller is anonymous
    expected: TestHelper.expectedAccess.PLATFORM_ONLY,
    prepare: async () => {
      const platformCaller = await TestHelper.platformCaller.create();
      const keyedCaller = await TestHelper.keyedPlatformCaller.create();
      return {
        variables: {},
        expectedData: {
          consumeProvisionedNewsFeedItems: { news_feed_items: [] },
        },
        platform: { credentials: platformCaller, assertion: keyedCaller },
        cleanup: async () => {
          await platformCaller.cleanup();
          await keyedCaller.cleanup();
        },
      };
    },
  });
});

describe('consumeProvisionedNewsFeedItems mutation with a keyed registration', () => {
  const executeAsPlatform = TestHelper.useGraphqlAsPlatform();
  const EMPTY_CONSUMPTION = { news_feed_items: [] };
  const cleanups: (() => Promise<void>)[] = [];

  const givenKeyedCaller = async () => {
    const caller = await TestHelper.keyedPlatformCaller.create();
    cleanups.push(caller.cleanup);
    return caller;
  };
  const assertionHeaders = TestHelper.keyedPlatformCaller.assertionHeaders;

  afterEach(async () => {
    await Promise.all(cleanups.splice(0).map((cleanup) => cleanup()));
  });

  it('should authenticate every field of one request with its single assertion', async () => {
    // Given
    const caller = await givenKeyedCaller();

    // When
    const result = await executeAsPlatform(
      assertionHeaders(await caller.sign()),
      `mutation {
        first: consumeProvisionedNewsFeedItems { news_feed_items { id } }
        second: consumeProvisionedNewsFeedItems { news_feed_items { id } }
      }`
    );

    // Then
    expect(result).toEqual({
      data: { first: EMPTY_CONSUMPTION, second: EMPTY_CONSUMPTION },
    });
  });
});

describe('newsFeedItems query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query {
      newsFeedItems(first: 1) { edges { node { title } } }
    }`,
    guarded: () => vi.spyOn(NewsFeedDomain, 'loadPaginatedNewsFeedItems'),
    // A platform request has no session, so the guard sees an anonymous caller
    expected: TestHelper.expectedAccess.PLATFORM_ADMIN_ONLY,
    prepare: async () => {
      // The list is ordered by creation date, newest first
      const item = await TestHelper.newsFeed.createItem({
        title: 'Access matrix news feed item',
        creation_date: new Date('2999-01-01T00:00:00.000Z'),
      });
      return {
        variables: {},
        expectedData: {
          newsFeedItems: {
            edges: [{ node: { title: 'Access matrix news feed item' } }],
          },
        },
        cleanup: () => TestHelper.newsFeed.deleteItem({ id: item.id }),
      };
    },
  });
});

describe('deleteNewsFeedItem mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($id: NewsFeedItemId!) {
      deleteNewsFeedItem(id: $id)
    }`,
    guarded: () => vi.spyOn(NewsFeedApp, 'deleteNewsFeedItem'),
    // A platform request has no session, so the guard sees an anonymous caller
    expected: TestHelper.expectedAccess.PLATFORM_ADMIN_ONLY,
    prepare: async () => {
      const item = await TestHelper.newsFeed.createItem({
        title: 'Access matrix news feed item to delete',
      });
      return {
        variables: { id: item.id },
        expectedData: { deleteNewsFeedItem: true },
        cleanup: async () => {
          await TestHelper.newsFeed.deleteProvisioned({
            news_feed_item_id: item.id,
          });
          await TestHelper.newsFeed.deleteItem({ id: item.id });
        },
      };
    },
  });
});
