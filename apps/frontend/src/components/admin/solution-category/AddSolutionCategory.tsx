import SolutionCategoryForm, {
  solutionCategoryFormSchema,
} from '@/components/admin/solution-category/SolutionCategoryForm';
import { SheetWithPreventingDialog } from '@/components/ui/SheetWithPreventingDialog';
import { showSnackbar } from '@/components/ui/snackbar/snackbar-store';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { portalGraphqlClient } from '@/lib/graphql-client';
import { prependToQueryCache } from '@/utils/query-cache';
import { Button } from '@filigran/design-system';
import {
  SolutionCategoriesListQuery,
  SolutionCategoryAddMutation,
  useSolutionCategoryAddMutation,
} from '@graphql/generated';
import { solutionCategoryListKeys } from '@graphql/solution-category/solution-category-list.keys';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { z } from 'zod';

const AddSolutionCategory = () => {
  const t = useTranslate();
  const [openSheet, setOpenSheet] = useState(false);
  const queryClient = useQueryClient();

  const { mutate: addSolutionCategory, isPending: addSolutionCategoryPending } =
    useSolutionCategoryAddMutation(portalGraphqlClient, {
      onSuccess: (data: SolutionCategoryAddMutation) => {
        setOpenSheet(false);
        const newSolutionCategory = data.addSolutionCategory;
        if (newSolutionCategory) {
          queryClient.setQueriesData<SolutionCategoriesListQuery>(
            { queryKey: solutionCategoryListKeys.all() },
            prependToQueryCache('solutionCategories', {
              node: newSolutionCategory,
            })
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

  const onSubmit = (input: z.infer<typeof solutionCategoryFormSchema>) => {
    addSolutionCategory({ input });
  };

  return (
    <SheetWithPreventingDialog
      busy={addSolutionCategoryPending}
      title={t('SolutionCategory.Actions.Add')}
      setOpen={setOpenSheet}
      open={openSheet}
      trigger={
        <Button {...analyticsId('admin_solution_category_create')}>
          {t('SolutionCategory.Actions.Add')}
        </Button>
      }>
      <SolutionCategoryForm
        onClose={() => setOpenSheet(false)}
        handleSubmit={onSubmit}
      />
    </SheetWithPreventingDialog>
  );
};

export default AddSolutionCategory;
