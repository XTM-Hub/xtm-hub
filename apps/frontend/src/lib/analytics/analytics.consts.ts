import { type AnalyticsEventName } from '@/lib/analytics/analytics.types';
import { type SortableDocumentOrdering } from '@/utils/shareable-resources/shareable-resources.consts';
import {
  DocumentOrdering,
  OrderingMode,
  PlatformIdentifier,
  SaasPlatformMetricsPeriod,
} from '@graphql/generated';

export const GA_MEASUREMENT_ID = 'G-9FC0TL0TH3';

export const PRODUCTION_HOST = 'hub.filigran.io';

export const GA_CONSENT_SERVICE_ID = 'google-analytics';

export const CLARITY_PROJECT_ID = 'zj83upln12';

export const CLARITY_CONSENT_SERVICE_ID = 'microsoft-clarity';

export const GA_DEFAULT_CONSENT = {
  analytics_storage: 'granted',
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
} as const;

export const GA_COOKIE_EXPIRES_SECONDS = 34_128_000;

export const USER_PROPERTIES_WAIT_MS = 2_000;

export const MAX_PARAM_VALUE_LENGTH = 100;

export const MAX_PARAM_VALUE_LENGTHS: Record<string, number> = {
  page_location: 1000,
  page_referrer: 420,
  page_title: 300,
};

export const MAX_ITEMS_PER_EVENT = 25;

export const MIN_TRACKED_SEARCH_TERM_LENGTH = 3;

export const SEARCH_IDLE_MS = 2_000;

export const FILTER_NAME_LABELS = {
  label: 'Use case',
  entity_type: 'Entity type',
  integration_type: 'Integration type',
  solution_category: 'Solution category',
  license_type: 'License type',
  product_version: 'OpenCTI compatibility version',
  manager_supported: 'Deployment type',
  verified: 'Status',
} as const;

export const ORDER_BY_LABELS = {
  [DocumentOrdering.Name]: 'Name',
  [DocumentOrdering.CreatedAt]: 'Creation date',
  [DocumentOrdering.UpdatedAt]: 'Update date',
} as const satisfies Record<SortableDocumentOrdering, string>;

export const ORDER_MODE_LABELS = {
  [OrderingMode.Asc]: 'Ascending',
  [OrderingMode.Desc]: 'Descending',
} as const satisfies Record<OrderingMode, string>;

export const PRODUCT_LABELS = {
  [PlatformIdentifier.Openaev]: 'OpenAEV',
  [PlatformIdentifier.Opencti]: 'OpenCTI',
  [PlatformIdentifier.Xtmone]: 'XTM One',
} as const satisfies Record<PlatformIdentifier, string>;

export const METRICS_PERIOD_LABELS = {
  [SaasPlatformMetricsPeriod.Last_30Days]: 'Last 30 days',
  [SaasPlatformMetricsPeriod.Last_90Days]: 'Last 90 days',
  [SaasPlatformMetricsPeriod.Last_180Days]: 'Last 180 days',
} as const satisfies Record<SaasPlatformMetricsPeriod, string>;

export const MAX_EVENTS_PER_WINDOW = 100;

export const UNLIMITED_EVENT_NAMES: ReadonlySet<AnalyticsEventName> = new Set([
  'page_view',
  'generate_lead',
  'sign_up',
]);

export const EVENT_WINDOW_MS = 60_000;

export const REDACTED_VALUE = '[redacted]';

export const EMAIL_PATTERN = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;

export const URL_PATTERN = /^[a-z][a-z\d+.-]*:\/\//i;

const IPV4 = String.raw`\d{1,3}(?:\.\d{1,3}){3}`;

export const SEARCH_TERM_TOKEN_CORE_PATTERN =
  /^[("'<[{]*(.*?)[)"'>\]},;:.!?]*$/;

export const SEARCH_TERM_MASKS: readonly {
  pattern: RegExp;
  placeholder: string;
}[] = [
  { pattern: URL_PATTERN, placeholder: '[url]' },
  {
    pattern: new RegExp(String.raw`^${IPV4}(?:\/\d{1,2}|:\d{1,5})?$`),
    placeholder: '[ip]',
  },
  {
    pattern: new RegExp(
      String.raw`^(?=.*[\da-f])(?:[\da-f]{0,4}:){2,7}(?:[\da-f]{0,4}|${IPV4})(?:\/\d{1,3}|\]:\d{1,5})?$`,
      'i'
    ),
    placeholder: '[ip]',
  },
  {
    pattern: /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i,
    placeholder: '[uuid]',
  },
  {
    pattern: /^(?:[\da-f]{32}|[\da-f]{40}|[\da-f]{64}|[\da-f]{128})$/i,
    placeholder: '[hash]',
  },
  { pattern: /^\d{6,}$/, placeholder: '[number]' },
  {
    pattern:
      /^(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+[a-z]{2,24}\.?(?::\d{1,5})?(?:[/?#]\S*)?$/i,
    placeholder: '[domain]',
  },
  { pattern: /^(?=.*\d)[\w+/.-]{24,}={0,2}$/, placeholder: '[token]' },
];

export const KEPT_QUERY_PARAM_PATTERN = /^(utm_.+|gclid)$/;

export const OTHER_REFERRER = 'Other';

export const KNOWN_REFERRER_DOMAINS = [
  'bing.com',
  'duckduckgo.com',
  'filigran.io',
  'linkedin.com',
  'github.com',
  'slack.com',
  't.co',
  'twitter.com',
  'x.com',
  'youtube.com',
];

export const GOOGLE_REFERRER_HOST_PATTERN = /(^|\.)google(\.[a-z]{2,3}){1,2}$/;

export const INTERNAL_TRAFFIC_TYPE = 'internal';

export const INTERNAL_EMAIL_DOMAIN = 'filigran.io';

export const ANALYTICS_ID_ATTRIBUTE = 'data-analytics-id';
// Set on a design system panel: the accessible name of its own close control, which carries no analytics id
export const ANALYTICS_PANEL_CLOSE_LABEL_ATTRIBUTE =
  'data-analytics-panel-close-label';
export const ANALYTICS_SECTION_ATTRIBUTE = 'data-analytics-section';
export const ANALYTICS_RESOURCE_ID_ATTRIBUTE = 'data-analytics-resource-id';
export const ANALYTICS_RESOURCE_NAME_ATTRIBUTE = 'data-analytics-resource-name';
export const ANALYTICS_RESOURCE_TYPE_ATTRIBUTE = 'data-analytics-resource-type';
export const ANALYTICS_RESOURCE_STATUS_ATTRIBUTE =
  'data-analytics-resource-status';
export const ANALYTICS_LIBRARY_ATTRIBUTE = 'data-analytics-library';
export const ANALYTICS_USE_CASES_ATTRIBUTE = 'data-analytics-use-cases';
export const ANALYTICS_EPIC_NAME_ATTRIBUTE = 'data-analytics-epic-name';
export const ANALYTICS_FEATURE_NAME_ATTRIBUTE = 'data-analytics-feature-name';
export const ANALYTICS_PRODUCT_ATTRIBUTE = 'data-analytics-product';
export const ANALYTICS_LINK_TYPE_ATTRIBUTE = 'data-analytics-link-type';

export const ANALYTICS_LINK_TYPES = [
  'Guide',
  'Academy',
  'Documentation',
  'Community',
  'Release notes',
  'Support',
] as const;

export const INTERACTIVE_SELECTOR = [
  'a[href]',
  'button',
  '[role="button"]',
  '[role="link"]',
  '[role="menuitem"]',
  '[role="menuitemcheckbox"]',
  '[role="menuitemradio"]',
  '[role="tab"]',
  '[role="switch"]',
  '[role="checkbox"]',
  '[role="option"]',
  'input',
  'label',
  'select',
  'textarea',
  `[${ANALYTICS_ID_ATTRIBUTE}]`,
].join(', ');

export const SELECTION_CONTROL_SELECTOR =
  '[role="option"], [role="checkbox"], [role="menuitemcheckbox"], [role="menuitemradio"], input[type="checkbox"]';

export const SELECTION_CONTAINER_SELECTOR =
  '[role="listbox"], [role="menu"], [role="combobox"]';

export const POPPER_CONTENT_WRAPPER_SELECTOR =
  '[data-radix-popper-content-wrapper]';

export const PORTAL_CONTENT_SELECTOR = `${POPPER_CONTENT_WRAPPER_SELECTOR}, [role="dialog"], [role="alertdialog"], [role="menu"]`;

export const DISABLED_SELECTOR =
  ':disabled, [data-disabled]:not([data-disabled="false"])';

export const INHERITED_DISABLED_SELECTOR = '[aria-disabled="true"]';
