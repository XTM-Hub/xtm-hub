import { PortalContext } from '@/components/me/AppPortalContext';
import { canListOrganizationMembers } from '@/components/organization/members/organization-member-picker.utils';
import { AppCombobox } from '@/components/ui/AppCombobox';
import { useKeepSelectedOptions } from '@/hooks/use-keep-selected-options';
import { useTranslate } from '@/hooks/use-translate';
import { portalGraphqlClient } from '@/lib/graphql-client';
import { DEBOUNCE_TIME } from '@/utils/constant';
import {
  PortalCapability,
  useOrganizationMembersForPickerQuery,
  useUsersForPickerQuery,
} from '@graphql/generated';
import { keepPreviousData } from '@tanstack/react-query';
import { useContext, useMemo, useState } from 'react';
import { useDebounceCallback } from 'usehooks-ts';

// A search loads fewer users than the first load, even once it is cleared
const INITIAL_USERS_COUNT = 50;
const SEARCHED_USERS_COUNT = 10;

interface UserOption {
  value: string;
  label: string;
}

const getUserId = ({ value }: UserOption) => value;

interface SelectUsersFormFieldProps {
  label: string;
  /** The user behind the initial value, labelled before any search returns it. */
  defaultUser?: UserOption;
  value?: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
  error?: string;
}

const SelectUsersFormField = ({
  label,
  defaultUser,
  value,
  onValueChange,
  disabled,
  error,
}: SelectUsersFormFieldProps) => {
  const t = useTranslate();
  const { me, hasCapability } = useContext(PortalContext);
  // A platform administrator may attribute a resource to any user
  const canPickAnyUser = !!hasCapability?.(PortalCapability.Bypass);
  const organizationId = me?.selected_organization_id;
  const canListMembers =
    !canPickAnyUser && canListOrganizationMembers(me, organizationId);

  const [search, setSearch] = useState({
    first: INITIAL_USERS_COUNT,
    searchTerm: '',
  });
  const queryOptions = {
    // A search keeps the previous data, so the field never goes back to empty.
    placeholderData: keepPreviousData,
    // A failed first load reaches the error page; a failed background
    // refetch keeps the options shown.
    throwOnError: (_error: unknown, query: { state: { data: unknown } }) =>
      query.state.data === undefined,
  };
  const usersQuery = useUsersForPickerQuery(portalGraphqlClient, search, {
    ...queryOptions,
    enabled: canPickAnyUser,
  });
  const membersQuery = useOrganizationMembersForPickerQuery(
    portalGraphqlClient,
    { organizationId: organizationId ?? '', ...search },
    { ...queryOptions, enabled: canListMembers }
  );
  const { isLoading, isPlaceholderData } = canPickAnyUser
    ? usersQuery
    : membersQuery;
  const edges = canPickAnyUser
    ? usersQuery.data?.users.edges
    : membersQuery.data?.organizationMembers.edges;

  const users = useMemo(
    () =>
      edges?.map(({ node }) => ({
        value: node.id,
        label: node.email,
      })) ?? [],
    [edges]
  );

  const defaultUserId = defaultUser?.value;
  const defaultUserLabel = defaultUser?.label;
  const initialUsers = useMemo(
    () =>
      defaultUserId && defaultUserLabel
        ? [{ value: defaultUserId, label: defaultUserLabel }]
        : undefined,
    [defaultUserId, defaultUserLabel]
  );
  const keptUsers = useKeepSelectedOptions({
    options: users,
    value,
    getId: getUserId,
    initialOptions: initialUsers,
  });

  // The form can set its value after mount, so the selection follows `value`
  const selectedUser = useMemo<UserOption | null>(() => {
    if (!value) return null;
    return (
      keptUsers.find((user) => user.value === value) ?? { value, label: value }
    );
  }, [value, keptUsers]);

  const handleSearch = useDebounceCallback((searchTerm: string) => {
    setSearch({ first: SEARCHED_USERS_COUNT, searchTerm });
  }, DEBOUNCE_TIME);

  return (
    <AppCombobox<UserOption>
      formField
      label={label}
      placeholder={t('InviteUserServiceForm.Email')}
      error={error}
      options={keptUsers}
      value={selectedUser}
      onValueChange={(user) => onValueChange(user?.value ?? '')}
      onInputChange={(text, meta) => {
        if (meta.cause === 'type') handleSearch(text);
      }}
      getOptionLabel={(user) => user.label}
      isOptionEqualToValue={(a, b) => a.value === b.value}
      filterOptions={(options) => options}
      loading={isLoading || isPlaceholderData}
      disabled={disabled}
    />
  );
};

export default SelectUsersFormField;
