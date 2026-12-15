import UseCaseForm from '@/components/admin/use-case/UseCaseForm';
import { SheetWithPreventingDialog } from '@/components/ui/SheetWithPreventingDialog';
import { showSnackbar } from '@/components/ui/snackbar/snackbar-store';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { portalGraphqlClient } from '@/lib/graphql-client';
import { prependToQueryCache } from '@/utils/query-cache';
import { Button } from '@filigran/design-system';
import {
  UseCaseAddMutation,
  UseCasesListQuery,
  useUseCaseAddMutation,
} from '@graphql/generated';
import { useCaseListKeys } from '@graphql/use-case/use-case-list.keys';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

const AddUseCase = () => {
  const t = useTranslate();
  const [openSheet, setOpenSheet] = useState(false);
  const queryClient = useQueryClient();
  const { mutate: createUseCase, isPending: createUseCasePending } =
    useUseCaseAddMutation(portalGraphqlClient, {
      onSuccess: (data: UseCaseAddMutation) => {
        setOpenSheet(false);
        const newUseCase = data.addUseCase;
        if (newUseCase) {
          queryClient.setQueriesData<UseCasesListQuery>(
            { queryKey: useCaseListKeys.all() },
            prependToQueryCache('useCases', { node: newUseCase })
          );
        }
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
      busy={createUseCasePending}
      title={t('UseCaseActions.AddUseCase')}
      setOpen={setOpenSheet}
      open={openSheet}
      trigger={
        <Button {...analyticsId('admin_use_case_create')}>
          {t('UseCaseActions.AddUseCase')}
        </Button>
      }>
      <UseCaseForm
        onClose={() => setOpenSheet(false)}
        handleSubmit={(input) => createUseCase({ input })}
      />
    </SheetWithPreventingDialog>
  );
};

export default AddUseCase;
