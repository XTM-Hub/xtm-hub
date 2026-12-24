import config from 'config';
import { fromGlobalId, toGlobalId } from 'graphql-relay/node/node.js';
import sanitizeHtml from 'sanitize-html';
import portalConfig from '../../config';
import { DocumentId } from '../../model/kanel/public/Document';
import { ProductReleaseId } from '../../model/kanel/public/ProductRelease';
import { TeamsNotificationPayloadMap } from '../../thirdparty/pgboss/teams-notification.jobs';
import { assertUuid, isUuid } from '../../utils/uuid.util';
import {
  PRODUCT_RELEASE_IMAGE_PATH,
  PRODUCT_RELEASE_REDIRECT_PATH,
  ProductReleaseProduct,
} from './product-release.const';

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

const EncodedIdChars = '[\\w+=-]+';

const ReleaseImagePath = new RegExp(
  `^${PRODUCT_RELEASE_IMAGE_PATH}/(?<id>${EncodedIdChars})$`
);

export const decodeProductReleaseId = (
  encodedId: string
): ProductReleaseId | undefined => {
  const { type, id } = fromGlobalId(encodedId);
  const productReleaseId = id.toLowerCase();
  if (type !== 'ProductRelease' || !isUuid(productReleaseId)) {
    return undefined;
  }
  return assertUuid<ProductReleaseId>(productReleaseId);
};

export const decodeProductReleaseImageId = (
  encodedId: string
): DocumentId | undefined => {
  const { type, id } = fromGlobalId(encodedId);
  const documentId = id.toLowerCase();
  return type === 'Document' && isUuid(documentId)
    ? assertUuid<DocumentId>(documentId)
    : undefined;
};

const isOwnImageSource = (src: string | undefined): boolean => {
  if (!src) {
    return false;
  }
  const path = ownImagePathOf(src);
  if (OwnImagePath.test(path)) {
    return true;
  }
  const encodedId = ReleaseImagePath.exec(path)?.groups?.id;
  return encodedId !== undefined && !!decodeProductReleaseImageId(encodedId);
};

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
  `${PRODUCT_RELEASE_IMAGE_PATH}/(?<id>${EncodedIdChars})`,
  'g'
);

export const productReleaseImageUrl = (documentId: DocumentId): string =>
  `${PRODUCT_RELEASE_IMAGE_PATH}/${toGlobalId('Document', documentId)}`;

export const extractProductReleaseImageIds = (text: string): DocumentId[] =>
  [...text.matchAll(ImageUrlPattern)].flatMap(({ groups }) => {
    const documentId = groups?.id && decodeProductReleaseImageId(groups.id);
    return documentId ? [documentId] : [];
  });

const buildAbsoluteProductReleaseImageUrl = (documentId: DocumentId): string =>
  `${new URL(config.get<string>('base_url_front')).origin}${productReleaseImageUrl(documentId)}`;

export const buildProductReleaseLink = (
  productReleaseId: ProductReleaseId
): string =>
  `${config.get<string>('base_url_front')}${PRODUCT_RELEASE_REDIRECT_PATH}/${encodeURIComponent(toGlobalId('ProductRelease', productReleaseId))}`;

const escapeRegExp = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const rewriteProductReleaseImageLinksToPublicUrls = (
  text: string
): string => {
  const baseUrlFront = new URL(config.get<string>('base_url_front')).origin;
  const pattern = new RegExp(
    `(\\]\\()(?:${escapeRegExp(baseUrlFront)})?${PRODUCT_RELEASE_IMAGE_PATH}/(${EncodedIdChars})`,
    'g'
  );
  return text.replace(
    pattern,
    (match, destinationStart: string, encodedId: string) => {
      const documentId = decodeProductReleaseImageId(encodedId);
      return documentId
        ? `${destinationStart}${buildAbsoluteProductReleaseImageUrl(documentId)}`
        : match;
    }
  );
};

export const buildProductReleasePublishedPayload = ({
  id,
  title,
  description,
}: {
  id: ProductReleaseId;
  title: string;
  description: string;
}): TeamsNotificationPayloadMap['product_release_published'] => ({
  title,
  description: rewriteProductReleaseImageLinksToPublicUrls(description),
  release_link: buildProductReleaseLink(id),
});

const OwnImageSourcePattern = new RegExp(
  `src="[^"]*${ImageUrlPattern.source}"`,
  'g'
);

// A reader outside the Hub cannot resolve a relative src
export const toAbsoluteImageSources = (
  description: string
): { description: string; images: string[] } => {
  const images = new Set<string>();
  const absolute = description.replace(
    OwnImageSourcePattern,
    (source, encodedId: string) => {
      const documentId = decodeProductReleaseImageId(encodedId);
      if (!documentId) {
        return source;
      }
      const url = buildAbsoluteProductReleaseImageUrl(documentId);
      images.add(url);
      return `src="${url}"`;
    }
  );
  return { description: absolute, images: [...images] };
};

export const buildTeamsChannelUrl = (
  product: ProductReleaseProduct
): string | null => {
  const { channel_id, group_id } =
    portalConfig.product_release_teams_channels[product];
  return channel_id && group_id
    ? `https://teams.microsoft.com/l/channel/${encodeURIComponent(channel_id)}/channel?groupId=${encodeURIComponent(group_id)}`
    : null;
};

// Markup and non-breaking spaces alone are not content, an image alone neither
export const hasDescriptionContent = (description: string): boolean =>
  description
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .trim() !== '';
