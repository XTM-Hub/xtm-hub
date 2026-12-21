import { type AnalyticsElementId } from '@/lib/analytics/analytics.ids';

// The clickable elements of the filter sidebar and sheet: each list tracks its own.
export interface FilterAnalyticsIds {
  filtersOpen: AnalyticsElementId;
  filtersRemove: AnalyticsElementId;
  sectionToggle: AnalyticsElementId;
  infoOpen: AnalyticsElementId;
}

export const RESOURCE_FILTER_ANALYTICS_IDS: FilterAnalyticsIds = {
  filtersOpen: 'resource_filters_open',
  filtersRemove: 'resource_filters_remove',
  sectionToggle: 'resource_filter_section_toggle',
  infoOpen: 'resource_filter_info_open',
};
