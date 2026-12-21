import { canDeleteUserRow } from '@/components/admin/user/delete-user.utils';
import { useRefreshUsersList } from '@/components/admin/user/use-refresh-users-list';
import { UsersListUser } from '@/components/admin/user/user-list.types';
import { PortalContext } from '@/components/me/AppPortalContext';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DisabledActionTooltip } from '@/components/ui/DisabledActionTooltip';
import { showSnackbar } from '@/components/ui/snackbar/snackbar-store';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { portalGraphqlClient } from '@/lib/graphql-client';
import { IconButton } from '@filigran/design-system';
import { DeleteIcon } from '@filigran/icon';
import { useUserOrganizationRemoveMutation } from '@graphql/generated';
import { useContext } from 'react';

interface RemoveUserFromOrgaProps {
  user: UsersListUser;
}

export const RemoveUserFromOrga = ({ user }: RemoveUserFromOrgaProps) => {
  const { me } = useContext(PortalContext);
  const refreshUsersList = useRefreshUsersList();
  const t = useTranslate();
  const { mutate: removeUserMutation } =
    useUserOrganizationRemoveMutation<Error>(portalGraphqlClient, {
      // On the hook, not on mutate: the outcome is handled even if
      // the row is gone by then.
      onSuccess: () => {
        refreshUsersList();
        showSnackbar({
          severity: 'success',
          title: t('Utils.Success'),
          description: t('UserActions.UserRemoved', { email: user.email }),
        });
      },
      onError: (error) => {
        showSnackbar({
          severity: 'error',
          title: t('Utils.Error'),
          description: t(`Error.Server.${error.message}`),
        });
      },
    });
  const onRemoveUser = (user_id: string): void => {
    removeUserMutation({
      user_id,
      organization_id: me!.selected_organization_id,
    });
  };

  const isSelf = !canDeleteUserRow(user.id, me?.id);
  const trigger = (
    <IconButton
      priority="tertiary"
      aria-label={t('UserActions.RemoveUser')}
      icon={<DeleteIcon className="h-4 w-4" />}
      disabled={isSelf}
      {...analyticsId('organization_member_remove')}
    />
  );

  return (
    <ConfirmDialog
      confirmAnalyticsId="organization_member_removal_confirm"
      title={t('UserActions.RemoveUser')}
      confirmLabel={t('MenuActions.Remove')}
      destructive
      maskInClarity
      trigger={
        isSelf ? (
          <DisabledActionTooltip reason={t('UserActions.RemoveUserSelf')}>
            {trigger}
          </DisabledActionTooltip>
        ) : (
          trigger
        )
      }
      onConfirm={() => onRemoveUser(user.id)}>
      {t('RemoveUserOrgDialog.TextRemoveThisUser', {
        email: user.email,
      })}
    </ConfirmDialog>
  );
};
