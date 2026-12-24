import { NOT_FOUND_ERROR_CODE } from '@/lib/graphql-fetch.utils';
import {
  FiligranProduct,
  ProductReleaseSectionFieldsFragment,
  ProductReleasesQueryVariables,
  ServiceRestriction,
} from '@graphql/generated';
import DOMPurify from 'dompurify';

export const ProductReleaseManageCapability = {
  [FiligranProduct.Opencti]: ServiceRestriction.ManageOpencti,
  [FiligranProduct.Openaev]: ServiceRestriction.ManageOpenaev,
  [FiligranProduct.Xtmhub]: ServiceRestriction.ManageXtmhub,
  [FiligranProduct.Xtmone]: ServiceRestriction.ManageXtmone,
} as const;

const ManageCapabilityByProduct: Partial<
  Record<FiligranProduct, ServiceRestriction>
> = ProductReleaseManageCapability;

export const editableProductsOf = (
  sections: readonly { product: FiligranProduct }[],
  heldCapabilities: ReadonlySet<ServiceRestriction>
): ReadonlySet<FiligranProduct> =>
  new Set(
    sections
      .map(({ product }) => product)
      .filter((product) => {
        const capability = ManageCapabilityByProduct[product];
        return !!capability && heldCapabilities.has(capability);
      })
  );

export const isProductReleaseSectionEditable = (
  section: Pick<ProductReleaseSectionFieldsFragment, 'product' | 'shared_at'>,
  editableProducts: ReadonlySet<FiligranProduct>
): boolean => !section.shared_at && editableProducts.has(section.product);

export const isProductReleaseMarketingEditable = (
  sections: readonly Pick<ProductReleaseSectionFieldsFragment, 'shared_at'>[],
  managesMarketing: boolean
): boolean =>
  managesMarketing && sections.every(({ shared_at }) => !!shared_at);

const SectionDescriptionAllowedTags = [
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
];

const ConvertedTags: Record<string, string> = {
  H5: 'h4',
  H6: 'h4',
  DEL: 's',
  STRIKE: 's',
  FIGCAPTION: 'p',
  MARK: 'span',
  FONT: 'span',
};

const AllowedAttributesByTag: Record<string, readonly string[]> = {
  A: ['href'],
  IMG: ['src', 'alt', 'title', 'width', 'height'],
  SPAN: ['style'],
  TH: ['colspan', 'rowspan'],
  TD: ['colspan', 'rowspan'],
};

const OwnImagePath = /^\/document\/images\/[\w+=-]+\/[\w+=-]+$/;
const EncodedDocumentIdPrefix = btoa('Document:');
// 36 uuid characters encode to 48 base64 characters, with no padding after the 9-byte prefix
const EncodedUuidLength = 48;
const ReleaseImagePath = new RegExp(
  `^/productRelease/images/${EncodedDocumentIdPrefix}[A-Za-z\\d]{${EncodedUuidLength}}$`
);
const LinkScheme = /^(https?|mailto):/i;
const WholeNumber = /^\d+$/;
const WholeNumberAttributes = ['width', 'height', 'colspan', 'rowspan'];
const Color =
  /^(#[\da-f]{3}|#[\da-f]{6}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))$/i;
const FontSize = /^\d+(\.\d+)?px$/;

const AllowedSpanStyles: Record<string, RegExp> = {
  color: Color,
  'background-color': Color,
  'font-size': FontSize,
};

const isOwnImageSource = (src: string | null, ownOrigin?: string): boolean => {
  if (!src) {
    return false;
  }
  const originPrefix = ownOrigin ? `${new URL(ownOrigin).origin}/` : undefined;
  const path =
    originPrefix && src.startsWith(originPrefix)
      ? src.slice(originPrefix.length - 1)
      : src;
  return OwnImagePath.test(path) || ReleaseImagePath.test(path);
};

const convertTags = (root: Element) => {
  root.querySelectorAll('font').forEach((font) => {
    const color = font.getAttribute('color');
    if (color) {
      font.setAttribute('style', `color:${color}`);
    } else {
      font.removeAttribute('style');
    }
  });
  root
    .querySelectorAll(Object.keys(ConvertedTags).join(','))
    .forEach((element) => {
      const converted = element.ownerDocument.createElement(
        ConvertedTags[element.tagName] ?? element.tagName
      );
      for (const name of element.getAttributeNames()) {
        converted.setAttribute(name, element.getAttribute(name) ?? '');
      }
      converted.append(...element.childNodes);
      element.replaceWith(converted);
    });
  root.querySelectorAll('figure').forEach((figure) => {
    figure.replaceWith(...figure.childNodes);
  });
  root.querySelectorAll('a').forEach((link) => {
    if (link.querySelector(':scope > img')) {
      link.replaceWith(...link.childNodes);
    }
  });
};

const restrictAttributes = (root: Element, ownOrigin?: string) => {
  root.querySelectorAll('*').forEach((element) => {
    const allowed = AllowedAttributesByTag[element.tagName] ?? [];
    for (const name of element.getAttributeNames()) {
      const isRefused =
        !allowed.includes(name) ||
        (WholeNumberAttributes.includes(name) &&
          !WholeNumber.test(element.getAttribute(name) ?? ''));
      if (isRefused) {
        element.removeAttribute(name);
      }
    }
  });
  root.querySelectorAll('a[href]').forEach((link) => {
    const href = link.getAttribute('href')?.trim() ?? '';
    if (LinkScheme.test(href)) {
      link.setAttribute('href', href);
    } else {
      link.removeAttribute('href');
    }
  });
  root.querySelectorAll<HTMLElement>('span[style]').forEach((span) => {
    const kept = Object.entries(AllowedSpanStyles).flatMap(
      ([property, pattern]) => {
        const value = span.style.getPropertyValue(property);
        return pattern.test(value) ? [`${property}: ${value};`] : [];
      }
    );
    if (kept.length > 0) {
      span.setAttribute('style', kept.join(' '));
    } else {
      span.removeAttribute('style');
    }
  });
  root.querySelectorAll('img').forEach((image) => {
    if (!isOwnImageSource(image.getAttribute('src'), ownOrigin)) {
      image.remove();
    }
  });
};

export const sanitizeSectionDescription = (
  description: string,
  ownOrigin?: string
): string => {
  if (!DOMPurify.isSupported) {
    return '';
  }
  const body = DOMPurify.sanitize(description, {
    ALLOWED_TAGS: [
      ...SectionDescriptionAllowedTags,
      ...Object.keys(ConvertedTags).map((tag) => tag.toLowerCase()),
      'figure',
    ],
    ALLOWED_ATTR: [
      ...new Set(Object.values(AllowedAttributesByTag).flat()),
      'color',
    ],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
    RETURN_DOM: true,
  });
  if (!body) {
    return '';
  }
  convertTags(body);
  restrictAttributes(body, ownOrigin);
  return body.innerHTML;
};

export const PRODUCT_RELEASES_PAGE_SIZE = 10;

// Prefetch and hook build the same query key from these: keep their value identical.
export const buildProductReleasesVariables = (
  searchTerm?: string,
  releaseId?: string | null
): ProductReleasesQueryVariables => ({
  first: PRODUCT_RELEASES_PAGE_SIZE,
  after: null,
  before: undefined,
  searchTerm: searchTerm || null,
  releaseId: (!searchTerm && releaseId) || undefined,
});

export const productReleaseElementId = (releaseId: string): string =>
  `release-${releaseId}`;

// Product lines read like the releases page of the products, unlike FILIGRAN_PRODUCTS_ORDER
export const GITHUB_RELEASES_PRODUCT_ORDER: FiligranProduct[] = [
  FiligranProduct.Opencti,
  FiligranProduct.Openaev,
  FiligranProduct.Opencrq,
  FiligranProduct.Xtmone,
  FiligranProduct.Xtmhub,
];

// The client reports the API's NOT_FOUND code as the error message.
export const isProductReleasesNotFound = (error: unknown): boolean =>
  error instanceof Error && error.message === NOT_FOUND_ERROR_CODE;
