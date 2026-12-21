import config from 'config';
import sanitizeHtml from 'sanitize-html';
import { DocumentId } from '../../model/kanel/public/Document';
import { assertUuid, isUuid } from '../../utils/uuid.util';
import { PRODUCT_RELEASE_IMAGE_PATH } from './product-release.const';

const OwnImagePath = /^\/document\/images\/[\w+=-]+\/[\w+=-]+$/;
const LinkScheme = /^(https?|mailto):/i;
const WholeNumber = /^\d+$/;
const Color =
  /^(#[\da-f]{3}|#[\da-f]{6}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))$/i;
const FontSize = /^\d+(\.\d+)?px$/;

const ownImagePathOf = (src: string): string => {
  const ownOrigin = `${new URL(config.get<string>('base_url_front')).origin}/`;
  return src.startsWith(ownOrigin) ? src.slice(ownOrigin.length - 1) : src;
};

const isOwnImageSource = (src: string | undefined): boolean =>
  !!src && OwnImagePath.test(ownImagePathOf(src));

const ImportantFlag = /!\s*important/gi;

const styleAttributes = (style: string | undefined): sanitizeHtml.Attributes =>
  style ? { style: style.replace(ImportantFlag, '') } : {};

const keepWholeNumbers =
  (names: readonly string[]): sanitizeHtml.Transformer =>
  (tagName, attribs) => ({
    tagName,
    attribs: Object.fromEntries(
      Object.entries(attribs).filter(
        ([name, value]) => !names.includes(name) || WholeNumber.test(value)
      )
    ),
  });

const ProductReleaseSectionSanitizeOptions: sanitizeHtml.IOptions = {
  allowedTags: [
    'p',
    'br',
    'b',
    'strong',
    'i',
    'em',
    'u',
    's',
    'sup',
    'h1',
    'h2',
    'h3',
    'h4',
    'ul',
    'ol',
    'li',
    'a',
    'img',
    'span',
    'table',
    'thead',
    'tbody',
    'tr',
    'th',
    'td',
    'blockquote',
    'pre',
    'code',
    'hr',
  ],
  allowedAttributes: {
    a: ['href'],
    img: ['src', 'alt', 'title', 'width', 'height'],
    span: ['style'],
    th: ['colspan', 'rowspan'],
    td: ['colspan', 'rowspan'],
  },
  allowedStyles: {
    span: {
      color: [Color],
      'background-color': [Color],
      'font-size': [FontSize],
    },
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesByTag: {},
  allowProtocolRelative: false,
  disallowedTagsMode: 'discard',
  transformTags: {
    h5: 'h4',
    h6: 'h4',
    del: 's',
    strike: 's',
    figcaption: 'p',
    span: (tagName, { style }) => ({
      tagName,
      attribs: styleAttributes(style),
    }),
    mark: (_tagName, { style }) => ({
      tagName: 'span',
      attribs: styleAttributes(style),
    }),
    font: (_tagName, { color }) => ({
      tagName: 'span',
      attribs: styleAttributes(color && `color:${color}`),
    }),
    a: (tagName, { href, ...attribs }) => ({
      tagName,
      attribs:
        href && LinkScheme.test(href.trim())
          ? { ...attribs, href: href.trim() }
          : attribs,
    }),
    img: keepWholeNumbers(['width', 'height']),
    th: keepWholeNumbers(['colspan', 'rowspan']),
    td: keepWholeNumbers(['colspan', 'rowspan']),
  },
  exclusiveFilter: (frame) => {
    if (frame.tag === 'img') {
      return !isOwnImageSource(frame.attribs.src);
    }
    return frame.tag === 'a' && frame.mediaChildren.includes('img')
      ? 'excludeTag'
      : false;
  },
};

export const sanitizeSectionDescription = (description: string): string =>
  sanitizeHtml(description, ProductReleaseSectionSanitizeOptions);

const ImageUrlPattern = new RegExp(
  `${PRODUCT_RELEASE_IMAGE_PATH}/(?<id>[0-9a-fA-F-]{36})`,
  'g'
);

export const productReleaseImageUrl = (documentId: DocumentId): string =>
  `${PRODUCT_RELEASE_IMAGE_PATH}/${documentId}`;

export const extractProductReleaseImageIds = (text: string): DocumentId[] =>
  [...text.matchAll(ImageUrlPattern)].flatMap(({ groups }) => {
    const id = groups?.id?.toLowerCase();
    return id && isUuid(id) ? [assertUuid<DocumentId>(id)] : [];
  });
