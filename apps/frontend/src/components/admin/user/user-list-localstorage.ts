import { USER_LIST_ORGANIZATION_FILTER_KEY } from '@/utils/filters-storage.utils';
import { isValueInEnum } from '@/utils/is-value-in-enum';
import { OrderingMode, UserOrdering } from '@graphql/generated';
import { useLocalStorage, useSessionStorage } from 'usehooks-ts';

export const USER_LIST_MY_TEAM_STORAGE_SCOPE = 'my_team';
const DEFAULT_PAGE_SIZE = 50;
const pageSizeKeyOf = (suffix: string) => `countUserList${suffix}`;
// The keys of the sort of the user list outside the My team view (theirs end with `_my_team`)
export const USER_LIST_ORDER_BY_KEY = 'orderByUserList';
export const USER_LIST_ORDER_MODE_KEY = 'orderModeUserList';

// The user pickers sort by email, never by the stored sort of the user list:
// that sort may be on a field the caller cannot read in the organization they
// select later (country, last_login...), which the users query refuses
export const USER_PICKER_ORDERING = {
  orderBy: UserOrdering.Email,
  orderMode: OrderingMode.Asc,
} as const;

// The page size of the user list alone, for the pickers that load as many users
export const useUserListPageSize = () =>
  useLocalStorage(pageSizeKeyOf(''), DEFAULT_PAGE_SIZE)[0];

export const useUserListLocalstorage = (
  scope?: typeof USER_LIST_MY_TEAM_STORAGE_SCOPE
) => {
  const suffix = scope ? `_${scope}` : '';
  const pageSizeKey = pageSizeKeyOf(suffix);
  const [count, setCount, removeCount] = useLocalStorage(
    pageSizeKey,
    DEFAULT_PAGE_SIZE
  );
  const [orderMode, setOrderMode, removeOrderMode] =
    useLocalStorage<OrderingMode>(
      `${USER_LIST_ORDER_MODE_KEY}${suffix}`,
      OrderingMode.Asc
    );
  const [orderBy, setOrderBy, removeOrderBy] = useLocalStorage<UserOrdering>(
    `${USER_LIST_ORDER_BY_KEY}${suffix}`,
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
