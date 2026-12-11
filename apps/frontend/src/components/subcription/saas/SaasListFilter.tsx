import { type FilterAnalyticsIds } from '@/components/service/components/header/filter/filter-analytics-ids';
import { FilterSheet } from '@/components/service/components/header/filter/FilterSheet';
import { FilterSidebar } from '@/components/service/components/header/filter/FilterSidebar';
import { type FilterMap } from '@/components/service/components/header/ServiceListHeader';
import {
  fromContractEndOptions,
  getSaasProductName,
  hasSaasListFilters,
  NO_SAAS_LIST_FILTERS,
  SAAS_CONTRACT_END_OPTION_LABEL_KEYS,
  SAAS_CONTRACT_END_OPTIONS,
  SAAS_PLATFORM_HEALTH_LABEL_KEYS,
  SAAS_PLATFORM_HEALTHS,
  SAAS_PLATFORM_HUB_CONNECTION_LABEL_KEYS,
  SAAS_PLATFORM_HUB_CONNECTIONS,
  SAAS_PLATFORM_PLANS,
  SAAS_PRODUCTS,
  type SaasContractEndOption,
  type SaasListFacetCounts,
  type SaasListFilterKey,
  type SaasListFilters,
  toContractEndOptions,
} from '@/components/subcription/saas/saas-list.utils';
import { SaasContractEndRangeFields } from '@/components/subcription/saas/SaasContractEndRangeFields';
import { SaasListFilterField } from '@/components/subcription/saas/SaasListFilterField';
import {
  SAAS_LIST_TOUR_TARGET,
  saasListTourTarget,
} from '@/components/subcription/saas/tour/saas-list-tour';
import { useTranslate } from '@/hooks/use-translate';
import {
  type SaasPlatformHealth,
  type SaasPlatformHubConnection,
} from '@graphql/generated';
import { useCallback, useMemo } from 'react';

const SAAS_FILTER_ANALYTICS_IDS: FilterAnalyticsIds = {
  filtersOpen: 'admin_saas_filters_open',
  filtersRemove: 'admin_saas_filters_remove',
  sectionToggle: 'admin_saas_filter_section_toggle',
  infoOpen: 'admin_saas_filter_info_open',
};

// The plans are named the same in every language.
const getPlanLabel = (plan: string) => plan;

interface SaasListFilterProps {
  // The sidebar from `sm`, the sheet below: the list renders both and hides one.
  variant: 'sidebar' | 'sheet';
  filters: SaasListFilters;
  // The number of platforms of each value, none while they load.
  facetCounts?: SaasListFacetCounts;
  onFiltersChange: (filters: Partial<SaasListFilters>) => void;
}

export const SaasListFilter = ({
  variant,
  filters,
  facetCounts,
  onFiltersChange,
}: SaasListFilterProps) => {
  const t = useTranslate();

  // Stable labels, so that each field lists its options again only when the language changes.
  const getContractEndLabel = useCallback(
    (option: SaasContractEndOption) =>
      t(SAAS_CONTRACT_END_OPTION_LABEL_KEYS[option]),
    [t]
  );
  const getHubConnectionLabel = useCallback(
    (hubConnection: SaasPlatformHubConnection) =>
      t(SAAS_PLATFORM_HUB_CONNECTION_LABEL_KEYS[hubConnection]),
    [t]
  );
  const getHealthLabel = useCallback(
    (health: SaasPlatformHealth) => t(SAAS_PLATFORM_HEALTH_LABEL_KEYS[health]),
    [t]
  );

  const clearState = useMemo(
    () => ({
      hasActiveFilters: hasSaasListFilters(filters),
      clearFilters: () => onFiltersChange(NO_SAAS_LIST_FILTERS),
    }),
    [filters, onFiltersChange]
  );

  // The filter section rebuilds its accordions whenever this map changes.
  const filterMap = useMemo<FilterMap<SaasListFilterKey>>(
    () => ({
      products: {
        title: t('CSMBoard.Products'),
        node: (
          <div {...saasListTourTarget(SAAS_LIST_TOUR_TARGET.ProductFilter)}>
            <SaasListFilterField
              label={t('CSMBoard.Products')}
              options={SAAS_PRODUCTS}
              getOptionLabel={getSaasProductName}
              selectedValues={filters.products}
              facetCounts={facetCounts?.products}
              onSelectedValuesChange={(products) =>
                onFiltersChange({ products })
              }
            />
          </div>
        ),
      },
      plans: {
        title: t('CSMBoard.Plans'),
        node: (
          <SaasListFilterField
            label={t('CSMBoard.Plans')}
            options={SAAS_PLATFORM_PLANS}
            getOptionLabel={getPlanLabel}
            selectedValues={filters.plans}
            facetCounts={facetCounts?.plans}
            onSelectedValuesChange={(plans) => onFiltersChange({ plans })}
          />
        ),
      },
      contractEnds: {
        title: t('CSMBoard.ContractEnd'),
        node: (
          <>
            <SaasListFilterField
              label={t('CSMBoard.ContractEnd')}
              options={SAAS_CONTRACT_END_OPTIONS}
              getOptionLabel={getContractEndLabel}
              selectedValues={toContractEndOptions(filters)}
              facetCounts={facetCounts?.contractEnds}
              onSelectedValuesChange={(options) =>
                onFiltersChange(
                  fromContractEndOptions(options, filters.contractEndRange)
                )
              }
            />
            {filters.contractEndRange && (
              <SaasContractEndRangeFields
                range={filters.contractEndRange}
                onRangeChange={(contractEndRange) =>
                  onFiltersChange({ contractEndRange })
                }
              />
            )}
          </>
        ),
      },
      hubConnections: {
        title: t('CSMBoard.HubConnection'),
        node: (
          <SaasListFilterField
            label={t('CSMBoard.HubConnection')}
            options={SAAS_PLATFORM_HUB_CONNECTIONS}
            getOptionLabel={getHubConnectionLabel}
            selectedValues={filters.hubConnections}
            facetCounts={facetCounts?.hubConnections}
            onSelectedValuesChange={(hubConnections) =>
              onFiltersChange({ hubConnections })
            }
          />
        ),
      },
      health: {
        title: t('CSMBoard.Health'),
        node: (
          <SaasListFilterField
            label={t('CSMBoard.Health')}
            options={SAAS_PLATFORM_HEALTHS}
            getOptionLabel={getHealthLabel}
            selectedValues={filters.health}
            facetCounts={facetCounts?.health}
            onSelectedValuesChange={(health) => onFiltersChange({ health })}
          />
        ),
      },
    }),
    [
      t,
      filters,
      facetCounts,
      onFiltersChange,
      getContractEndLabel,
      getHubConnectionLabel,
      getHealthLabel,
    ]
  );

  const FilterPanel = variant === 'sidebar' ? FilterSidebar : FilterSheet;

  return (
    <FilterPanel
      filters={filterMap}
      clearState={clearState}
      analyticsIds={SAAS_FILTER_ANALYTICS_IDS}
    />
  );
};
