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
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { IconButton } from '@filigran/design-system';
import { Funnel } from 'lucide-react';

interface FilterSheetProps {
  filters: FilterMap;
  /** The filters of a list that keeps them itself; by default, those of the service list storage. */
  clearState?: FiltersClearState;
  analyticsIds?: FilterAnalyticsIds;
}

type FilterSheetContentProps = Required<FilterSheetProps>;

const FilterSheetContent = ({
  filters,
  clearState,
  analyticsIds,
}: FilterSheetContentProps) => {
  const t = useTranslate();
  const { headingRef, hasActiveFilters, focusHeading, clearAll } =
    useClearAllFilters(clearState);

  return (
    <Sheet>
      <SheetTrigger asChild>
        <IconButton
          {...analyticsId(analyticsIds.filtersOpen)}
          priority="secondary"
          className="sm:hidden [-webkit-tap-highlight-color:transparent]"
          aria-label={t('Service.List.Filters')}
          icon={<Funnel className="h-4 w-4" />}
        />
      </SheetTrigger>
      <SheetContent
        side="left"
        closeLabel={t('Utils.Close')}
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          // Keeps the focus off "Clear all", which is the first tabbable element.
          if (!hasActiveFilters) return;
          event.preventDefault();
          focusHeading();
        }}
        className="bg-gradient-default">
        <SheetHeader className="bg-gradient-default">
          <div className="flex items-center justify-between gap-2">
            <SheetTitle
              ref={headingRef}
              tabIndex={-1}>
              {t('Service.List.Filters')}
            </SheetTitle>
            {hasActiveFilters && (
              <ClearAllFiltersButton
                onClick={clearAll}
                analyticsElementId={analyticsIds.filtersRemove}
              />
            )}
          </div>
        </SheetHeader>
        <ServiceListFilterSection
          filters={filters}
          descriptionDisplay="text"
          analyticsIds={analyticsIds}
        />
      </SheetContent>
    </Sheet>
  );
};

const ServiceListFilterSheet = (
  props: Omit<FilterSheetContentProps, 'clearState'>
) => {
  const clearState = useServiceListFiltersClearState();
  return (
    <FilterSheetContent
      {...props}
      clearState={clearState}
    />
  );
};

export const FilterSheet = ({
  clearState,
  analyticsIds = RESOURCE_FILTER_ANALYTICS_IDS,
  ...props
}: FilterSheetProps) =>
  clearState ? (
    <FilterSheetContent
      {...props}
      clearState={clearState}
      analyticsIds={analyticsIds}
    />
  ) : (
    <ServiceListFilterSheet
      {...props}
      analyticsIds={analyticsIds}
    />
  );
