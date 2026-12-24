import config from 'config';
import { toGlobalId } from 'graphql-relay/node/node.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  NewsFeedItemMetadataKey,
  NewsFeedItemType,
  PlatformIdentifier,
} from '../../__generated__/resolvers-types';
import {
  buildNewsFeedDestination,
  NewsFeedDestinationRegistry,
  NewsFeedRedirectHelper,
  shouldAddUtmToUrlPath,
} from './news-feed-redirect.helper';

vi.mock('config', async (importOriginal) => {
  const mod = await importOriginal<{ default: typeof config }>();
  return {
    default: {
      get: vi.fn(mod.default.get.bind(mod.default)),
      has: mod.default.has.bind(mod.default),
    },
  };
});

const realConfigGet = vi.mocked(config.get).getMockImplementation();

const BLOG_POST_SLUG = 'threat-report-2026';
const BLOG_HOST = new URL(config.get<string>('blog_api.base_url')).hostname;
const BLOG_POST_URL = `${config.get<string>('blog_api.base_url')}/blog/${BLOG_POST_SLUG}`;
const GITHUB_HOST = 'github.com';
const OPENCTI_RELEASES_URL =
  'https://github.com/OpenCTI-Platform/opencti/releases/tag';
const OPENAEV_RELEASES_URL =
  'https://github.com/OpenAEV-Platform/openaev/releases/tag';

const PRODUCT_RELEASE_ID = '5c1f7a2e-9d34-4b8a-a1f0-6e2d9c4b7a13';

const UNSAFE_SEGMENTS: [string, string][] = [
  ['a slash', 'a/b'],
  ['a leading slash', '/a'],
  ['a question mark', 'a?b=1'],
  ['a hash', 'a#b'],
  ['a backslash', 'a\\b'],
  ['a dot dot', '..'],
  ['an embedded dot dot', 'a..b'],
  ['a single dot', '.'],
  ['a leading dot', '.hidden'],
  ['a trailing dot', 'a.'],
  ['an encoded slash', 'a%2fb'],
  ['an uppercase encoded slash', 'a%2Fb'],
  ['an encoded dot', '%2e%2e'],
  ['an encoded backslash', 'a%5cb'],
  ['an encoded hash', 'a%23b'],
  ['an encoded question mark', 'a%3fb'],
  ['a double-encoded slash', 'a%252fb'],
  ['a space', 'a b'],
  ['a newline', 'a\nb'],
  ['an at sign', 'a@evil.com'],
  ['a colon', 'a:b'],
  ['an empty string', ''],
  ['a non-ASCII character', 'café'],
  ['a too long value', 'a'.repeat(201)],
];

describe('news-feed-redirect.helper', () => {
  afterEach(() => {
    vi.mocked(config.get).mockImplementation(realConfigGet!);
  });

  describe('isSafePathSegment', () => {
    it.each(['report', 'threat-report-2026', 'a.b', 'a_b', 'A1', '2026'])(
      'should accept the simple path segment "%s"',
      (segment) => {
        expect(NewsFeedRedirectHelper.isSafePathSegment(segment)).toBe(true);
      }
    );

    it.each(UNSAFE_SEGMENTS)(
      'should refuse a path segment with %s',
      (_description, segment) => {
        expect(NewsFeedRedirectHelper.isSafePathSegment(segment)).toBe(false);
      }
    );

    it.each([[null], [undefined]])(
      'should refuse a missing path segment (%s)',
      (segment) => {
        expect(NewsFeedRedirectHelper.isSafePathSegment(segment)).toBe(false);
      }
    );
  });

  describe('buildUrlWithSegment', () => {
    it('should build the url from the fixed origin and path prefix', () => {
      const url = NewsFeedRedirectHelper.buildUrlWithSegment({
        origin: 'https://filigran.io',
        pathPrefix: '/blog/',
        segment: BLOG_POST_SLUG,
      });

      expect(url).toBe(`https://filigran.io/blog/${BLOG_POST_SLUG}`);
    });

    // The unsafe segments are exhaustively covered by isSafePathSegment
    it.each(UNSAFE_SEGMENTS.slice(0, 3))(
      'should not build a url for a segment with %s',
      (_description, segment) => {
        const url = NewsFeedRedirectHelper.buildUrlWithSegment({
          origin: 'https://filigran.io',
          pathPrefix: '/blog/',
          segment,
        });

        expect(url).toBeUndefined();
      }
    );
  });

  describe('appendUtmParams', () => {
    it('should forward the standard utm parameters and nothing else', () => {
      const url = NewsFeedRedirectHelper.appendUtmParams(BLOG_POST_URL, {
        utm_source: 'opencti',
        utm_medium: 'newsfeed',
        utm_campaign: 'blog_posts',
        utm_content: 'blog_posts',
        utm_term: 'term',
        platform_id: '9b0c7a3e-1111-4a9e-8d6f-0d4f5a7c9e10',
        redirect: 'https://evil.example',
        UTM_SOURCE: 'upper',
        utm: 'no-underscore',
      });

      expect(url).toBe(
        `${BLOG_POST_URL}?utm_source=opencti&utm_medium=newsfeed&utm_campaign=blog_posts&utm_content=blog_posts&utm_term=term`
      );
    });

    it('should drop the utm keys that are not standard', () => {
      const url = NewsFeedRedirectHelper.appendUtmParams(BLOG_POST_URL, {
        utm_source: 'opencti',
        utm_junk: 'x',
        utm_anything_else: 'y',
      });

      expect(url).toBe(`${BLOG_POST_URL}?utm_source=opencti`);
    });

    it('should encode the forwarded values', () => {
      const url = NewsFeedRedirectHelper.appendUtmParams(BLOG_POST_URL, {
        utm_content: 'a&b=c#d',
      });

      expect(url).toBe(`${BLOG_POST_URL}?utm_content=a%26b%3Dc%23d`);
    });

    it('should ignore repeated and non string values', () => {
      const url = NewsFeedRedirectHelper.appendUtmParams(BLOG_POST_URL, {
        utm_term: ['a', 'b'],
        utm_campaign: { nested: 'x' },
      });

      expect(url).toBe(BLOG_POST_URL);
    });

    it('should drop a value longer than the limit and keep one at the limit', () => {
      const url = NewsFeedRedirectHelper.appendUtmParams(BLOG_POST_URL, {
        utm_source: 'a'.repeat(101),
        utm_campaign: 'b'.repeat(100),
      });

      expect(url).toBe(`${BLOG_POST_URL}?utm_campaign=${'b'.repeat(100)}`);
    });

    it('should leave the url untouched when the query has no utm parameter', () => {
      const url = NewsFeedRedirectHelper.appendUtmParams(BLOG_POST_URL, {
        platform_id: 'x',
      });

      expect(url).toBe(BLOG_POST_URL);
    });
  });

  describe('buildNewsFeedDestination', () => {
    it('should build the blog post destination from the blog_post_slug metadata', () => {
      const destination = buildNewsFeedDestination(
        NewsFeedItemType.BlogPost,
        {
          [NewsFeedItemMetadataKey.BlogPostSlug]: BLOG_POST_SLUG,
          [NewsFeedItemMetadataKey.UrlPath]: 'redirect/news-feed/ignored',
        },
        PlatformIdentifier.Opencti
      );

      expect(destination).toEqual({
        url: BLOG_POST_URL,
        host: BLOG_HOST,
        forwardUtmParams: true,
      });
    });

    it('should build the blog post destination from the configured blog base url', () => {
      vi.mocked(config.get).mockImplementation((key: string) =>
        key === 'blog_api.base_url' ? 'https://blog.test' : realConfigGet?.(key)
      );

      const destination = buildNewsFeedDestination(
        NewsFeedItemType.BlogPost,
        { [NewsFeedItemMetadataKey.BlogPostSlug]: BLOG_POST_SLUG },
        PlatformIdentifier.Opencti
      );

      expect(destination?.url).toBe(`https://blog.test/blog/${BLOG_POST_SLUG}`);
      expect(destination?.host).toBe('blog.test');
    });

    it.each([
      [
        'an unsafe blog_post_slug',
        { [NewsFeedItemMetadataKey.BlogPostSlug]: 'a/b' },
      ],
      ['no blog_post_slug', {}],
    ])('should refuse a blog post with %s', (_description, metadata) => {
      expect(
        buildNewsFeedDestination(
          NewsFeedItemType.BlogPost,
          metadata,
          PlatformIdentifier.Opencti
        )
      ).toBeUndefined();
    });

    it.each([
      [
        'an OpenCTI non-LTS',
        PlatformIdentifier.Opencti,
        '7.261201.0',
        OPENCTI_RELEASES_URL,
      ],
      [
        'an OpenCTI LTS',
        PlatformIdentifier.Opencti,
        '7.260309.0-lts.8',
        OPENCTI_RELEASES_URL,
      ],
      [
        'an OpenAEV',
        PlatformIdentifier.Openaev,
        '3.261104.0',
        OPENAEV_RELEASES_URL,
      ],
    ])(
      'should build the release tag destination of the repository of the platform when the release is %s version',
      (_description, platformIdentifier, productVersion, releasesUrl) => {
        // When
        const destination = buildNewsFeedDestination(
          NewsFeedItemType.GithubRelease,
          {
            [NewsFeedItemMetadataKey.ProductVersion]: productVersion,
            [NewsFeedItemMetadataKey.UrlPath]: 'redirect/news-feed/ignored',
          },
          platformIdentifier
        );

        // Then
        expect(destination).toEqual({
          url: `${releasesUrl}/${productVersion}`,
          host: GITHUB_HOST,
          forwardUtmParams: false,
        });
      }
    );

    it('should refuse a GitHub release of a platform identifier without GitHub repository', () => {
      // When
      const destination = buildNewsFeedDestination(
        NewsFeedItemType.GithubRelease,
        { [NewsFeedItemMetadataKey.ProductVersion]: '1.0.0' },
        PlatformIdentifier.Xtmone
      );

      // Then
      expect(destination).toBeUndefined();
    });

    it.each([
      [
        'an unsafe product_version',
        { [NewsFeedItemMetadataKey.ProductVersion]: '../../evil' },
      ],
      [
        'a product_version with a query',
        { [NewsFeedItemMetadataKey.ProductVersion]: '7.261201.0?a=1' },
      ],
      ['no product_version', {}],
      [
        'only a blog_post_slug',
        { [NewsFeedItemMetadataKey.BlogPostSlug]: BLOG_POST_SLUG },
      ],
    ])('should refuse a GitHub release with %s', (_description, metadata) => {
      // When
      const destination = buildNewsFeedDestination(
        NewsFeedItemType.GithubRelease,
        metadata,
        PlatformIdentifier.Opencti
      );

      // Then
      expect(destination).toBeUndefined();
    });

    it('should build the release redirect destination from the product_release_id metadata, keeping the id when utm parameters are forwarded', () => {
      // When
      const destination = buildNewsFeedDestination(
        NewsFeedItemType.ProductRelease,
        { [NewsFeedItemMetadataKey.ProductReleaseId]: PRODUCT_RELEASE_ID },
        PlatformIdentifier.Opencti
      );

      // Then
      const releaseUrl = `${config.get<string>('base_url_front')}/redirect/xtm_platform_releases/${encodeURIComponent(toGlobalId('ProductRelease', PRODUCT_RELEASE_ID))}`;
      expect(destination).toEqual({
        url: releaseUrl,
        host: new URL(config.get<string>('base_url_front')).hostname,
        forwardUtmParams: true,
      });
      expect(
        NewsFeedRedirectHelper.appendUtmParams(destination!.url, {
          utm_source: 'opencti',
        })
      ).toBe(`${releaseUrl}?utm_source=opencti`);
    });

    it.each([
      [
        'an invalid product_release_id',
        { [NewsFeedItemMetadataKey.ProductReleaseId]: 'not-a-uuid&a=1' },
      ],
      ['no product_release_id', {}],
    ])('should refuse a product release with %s', (_description, metadata) => {
      expect(
        buildNewsFeedDestination(
          NewsFeedItemType.ProductRelease,
          metadata,
          PlatformIdentifier.Opencti
        )
      ).toBeUndefined();
    });

    it.each([
      NewsFeedItemType.ResourceCustomDashboard,
      NewsFeedItemType.ResourceCustomView,
      NewsFeedItemType.ResourceIntegration,
      NewsFeedItemType.ResourcePlaybook,
      'constructor',
      '__proto__',
      'UNKNOWN_TYPE',
    ])('should have no destination for the type "%s"', (type) => {
      expect(
        buildNewsFeedDestination(
          type as NewsFeedItemType,
          { [NewsFeedItemMetadataKey.BlogPostSlug]: BLOG_POST_SLUG },
          PlatformIdentifier.Opencti
        )
      ).toBeUndefined();
    });
  });

  describe('newsFeedDestinationRegistry', () => {
    it('should only register the blog post, GitHub release and product release types', () => {
      expect(Object.keys(NewsFeedDestinationRegistry)).toEqual([
        NewsFeedItemType.BlogPost,
        NewsFeedItemType.GithubRelease,
        NewsFeedItemType.ProductRelease,
      ]);
    });
  });

  describe('shouldAddUtmToUrlPath', () => {
    it.each([
      [NewsFeedItemType.BlogPost, true],
      [NewsFeedItemType.ResourceCustomDashboard, true],
      [NewsFeedItemType.ResourceScenario, true],
      [NewsFeedItemType.GithubRelease, false],
    ])(
      'should add the utm parameters to the url_path of a %s item only when its redirect forwards them: %s',
      (type, expected) => {
        // When
        const result = shouldAddUtmToUrlPath(type);

        // Then
        expect(result).toBe(expected);
      }
    );
  });
});
