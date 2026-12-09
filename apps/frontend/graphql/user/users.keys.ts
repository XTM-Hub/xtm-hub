import {
  type PendingUsersQueryVariables,
  type UsersForTrialPickerQueryVariables,
  type UsersListQueryVariables,
  type UsersQueryVariables,
  usePendingUsersQuery,
  useUsersForTrialPickerQuery,
  useUsersListQuery,
  useUsersQuery,
} from '@graphql/generated';

export const usersKeys = {
  all: useUsersQuery.getRootKey,
  list: (variables: UsersQueryVariables) => useUsersQuery.getKey(variables),
};

export const usersForTrialPickerKeys = {
  all: useUsersForTrialPickerQuery.getRootKey,
  list: (variables: UsersForTrialPickerQueryVariables) =>
    useUsersForTrialPickerQuery.getKey(variables),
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
