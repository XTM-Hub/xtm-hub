import config from 'config';
import { toGlobalId } from 'graphql-relay/node/node.js';
import { afterEach, describe, expect, it } from 'vitest';
import { FiligranProduct } from '../../__generated__/resolvers-types';
import portalConfig from '../../config';
import { DocumentId } from '../../model/kanel/public/Document';
import { assertUuid } from '../../utils/uuid.util';
import { PRODUCT_RELEASE_IMAGE_PATH } from './product-release.const';
import {
  buildTeamsChannelUrl,
  extractProductReleaseImageIds,
  hasDescriptionContent,
  productReleaseImageUrl,
  rewriteProductReleaseImageLinksToPublicUrls,
  sanitizeSectionDescription,
  toAbsoluteImageSources,
} from './product-release.helper';

const OWN_IMAGE_PATH = '/document/images/c2VydmljZQ==/ZG9jdW1lbnQ=';
const OWN_IMAGE_URL = `${new URL(config.get<string>('base_url_front')).origin}${OWN_IMAGE_PATH}`;
const BASE_URL_FRONT = config.get<string>('base_url_front');
const RELEASE_IMAGE_ID = assertUuid<DocumentId>(
  '7b2e3c4d-5e6f-4a70-8c8d-9e0f1a2b3c4d'
);
const RELEASE_IMAGE_PATH = productReleaseImageUrl(RELEASE_IMAGE_ID);
const RELEASE_IMAGE_URL = `${new URL(BASE_URL_FRONT).origin}${RELEASE_IMAGE_PATH}`;

describe('sanitizeSectionDescription', () => {
  it.each([
    {
      label: 'formatting, headings, lists and line breaks',
      input:
        '<h2>Title</h2><h4>Sub</h4><p><b>a</b><strong>b</strong><i>c</i><em>d</em><u>e</u><s>f</s><sup>g</sup><code>h</code><br></p><ul><li><p>x</p><ul><li><p>y</p></li></ul></li></ul><ol><li>z</li></ol>',
      expected:
        '<h2>Title</h2><h4>Sub</h4><p><b>a</b><strong>b</strong><i>c</i><em>d</em><u>e</u><s>f</s><sup>g</sup><code>h</code><br /></p><ul><li><p>x</p><ul><li><p>y</p></li></ul></li></ul><ol><li>z</li></ol>',
    },
    {
      label: 'a quote, a code block and a horizontal rule',
      input: '<blockquote><p>q</p></blockquote><pre><code>c</code></pre><hr>',
      expected:
        '<blockquote><p>q</p></blockquote><pre><code>c</code></pre><hr />',
    },
    {
      label: 'a text colour, a background colour and a font size',
      input:
        '<span style="color: rgb(255, 0, 0); background-color: #0f0; font-size: 18px;">t</span>',
      expected:
        '<span style="color:rgb(255, 0, 0);background-color:#0f0;font-size:18px">t</span>',
    },
    {
      label: 'a table with header and merged cells',
      input:
        '<table><thead><tr><th colspan="2" rowspan="1">h</th></tr></thead><tbody><tr><td>a</td><td>b</td></tr></tbody></table>',
      expected:
        '<table><thead><tr><th colspan="2" rowspan="1">h</th></tr></thead><tbody><tr><td>a</td><td>b</td></tr></tbody></table>',
    },
    {
      label: 'an http and a mailto link',
      input:
        '<a href="https://filigran.io">site</a><a href="mailto:team@filigran.io">mail</a>',
      expected:
        '<a href="https://filigran.io">site</a><a href="mailto:team@filigran.io">mail</a>',
    },
    {
      label: 'an image of our own image route, relative',
      input: `<img src="${OWN_IMAGE_PATH}" alt="screenshot" title="tip" width="120" height="80">`,
      expected: `<img src="${OWN_IMAGE_PATH}" alt="screenshot" title="tip" width="120" height="80" />`,
    },
    {
      label: 'an image of our own image route, on our base URL',
      input: `<img src="${OWN_IMAGE_URL}">`,
      expected: `<img src="${OWN_IMAGE_URL}" />`,
    },
    {
      label: 'an image of the release image route, relative',
      input: `<p><img src="${RELEASE_IMAGE_PATH}"></p>`,
      expected: `<p><img src="${RELEASE_IMAGE_PATH}" /></p>`,
    },
    {
      label: 'an image of the release image route, on our base URL',
      input: `<img src="${RELEASE_IMAGE_URL}">`,
      expected: `<img src="${RELEASE_IMAGE_URL}" />`,
    },
  ])('should keep $label', ({ input, expected }) => {
    // When
    const result = sanitizeSectionDescription(input);

    // Then
    expect(result).toBe(expected);
  });

  it.each([
    {
      label: 'a script and a style with their content',
      input: '<p>text</p><script>alert(1)</script><style>p{}</style>',
      expected: '<p>text</p>',
    },
    {
      label: 'an event handler of an image',
      input: `<img src="${OWN_IMAGE_PATH}" onerror="alert(1)">`,
      expected: `<img src="${OWN_IMAGE_PATH}" />`,
    },
    {
      label: 'an image of another host',
      input: '<p><img src="https://evil.example/x.png"></p>',
      expected: '<p></p>',
    },
    {
      label: 'an image of the release image route that is not a document id',
      input: `<p><img src="${PRODUCT_RELEASE_IMAGE_PATH}/not-a-uuid"></p>`,
      expected: '<p></p>',
    },
    {
      label: 'an image of the release image route on another host',
      input: `<p><img src="https://evil.example${RELEASE_IMAGE_PATH}"></p>`,
      expected: '<p></p>',
    },
    {
      label: 'an image of our route on a protocol-relative host',
      input: `<p><img src="//evil.example${OWN_IMAGE_PATH}"></p>`,
      expected: '<p></p>',
    },
    {
      label: 'a javascript: link target',
      input: '<a href=" JaVaScRiPt:alert(1)">x</a>',
      expected: '<a>x</a>',
    },
    {
      label: 'a relative link target',
      input: '<a href="/app">x</a>',
      expected: '<a>x</a>',
    },
    {
      label: 'the other attributes of a link',
      input:
        '<a href="https://filigran.io" target="_blank" onclick="alert(1)">x</a>',
      expected: '<a href="https://filigran.io">x</a>',
    },
    {
      label: 'the tags outside the allow-list, keeping their text',
      input: '<div>a</div><p>b<sub>c</sub></p>',
      expected: 'a<p>bc</p>',
    },
    {
      label:
        'the styles outside a span and the span styles outside the allow-list',
      input:
        '<p style="text-align: center;"><span style="font-family: Arial; color: red; font-size: 2em; background-color: rgb(1, 2, 3) !important;">t</span></p>',
      expected: '<p><span style="background-color:rgb(1, 2, 3)">t</span></p>',
    },
    {
      label: 'the sizes and cell spans that are not whole numbers',
      input: `<img src="${OWN_IMAGE_PATH}" width="12.5" height="8px"><table><tr><td colspan="x" rowspan="-1">a</td></tr></table>`,
      expected: `<img src="${OWN_IMAGE_PATH}" /><table><tr><td>a</td></tr></table>`,
    },
  ])('should remove $label', ({ input, expected }) => {
    // When
    const result = sanitizeSectionDescription(input);

    // Then
    expect(result).toBe(expected);
  });

  it.each([
    {
      label: 'a level 5 or 6 heading into a level 4 heading',
      input: '<h5>a</h5><h6>b</h6>',
      expected: '<h4>a</h4><h4>b</h4>',
    },
    {
      label: 'a deleted or struck text into a strikethrough',
      input: '<del>a</del><strike>b</strike>',
      expected: '<s>a</s><s>b</s>',
    },
    {
      label: 'a highlight into a background colour',
      input:
        '<mark data-color="#ffff00" style="background-color: rgb(255, 255, 0); color: inherit;">a</mark>',
      expected: '<span style="background-color:rgb(255, 255, 0)">a</span>',
    },
    {
      label: 'a font colour into a text colour',
      input: '<font color="#ff0000">a</font>',
      expected: '<span style="color:#ff0000">a</span>',
    },
    {
      label:
        'a linked image with a caption into the image followed by its caption',
      input: `<figure><a href="https://filigran.io"><img src="${OWN_IMAGE_PATH}" alt="screenshot"></a><figcaption>caption</figcaption></figure>`,
      expected: `<img src="${OWN_IMAGE_PATH}" alt="screenshot" /><p>caption</p>`,
    },
  ])('should convert $label', ({ input, expected }) => {
    // When
    const result = sanitizeSectionDescription(input);

    // Then
    expect(result).toBe(expected);
  });
});

describe('extractProductReleaseImageIds', () => {
  const IMAGE_ID = assertUuid<DocumentId>(
    '5f0c1a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b'
  );

  it.each([
    {
      label: 'the encoded id of a document',
      text: `<img src="${productReleaseImageUrl(IMAGE_ID)}">`,
      expected: [IMAGE_ID],
    },
    {
      label: 'an encoded id holding the uuid in uppercase',
      text: `<img src="${PRODUCT_RELEASE_IMAGE_PATH}/${toGlobalId('Document', IMAGE_ID.toUpperCase())}">`,
      expected: [IMAGE_ID],
    },
    {
      label: 'an encoded id of another type',
      text: `<img src="${PRODUCT_RELEASE_IMAGE_PATH}/${toGlobalId('ServiceInstance', IMAGE_ID)}">`,
      expected: [],
    },
  ])(
    'should return $expected when the text holds $label',
    ({ text, expected }) => {
      // When
      const ids = extractProductReleaseImageIds(text);

      // Then
      expect(ids).toEqual(expected);
    }
  );
});

describe('rewriteProductReleaseImageLinksToPublicUrls', () => {
  const FIRST_IMAGE_ID = assertUuid<DocumentId>(
    '5f0c1a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b'
  );
  const SECOND_IMAGE_ID = assertUuid<DocumentId>(
    '6a1d2b3c-4d5e-4f60-9b7c-8d9e0f1a2b3c'
  );
  const publicUrlOf = (id: DocumentId) =>
    `${BASE_URL_FRONT}${productReleaseImageUrl(id)}`;

  it.each([
    {
      label: 'two Markdown images',
      text: `![first](${productReleaseImageUrl(FIRST_IMAGE_ID)}) and ![second](${productReleaseImageUrl(SECOND_IMAGE_ID)})`,
      expected: `![first](${publicUrlOf(FIRST_IMAGE_ID)}) and ![second](${publicUrlOf(SECOND_IMAGE_ID)})`,
    },
    {
      label: 'an image id in uppercase',
      text: `![first](${productReleaseImageUrl(assertUuid<DocumentId>(FIRST_IMAGE_ID.toUpperCase()))})`,
      expected: `![first](${publicUrlOf(FIRST_IMAGE_ID)})`,
    },
    {
      label: 'an image already on the public url',
      text: `![first](${publicUrlOf(FIRST_IMAGE_ID)})`,
      expected: `![first](${publicUrlOf(FIRST_IMAGE_ID)})`,
    },
    {
      label: 'a relative and an absolute image',
      text: `![first](${productReleaseImageUrl(FIRST_IMAGE_ID)}) ![second](${publicUrlOf(SECOND_IMAGE_ID)})`,
      expected: `![first](${publicUrlOf(FIRST_IMAGE_ID)}) ![second](${publicUrlOf(SECOND_IMAGE_ID)})`,
    },
    {
      label: 'an image of the release route on another host',
      text: `![first](https://other.example${productReleaseImageUrl(FIRST_IMAGE_ID)})`,
      expected: `![first](https://other.example${productReleaseImageUrl(FIRST_IMAGE_ID)})`,
    },
    {
      label: 'a release image path written as plain text or code',
      text: `Call \`${productReleaseImageUrl(FIRST_IMAGE_ID)}\` or ${productReleaseImageUrl(SECOND_IMAGE_ID)}`,
      expected: `Call \`${productReleaseImageUrl(FIRST_IMAGE_ID)}\` or ${productReleaseImageUrl(SECOND_IMAGE_ID)}`,
    },
    {
      label: 'a release image path with a raw uuid',
      text: `![first](${PRODUCT_RELEASE_IMAGE_PATH}/${FIRST_IMAGE_ID})`,
      expected: `![first](${PRODUCT_RELEASE_IMAGE_PATH}/${FIRST_IMAGE_ID})`,
    },
    {
      label: 'no release image',
      text: '![logo](https://example.com/logo.png)',
      expected: '![logo](https://example.com/logo.png)',
    },
  ])(
    'should answer the public image urls when the text holds $label',
    ({ text, expected }) => {
      // When
      const result = rewriteProductReleaseImageLinksToPublicUrls(text);

      // Then
      expect(result).toBe(expected);
    }
  );
});

describe('toAbsoluteImageSources', () => {
  const ORIGIN = new URL(config.get<string>('base_url_front')).origin;
  const FIRST_ID = assertUuid<DocumentId>(
    '3f2b8c1e-0d4a-4b6f-9a7e-1c5d2e8f4a60'
  );
  const SECOND_ID = assertUuid<DocumentId>(
    '7a9c4e21-5b3d-4c8f-8e16-2d0f6b9a1c35'
  );

  it('should make every own image source absolute and list each image once', () => {
    // Given
    const description = `<p><img src="${productReleaseImageUrl(FIRST_ID)}" alt="a"></p><p><img src="${ORIGIN}${productReleaseImageUrl(SECOND_ID)}"></p><p><img src="${productReleaseImageUrl(FIRST_ID)}"></p>`;

    // When
    const result = toAbsoluteImageSources(description);

    // Then
    expect(result.images).toEqual([
      `${ORIGIN}${productReleaseImageUrl(FIRST_ID)}`,
      `${ORIGIN}${productReleaseImageUrl(SECOND_ID)}`,
    ]);
    for (const image of result.images) {
      expect(result.description).toContain(`src="${image}"`);
    }
    expect(result.description).not.toContain('src="/');
  });

  it('should leave the image source as it is and list nothing when it is not an encoded document id', () => {
    // Given
    const description = `<p><img src="${PRODUCT_RELEASE_IMAGE_PATH}/${FIRST_ID}"></p>`;

    // When
    const result = toAbsoluteImageSources(description);

    // Then
    expect(result).toEqual({ description, images: [] });
  });

  it('should leave a description without image as it is', () => {
    // When
    const result = toAbsoluteImageSources('<p>No image</p>');

    // Then
    expect(result).toEqual({ description: '<p>No image</p>', images: [] });
  });
});

describe('buildTeamsChannelUrl', () => {
  const channels = portalConfig.product_release_teams_channels;
  const initial = { ...channels[FiligranProduct.Opencti] };

  afterEach(() => {
    channels[FiligranProduct.Opencti] = { ...initial };
  });

  it('should build the channel link from the channel and group ids of the product', () => {
    // Given
    channels[FiligranProduct.Opencti] = {
      channel_id: '19:abc@thread.tacv2',
      group_id: 'd1e2f3',
    };

    // When
    const url = buildTeamsChannelUrl(FiligranProduct.Opencti);

    // Then
    expect(url).toBe(
      'https://teams.microsoft.com/l/channel/19%3Aabc%40thread.tacv2/channel?groupId=d1e2f3'
    );
  });

  it.each([
    { channel_id: '', group_id: 'd1e2f3' },
    { channel_id: '19:abc@thread.tacv2', group_id: '' },
  ])('should answer null when an id is not configured', (ids) => {
    // Given
    channels[FiligranProduct.Opencti] = ids;

    // When
    const url = buildTeamsChannelUrl(FiligranProduct.Opencti);

    // Then
    expect(url).toBeNull();
  });
});

describe('hasDescriptionContent', () => {
  it.each([
    '',
    '   ',
    '<p></p>',
    '<p><br></p>',
    '<p>&nbsp;</p>',
    '<p> &#160; </p>',
    '<p><img src="/document/images/YQ==/Yg=="></p>',
  ])('should answer false for the description %j', (description) => {
    // When
    const hasContent = hasDescriptionContent(description);

    // Then
    expect(hasContent).toBe(false);
  });

  it.each(['<p>Release notes</p>', '<p><strong>New</strong></p>'])(
    'should answer true for the description %j',
    (description) => {
      // When
      const hasContent = hasDescriptionContent(description);

      // Then
      expect(hasContent).toBe(true);
    }
  );
});
