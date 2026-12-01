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

  const clearState = {
    hasActiveFilters: hasSaasListFilters(filters),
    clearFilters: () => onFiltersChange(NO_SAAS_LIST_FILTERS),
  };

  const filterMap: FilterMap<SaasListFilterKey> = {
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
            onSelectedValuesChange={(products) => onFiltersChange({ products })}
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
            getOptionLabel={(option) =>
              t(SAAS_CONTRACT_END_OPTION_LABEL_KEYS[option])
            }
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
          getOptionLabel={(hubConnection) =>
            t(SAAS_PLATFORM_HUB_CONNECTION_LABEL_KEYS[hubConnection])
          }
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
          getOptionLabel={(health) =>
            t(SAAS_PLATFORM_HEALTH_LABEL_KEYS[health])
          }
          selectedValues={filters.health}
          facetCounts={facetCounts?.health}
          onSelectedValuesChange={(health) => onFiltersChange({ health })}
        />
      ),
    },
  };

  const FilterPanel = variant === 'sidebar' ? FilterSidebar : FilterSheet;

  return (
    <FilterPanel
      filters={filterMap}
      clearState={clearState}
      analyticsIds={SAAS_FILTER_ANALYTICS_IDS}
    />
  );
};
