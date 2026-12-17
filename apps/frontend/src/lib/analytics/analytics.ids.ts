import {
  ANALYTICS_ID_ATTRIBUTE,
  ANALYTICS_PANEL_CLOSE_LABEL_ATTRIBUTE,
} from '@/lib/analytics/analytics.consts';
import { ANALYTICS_ELEMENT_IDS } from '@/lib/analytics/analytics.registry';

const ANALYTICS_DOMAINS = {
  account: 'Account',
  admin: 'Admin',
  common: 'Common',
  consent: 'Consent',
  ee: 'Enterprise Edition',
  footer: 'Footer',
  home: 'Home',
  list: 'Lists',
  nav: 'Navigation',
  notification: 'Notification',
  organization: 'Organization',
  platform: 'Platforms',
  release: 'Releases',
  resource: 'Resources',
  roadmap: 'Roadmap',
  subscription: 'Subscription',
  trial: 'Trial',
} as const;

export type AnalyticsDomainPrefix = keyof typeof ANALYTICS_DOMAINS;

export type AnalyticsDomain = (typeof ANALYTICS_DOMAINS)[AnalyticsDomainPrefix];

const ANALYTICS_VERBS = [
  'open',
  'close',
  'toggle',
  'select',
  'submit',
  'confirm',
  'cancel',
  'create',
  'edit',
  'delete',
  'copy',
  'download',
  'upload',
  'deploy',
  'share',
  'join',
  'contact',
  'vote',
  'invite',
  'remove',
  'filter',
  'search',
  'export',
  'import',
  'refresh',
];

const ELEMENT_ID_PATTERN = /^[a-z]+(_[a-z]+)+$/;

const ELEMENT_ID_VERB_PATTERN = new RegExp(
  `_(${ANALYTICS_VERBS.join('|')})(_signup)?$`
);

const CLICK_ACTION_PATTERN = /^click\b/i;

export interface AnalyticsElementDefinition {
  action: string;
}

export type AnalyticsElementId = keyof typeof ANALYTICS_ELEMENT_IDS;

export const analyticsId = (id: AnalyticsElementId) => ({
  [ANALYTICS_ID_ATTRIBUTE]: id,
});

// The close control of a design system Drawer is drawn by its header and takes
// no analytics id: the panel names it, and a click on it is `common_panel_close`
export const analyticsPanelClose = (closeLabel: string) => ({
  [ANALYTICS_PANEL_CLOSE_LABEL_ATTRIBUTE]: closeLabel,
});

export type AnalyticsFieldProps =
  | { analyticsId: AnalyticsElementId; formField?: never }
  | { analyticsId?: never; formField: true };

export const isAnalyticsElementId = (
  value: string
): value is AnalyticsElementId => Object.hasOwn(ANALYTICS_ELEMENT_IDS, value);

const isAnalyticsDomainPrefix = (
  value: string
): value is AnalyticsDomainPrefix => Object.hasOwn(ANALYTICS_DOMAINS, value);

export const getAnalyticsDomain = (id: string): AnalyticsDomain | undefined => {
  const [prefix = ''] = id.split('_');
  return isAnalyticsDomainPrefix(prefix)
    ? ANALYTICS_DOMAINS[prefix]
    : undefined;
};

export const findAnalyticsRegistryErrors = (
  registry: Record<string, AnalyticsElementDefinition>
): string[] => {
  const actions = Object.values(registry).map(({ action }) => action);
  return Object.entries(registry).flatMap(([id, { action }]) =>
    [
      !ELEMENT_ID_PATTERN.test(id) && `${id}: the key is not snake_case`,
      !getAnalyticsDomain(id) && `${id}: the domain is not in the list`,
      !ELEMENT_ID_VERB_PATTERN.test(id) && `${id}: the verb is not in the list`,
      actions.indexOf(action) !== actions.lastIndexOf(action) &&
        `${id}: the action "${action}" is not unique`,
      CLICK_ACTION_PATTERN.test(action) &&
        `${id}: the action "${action}" starts with Click`,
    ].filter((error) => error !== false)
  );
};
