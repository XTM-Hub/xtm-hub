import SsoGroupRolePortalForm from '@/components/admin/role/SsoGroupRolePortalForm';
import { SheetWithPreventingDialog } from '@/components/ui/SheetWithPreventingDialog';
import { showSnackbar } from '@/components/ui/snackbar/snackbar-store';
import { useSheetOpenState } from '@/hooks/use-sheet-open-state';
import { useTranslate } from '@/hooks/use-translate';
import { portalGraphqlClient } from '@/lib/graphql-client';
import {
  useSsoGroupRolePortalsQuery,
  useUpdateSsoGroupRolePortalMutation,
} from '@graphql/generated';
import { useQueryClient } from '@tanstack/react-query';

interface EditSsoGroupRolePortalProps {
  onClose: () => void;
  ssoGroup: string;
  rolePortal: string;
}

const EditSsoGroupRolePortal = ({
  onClose,
  ssoGroup,
  rolePortal,
}: EditSsoGroupRolePortalProps) => {
  const t = useTranslate();
  const queryClient = useQueryClient();
  const sheet = useSheetOpenState(true, onClose);
  const {
    mutate: updateSsoGroupRolePortal,
    isPending: updateSsoGroupRolePortalPending,
  } = useUpdateSsoGroupRolePortalMutation(portalGraphqlClient, {
    onSuccess: async () => {
      sheet.setOpen(false);
      await queryClient.invalidateQueries({
        queryKey: useSsoGroupRolePortalsQuery.getKey(),
      });
      showSnackbar({
        severity: 'success',
        title: t('Utils.Success'),
      });
    },
    onError: (error: unknown) => {
      const errorMessage =
        error instanceof Error ? error.message : 'UnknownError';
      showSnackbar({
        severity: 'error',
        title: t('Utils.Error'),
        description: <>{t(`Error.Server.${errorMessage}`)}</>,
      });
    },
  });

  return (
    <SheetWithPreventingDialog
      busy={updateSsoGroupRolePortalPending}
      title={t('RoleListPage.EditMapping')}
      {...sheet}>
      <SsoGroupRolePortalForm
        ssoGroupRolePortal={{ ssoGroup, rolePortal }}
        handleSubmit={(input) =>
          updateSsoGroupRolePortal({ ssoGroup, rolePortal, input })
        }
      />
    </SheetWithPreventingDialog>
  );
};

export default EditSsoGroupRolePortal;
