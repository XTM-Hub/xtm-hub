import Loader from '@/components/Loader';
import { PortalContext } from '@/components/me/AppPortalContext';
import {
  canListOrganizationMembers,
  isOrganizationNotFoundError,
  ORGANIZATION_MEMBERS_MAX_PAGE_SIZE,
  retryUnlessOrganizationNotFound,
  throwOnFirstLoadErrorUnlessOrganizationNotFound,
} from '@/components/organization/members/organization-member-picker.utils';
import { AppCombobox } from '@/components/ui/AppCombobox';
import { DrawerForm } from '@/components/ui/DrawerForm';
import { Form, FormField } from '@/components/ui/form';
import {
  useDialogContext,
  useReportBusy,
} from '@/components/ui/SheetWithPreventingDialog';
import { showSnackbar } from '@/components/ui/snackbar/snackbar-store';
import { useKeepSelectedOptions } from '@/hooks/use-keep-selected-options';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { portalGraphqlClient } from '@/lib/graphql-client';
import { throwOnFirstLoadError } from '@/lib/query-client';
import { toComboboxOptionIds } from '@/utils/design-system/combobox';
import { Button, DrawerFooter } from '@filigran/design-system';
import {
  type OrganizationMembersForPickerQuery,
  type ServiceGroupsQuery,
  useOrganizationMembersForPickerQuery,
  useServiceGroupsQuery,
  useUpdateServiceGroupsMutation,
} from '@graphql/generated';
import { serviceGroupsKeys } from '@graphql/service-group/service-group.keys';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useContext, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

const formSchema = z.object({
  groups: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      userIds: z.array(z.string().min(1)),
    })
  ),
});

interface TrialsManageUsersFormProps {
  onCompleted: () => void;
  organizationId?: string;
  serviceInstanceId: string;
}

const getUserOptionValue = ({ value }: { value: string }) => value;

type AvailableMembers =
  OrganizationMembersForPickerQuery['organizationMembers']['edges'];

export const TrialsManageUsersForm = ({
  organizationId,
  serviceInstanceId,
  onCompleted,
}: TrialsManageUsersFormProps) => {
  const { me } = useContext(PortalContext);
  // The members of the organization of the trial, which a platform
  // administrator may manage without being a member of it. No search: as many
  // as a page holds.
  const membersOrganizationId = organizationId ?? me?.selected_organization_id;
  const canListMembers = canListOrganizationMembers(me, membersOrganizationId);
  const { data: availableUsers, error: availableUsersError } =
    useOrganizationMembersForPickerQuery(
      portalGraphqlClient,
      {
        organizationId: membersOrganizationId ?? '',
        first: ORGANIZATION_MEMBERS_MAX_PAGE_SIZE,
        searchTerm: null,
      },
      {
        enabled: canListMembers,
        retry: retryUnlessOrganizationNotFound,
        // The organization of a personal space has no member list: the form
        // offers no one instead of reaching the error page
        throwOnError: throwOnFirstLoadErrorUnlessOrganizationNotFound,
      }
    );
  const hasNoMemberList = isOrganizationNotFoundError(availableUsersError);

  const serviceGroupsVariables = useMemo(
    () => ({ serviceInstanceId }),
    [serviceInstanceId]
  );
  const {
    data: serviceGroups,
    error: serviceGroupsError,
    isError: isServiceGroupsError,
    isFetchedAfterMount: isServiceGroupsFetchedAfterMount,
  } = useServiceGroupsQuery(portalGraphqlClient, serviceGroupsVariables, {
    queryKey: serviceGroupsKeys.list(serviceGroupsVariables),
    // Each opening reads the current memberships, even when a cached
    // snapshot is still fresh: the update replaces them group by group.
    refetchOnMount: 'always',
    throwOnError: throwOnFirstLoadError,
  });

  // The form opens on the groups the fetch of this opening answers, never on a
  // cached snapshot, and keeps them while it is open: a later refetch (window
  // focus, invalidation) never reaches the fields, so a group label cannot move
  // away from the members it shows.
  const [openedServiceGroups, setOpenedServiceGroups] =
    useState<ServiceGroupsQuery>();
  if (
    !openedServiceGroups &&
    isServiceGroupsFetchedAfterMount &&
    serviceGroups
  ) {
    // A failed opening fetch reaches the error page even when cached groups
    // remain, like a failed first load: saving replaces the memberships, so a
    // stale snapshot must not be edited.
    if (isServiceGroupsError) {
      throw serviceGroupsError;
    }
    setOpenedServiceGroups(serviceGroups);
  }

  if (
    (canListMembers && !availableUsers && !hasNoMemberList) ||
    !openedServiceGroups
  ) {
    return <Loader />;
  }

  return (
    <TrialsManageUsersFormContent
      availableUsers={availableUsers?.organizationMembers.edges ?? []}
      serviceGroups={openedServiceGroups}
      onCompleted={onCompleted}
    />
  );
};

interface TrialsManageUsersFormContentProps {
  availableUsers: AvailableMembers;
  serviceGroups: ServiceGroupsQuery;
  onCompleted: () => void;
}

const TrialsManageUsersFormContent = ({
  availableUsers,
  serviceGroups,
  onCompleted,
}: TrialsManageUsersFormContentProps) => {
  const t = useTranslate();
  const { handleCloseSheet } = useDialogContext();
  const queryClient = useQueryClient();

  const { mutate: updateServiceGroups, isPending: isInFlight } =
    useUpdateServiceGroupsMutation(portalGraphqlClient, {
      onSuccess: async () => {
        await queryClient.invalidateQueries({
          queryKey: serviceGroupsKeys.all(),
        });
        onCompleted();
        showSnackbar({
          severity: 'success',
          title: t('Utils.Success'),
        });
      },
      onError: (error: Error) => {
        showSnackbar({
          severity: 'error',
          title: t('Utils.Error'),
          description: t(`Error.Server.${error.message}`),
        });
      },
    });
  useReportBusy(isInFlight);

  const onSubmit = (input: z.infer<typeof formSchema>) => {
    updateServiceGroups({
      input: {
        groups: input.groups.map(({ id, userIds }) => ({ id, userIds })),
      },
    });
  };

  const options = useMemo(
    () =>
      availableUsers.map(({ node }) => ({
        label: node.email,
        value: node.id,
      })),
    [availableUsers]
  );

  const groups = useMemo(
    () =>
      serviceGroups.serviceGroups.map(({ id, name, users }) => ({
        id,
        name,
        users: users ?? [],
      })),
    [serviceGroups]
  );
  const groupUserOptions = useMemo(
    () =>
      groups.flatMap(({ users }) =>
        users.map(({ id, email }) => ({ label: email, value: id }))
      ),
    [groups]
  );

  // The groups never change while the form is open, so each field keeps the
  // index of its group in the default values.
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      groups: groups.map(({ id, name, users }) => ({
        id,
        name,
        userIds: users.map((user) => user.id),
      })),
    },
  });

  const watchedGroups = useWatch({ control: form.control, name: 'groups' });
  const selectedUserIds = useMemo(
    () => watchedGroups.flatMap(({ userIds }) => userIds),
    [watchedGroups]
  );
  const keptOptions = useKeepSelectedOptions({
    options,
    value: selectedUserIds,
    getId: getUserOptionValue,
    initialOptions: groupUserOptions,
  });
  const optionIds = useMemo(
    () =>
      toComboboxOptionIds(
        keptOptions,
        getUserOptionValue,
        (option) => option.label
      ),
    [keptOptions]
  );

  const groupFields = useMemo(() => {
    return groups.map((group, index) => (
      <FormField
        key={group.id}
        control={form.control}
        render={({ field: { value, onChange }, fieldState }) => {
          return (
            <AppCombobox
              formField
              multiple
              label={group.name}
              placeholder={t('Service.Trials.ManageUsers.Email')}
              error={fieldState.error?.message}
              options={optionIds.ids}
              value={value ?? []}
              onValueChange={onChange}
              getOptionLabel={optionIds.getOptionLabel}
            />
          );
        }}
        name={`groups.${index}.userIds`}
      />
    ));
  }, [groups, form.control, t, optionIds]);

  return (
    <Form {...form}>
      <DrawerForm onSubmit={form.handleSubmit(onSubmit)}>
        {groupFields}
        <DrawerFooter>
          <Button
            {...analyticsId('trial_users_cancel')}
            priority="secondary"
            type="button"
            onClick={(e) => handleCloseSheet(e)}>
            {t('Utils.Cancel')}
          </Button>
          <Button
            {...analyticsId('trial_users_submit')}
            disabled={!form.formState.isDirty}
            loading={isInFlight}
            type="submit">
            {t('Utils.Validate')}
          </Button>
        </DrawerFooter>
      </DrawerForm>
    </Form>
  );
};
