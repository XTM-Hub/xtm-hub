import {
  type PendingUsersQueryVariables,
  type UsersListQueryVariables,
  usePendingUsersQuery,
  useUsersForPickerQuery,
  useUsersListQuery,
} from '@graphql/generated';

export const usersForPickerKeys = {
  all: useUsersForPickerQuery.getRootKey,
};

export const pendingUsersKeys = {
  all: usePendingUsersQuery.getRootKey,
  list: (variables: PendingUsersQueryVariables) =>
    usePendingUsersQuery.getKey(variables),
};

export const usersListKeys = {
  all: useUsersListQuery.getRootKey,
  list: (variables: UsersListQueryVariables) =>
    useUsersListQuery.getKey(variables),
};
