import {
  addOpenaevBlogpost,
  dropOpenaevBlogpost,
  isNewsFeedItemPulled,
  loadGithubReleaseItem,
  provisionNewsFeedItem,
  updateOpenaevBlogpost,
} from '../../db-utils/news-feed.helper';
import { expect, test } from '../../fixtures/baseFixtures';
import OpenaevNewsFeedPage from '../../model/platforms/openaev-news-feed.pageModel';
import {
  getPlatformUrl,
  OPENAEV,
} from '../../model/platforms/xtm-platform.pageModel';
import { announceOpenaevRelease } from '../../utils/hub-product-version.util';
import {
  signInToXtmHubAndPlatform,
  skipWithoutPlatform,
} from '../platform-registration';

// OpenAEV keeps the news feed of earlier attempts: a title, a slug and a version of this attempt only.
const attemptId = () => `${Date.now()}`;

// The version of a release is x.y.z with 1 to 6 digits in y: below the 6 digits of a millisecond clock.
const uniqueReleaseVersion = () => `99.${Date.now() % 1_000_000}.0`;

// OpenAEV pulls the news feed only from its XTM Hub collector, which the CI runs every second.
const waitUntilPulled = (id: string, title: string) =>
  expect
    .poll(() => isNewsFeedItemPulled(id), {
      message: `OpenAEV did not pull "${title}" from XTM Hub`,
      timeout: 20_000,
    })
    .toBe(true);

// XTM Hub creates the item of a release after the announcement returned.
const waitForGithubRelease = async (version: string) => {
  let release: Awaited<ReturnType<typeof loadGithubReleaseItem>>;
  await expect(async () => {
    release = await loadGithubReleaseItem(version);
    expect(
      release,
      `XTM Hub did not create the news feed item of the release ${version}`
    ).toBeDefined();
  }).toPass({ timeout: 15_000 });
  if (!release) {
    throw new Error(`The release ${version} has no news feed item`);
  }
  return release;
};

test.describe('OpenAEV news feed', () => {
  skipWithoutPlatform(OPENAEV);

  // Set once the platform is known to run: OPENAEV_URL is not set when the specs are skipped.
  let platformUrl: string;
  let newsFeedPage: OpenaevNewsFeedPage;

  test.beforeEach(async ({ page }) => {
    platformUrl = getPlatformUrl(OPENAEV);
    newsFeedPage = new OpenaevNewsFeedPage(page, platformUrl);
    const platformPage = await signInToXtmHubAndPlatform(page, OPENAEV);
    // XTM Hub only gives items to the platforms connected when it provisions them.
    await platformPage.connectToXtmHub('E2E OpenAEV');
  });

  // Each test waits for OpenAEV to pull from XTM Hub at least once, after signing in and connecting: more than the
  // default timeout, which would otherwise fail a slow pull as a broken flow.
  test('should show a blogpost provisioned to a connected OpenAEV in its News Feed, and open the right blogpost', async () => {
    test.setTimeout(90_000);
    const attempt = attemptId();
    const slug = `e2e-openaev-blogpost-${attempt}`;
    const title = `e2e OpenAEV blogpost ${attempt}`;

    const id =
      await test.step('publication: a blogpost is provisioned to OpenAEV by a direct insert in the Hub database', async () => {
        const blogpostId = await addOpenaevBlogpost({ slug, title });
        await provisionNewsFeedItem({ platformUrl, id: blogpostId });
        return blogpostId;
      });

    await test.step('delivery: OpenAEV pulls it from XTM Hub', async () => {
      await waitUntilPulled(id, title);
    });

    await test.step('display: it is in the News Feed of OpenAEV', async () => {
      await newsFeedPage.waitForItem('blogposts', title);
    });

    await test.step('link: it opens the right blogpost', async () => {
      const destination = await newsFeedPage.openItemLink(
        'blogposts',
        title,
        (url) =>
          /(^|\.)filigran\.io$/.test(url.hostname) &&
          url.pathname.startsWith('/blog/')
      );
      // The host depends on the environment of XTM Hub (staging.filigran.io outside production).
      expect(destination.protocol).toBe('https:');
      expect(destination.hostname).toMatch(/(^|\.)filigran\.io$/);
      expect(destination.pathname).toBe(`/blog/${slug}`);
      expect(Object.fromEntries(destination.searchParams)).toEqual({
        utm_source: 'openaev',
        utm_medium: 'newsfeed',
        utm_campaign: 'blog_posts',
        utm_content: 'blog_posts',
      });
    });
  });

  test('should update a blogpost updated at the source and remove one dropped at the source', async () => {
    // Three deliveries, one after each change of the blogpost.
    test.setTimeout(120_000);
    const attempt = attemptId();
    const slug = `e2e-openaev-blogpost-${attempt}`;
    const title = `e2e OpenAEV blogpost ${attempt}`;
    const updatedTitle = `${title} updated`;

    const id =
      await test.step('publication: a blogpost is provisioned to OpenAEV by a direct insert, and OpenAEV shows it', async () => {
        const blogpostId = await addOpenaevBlogpost({ slug, title });
        await provisionNewsFeedItem({ platformUrl, id: blogpostId });
        await waitUntilPulled(blogpostId, title);
        await newsFeedPage.waitForItem('blogposts', title);
        return blogpostId;
      });

    await test.step('update: the blogpost changed at the source, OpenAEV shows the new title', async () => {
      await updateOpenaevBlogpost({
        id,
        slug,
        title: updatedTitle,
        summary: 'An updated summary',
      });
      await provisionNewsFeedItem({ platformUrl, id });
      await waitUntilPulled(id, updatedTitle);
      await newsFeedPage.waitForItem('blogposts', updatedTitle);
      await newsFeedPage.expectNoItem('blogposts', title);
    });

    await test.step('drop: the blogpost is gone from the source, OpenAEV removes it', async () => {
      await dropOpenaevBlogpost(id);
      await provisionNewsFeedItem({ platformUrl, id });
      await waitUntilPulled(id, updatedTitle);
      await newsFeedPage.expectNoItem('blogposts', updatedTitle);
    });
  });

  test('should show a new GitHub release and open the right release', async () => {
    test.setTimeout(90_000);
    const version = uniqueReleaseVersion();

    const release =
      await test.step('provisioning: XTM Hub creates the item of a new release', async () => {
        await announceOpenaevRelease(version);
        return waitForGithubRelease(version);
      });

    // Nothing left to pull is not a proof of delivery: the item is also left without provisioning when the Hub gave it
    // to no platform (a version below the gate). The display step is the proof.
    await test.step('delivery: nothing is left for OpenAEV to pull', async () => {
      await waitUntilPulled(release.id, release.title);
    });

    await test.step('display: it is in the News Feed of OpenAEV, which proves it was provisioned and delivered', async () => {
      await newsFeedPage.waitForItem('releases', release.title);
      // The user can read the version in the row.
      await expect(
        newsFeedPage.getItem('releases', release.title)
      ).toContainText(version);
    });

    await test.step('link: it opens the right release', async () => {
      const destination = await newsFeedPage.openItemLink(
        'releases',
        release.title,
        (url) => url.hostname === 'github.com'
      );
      expect(destination.toString()).toBe(
        `https://github.com/OpenAEV-Platform/openaev/releases/tag/${version}`
      );
    });
  });
});
