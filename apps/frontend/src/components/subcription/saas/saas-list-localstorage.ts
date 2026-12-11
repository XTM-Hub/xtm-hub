import {
  NO_SAAS_LIST_FILTERS,
  SAAS_PLATFORM_CONTRACT_ENDS,
  SAAS_PLATFORM_HEALTHS,
  SAAS_PLATFORM_HUB_CONNECTIONS,
  SAAS_PLATFORM_PLANS,
  SAAS_PRODUCTS,
  type SaasContractEndRange,
  type SaasListFilters,
  toApiDate,
} from '@/components/subcription/saas/saas-list.utils';
import { OrderingMode, SaasPlatformOrdering } from '@graphql/generated';
import {
  ColumnDef,
  ColumnSizingState,
  VisibilityState,
} from '@tanstack/react-table';
import { useEffect } from 'react';
import { useLocalStorage } from 'usehooks-ts';

import { isValueInEnum } from '@/utils/is-value-in-enum';

// The days of the contract end range, rather than the midnights the picker holds, which JSON would turn into instants.
interface StoredSaasListFilters extends Omit<
  SaasListFilters,
  'contractEndRange'
> {
  contractEndRange: { from: string | null; to: string | null } | null;
}

const serializeFilters = ({
  contractEndRange,
  ...filters
}: SaasListFilters): string => {
  const storedFilters: StoredSaasListFilters = {
    ...filters,
    contractEndRange: contractEndRange && {
      from: contractEndRange.from && toApiDate(contractEndRange.from),
      to: contractEndRange.to && toApiDate(contractEndRange.to),
    },
  };
  return JSON.stringify(storedFilters);
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

// Only the values the filter offers, in its order: a value it does not show could not be unchecked.
const toOfferedValues = <Value extends string>(
  storedValues: unknown,
  options: readonly Value[]
): Value[] =>
  Array.isArray(storedValues)
    ? options.filter((option) => storedValues.includes(option))
    : [];

const STORED_DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

// The midnight of the stored day in the browser's zone, as the picker holds it; none for a day that does not exist.
const toPickerDate = (storedDay: unknown): Date | null => {
  if (typeof storedDay !== 'string') {
    return null;
  }
  const match = STORED_DAY_PATTERN.exec(storedDay);
  if (!match) {
    return null;
  }
  const [, year, month, day] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  return toApiDate(date) === storedDay ? date : null;
};

const toContractEndRange = (
  storedRange: unknown
): SaasContractEndRange | null =>
  isRecord(storedRange)
    ? {
        from: toPickerDate(storedRange.from),
        to: toPickerDate(storedRange.to),
      }
    : null;

// The stored filters may come from an older list or a manual edit: anything the list does not offer is dropped.
const deserializeFilters = (value: string): SaasListFilters => {
  let storedFilters: unknown;
  try {
    storedFilters = JSON.parse(value);
  } catch {
    return NO_SAAS_LIST_FILTERS;
  }
  if (!isRecord(storedFilters)) {
    return NO_SAAS_LIST_FILTERS;
  }
  return {
    products: toOfferedValues(storedFilters.products, SAAS_PRODUCTS),
    plans: toOfferedValues(storedFilters.plans, SAAS_PLATFORM_PLANS),
    contractEnds: toOfferedValues(
      storedFilters.contractEnds,
      SAAS_PLATFORM_CONTRACT_ENDS
    ),
    contractEndRange: toContractEndRange(storedFilters.contractEndRange),
    hubConnections: toOfferedValues(
      storedFilters.hubConnections,
      SAAS_PLATFORM_HUB_CONNECTIONS
    ),
    health: toOfferedValues(storedFilters.health, SAAS_PLATFORM_HEALTHS),
  };
};

// Out of the hook: new options on each render would make it read the storage again on each render.
const FILTERS_STORAGE_OPTIONS = {
  serializer: serializeFilters,
  deserializer: deserializeFilters,
};

export const useSaasListLocalstorage = <TData>(columns: ColumnDef<TData>[]) => {
  const [orderMode, setOrderMode, removeOrderMode] =
    useLocalStorage<OrderingMode>('orderModeSaasList', OrderingMode.Asc);
  const [storedOrderBy, setOrderBy, removeOrderBy] =
    useLocalStorage<SaasPlatformOrdering>(
      'orderBySaasList',
      SaasPlatformOrdering.CustomerName
    );
  const [pageSize, setPageSize, removePageSize] = useLocalStorage(
    'countSaasList',
    50
  );
  const [columnOrder, setColumnOrder, removeColumnOrder] = useLocalStorage(
    'columnOrderingSaasList',
    columns.flatMap((column) => (column.id ? [column.id] : []))
  );
  const [columnVisibility, setColumnVisibility, removeColumnVisibility] =
    useLocalStorage<VisibilityState>('columnVisibilitySaasList', {});
  const [columnSizing, setColumnSizing, removeColumnSizing] =
    useLocalStorage<ColumnSizingState>('columnSizingSaasList', {});
  // Not reset with the table: "Clear all" of the filters clears them.
  const [filters, setFilters] = useLocalStorage<SaasListFilters>(
    'filtersSaasList',
    NO_SAAS_LIST_FILTERS,
    FILTERS_STORAGE_OPTIONS
  );

  // A field an older list ordered by is no ordering anymore: it is replaced before any query is built with it.
  const orderBy = isValueInEnum(storedOrderBy, SaasPlatformOrdering)
    ? storedOrderBy
    : SaasPlatformOrdering.CustomerName;

  useEffect(() => {
    if (orderBy !== storedOrderBy) {
      setOrderBy(orderBy);
    }
  }, [orderBy, storedOrderBy, setOrderBy]);

  const resetAll = () => {
    removeOrderBy();
    removeOrderMode();
    removePageSize();
    removeColumnOrder();
    removeColumnVisibility();
    removeColumnSizing();
  };

  const removeOrder = () => {
    removeOrderBy();
    removeOrderMode();
  };

  return {
    orderBy,
    setOrderBy,
    orderMode,
    setOrderMode,
    pageSize,
    setPageSize,
    columnOrder,
    setColumnOrder,
    columnVisibility,
    setColumnVisibility,
    columnSizing,
    setColumnSizing,
    filters,
    setFilters,
    resetAll,
    removeOrder,
  };
};
