import { USER_LIST_ORGANIZATION_FILTER_KEY } from '@/utils/filters-storage.utils';
import { isValueInEnum } from '@/utils/is-value-in-enum';
import { OrderingMode, UserOrdering } from '@graphql/generated';
import { useLocalStorage, useSessionStorage } from 'usehooks-ts';

export const USER_LIST_MY_TEAM_STORAGE_SCOPE = 'my_team';
const DEFAULT_PAGE_SIZE = 50;

export const useUserListLocalstorage = (
  scope?: typeof USER_LIST_MY_TEAM_STORAGE_SCOPE
) => {
  const suffix = scope ? `_${scope}` : '';
  const pageSizeKey = `countUserList${suffix}`;
  const [count, setCount, removeCount] = useLocalStorage(
    pageSizeKey,
    DEFAULT_PAGE_SIZE
  );
  const [orderMode, setOrderMode, removeOrderMode] =
    useLocalStorage<OrderingMode>(
      `orderModeUserList${suffix}`,
      OrderingMode.Asc
    );
  const [orderBy, setOrderBy, removeOrderBy] = useLocalStorage<UserOrdering>(
    `orderByUserList${suffix}`,
    UserOrdering.Email
  );

  if (!isValueInEnum(orderBy, UserOrdering)) {
    setOrderBy(UserOrdering.Email);
  }
  const [pageSize, setPageSize, removePageSize] = useLocalStorage(
    pageSizeKey,
    DEFAULT_PAGE_SIZE
  );
  const [columnOrder, setColumnOrder, removeColumnOrder] = useLocalStorage<
    string[]
  >(`columnOrderingUserList${suffix}`, []);

  const [columnVisibility, setColumnVisibility, removeColumnVisibility] =
    useLocalStorage(`columnVisibilityUserList${suffix}`, {});

  const [organizationFilter, setOrganizationFilter, removeOrganizationFilter] =
    useSessionStorage<string | undefined>(
      USER_LIST_ORGANIZATION_FILTER_KEY,
      undefined
    );

  const resetAll = () => {
    removeCount();
    removeOrderMode();
    removeOrderBy();
    removePageSize();
    removeColumnOrder();
    removeColumnVisibility();
    removeOrganizationFilter();
  };

  const removeOrder = () => {
    removeOrderBy();
    removeOrderMode();
  };

  return {
    count,
    setCount,
    orderMode,
    setOrderMode,
    orderBy,
    setOrderBy,
    removeOrderBy,
    pageSize,
    setPageSize,
    columnOrder,
    setColumnOrder,
    columnVisibility,
    setColumnVisibility,
    organizationFilter,
    setOrganizationFilter,
    resetAll,
    removeOrder,
  };
};
