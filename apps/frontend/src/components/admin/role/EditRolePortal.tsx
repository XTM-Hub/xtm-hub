import RolePortalForm from '@/components/admin/role/RolePortalForm';
import { SheetWithPreventingDialog } from '@/components/ui/SheetWithPreventingDialog';
import { showSnackbar } from '@/components/ui/snackbar/snackbar-store';
import { useSheetOpenState } from '@/hooks/use-sheet-open-state';
import { useTranslate } from '@/hooks/use-translate';
import { portalGraphqlClient } from '@/lib/graphql-client';
import {
  PortalCapability,
  useRolePortalsQuery,
  useSsoGroupRolePortalsQuery,
  useUpdateRolePortalMutation,
} from '@graphql/generated';
import { useQueryClient } from '@tanstack/react-query';

interface EditRolePortalProps {
  onClose: () => void;
  rolePortal: string;
  capabilities: PortalCapability[];
}

const EditRolePortal = ({
  onClose,
  rolePortal,
  capabilities,
}: EditRolePortalProps) => {
  const t = useTranslate();
  const queryClient = useQueryClient();
  const [openSheet, handleOpenSheet, handleExited] = useSheetOpenState(
    true,
    onClose
  );
  const { mutate: updateRolePortal } = useUpdateRolePortalMutation(
    portalGraphqlClient,
    {
      onSuccess: async () => {
        handleOpenSheet(false);
        // A rename cascades to the SSO group mappings.
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: useRolePortalsQuery.getKey(),
          }),
          queryClient.invalidateQueries({
            queryKey: useSsoGroupRolePortalsQuery.getKey(),
          }),
        ]);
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
    }
  );

  return (
    <SheetWithPreventingDialog
      title={t('RoleListPage.EditRole')}
      setOpen={handleOpenSheet}
      open={openSheet}
      onExited={handleExited}>
      <RolePortalForm
        rolePortal={{ name: rolePortal, capabilities }}
        handleSubmit={(input) => updateRolePortal({ name: rolePortal, input })}
      />
    </SheetWithPreventingDialog>
  );
};

export default EditRolePortal;
