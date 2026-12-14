import { PortalContext } from '@/components/me/AppPortalContext';
import {
  canListOrganizationMembers,
  retryUnlessOrganizationNotFound,
} from '@/components/organization/members/organization-member-picker.utils';
import useGranted from '@/hooks/use-granted';
import { useKeepSelectedOptions } from '@/hooks/use-keep-selected-options';
import { useAdminByPass } from '@/hooks/use-portal-capability';
import { useTranslate } from '@/hooks/use-translate';
import { portalGraphqlClient } from '@/lib/graphql-client';
import { DEBOUNCE_TIME } from '@/utils/constant';
import {
  OrganizationCapability,
  OrganizationMembersForTrialPickerQuery,
  OrganizationMembersForTrialPickerQueryVariables,
  useMeOrganizationDomainsQuery,
  useOrganizationMembersForTrialPickerQuery,
  UserAccountStatus,
} from '@graphql/generated';
import { meOrganizationDomainsKeys } from '@graphql/me/me.keys';
import { organizationMembersForTrialPickerKeys } from '@graphql/organization/organization.keys';
import { keepPreviousData } from '@tanstack/react-query';
import { useContext, useMemo, useState } from 'react';
import { useDebounceCallback } from 'usehooks-ts';
import { toNewEmailEntry, TrialUserOption } from './manage-trial.const';
import { canInviteEmail, getUserStatusLabel } from './manage-trial.utils';

type OrganizationUser =
  OrganizationMembersForTrialPickerQuery['organizationMembers']['edges'][number]['node'];

interface UseTrialUserOptionsParams {
  organizationId?: string | null;
  bundleUsers: { id: string; email: string }[];
  canInviteUsers: boolean;
  canInviteOutsideOrganizationDomains: boolean;
}

const USERS_PAGE_SIZE = 50;

const getTrialUserOptionValue = ({ value }: TrialUserOption) => value;

export const useTrialUserOptions = ({
  organizationId,
  bundleUsers,
  canInviteUsers,
  canInviteOutsideOrganizationDomains,
}: UseTrialUserOptionsParams) => {
  const t = useTranslate();
  const { me } = useContext(PortalContext);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedValues, setSelectedValues] = useState<string[]>([]);

  const handleInputChange = useDebounceCallback((value: string) => {
    setSearchTerm(value.trim());
  }, DEBOUNCE_TIME);

  // The capabilities that may read the status of a member (organization.security.ts, canReadMemberStatus): without
  // one, the status is not asked, and the expired members are not warned about
  const isAdminByPass = useAdminByPass();
  const canAdministrateOrganization = useGranted(
    OrganizationCapability.AdministrateOrganization
  );
  const canManageAccess = useGranted(OrganizationCapability.ManageAccess);
  const canManagePlatformRegistration = useGranted(
    OrganizationCapability.ManagePlatformRegistration
  );
  const withStatus =
    isAdminByPass ||
    canAdministrateOrganization ||
    canManageAccess ||
    canManagePlatformRegistration;

  const usersVariables: OrganizationMembersForTrialPickerQueryVariables = {
    organizationId: organizationId ?? '',
    first: USERS_PAGE_SIZE,
    searchTerm: searchTerm || null,
    withStatus,
  };
  const {
    data: usersData,
    isSuccess,
    isPlaceholderData,
  } = useOrganizationMembersForTrialPickerQuery(
    portalGraphqlClient,
    usersVariables,
    {
      queryKey: organizationMembersForTrialPickerKeys.list(usersVariables),
      enabled: canListOrganizationMembers(me, organizationId),
      placeholderData: keepPreviousData,
      // An organization without a member list leaves the picker empty at once
      retry: retryUnlessOrganizationNotFound,
    }
  );

  const isInviteRestrictedToDomains =
    canInviteUsers && !canInviteOutsideOrganizationDomains;
  const { data: domainsData, isSuccess: areDomainsLoaded } =
    useMeOrganizationDomainsQuery(portalGraphqlClient, undefined, {
      queryKey: meOrganizationDomainsKeys.detail(),
      enabled: isInviteRestrictedToDomains,
    });
  const allowedDomains = useMemo(
    () =>
      isInviteRestrictedToDomains
        ? (domainsData?.me?.organizations?.find(
            ({ id }) => id === organizationId
          )?.domains ?? [])
        : null,
    [isInviteRestrictedToDomains, domainsData, organizationId]
  );

  const organizationUsers = useMemo(
    () => (usersData?.organizationMembers.edges ?? []).map(({ node }) => node),
    [usersData]
  );

  const userOptions = useMemo(() => {
    const bundleUserIds = new Set(bundleUsers.map(({ id }) => id));
    const formatLabel = ({ email, status }: OrganizationUser) => {
      const statusLabel = getUserStatusLabel(status);
      return statusLabel
        ? `${email} (${t(`Service.Bundle.ManageTrial.AddUserDialog.Status.${statusLabel}`)})`
        : email;
    };

    return organizationUsers
      .filter(({ id }) => !bundleUserIds.has(id))
      .map((user) => ({
        label: formatLabel(user),
        value: user.id,
        status: user.status,
      }));
  }, [organizationUsers, bundleUsers, t]);

  // Only offered once the server search for this exact term has resolved,
  // so an existing organization member is never mistaken for a new email
  const inviteOption = useMemo(() => {
    if (
      !canInviteUsers ||
      !searchTerm ||
      !isSuccess ||
      isPlaceholderData ||
      (isInviteRestrictedToDomains && !areDomainsLoaded)
    ) {
      return null;
    }
    const knownEmails = [
      ...organizationUsers.map(({ email }) => email),
      ...bundleUsers.map(({ email }) => email),
    ];
    if (!canInviteEmail({ email: searchTerm, knownEmails, allowedDomains })) {
      return null;
    }
    return {
      label: t('Service.Bundle.ManageTrial.AddUserDialog.InviteEmail', {
        email: searchTerm,
      }),
      value: toNewEmailEntry(searchTerm),
    };
  }, [
    canInviteUsers,
    searchTerm,
    isSuccess,
    isPlaceholderData,
    isInviteRestrictedToDomains,
    areDomainsLoaded,
    allowedDomains,
    organizationUsers,
    bundleUsers,
    t,
  ]);

  const searchOptions = useMemo<TrialUserOption[]>(
    () => (inviteOption ? [inviteOption, ...userOptions] : userOptions),
    [inviteOption, userOptions]
  );
  const usersOptions = useKeepSelectedOptions({
    options: searchOptions,
    value: selectedValues,
    getId: getTrialUserOptionValue,
  });

  const hasSelectedExpiredUsers = useMemo(() => {
    const selectedValueSet = new Set(selectedValues);
    return usersOptions.some(
      ({ value, status }) =>
        selectedValueSet.has(value) && status === UserAccountStatus.Expired
    );
  }, [usersOptions, selectedValues]);

  return {
    usersOptions,
    onUsersInputChange: handleInputChange,
    onUsersChange: setSelectedValues,
    hasSelectedExpiredUsers,
  };
};
