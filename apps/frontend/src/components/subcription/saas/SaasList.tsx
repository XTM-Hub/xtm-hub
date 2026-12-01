'use client';

import { SLA_PERCENT_FORMAT } from '@/components/service/registration/sla-availability-chart.utils';
import { SaasAdministrators } from '@/components/subcription/saas/datatable/SaasAdministrators';
import { SaasContractEnd } from '@/components/subcription/saas/datatable/SaasContractEnd';
import { SaasPlatformHealth } from '@/components/subcription/saas/datatable/SaasPlatformHealth';
import { SaasPlatformLink } from '@/components/subcription/saas/datatable/SaasPlatformLink';
import { SaasProductChip } from '@/components/subcription/saas/datatable/SaasProductChip';
import { SaasStorageUsage } from '@/components/subcription/saas/datatable/SaasStorageUsage';
import { useSaasListLocalstorage } from '@/components/subcription/saas/saas-list-localstorage';
import {
  fromContractEndOptions,
  getDatabaseUsagePercent,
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
  type SaasListFilterKey,
  type SaasListFilters,
  toContractEndOptions,
  toSaasListFacetCounts,
  toSaasListFilterVariables,
} from '@/components/subcription/saas/saas-list.utils';
import { SaasContractEndRangeFields } from '@/components/subcription/saas/SaasContractEndRangeFields';
import { SaasListFilter } from '@/components/subcription/saas/SaasListFilter';
import Link from 'next/link';

import { type FilterAnalyticsIds } from '@/components/service/components/header/filter/filter-analytics-ids';
import { FilterSheet } from '@/components/service/components/header/filter/FilterSheet';
import { FilterSidebar } from '@/components/service/components/header/filter/FilterSidebar';
import { type FilterMap } from '@/components/service/components/header/ServiceListHeader';
import {
  SAAS_LIST_TOUR_TARGET,
  saasListTourTarget,
} from '@/components/subcription/saas/tour/saas-list-tour';
import {
  SaasListTourArea,
  SaasListTourButton,
  SaasListTourProvider,
} from '@/components/subcription/saas/tour/SaasListTour';
import {
  DataTable,
  DataTableHeadBarOptions,
  DataTableToolbar,
} from '@/components/ui/data-table';
import {
  handleSortingChange,
  mapToSortingTableValue,
  OrderingMode as SortingOrderingMode,
} from '@/components/ui/handle-sorting.utils';
import { TruncatedText } from '@/components/ui/truncated-text';
import { useUserHasPortalCapability } from '@/hooks/use-portal-capability';
import { useTablePagination } from '@/hooks/use-table-pagination';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { portalGraphqlClient } from '@/lib/graphql-client';
import { cn } from '@/lib/utils';
import { DEBOUNCE_TIME } from '@/utils/constant';
import { getDataTableLabels } from '@/utils/design-system/data-table';
import { Chip, SearchField, TooltipProvider } from '@filigran/design-system';
import {
  OrderingMode,
  PortalCapability,
  type SaasManagerPlatformFacetsQueryVariables,
  type SaasManagerPlatformsListQueryVariables,
  SaasPlatformHealthIssue,
  SaasPlatformOrdering,
  type SaasPlatformRowFragment,
  SaasProduct,
  ServiceDefinitionIdentifier,
  useSaasManagerPlatformFacetsQuery,
  useSaasManagerPlatformsListQuery,
} from '@graphql/generated';
import {
  saasPlatformFacetsKeys,
  saasPlatformsKeys,
} from '@graphql/saas-platforms/saas-platforms.keys';
import { keepPreviousData } from '@tanstack/react-query';
import { ColumnDef } from '@tanstack/react-table';
import { useFormatter } from 'next-intl';
import { ChangeEvent, useMemo, useState } from 'react';
import { useDebounceCallback } from 'usehooks-ts';

const SAAS_FILTER_ANALYTICS_IDS: FilterAnalyticsIds = {
  filtersOpen: 'admin_saas_filters_open',
  filtersRemove: 'admin_saas_filters_remove',
  sectionToggle: 'admin_saas_filter_section_toggle',
  infoOpen: 'admin_saas_filter_info_open',
};

// The plans are named the same in every language.
const getPlanLabel = (plan: string) => plan;

export const SaasList = () => {
  const t = useTranslate();
  const format = useFormatter();
  const canReadSaasMetrics = useUserHasPortalCapability([
    PortalCapability.Bypass,
    PortalCapability.ReadSaasMetrics,
  ]);

  const columns: ColumnDef<SaasPlatformRowFragment>[] = [
    {
      id: SaasPlatformOrdering.CustomerName,
      accessorFn: (platform) => platform.customer,
      // Without it, react-table infers the first sort direction from the first row's value
      // and removes the sorting instead of toggling it when that row has no customer
      sortDescFirst: false,
      header: t('CSMBoard.Customer'),
      size: 120,
      cell: ({ row }) =>
        row.original.customer && <TruncatedText text={row.original.customer} />,
    },
    {
      id: SaasPlatformOrdering.Organization,
      accessorFn: (platform) =>
        platform.registered_platform?.organization?.name,
      sortDescFirst: false,
      header: t('CSMBoard.Organization'),
      size: 120,
      cell: ({ row }) => {
        const organization = row.original.registered_platform?.organization;
        if (!organization) {
          return null;
        }
        const administratorEmails = organization.administrator_emails ?? [];
        return (
          <TruncatedText
            text={organization.name}
            details={
              administratorEmails.length > 0 &&
              administratorEmails.map((email) => (
                <span
                  key={email}
                  className="text-default-secondary">
                  {email}
                </span>
              ))
            }
          />
        );
      },
    },
    {
      id: 'administrators',
      header: t('CSMBoard.Administrators'),
      size: 130,
      enableSorting: false,
      cell: ({ row }) => (
        <SaasAdministrators
          emails={
            row.original.registered_platform?.organization
              ?.administrator_emails ?? []
          }
        />
      ),
    },
    {
      id: SaasPlatformOrdering.Product,
      accessorFn: (platform) => platform.product,
      sortDescFirst: false,
      header: t('CSMBoard.Products'),
      size: 100,
      cell: ({ row }) =>
        row.original.product && (
          <SaasProductChip
            product={row.original.product}
            // Only a platform registered in the Hub reports its version.
            version={row.original.registered_platform?.version}
          />
        ),
    },
    {
      id: SaasPlatformOrdering.Plan,
      accessorFn: (platform) => platform.metadata.plan,
      sortDescFirst: false,
      header: t('CSMBoard.Plan'),
      size: 90,
      cell: ({ row }) =>
        row.original.metadata.plan && (
          <Chip
            label={row.original.metadata.plan}
            severity="info"
          />
        ),
    },
    {
      id: 'link',
      header: t('CSMBoard.Link'),
      size: 130,
      enableSorting: false,
      cell: ({ row }) => {
        // Only a platform registered in the Hub has a metrics page.
        const registeredPlatform = row.original.registered_platform;
        if (
          !registeredPlatform ||
          registeredPlatform.identifier ===
            ServiceDefinitionIdentifier.XtmoneRegistration
        ) {
          return (
            <Link
              {...analyticsId('admin_saas_connection_documentation_open')}
              href={
                row.original.product === SaasProduct.Oaev
                  ? 'https://docs.hub.filigran.io/latest/user/openaev-connection/'
                  : 'https://docs.hub.filigran.io/latest/user/opencti-connection/'
              }
              target="_blank"
              rel="noopener noreferrer"
              className="text-filigran-brand-primary underline">
              <TruncatedText text={t('CSMBoard.AskCustomer')} />
            </Link>
          );
        }
        return <SaasPlatformLink registeredPlatform={registeredPlatform} />;
      },
    },
    {
      id: SaasPlatformOrdering.EndDate,
      accessorFn: (platform) => platform.metadata.end_date,
      sortDescFirst: false,
      header: t('CSMBoard.ContractEnd'),
      size: 130,
      cell: ({ row }) =>
        row.original.metadata.end_date && (
          <SaasContractEnd
            endDate={row.original.metadata.end_date}
            contractStatus={row.original.contract_status}
          />
        ),
    },
    {
      id: SaasPlatformOrdering.Database,
      accessorFn: (platform) => getDatabaseUsagePercent(platform.storage),
      // Like the contract end, the first sort shows the most urgent platforms first: here the fullest storages
      sortDescFirst: true,
      header: t('CSMBoard.Database'),
      size: 100,
      cell: ({ row }) => (
        <SaasStorageUsage
          percent={getDatabaseUsagePercent(row.original.storage)}
          label={t('CSMBoard.Database')}
          isHigh={
            !!row.original.health_issues?.includes(
              SaasPlatformHealthIssue.Database
            )
          }
        />
      ),
    },
    {
      id: SaasPlatformOrdering.FileStorage,
      accessorFn: (platform) => platform.storage?.s3_used_size?.percent,
      sortDescFirst: true,
      header: t('CSMBoard.FileStorage'),
      size: 100,
      cell: ({ row }) => (
        <SaasStorageUsage
          percent={row.original.storage?.s3_used_size?.percent}
          label={t('CSMBoard.FileStorage')}
          isHigh={
            !!row.original.health_issues?.includes(
              SaasPlatformHealthIssue.FileStorage
            )
          }
        />
      ),
    },
    {
      id: SaasPlatformOrdering.Availability,
      accessorFn: (platform) => platform.sla_cmtd,
      // The lowest availabilities, the ones that miss their SLA, first
      sortDescFirst: false,
      header: t('CSMBoard.Availability'),
      size: 100,
      cell: ({ row }) => {
        const { sla_cmtd: availability, health_issues } = row.original;
        if (availability === null) {
          return null;
        }
        return (
          <span
            className={cn(
              'truncate',
              health_issues?.includes(SaasPlatformHealthIssue.Availability) &&
                'text-feedback-error-primary'
            )}>
            {format.number(availability, SLA_PERCENT_FORMAT)}
          </span>
        );
      },
    },
    {
      id: 'version',
      header: t('CSMBoard.Version'),
      size: 90,
      // The version is the one the platform reports to the Hub: the platforms cannot be ordered by it
      enableSorting: false,
      cell: ({ row }) => (
        <span className="truncate">
          {row.original.registered_platform?.version}
        </span>
      ),
    },
    {
      id: 'health',
      header: t('CSMBoard.Health'),
      size: 170,
      // The health of each platform is rated by the Hub: the platforms cannot be ordered by it
      enableSorting: false,
      cell: ({ row }) => <SaasPlatformHealth platform={row.original} />,
    },
  ];

  const {
    pageSize,
    setPageSize,
    orderBy,
    setOrderBy,
    orderMode,
    setOrderMode,
    columnOrder,
    setColumnOrder,
    columnVisibility,
    setColumnVisibility,
    columnSizing,
    setColumnSizing,
    resetAll,
    removeOrder,
  } = useSaasListLocalstorage(columns);
  const [searchTerm, setSearchTerm] = useState<string | null>(null);
  const [filters, setFilters] = useState<SaasListFilters>(NO_SAAS_LIST_FILTERS);
  const { pagination, cursor, setPagination, onPaginationChange } =
    useTablePagination({
      pageSize,
      setPageSize,
    });

  // The facets count the platforms the list would show, whatever its page and order.
  const facetsVariables = useMemo<SaasManagerPlatformFacetsQueryVariables>(
    () => ({ searchTerm, ...toSaasListFilterVariables(filters) }),
    [searchTerm, filters]
  );

  const variables = useMemo<SaasManagerPlatformsListQueryVariables>(
    () => ({
      first: pagination.pageSize,
      after: cursor,
      orderBy,
      orderMode,
      ...facetsVariables,
    }),
    [pagination.pageSize, cursor, orderBy, orderMode, facetsVariables]
  );

  const { data, isLoading, isError } = useSaasManagerPlatformsListQuery(
    portalGraphqlClient,
    variables,
    {
      queryKey: saasPlatformsKeys.list(variables),
      enabled: !!canReadSaasMetrics,
    }
  );

  const { data: facetsData } = useSaasManagerPlatformFacetsQuery(
    portalGraphqlClient,
    facetsVariables,
    {
      queryKey: saasPlatformFacetsKeys.list(facetsVariables),
      enabled: !!canReadSaasMetrics,
      // Keeps the counts shown while those of the new filters load, as the other lists do.
      placeholderData: keepPreviousData,
    }
  );

  // No counts until the facets load, rather than a 0 for every value.
  const facetCounts = useMemo(
    () =>
      facetsData && toSaasListFacetCounts(facetsData.saasManagerPlatformFacets),
    [facetsData]
  );

  const saasPlatforms = useMemo<SaasPlatformRowFragment[]>(
    () => data?.saasManagerPlatforms.edges.map(({ node }) => node) ?? [],
    [data]
  );

  const resetToFirstPage = () =>
    setPagination((previousPagination) => ({
      ...previousPagination,
      pageIndex: 0,
    }));

  const updateSearchTerm = (nextSearchTerm: string) => {
    setSearchTerm(nextSearchTerm.trim() || null);
    resetToFirstPage();
  };

  const onSearchChange = useDebounceCallback(
    (event: ChangeEvent<HTMLInputElement>) =>
      updateSearchTerm(event.target.value),
    DEBOUNCE_TIME
  );

  const onSearchClear = () => {
    onSearchChange.cancel();
    updateSearchTerm('');
  };

  const updateFilters = (nextFilters: Partial<SaasListFilters>) => {
    setFilters((previousFilters) => ({ ...previousFilters, ...nextFilters }));
    resetToFirstPage();
  };

  const filtersClearState = {
    hasActiveFilters: hasSaasListFilters(filters),
    clearFilters: () => {
      setFilters(NO_SAAS_LIST_FILTERS);
      resetToFirstPage();
    },
  };

  const filterMap: FilterMap<SaasListFilterKey> = {
    products: {
      title: t('CSMBoard.Products'),
      node: (
        <div {...saasListTourTarget(SAAS_LIST_TOUR_TARGET.ProductFilter)}>
          <SaasListFilter
            label={t('CSMBoard.Products')}
            options={SAAS_PRODUCTS}
            getOptionLabel={getSaasProductName}
            selectedValues={filters.products}
            facetCounts={facetCounts?.products}
            onSelectedValuesChange={(products) => updateFilters({ products })}
          />
        </div>
      ),
    },
    plans: {
      title: t('CSMBoard.Plans'),
      node: (
        <SaasListFilter
          label={t('CSMBoard.Plans')}
          options={SAAS_PLATFORM_PLANS}
          getOptionLabel={getPlanLabel}
          selectedValues={filters.plans}
          facetCounts={facetCounts?.plans}
          onSelectedValuesChange={(plans) => updateFilters({ plans })}
        />
      ),
    },
    contractEnds: {
      title: t('CSMBoard.ContractEnd'),
      node: (
        <>
          <SaasListFilter
            label={t('CSMBoard.ContractEnd')}
            options={SAAS_CONTRACT_END_OPTIONS}
            getOptionLabel={(option) =>
              t(SAAS_CONTRACT_END_OPTION_LABEL_KEYS[option])
            }
            selectedValues={toContractEndOptions(filters)}
            facetCounts={facetCounts?.contractEnds}
            onSelectedValuesChange={(options) =>
              updateFilters(
                fromContractEndOptions(options, filters.contractEndRange)
              )
            }
          />
          {filters.contractEndRange && (
            <SaasContractEndRangeFields
              range={filters.contractEndRange}
              onRangeChange={(contractEndRange) =>
                updateFilters({ contractEndRange })
              }
            />
          )}
        </>
      ),
    },
    hubConnections: {
      title: t('CSMBoard.HubConnection'),
      node: (
        <SaasListFilter
          label={t('CSMBoard.HubConnection')}
          options={SAAS_PLATFORM_HUB_CONNECTIONS}
          getOptionLabel={(hubConnection) =>
            t(SAAS_PLATFORM_HUB_CONNECTION_LABEL_KEYS[hubConnection])
          }
          selectedValues={filters.hubConnections}
          facetCounts={facetCounts?.hubConnections}
          onSelectedValuesChange={(hubConnections) =>
            updateFilters({ hubConnections })
          }
        />
      ),
    },
    health: {
      title: t('CSMBoard.Health'),
      node: (
        <SaasListFilter
          label={t('CSMBoard.Health')}
          options={SAAS_PLATFORM_HEALTHS}
          getOptionLabel={(health) =>
            t(SAAS_PLATFORM_HEALTH_LABEL_KEYS[health])
          }
          selectedValues={filters.health}
          facetCounts={facetCounts?.health}
          onSelectedValuesChange={(health) => updateFilters({ health })}
        />
      ),
    },
  };

  const onSortingChange = (updater: unknown) => {
    handleSortingChange<SaasPlatformOrdering>({
      updater,
      orderBy,
      orderMode: orderMode as unknown as SortingOrderingMode,
      setOrderBy,
      setOrderMode: (nextOrderMode) =>
        setOrderMode(nextOrderMode as OrderingMode),
      removeOrder,
      handleRefetchData: resetToFirstPage,
    });
  };

  return (
    <SaasListTourProvider>
      {/* One provider for every tooltip of the table, rather than one per cell. */}
      <TooltipProvider>
        <SaasListTourArea>
          {isError && (
            <div className="mb-2 text-sm text-feedback-error-primary">
              {t('Utils.Error')}
            </div>
          )}
          {/* The table toolbar, with the search, has a row of its own over both columns, so the filter sidebar starts at
              the top of the table whatever the height of the toolbar. Nothing above the board sticks: the sidebar
              sticks to the top of the page. */}
          <div className="grid grid-cols-[minmax(0,1fr)] gap-y-3 sm:grid-cols-[250px_minmax(0,1fr)] sm:gap-x-3 sm:gap-y-4 [--list-header-height:0px]">
            {/* Stretched over the row of the table, so the sidebar sticks while the table scrolls. */}
            <div className="max-sm:hidden sm:col-start-1 sm:row-start-2">
              <FilterSidebar
                filters={filterMap}
                clearState={filtersClearState}
                analyticsIds={SAAS_FILTER_ANALYTICS_IDS}
              />
            </div>
            {/* The toolbar and the table of the DataTable become items of the grid. The row gap replaces the
                  top margin of the table, the same 12px, then 16px from `sm`. Below `sm`, the toolbar keeps the
                  search and the filters button above its actions. */}
            <div className="contents sm:[&>*:nth-child(1)]:col-span-full sm:[&>*:nth-child(1)]:row-start-1 sm:[&>*:nth-child(2)]:col-start-2 sm:[&>*:nth-child(2)]:row-start-2 [&>*:nth-child(2)]:mt-0 max-sm:[&>*:nth-child(1)]:flex-col">
              <DataTable
                columns={columns}
                data={saasPlatforms}
                isLoading={isLoading}
                {...getDataTableLabels(t)}
                onResetTable={resetAll}
                tableOptions={{
                  onSortingChange,
                  onPaginationChange,
                  manualSorting: true,
                  manualPagination: true,
                  rowCount: data?.saasManagerPlatforms.totalCount ?? 0,
                  onColumnOrderChange: setColumnOrder,
                  onColumnVisibilityChange: setColumnVisibility,
                  onColumnSizingChange: setColumnSizing,
                }}
                tableState={{
                  sorting: mapToSortingTableValue(orderBy, orderMode),
                  pagination,
                  columnOrder,
                  columnVisibility,
                  columnSizing,
                }}
                toolbar={
                  <DataTableToolbar
                    searchClassName="sm:w-[20rem]"
                    search={
                      <div
                        {...saasListTourTarget(SAAS_LIST_TOUR_TARGET.Search)}>
                        <label
                          htmlFor="saas-platforms-search"
                          className="sr-only">
                          {t('CSMBoard.SearchPlatform')}
                        </label>
                        <SearchField
                          id="saas-platforms-search"
                          fullWidth
                          placeholder={t('CSMBoard.SearchPlatformPlaceholder')}
                          clearLabel={t('CSMBoard.ClearSearch')}
                          onChange={onSearchChange}
                          onClear={onSearchClear}
                        />
                      </div>
                    }
                    extraControls={
                      // Hidden from `sm` with its button, so the toolbar keeps no empty item there.
                      <div className="sm:hidden">
                        <FilterSheet
                          filters={filterMap}
                          clearState={filtersClearState}
                          analyticsIds={SAAS_FILTER_ANALYTICS_IDS}
                        />
                      </div>
                    }
                    actions={
                      <>
                        <SaasListTourButton />
                        <div
                          {...saasListTourTarget(
                            SAAS_LIST_TOUR_TARGET.TableOptions
                          )}>
                          <DataTableHeadBarOptions />
                        </div>
                      </>
                    }
                  />
                }
              />
            </div>
          </div>
        </SaasListTourArea>
      </TooltipProvider>
    </SaasListTourProvider>
  );
};
