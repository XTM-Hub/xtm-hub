import { ClearAllFiltersButton } from '@/components/service/components/header/filter/ClearAllFiltersButton';
import {
  type FilterAnalyticsIds,
  RESOURCE_FILTER_ANALYTICS_IDS,
} from '@/components/service/components/header/filter/filter-analytics-ids';
import { ServiceListFilterSection } from '@/components/service/components/header/filter/ServiceListFilterSection';
import {
  type FiltersClearState,
  useClearAllFilters,
  useServiceListFiltersClearState,
} from '@/components/service/components/header/filter/use-clear-all-filters';
import { FilterMap } from '@/components/service/components/header/ServiceListHeader';
import { useTranslate } from '@/hooks/use-translate';
import { Text } from '@filigran/design-system';
import { useIsClient } from 'usehooks-ts';

interface FilterSidebarProps {
  filters: FilterMap;
  /** The filters of a list that keeps them itself; by default, those of the service list storage. */
  clearState?: FiltersClearState;
  analyticsIds?: FilterAnalyticsIds;
}

type FilterSidebarContentProps = Required<FilterSidebarProps>;

/**
 * Sticky filter column shared by the public and private document lists and
 * the SaaS board. Hidden below `sm`, where the list's FilterSheet takes over.
 * A fixed 250px flex column: `basis-[250px]` with growth and shrink both
 * disabled, so the sidebar never scales with the viewport and the sibling
 * content column absorbs every width change on its own. The width is an
 * arbitrary value on purpose — `basis-250` would resolve against the
 * spacing scale (`--spacing: 0.25rem`), not to pixels.
 * `self-start` opts out of the flex parent's default stretch so `sticky`
 * has room to operate. Both the top offset and the max height track the
 * real geometry via CSS variables published by useStickyHeaderOffset:
 * the list header wraps to two lines on narrow viewports, and the app
 * shell scrolls in an inner <main> smaller than the viewport, so any
 * hardcoded top/100vh would be wrong on some pages. The max-height +
 * inner scroll keep the last accordion reachable even when the expanded
 * sidebar is taller than the page content. Fallbacks cover the first
 * paint before the observer publishes.
 */
const FilterSidebarContent = ({
  filters,
  clearState,
  analyticsIds,
}: FilterSidebarContentProps) => {
  const t = useTranslate();
  const { headingRef, hasActiveFilters, clearAll } =
    useClearAllFilters(clearState);
  const isClient = useIsClient();

  return (
    <div className="shrink-0 grow-0 basis-[250px] self-start sticky top-[var(--list-header-height,64px)] max-h-[calc(var(--list-scroll-height,100dvh)-var(--list-header-height,64px))] overflow-y-auto rounded p-3 layer-1 bg-elevation-default max-sm:hidden">
      <div className="flex min-h-8 items-center justify-between px-2 pb-1">
        <Text
          ref={headingRef}
          as="h2"
          variant="title-sm"
          tabIndex={-1}>
          {t('Service.List.Filters')}
        </Text>
        {/* The server cannot read the stored filters: render the button after mount. */}
        {isClient && hasActiveFilters && (
          <ClearAllFiltersButton
            onClick={clearAll}
            analyticsElementId={analyticsIds.filtersRemove}
          />
        )}
      </div>
      <ServiceListFilterSection
        filters={filters}
        analyticsIds={analyticsIds}
      />
    </div>
  );
};

const ServiceListFilterSidebar = (
  props: Omit<FilterSidebarContentProps, 'clearState'>
) => {
  const clearState = useServiceListFiltersClearState();
  return (
    <FilterSidebarContent
      {...props}
      clearState={clearState}
    />
  );
};

export const FilterSidebar = ({
  clearState,
  analyticsIds = RESOURCE_FILTER_ANALYTICS_IDS,
  ...props
}: FilterSidebarProps) =>
  clearState ? (
    <FilterSidebarContent
      {...props}
      clearState={clearState}
      analyticsIds={analyticsIds}
    />
  ) : (
    <ServiceListFilterSidebar
      {...props}
      analyticsIds={analyticsIds}
    />
  );
