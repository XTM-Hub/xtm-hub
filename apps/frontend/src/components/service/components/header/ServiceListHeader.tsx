import { FilterSheet } from '@/components/service/components/header/filter/FilterSheet';
import { useServiceListStorageKeyContext } from '@/components/service/components/ServiceListStorageKeyContext';
import { SortControls } from '@/components/ui/SortControls';
import { useDebouncedSearch } from '@/hooks/use-debounced-search';
import { useServiceListStorage } from '@/hooks/use-service-list-storage';
import { useTranslate } from '@/hooks/use-translate';
import { trackEvent } from '@/lib/analytics/analytics.client';
import {
  ORDER_BY_LABELS,
  ORDER_MODE_LABELS,
} from '@/lib/analytics/analytics.consts';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { toAnalyticsLibraryParams } from '@/lib/analytics/analytics.resource';
import { cn } from '@/lib/utils';
import {
  SORTABLE_DOCUMENT_ORDERINGS,
  type SortableDocumentOrdering,
} from '@/utils/shareable-resources/shareable-resources.consts';
import { type ShareableResourceType } from '@/utils/shareable-resources/shareable-resources.types';
import {
  ButtonGroup,
  ButtonGroupItem,
  SearchField,
} from '@filigran/design-system';
import { CalendarViewMonthIcon, ListViewIcon } from '@filigran/icon';
import { type OrderingMode } from '@graphql/generated';
import React from 'react';

export enum ServiceListFilterKey {
  Label = 'label',
  EntityType = 'entity_type',
  IntegrationType = 'integration_type',
  SolutionCategory = 'solution_category',
  LicenseType = 'license_type',
  ProductVersion = 'product_version',
  ManagerSupported = 'manager_supported',
  Verified = 'verified',
}

export interface ServiceListFilter {
  node: React.ReactNode;
  title?: React.ReactNode;
  description?: string;
  noAccordion?: boolean;
}

// The filters of a list, by a key of its own: the filter components serve other lists than the service ones.
export type FilterMap<Key extends string = string> = Partial<
  Record<Key, ServiceListFilter>
>;

export type ServiceListFilterMap = FilterMap<ServiceListFilterKey>;

export enum ServiceListDisplayMode {
  Tab = 'tab',
  List = 'list',
}

interface ServiceListHeaderProps {
  search: string;
  onSearchChange: (v: string) => void;
  resourceType: ShareableResourceType;
  paginationControls?: React.ReactNode;
  actions?: React.ReactNode;
  exportAction?: React.ReactNode;
  className?: string;
  onDisplayModeChange?: (mode: ServiceListDisplayMode) => void;
  filters?: ServiceListFilterMap;
}

export const ServiceListHeader = ({
  search,
  onSearchChange,
  resourceType,
  paginationControls,
  actions,
  exportAction,
  className,
  onDisplayModeChange,
  filters,
}: ServiceListHeaderProps) => {
  const t = useTranslate();

  const { storageKey } = useServiceListStorageKeyContext();
  const {
    orderBy,
    orderMode,
    setOrderBy,
    setOrderMode,
    displayMode: storedDisplayMode,
    setDisplayMode: setStoredDisplayMode,
  } = useServiceListStorage(storageKey);
  const handleDisplayModeChange = (value: string) => {
    const mode = Object.values(ServiceListDisplayMode).find(
      (displayMode) => displayMode === value
    );
    // The ButtonGroup only calls this for another item than the selected one, so an unknown or empty value is
    // ignored rather than stored.
    if (!mode) {
      return;
    }
    setStoredDisplayMode(mode);
    onDisplayModeChange?.(mode);
  };

  const sortOptions = SORTABLE_DOCUMENT_ORDERINGS.map((value) => ({
    value,
    label: t(`DocumentOrdering.${value}`),
  }));

  const trackSortChange = (
    nextOrderBy: SortableDocumentOrdering,
    nextOrderMode: OrderingMode
  ) =>
    trackEvent('sort_change', {
      ...toAnalyticsLibraryParams(resourceType),
      order_by: ORDER_BY_LABELS[nextOrderBy],
      order_mode: ORDER_MODE_LABELS[nextOrderMode],
    });

  const handleOrderByChange = (value: string) => {
    const nextOrderBy = SORTABLE_DOCUMENT_ORDERINGS.find(
      (ordering) => ordering === value
    );
    if (!nextOrderBy) {
      return;
    }
    trackSortChange(nextOrderBy, orderMode);
    setOrderBy(nextOrderBy);
  };

  const handleOrderModeChange = (nextOrderMode: OrderingMode) => {
    trackSortChange(orderBy, nextOrderMode);
    setOrderMode(nextOrderMode);
  };

  const searchHandlers = useDebouncedSearch({
    apply: onSearchChange,
    appliedTerm: search,
  });

  const searchInput = (
    <SearchField
      className="max-sm:w-full sm:w-[20rem]"
      aria-label={t('GenericActions.Search')}
      placeholder={t('GenericActions.Search')}
      clearLabel={t('DesignSystem.SearchField.Clear')}
      defaultValue={search}
      onChange={searchHandlers.onChange}
      onClear={searchHandlers.onClear}
    />
  );

  const sortControls = (
    <SortControls
      orderByOptions={sortOptions}
      onOrderByChange={handleOrderByChange}
      onOrderModeChange={handleOrderModeChange}
      selectedOrderMode={orderMode}
      selectedOrderBy={orderBy}
      className="ml-2"
    />
  );

  return (
    <div className={cn('flex flex-col justify-between gap-3', className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:gap-2">
        <div className="flex flex-col gap-3 flex-1 min-w-0 sm:flex-row sm:items-start sm:justify-between sm:gap-2">
          <div className="flex gap-2 flex-wrap items-center min-w-0">
            {searchInput}
            <div className="flex gap-2 items-center min-w-0">
              {sortControls}
              {filters && <FilterSheet filters={filters} />}
            </div>
          </div>
          <div
            className={cn(
              'flex items-center gap-2 max-sm:w-full',
              paginationControls
                ? 'max-sm:justify-between sm:ml-auto'
                : 'ml-auto'
            )}>
            {paginationControls && (
              <div className="min-w-0 flex-1 max-sm:[&>div]:w-full max-sm:[&>div>*:nth-child(2)]:flex-1">
                {paginationControls}
              </div>
            )}
            <ButtonGroup
              aria-label={t('Service.List.DisplayMode')}
              value={storedDisplayMode}
              onValueChange={handleDisplayModeChange}>
              <ButtonGroupItem
                {...analyticsId('resource_card_view_select')}
                value={ServiceListDisplayMode.Tab}
                aria-label={t('Service.List.ViewTab')}
                icon={
                  <CalendarViewMonthIcon
                    aria-hidden={true}
                    className="h-4 w-4"
                  />
                }
              />
              <ButtonGroupItem
                {...analyticsId('resource_table_view_select')}
                value={ServiceListDisplayMode.List}
                aria-label={t('Service.List.ViewList')}
                icon={
                  <ListViewIcon
                    aria-hidden={true}
                    className="h-4 w-4"
                  />
                }
              />
            </ButtonGroup>
            {exportAction}
          </div>
        </div>

        {actions && (
          <div className="flex gap-2 max-sm:order-first max-sm:w-full max-sm:[&>*]:flex-1 max-sm:[&>*>*]:flex-1">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
};
