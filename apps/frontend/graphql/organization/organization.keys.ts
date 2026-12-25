import {
  type OrganizationMembersForPickerQueryVariables,
  type OrganizationMembersForTrialPickerQueryVariables,
  type OrganizationsAdminListQueryVariables,
  useOrganizationMembersForPickerQuery,
  useOrganizationMembersForTrialPickerQuery,
  useOrganizationsAdminListQuery,
  useOrganizationsListQuery,
} from '@graphql/generated';

export const organizationKeys = {
  all: useOrganizationsListQuery.getRootKey,
};

export const adminOrganizationsKeys = {
  all: useOrganizationsAdminListQuery.getRootKey,
  list: (variables: OrganizationsAdminListQueryVariables) =>
    useOrganizationsAdminListQuery.getKey(variables),
};

export const organizationMembersForPickerKeys = {
  all: useOrganizationMembersForPickerQuery.getRootKey,
  list: (variables: OrganizationMembersForPickerQueryVariables) =>
    useOrganizationMembersForPickerQuery.getKey(variables),
};

export const organizationMembersForTrialPickerKeys = {
  all: useOrganizationMembersForTrialPickerQuery.getRootKey,
  list: (variables: OrganizationMembersForTrialPickerQueryVariables) =>
    useOrganizationMembersForTrialPickerQuery.getKey(variables),
};
