'use client';

import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DisabledActionTooltip } from '@/components/ui/DisabledActionTooltip';
import { showSnackbar } from '@/components/ui/snackbar/snackbar-store';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { portalGraphqlClient } from '@/lib/graphql-client';
import {
  Button,
  IconButton,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@filigran/design-system';
import { DeleteIcon } from '@filigran/icon';
import {
  BundleUserServiceGroupsQuery,
  PlatformIdentifier,
  useRemoveUsersFromBundleGroupsMutation,
} from '@graphql/generated';
import { bundleUserServiceGroupsKeys } from '@graphql/service-group/service-group.keys';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ProductRoleReminderDrawer } from './ProductRoleReminderDrawer';
import { TrialUserDialog } from './TrialUserDialog';
import {
  formatEmailList,
  removeUsersFromBundleCache,
} from './manage-trial.utils';

interface ManageTrialHeaderUser {
  id: string;
  email: string;
}

interface ManageTrialHeaderProps {
  serviceInstanceId: string;
  products: PlatformIdentifier[];
  selectedUsers: ManageTrialHeaderUser[];
  onUsersRemoved: () => void;
}

export const ManageTrialHeader = ({
  serviceInstanceId,
  products,
  selectedUsers,
  onUsersRemoved,
}: ManageTrialHeaderProps) => {
  const t = useTranslate();
  const queryClient = useQueryClient();
  const [isAddUserDialogOpen, setIsAddUserDialogOpen] = useState(false);
  const [isEditUsersDialogOpen, setIsEditUsersDialogOpen] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);

  const { mutate: removeUsersFromBundleGroups } =
    useRemoveUsersFromBundleGroupsMutation(portalGraphqlClient, {
      onSuccess: (_data, mutationVariables) => {
        const variables = { serviceInstanceId };
        queryClient.setQueryData<BundleUserServiceGroupsQuery>(
          bundleUserServiceGroupsKeys.list(variables),
          (previous) =>
            removeUsersFromBundleCache(previous, mutationVariables.userIds)
        );
        showSnackbar({ severity: 'success', title: t('Utils.Success') });
        setIsBulkDeleting(false);
        onUsersRemoved();
      },
      onError: (error: unknown) => {
        const errorMessage =
          error instanceof Error ? error.message : 'UnknownError';
        showSnackbar({
          severity: 'error',
          title: t('Utils.Error'),
          description: <>{t(`Error.Server.${errorMessage}`)}</>,
        });
        setIsBulkDeleting(false);
      },
    });

  const { visible, hiddenCount } = formatEmailList(
    selectedUsers.map((user) => user.email)
  );

  return (
    <header className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="title-sm w-fit text-gradient-focus">
          {t('Service.Bundle.ManageTrial.Eyebrow')}
        </p>
        <h1 className="title-2xl">{t('Service.Bundle.ManageTrial.Title')}</h1>
        <p className="text-content-base max-w-3xl">
          {t('Service.Bundle.ManageTrial.Description')}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <ProductRoleReminderDrawer
            products={products}
            triggerAnalyticsId="trial_role_reminder_open"
          />
          {selectedUsers.length > 0 && (
            <TooltipProvider>
              <Tooltip>
                <ConfirmDialog
                  confirmAnalyticsId="trial_users_removal_confirm"
                  title={t('Service.Bundle.ManageTrial.BulkDeleteDialog.Title')}
                  confirmLabel={t('Utils.Delete')}
                  destructive
                  confirmDisabled={isBulkDeleting}
                  trigger={
                    <TooltipTrigger asChild>
                      <IconButton
                        {...analyticsId('trial_users_delete')}
                        type="button"
                        priority="tertiary"
                        aria-label={t('Utils.Delete')}
                        disabled={isBulkDeleting}
                        icon={<DeleteIcon className="h-4 w-4" />}
                      />
                    </TooltipTrigger>
                  }
                  onConfirm={() => {
                    setIsBulkDeleting(true);
                    removeUsersFromBundleGroups({
                      serviceInstanceId,
                      userIds: selectedUsers.map((user) => user.id),
                    });
                  }}>
                  {t('Service.Bundle.ManageTrial.BulkDeleteDialog.Text', {
                    emails:
                      hiddenCount > 0
                        ? `${visible} ${t('Service.Bundle.ManageTrial.BulkDeleteDialog.MoreEmails', { count: hiddenCount })}`
                        : visible,
                  })}
                </ConfirmDialog>
                <TooltipContent>
                  {t('Service.Bundle.ManageTrial.BulkDeleteTooltip')}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
          {selectedUsers.length === 0 ? (
            <DisabledActionTooltip
              reason={t(
                'Service.Bundle.ManageTrial.GroupActionDisabledTooltip'
              )}>
              <Button
                priority="secondary"
                disabled>
                {t('Service.Bundle.ManageTrial.GroupAction')}
              </Button>
            </DisabledActionTooltip>
          ) : (
            <Button
              {...analyticsId('trial_users_edit')}
              priority="secondary"
              onClick={() => setIsEditUsersDialogOpen(true)}>
              {t('Service.Bundle.ManageTrial.GroupAction')}
            </Button>
          )}
          <Button
            {...analyticsId('trial_user_create')}
            onClick={() => setIsAddUserDialogOpen(true)}>
            {t('Service.Bundle.ManageTrial.AddTrialUser')}
          </Button>
        </div>
      </div>
      <TrialUserDialog
        mode="add"
        serviceInstanceId={serviceInstanceId}
        products={products}
        open={isAddUserDialogOpen}
        setOpen={setIsAddUserDialogOpen}
      />
      <TrialUserDialog
        mode="edit"
        serviceInstanceId={serviceInstanceId}
        products={products}
        initialUserIds={selectedUsers.map((user) => user.id)}
        open={isEditUsersDialogOpen}
        setOpen={setIsEditUsersDialogOpen}
      />
    </header>
  );
};
