'use client';

import { useAdminRegisteredPlatformsLocalstorage } from '@/components/admin/registered-platform/admin-registered-platforms-localstorage';
import {
  type AdminRegisteredPlatformRow,
  type AdminRegisteredPlatformsFilters,
  ALL_FILTER_VALUE,
  buildAdminRegisteredPlatformsVariables,
  canUnregisterPlatform,
  CREDENTIAL_FILTER_KINDS,
  CREDENTIAL_KIND_LABEL_BY_CREDENTIAL_KIND,
  EMPTY_ADMIN_REGISTERED_PLATFORMS_FILTERS,
  getLastPageIndex,
  getRegistererName,
  normalizeAdminRegisteredPlatformsPageSize,
  parseCredentialFilterValue,
  parseIdentifierFilterValue,
  parseStatusFilterValue,
  toAdminRegisteredPlatformRows,
} from '@/components/admin/registered-platform/admin-registered-platforms.utils';
import { AdminRegisteredPlatformsSelectFilter } from '@/components/admin/registered-platform/AdminRegisteredPlatformsSelectFilter';
import { AdminUnregisterPlatform } from '@/components/admin/registered-platform/AdminUnregisterPlatform';
import { ExternalLink } from '@/components/ExternalLink';
import { OrganizationFilter } from '@/components/organization/OrganizationFilter';
import {
  COMMERCIAL_MODEL_LABEL_BY_COMMERCIAL_MODEL,
  CONTRACT_LABEL_BY_CONTRACT,
  PlatformMetadataMapping,
  STATUS_LABEL_BY_STATUS,
} from '@/components/registration/PlatformIdentifierMapping';
import {
  DataTable,
  DataTableHeadBarOptions,
  DataTableToolbar,
} from '@/components/ui/data-table';
import {
  handleSortingChange,
  mapToSortingTableValue,
} from '@/components/ui/handle-sorting.utils';
import { TruncatedText } from '@/components/ui/truncated-text';
import { useTablePagination } from '@/hooks/use-table-pagination';
import { useTranslate } from '@/hooks/use-translate';
import { portalGraphqlClient } from '@/lib/graphql-client';
import { DEBOUNCE_TIME } from '@/utils/constant';
import { useDateFormatter } from '@/utils/date';
import { getDataTableLabels } from '@/utils/design-system/data-table';
import { Chip, SearchField, TooltipProvider } from '@filigran/design-system';
import { adminRegisteredPlatformsKeys } from '@graphql/admin-registered-platforms/admin-registered-platforms.keys';
import {
  AdminRegisteredPlatformOrdering,
  OrderingMode,
  PlatformConfigurationStatus,
  PlatformIdentifier,
  RegisteredPlatformCredentialKind,
  useAdminRegisteredPlatformsQuery,
} from '@graphql/generated';
import { keepPreviousData } from '@tanstack/react-query';
import { ColumnDef } from '@tanstack/react-table';
import { ChangeEvent, ReactNode, useEffect, useMemo, useState } from 'react';
import { useDebounceCallback } from 'usehooks-ts';

const SecondaryText = ({ children }: { children: ReactNode }) => (
  <span className="block truncate text-sm text-default-secondary">
    {children}
  </span>
);

export const AdminRegisteredPlatforms = () => {
  const t = useTranslate();
  const formatDate = useDateFormatter();
  const [filters, setFilters] = useState<AdminRegisteredPlatformsFilters>(
    EMPTY_ADMIN_REGISTERED_PLATFORMS_FILTERS
  );

  const {
    orderBy,
    setOrderBy,
    orderMode,
    setOrderMode,
    pageSize,
    setPageSize,
    removeOrder,
    resetAll,
  } = useAdminRegisteredPlatformsLocalstorage();

  const { pagination, setPagination, cursor, onPaginationChange } =
    useTablePagination({
      pageSize,
      setPageSize,
      normalizePageSize: normalizeAdminRegisteredPlatformsPageSize,
    });

  const variables = useMemo(
    () =>
      buildAdminRegisteredPlatformsVariables({
        filters,
        pageSize: pagination.pageSize,
        cursor,
        orderBy,
        orderMode,
      }),
    [filters, pagination.pageSize, cursor, orderBy, orderMode]
  );

  const { data, isLoading, isPlaceholderData } =
    useAdminRegisteredPlatformsQuery(portalGraphqlClient, variables, {
      queryKey: adminRegisteredPlatformsKeys.list(variables),
      placeholderData: keepPreviousData,
      // A failed load reaches the admin error page; a failed background refetch keeps the rows shown.
      throwOnError: (_error, query) => query.state.data === undefined,
    });

  const platforms = useMemo(() => toAdminRegisteredPlatformRows(data), [data]);

  // Unregistering the only platform of the last page leaves that page empty: move back to the new last page.
  const totalCount = isPlaceholderData
    ? undefined
    : data?.adminRegisteredPlatforms.totalCount;
  useEffect(() => {
    if (totalCount === undefined) {
      return;
    }
    const lastPageIndex = getLastPageIndex(totalCount, pagination.pageSize);
    if (pagination.pageIndex > lastPageIndex) {
      setPagination((previousPagination) => ({
        ...previousPagination,
        pageIndex: lastPageIndex,
      }));
    }
  }, [totalCount, pagination.pageIndex, pagination.pageSize, setPagination]);

  const resetToFirstPage = () =>
    setPagination((previousPagination) => ({
      ...previousPagination,
      pageIndex: 0,
    }));

  const updateFilters = (
    nextFilters: Partial<AdminRegisteredPlatformsFilters>
  ) => {
    setFilters((previousFilters) => ({ ...previousFilters, ...nextFilters }));
    resetToFirstPage();
  };

  const onSearchChange = useDebounceCallback(
    (event: ChangeEvent<HTMLInputElement>) =>
      updateFilters({ searchTerm: event.target.value }),
    DEBOUNCE_TIME
  );

  const onSearchClear = () => {
    onSearchChange.cancel();
    updateFilters({ searchTerm: null });
  };

  const onSortingChange = (updater: unknown) => {
    handleSortingChange<AdminRegisteredPlatformOrdering, OrderingMode>({
      updater,
      orderBy,
      orderMode,
      setOrderBy,
      setOrderMode,
      removeOrder,
      handleRefetchData: resetToFirstPage,
    });
  };

  const columns: ColumnDef<AdminRegisteredPlatformRow>[] = [
    {
      id: AdminRegisteredPlatformOrdering.Title,
      accessorFn: (platform) => platform.title,
      sortDescFirst: false,
      header: t('AdminRegisteredPlatforms.Columns.Platform'),
      size: 220,
      cell: ({ row }) => (
        <div className="flex min-w-0 flex-col">
          <TruncatedText text={row.original.title} />
          {/* The URL is sent by the platform itself: only a web address is made a link. */}
          <ExternalLink
            url={row.original.url}
            analyticsId="admin_registered_platform_url_open"
            className="block truncate text-sm text-default-secondary"
            linkClassName="text-filigran-brand-primary"
          />
        </div>
      ),
    },
    {
      id: 'product',
      header: t('AdminRegisteredPlatforms.Columns.Product'),
      size: 120,
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex min-w-0 flex-col">
          <span className="truncate">
            {PlatformMetadataMapping[row.original.identifier].name}
          </span>
          {row.original.version && (
            <SecondaryText>{row.original.version}</SecondaryText>
          )}
        </div>
      ),
    },
    {
      id: AdminRegisteredPlatformOrdering.OrganizationName,
      accessorFn: (platform) => platform.organization?.name,
      sortDescFirst: false,
      header: t('AdminRegisteredPlatforms.Columns.Organization'),
      size: 160,
      cell: ({ row }) =>
        row.original.organization && (
          <TruncatedText text={row.original.organization.name} />
        ),
    },
    {
      id: 'tenant',
      header: t('AdminRegisteredPlatforms.Columns.Tenant'),
      size: 140,
      enableSorting: false,
      cell: ({ row }) =>
        row.original.tenant_name && (
          <TruncatedText text={row.original.tenant_name} />
        ),
    },
    {
      id: 'contract',
      header: t('AdminRegisteredPlatforms.Columns.Contract'),
      size: 150,
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex min-w-0 flex-col">
          <span className="truncate">
            {t(CONTRACT_LABEL_BY_CONTRACT[row.original.contract])}
          </span>
          <SecondaryText>
            {t(
              COMMERCIAL_MODEL_LABEL_BY_COMMERCIAL_MODEL[
                row.original.commercial_model
              ]
            )}
          </SecondaryText>
        </div>
      ),
    },
    {
      id: 'status',
      header: t('AdminRegisteredPlatforms.Columns.Status'),
      size: 100,
      enableSorting: false,
      cell: ({ row }) => (
        <Chip label={t(STATUS_LABEL_BY_STATUS[row.original.status])} />
      ),
    },
    {
      id: AdminRegisteredPlatformOrdering.LastConnectivityCheck,
      accessorFn: (platform) => platform.last_connectivity_check,
      header: t('AdminRegisteredPlatforms.Columns.LastConnectivityCheck'),
      size: 150,
      cell: ({ row }) => (
        <span className="truncate">
          {formatDate(row.original.last_connectivity_check, 'DATETIME_NUMERIC')}
        </span>
      ),
    },
    {
      id: 'registerer',
      header: t('AdminRegisteredPlatforms.Columns.Registerer'),
      size: 180,
      enableSorting: false,
      cell: ({ row }) => {
        const { registerer } = row.original;
        if (!registerer) {
          return null;
        }
        const registererName = getRegistererName(registerer);
        return (
          <TruncatedText
            text={registerer.email}
            details={
              registererName && (
                <span className="text-default-secondary">{registererName}</span>
              )
            }
          />
        );
      },
    },
    {
      id: 'credential',
      header: t('AdminRegisteredPlatforms.Columns.Credential'),
      size: 180,
      enableSorting: false,
      cell: ({ row }) => {
        const { kind, key_id, key_enrolled_at } = row.original.credential;
        return (
          <div className="flex min-w-0 flex-col items-start gap-0.5">
            <Chip label={t(CREDENTIAL_KIND_LABEL_BY_CREDENTIAL_KIND[kind])} />
            {/* A key row may also hold a token, which the list does not show: say nothing about it. */}
            {kind !== RegisteredPlatformCredentialKind.Key && (
              <SecondaryText>
                {kind === RegisteredPlatformCredentialKind.Token
                  ? t('AdminRegisteredPlatforms.Credential.TokenStored')
                  : t('AdminRegisteredPlatforms.Credential.NoTokenStored')}
              </SecondaryText>
            )}
            {key_id && (
              <span className="w-full min-w-0 text-sm text-default-secondary">
                <TruncatedText text={key_id} />
              </span>
            )}
            {key_enrolled_at && (
              <SecondaryText>
                {t('AdminRegisteredPlatforms.Credential.EnrolledAt', {
                  date: formatDate(key_enrolled_at, 'DATETIME_NUMERIC') ?? '',
                })}
              </SecondaryText>
            )}
          </div>
        );
      },
    },
    {
      id: 'identifiers',
      header: t('AdminRegisteredPlatforms.Columns.Identifiers'),
      size: 220,
      enableSorting: false,
      cell: ({ row }) => (
        <dl className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-1 text-sm">
          <dt className="text-default-secondary">
            {t('AdminRegisteredPlatforms.Identifiers.ServiceInstance')}
          </dt>
          <dd className="min-w-0">
            <TruncatedText text={row.original.service_instance_id} />
          </dd>
          <dt className="text-default-secondary">
            {t('AdminRegisteredPlatforms.Identifiers.Platform')}
          </dt>
          <dd className="min-w-0">
            <TruncatedText text={row.original.platform_id} />
          </dd>
          {row.original.tenant_id && (
            <>
              <dt className="text-default-secondary">
                {t('AdminRegisteredPlatforms.Identifiers.Tenant')}
              </dt>
              <dd className="min-w-0">
                <TruncatedText text={row.original.tenant_id} />
              </dd>
            </>
          )}
        </dl>
      ),
    },
    {
      id: 'actions',
      size: 120,
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) =>
        canUnregisterPlatform(row.original) && (
          <div className="flex justify-end">
            <AdminUnregisterPlatform platform={row.original} />
          </div>
        ),
    },
  ];

  const productOptions = Object.values(PlatformIdentifier).map(
    (identifier) => ({
      value: identifier,
      label: PlatformMetadataMapping[identifier].name,
    })
  );
  const statusOptions = Object.values(PlatformConfigurationStatus).map(
    (status) => ({
      value: status,
      label: t(STATUS_LABEL_BY_STATUS[status]),
    })
  );

  const credentialOptions = CREDENTIAL_FILTER_KINDS.map((kind) => ({
    value: kind,
    label: t(CREDENTIAL_KIND_LABEL_BY_CREDENTIAL_KIND[kind]),
  }));

  return (
    // One provider for every tooltip of the table, rather than one per cell.
    <TooltipProvider>
      <DataTable
        columns={columns}
        data={platforms}
        isLoading={isLoading}
        {...getDataTableLabels(t)}
        onResetTable={resetAll}
        tableOptions={{
          onSortingChange,
          onPaginationChange,
          manualSorting: true,
          manualPagination: true,
          rowCount: data?.adminRegisteredPlatforms.totalCount ?? 0,
        }}
        tableState={{
          sorting: mapToSortingTableValue(orderBy, orderMode),
          pagination,
          columnPinning: { right: ['actions'] },
        }}
        toolbar={
          <DataTableToolbar
            search={
              <>
                <label
                  htmlFor="admin-registered-platforms-search"
                  className="sr-only">
                  {t('AdminRegisteredPlatforms.Search')}
                </label>
                <SearchField
                  id="admin-registered-platforms-search"
                  fullWidth
                  placeholder={t('AdminRegisteredPlatforms.Search')}
                  clearLabel={t('AdminRegisteredPlatforms.ClearSearch')}
                  onChange={onSearchChange}
                  onClear={onSearchClear}
                />
              </>
            }
            filters={
              <>
                <AdminRegisteredPlatformsSelectFilter
                  label={t('AdminRegisteredPlatforms.Filters.Product')}
                  allLabel={t('AdminRegisteredPlatforms.Filters.AllProducts')}
                  value={filters.identifier ?? ALL_FILTER_VALUE}
                  options={productOptions}
                  onValueChange={(value) =>
                    updateFilters({
                      identifier: parseIdentifierFilterValue(value),
                    })
                  }
                  analyticsId="admin_registered_platform_products_open"
                />
                <AdminRegisteredPlatformsSelectFilter
                  label={t('AdminRegisteredPlatforms.Filters.Status')}
                  allLabel={t('AdminRegisteredPlatforms.Filters.AllStatuses')}
                  value={filters.status ?? ALL_FILTER_VALUE}
                  options={statusOptions}
                  onValueChange={(value) =>
                    updateFilters({ status: parseStatusFilterValue(value) })
                  }
                  analyticsId="admin_registered_platform_statuses_open"
                />
                <AdminRegisteredPlatformsSelectFilter
                  label={t('AdminRegisteredPlatforms.Filters.Credential')}
                  allLabel={t(
                    'AdminRegisteredPlatforms.Filters.AllCredentials'
                  )}
                  value={filters.credential ?? ALL_FILTER_VALUE}
                  options={credentialOptions}
                  onValueChange={(value) =>
                    updateFilters({
                      credential: parseCredentialFilterValue(value),
                    })
                  }
                  analyticsId="admin_registered_platform_credentials_open"
                />
                <OrganizationFilter
                  analyticsId="admin_registered_platform_organizations_open"
                  value={filters.organizationId ?? undefined}
                  onChange={(organizationId) =>
                    updateFilters({ organizationId: organizationId ?? null })
                  }
                />
              </>
            }
            actions={<DataTableHeadBarOptions />}
          />
        }
      />
    </TooltipProvider>
  );
};
