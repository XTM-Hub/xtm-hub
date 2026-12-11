import UseCaseForm, {
  UseCaseFormModel,
} from '@/components/admin/use-case/UseCaseForm';
import { SheetWithPreventingDialog } from '@/components/ui/SheetWithPreventingDialog';
import { showSnackbar } from '@/components/ui/snackbar/snackbar-store';
import { useSheetOpenState } from '@/hooks/use-sheet-open-state';
import { useTranslate } from '@/hooks/use-translate';
import { portalGraphqlClient } from '@/lib/graphql-client';
import { removeFromQueryCache, updateInQueryCache } from '@/utils/query-cache';
import {
  FiligranProduct,
  UseCaseDeleteMutation,
  UseCaseEditMutation,
  UseCasesListQuery,
  useUseCaseDeleteMutation,
  useUseCaseEditMutation,
} from '@graphql/generated';
import { useCaseListKeys } from '@graphql/use-case/use-case-list.keys';
import { useQueryClient } from '@tanstack/react-query';

const EditUseCase = ({
  open,
  onClose,
  useCase,
}: {
  open: boolean;
  onClose: () => void;
  useCase: UseCaseFormModel;
}) => {
  const t = useTranslate();
  const queryClient = useQueryClient();
  const [openSheet, handleOpenSheet, handleExited] = useSheetOpenState(
    open,
    onClose
  );

  const { mutate: editUseCase } = useUseCaseEditMutation(portalGraphqlClient, {
    onSuccess: (data: UseCaseEditMutation) => {
      showSnackbar({
        severity: 'success',
        title: t('Utils.Success'),
      });
      queryClient.setQueriesData<UseCasesListQuery>(
        { queryKey: useCaseListKeys.all() },
        updateInQueryCache('useCases', data.editUseCase)
      );
      handleOpenSheet(false);
    },
    onError: (error) => {
      const errorMessage =
        error instanceof Error ? error.message : 'UnknownError';
      showSnackbar({
        severity: 'error',
        title: t('Utils.Error'),
        description: <>{t(`Error.Server.${errorMessage}`)}</>,
      });
    },
  });

  const { mutate: deleteUseCase } = useUseCaseDeleteMutation(
    portalGraphqlClient,
    {
      onSuccess: (data: UseCaseDeleteMutation) => {
        showSnackbar({
          severity: 'success',
          title: t('Utils.Success'),
        });
        queryClient.setQueriesData<UseCasesListQuery>(
          { queryKey: useCaseListKeys.all() },
          removeFromQueryCache('useCases', data.deleteUseCase.id)
        );
        handleOpenSheet(false);
      },
      onError: (error) => {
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

  const onDeleteUseCase = () => {
    deleteUseCase({
      id: useCase.id,
    });
  };

  const onUpdateUseCase = (input: {
    name: string;
    color: string;
    product: FiligranProduct[];
  }) => {
    editUseCase({
      id: useCase.id,
      input,
    });
  };

  return (
    <SheetWithPreventingDialog
      title={t('UseCaseActions.AddUseCase')}
      setOpen={handleOpenSheet}
      open={openSheet}
      onExited={handleExited}>
      <UseCaseForm
        key={useCase.id}
        useCase={useCase}
        onClose={() => handleOpenSheet(false)}
        handleDelete={onDeleteUseCase}
        handleSubmit={onUpdateUseCase}
      />
    </SheetWithPreventingDialog>
  );
};

export default EditUseCase;
