import { OrganizationForm } from '@/components/organization/OrganizationForm';
import { organizationFormSchema } from '@/components/organization/OrganizationForm.schema';
import { invalidateOrganizationQueries } from '@/components/organization/organization-query-invalidation';
import { SheetWithPreventingDialog } from '@/components/ui/SheetWithPreventingDialog';
import { showSnackbar } from '@/components/ui/snackbar/snackbar-store';
import { useSheetOpenState } from '@/hooks/use-sheet-open-state';
import { useTranslate } from '@/hooks/use-translate';
import { portalGraphqlClient } from '@/lib/graphql-client';
import {
  OrganizationItemFragment,
  useOrganizationEditMutation,
} from '@graphql/generated';
import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

interface EditOrganizationProps {
  organization: OrganizationItemFragment;
  onClose: () => void;
}

export const EditOrganization = ({
  organization,
  onClose,
}: EditOrganizationProps) => {
  const t = useTranslate();
  const queryClient = useQueryClient();
  const [openSheet, handleOpenSheet, handleExited] = useSheetOpenState(
    true,
    onClose
  );
  const { mutate: editOrganization, isPending } = useOrganizationEditMutation(
    portalGraphqlClient,
    {
      onSuccess: async (_data, { input }) => {
        handleOpenSheet(false);
        showSnackbar({
          severity: 'success',
          title: t('Utils.Success'),
          description: t('OrganizationActions.OrganizationUpdated', {
            name: input.name,
          }),
        });
        await invalidateOrganizationQueries(queryClient);
      },
      onError: (error: unknown) => {
        const errorMessage =
          error instanceof Error ? error.message : 'UNKNOWN_ERROR';
        showSnackbar({
          severity: 'error',
          title: t('Utils.Error'),
          description: t(`Error.Server.${errorMessage}`),
        });
      },
    }
  );

  const handleSubmit = (values: z.infer<typeof organizationFormSchema>) => {
    editOrganization({
      id: organization.id,
      input: {
        ...values,
      },
    });
  };
  return (
    <SheetWithPreventingDialog
      open={openSheet}
      setOpen={handleOpenSheet}
      onExited={handleExited}
      title={t('OrganizationForm.EditOrganization')}>
      <OrganizationForm
        organization={organization}
        handleSubmit={handleSubmit}
        isSubmitting={isPending}
      />
    </SheetWithPreventingDialog>
  );
};
