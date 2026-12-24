import {
  buildProductReleasesVariables,
  editableProductsOf,
  GITHUB_RELEASES_PRODUCT_ORDER,
  isProductReleasesNotFound,
  PRODUCT_RELEASES_PAGE_SIZE,
  sanitizeSectionDescription,
} from '@/components/product-release/product-release.utils';
import { FiligranProduct, ServiceRestriction } from '@graphql/generated';
import { describe, expect, it } from 'vitest';

const OWN_ORIGIN = 'https://hub.filigran.io';
const OWN_IMAGE_PATH = '/document/images/service-1/document-1';
const RELEASE_IMAGE_PATH =
  '/productRelease/images/RG9jdW1lbnQ6N2IyZTNjNGQtNWU2Zi00YTcwLThjOGQtOWUwZjFhMmIzYzRk';

describe('editableProductsOf', () => {
  it('should return the products of the sections whose manage capability the user holds when the user holds some of them', () => {
    // Given
    const sections = [
      { product: FiligranProduct.Xtmone },
      { product: FiligranProduct.Opencti },
      { product: FiligranProduct.Openaev },
      { product: FiligranProduct.Xtmhub },
    ];
    const heldCapabilities = new Set([
      ServiceRestriction.ManageOpencti,
      ServiceRestriction.ManageXtmhub,
    ]);

    // When
    const editableProducts = editableProductsOf(sections, heldCapabilities);

    // Then
    expect([...editableProducts]).toEqual([
      FiligranProduct.Opencti,
      FiligranProduct.Xtmhub,
    ]);
  });
});

describe('sanitizeSectionDescription', () => {
  it.each([
    {
      content: 'a script',
      html: '<p>Text</p><script>alert(1)</script>',
      expected: '<p>Text</p>',
    },
    {
      content: 'an event handler',
      html: `<img src="${OWN_IMAGE_PATH}" onerror="alert(1)">`,
      expected: `<img src="${OWN_IMAGE_PATH}">`,
    },
    {
      content: 'a javascript link',
      html: '<a href="javascript:alert(1)">Link</a>',
      expected: '<a>Link</a>',
    },
    {
      content: 'a relative link',
      html: '<a href="/app">Link</a>',
      expected: '<a>Link</a>',
    },
    {
      content: 'a foreign image',
      html: '<p>Text<img src="https://evil.example/image.png"></p>',
      expected: '<p>Text</p>',
    },
    {
      content: 'an image of the release route that is not a document id',
      html: '<p>Text<img src="/productRelease/images/not-a-uuid"></p>',
      expected: '<p>Text</p>',
    },
    {
      content: 'an image of the release route on a foreign origin',
      html: `<p>Text<img src="https://evil.example${RELEASE_IMAGE_PATH}"></p>`,
      expected: '<p>Text</p>',
    },
    {
      content: 'a base64 image',
      html: '<img src="data:image/png;base64,AAAA">',
      expected: '',
    },
    {
      content: 'a tag outside the allow-list',
      html: '<div><sub>Text</sub></div>',
      expected: 'Text',
    },
    {
      content: 'a style outside a span or outside the allow-list',
      html: '<p style="text-align: center;"><span style="font-family: Arial; color: red; font-size: 2em; background-color: rgb(1, 2, 3) !important;">Text</span></p>',
      expected:
        '<p><span style="background-color: rgb(1, 2, 3);">Text</span></p>',
    },
    {
      content: 'a size or cell span that is not a whole number',
      html: `<img src="${OWN_IMAGE_PATH}" width="12.5" height="8px"><table><tbody><tr><td colspan="x" rowspan="-1">Text</td></tr></tbody></table>`,
      expected: `<img src="${OWN_IMAGE_PATH}"><table><tbody><tr><td>Text</td></tr></tbody></table>`,
    },
    {
      content: 'an attribute outside the allow-list',
      html: '<p class="lead" id="intro">Text</p>',
      expected: '<p>Text</p>',
    },
  ])(
    'should remove $content when the description holds it',
    ({ html, expected }) => {
      // When
      const sanitized = sanitizeSectionDescription(html, OWN_ORIGIN);

      // Then
      expect(sanitized).toBe(expected);
    }
  );

  it.each([
    {
      content: 'formatting and lists',
      html: '<h2>Title</h2><h4>Sub</h4><p><strong>Bold</strong> <em>italic</em> <b>b</b> <i>i</i> <u>u</u> <s>s</s> <sup>2</sup> <code>c</code><br></p><ul><li><p>One</p><ul><li><p>Nested</p></li></ul></li></ul><ol><li>Two</li></ol>',
    },
    {
      content: 'a quote, a code block and a horizontal rule',
      html: '<blockquote><p>Quote</p></blockquote><pre><code>Code</code></pre><hr>',
    },
    {
      content: 'a text colour, a background colour and a font size',
      html: '<p><span style="color: rgb(255, 0, 0); background-color: rgb(0, 255, 0); font-size: 18px;">Text</span></p>',
    },
    {
      content: 'a table with header and merged cells',
      html: '<table><thead><tr><th colspan="2" rowspan="1">Header</th></tr></thead><tbody><tr><td>A</td><td>B</td></tr></tbody></table>',
    },
    {
      content: 'http, https and mailto links',
      html: '<p><a href="http://a.example">A</a><a href="https://b.example">B</a><a href="mailto:c@example.com">C</a></p>',
    },
    {
      content: 'a relative image from our image route',
      html: `<p><img src="${OWN_IMAGE_PATH}" alt="Screenshot" title="Tip" width="120" height="80"></p>`,
    },
    {
      content: 'a relative image from the release image route',
      html: `<p><img src="${RELEASE_IMAGE_PATH}" alt="Screenshot"></p>`,
    },
    {
      content: 'an image from the release image route on our origin',
      html: `<p><img src="${OWN_ORIGIN}${RELEASE_IMAGE_PATH}" alt="Screenshot"></p>`,
    },
    {
      content: 'an image from our image route on our origin',
      html: `<p><img src="${OWN_ORIGIN}${OWN_IMAGE_PATH}" alt="Screenshot"></p>`,
    },
  ])('should keep $content when the description holds it', ({ html }) => {
    // When
    const sanitized = sanitizeSectionDescription(html, OWN_ORIGIN);

    // Then
    expect(sanitized).toBe(html);
  });

  it.each([
    {
      content: 'a level 5 or 6 heading into a level 4 heading',
      html: '<h5>A</h5><h6>B</h6>',
      expected: '<h4>A</h4><h4>B</h4>',
    },
    {
      content: 'a deleted or struck text into a strikethrough',
      html: '<p><del>A</del><strike>B</strike></p>',
      expected: '<p><s>A</s><s>B</s></p>',
    },
    {
      content: 'a highlight into a background colour',
      html: '<p><mark data-color="#ffff00" style="background-color: rgb(255, 255, 0); color: inherit;">Text</mark></p>',
      expected:
        '<p><span style="background-color: rgb(255, 255, 0);">Text</span></p>',
    },
    {
      content: 'a font colour into a text colour',
      html: '<p><font color="#ff0000">Text</font></p>',
      expected: '<p><span style="color: rgb(255, 0, 0);">Text</span></p>',
    },
    {
      content:
        'a linked image with a caption into the image followed by its caption',
      html: `<figure><a href="https://filigran.io"><img src="${OWN_IMAGE_PATH}" alt="Screenshot"></a><figcaption>Caption</figcaption></figure>`,
      expected: `<img src="${OWN_IMAGE_PATH}" alt="Screenshot"><p>Caption</p>`,
    },
  ])(
    'should convert $content when the description holds it',
    ({ html, expected }) => {
      // When
      const sanitized = sanitizeSectionDescription(html, OWN_ORIGIN);

      // Then
      expect(sanitized).toBe(expected);
    }
  );
});

describe('buildProductReleasesVariables', () => {
  it('should request pages of 10 releases', () => {
    // When
    const variables = buildProductReleasesVariables();

    // Then
    expect(variables.first).toBe(PRODUCT_RELEASES_PAGE_SIZE);
    expect(PRODUCT_RELEASES_PAGE_SIZE).toBe(10);
  });

  it.each([undefined, ''])(
    'should send the search %j as null',
    (searchTerm) => {
      // When
      const variables = buildProductReleasesVariables(searchTerm);

      // Then
      expect(variables.searchTerm).toBeNull();
    }
  );

  it('should send a typed search as is', () => {
    // When
    const variables = buildProductReleasesVariables('zero day');

    // Then
    expect(variables.searchTerm).toBe('zero day');
  });

  it.each([
    { context: 'no release is shared', releaseId: null, expected: undefined },
    {
      context: 'a release is shared',
      releaseId: 'release-1',
      expected: 'release-1',
    },
  ])(
    'should send the shared release $expected when $context and no search is typed',
    ({ releaseId, expected }) => {
      // When
      const variables = buildProductReleasesVariables('', releaseId);

      // Then
      expect(variables.releaseId).toBe(expected);
    }
  );

  it('should drop the shared release when a search is typed', () => {
    // When
    const variables = buildProductReleasesVariables('zero day', 'release-1');

    // Then
    expect(variables.releaseId).toBeUndefined();
  });
});

describe('GITHUB_RELEASES_PRODUCT_ORDER', () => {
  it('should list the products in the order of the GitHub releases', () => {
    // When / Then
    expect(GITHUB_RELEASES_PRODUCT_ORDER).toEqual([
      FiligranProduct.Opencti,
      FiligranProduct.Openaev,
      FiligranProduct.Opencrq,
      FiligranProduct.Xtmone,
      FiligranProduct.Xtmhub,
    ]);
  });
});

describe('isProductReleasesNotFound', () => {
  it('should recognise the not found answer of the API', () => {
    // When / Then
    expect(isProductReleasesNotFound(new Error('NOT_FOUND'))).toBe(true);
  });

  it.each([new Error('Boom'), 'NOT_FOUND', null])(
    'should not take %s for a not found answer',
    (error) => {
      // When / Then
      expect(isProductReleasesNotFound(error)).toBe(false);
    }
  );
});
