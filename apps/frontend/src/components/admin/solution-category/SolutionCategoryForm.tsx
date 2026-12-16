import { AppCombobox } from '@/components/ui/AppCombobox';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DrawerForm } from '@/components/ui/DrawerForm';
import { Form, FormField } from '@/components/ui/form';
import { useDialogContext } from '@/components/ui/SheetWithPreventingDialog';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { toComboboxOptionIds } from '@/utils/design-system/combobox';
import { Button, DrawerFooter, Input } from '@filigran/design-system';
import { FiligranProduct } from '@graphql/generated';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

const productValues = Object.values(FiligranProduct) as [
  FiligranProduct,
  ...FiligranProduct[],
];

const productOptionIds = toComboboxOptionIds(
  productValues,
  (product) => product,
  (product) => product.toUpperCase()
);

export interface SolutionCategoryFormModel {
  id: string;
  name: string;
  product: FiligranProduct[];
}

export const solutionCategoryFormSchema = z.object({
  name: z.string().min(2, {
    error: 'SolutionCategory.Form.Error.Name',
  }),
  product: z.array(z.enum(productValues)),
});

const SolutionCategoryForm = ({
  solutionCategory,
  handleDelete,
  handleSubmit,
}: {
  solutionCategory?: SolutionCategoryFormModel;
  handleDelete?: () => void;
  handleSubmit: (values: z.infer<typeof solutionCategoryFormSchema>) => void;
}) => {
  const t = useTranslate();
  const { handleCloseSheet } = useDialogContext();
  const form = useForm<z.infer<typeof solutionCategoryFormSchema>>({
    resolver: zodResolver(solutionCategoryFormSchema),
    defaultValues: {
      name: solutionCategory?.name ?? '',
      product: solutionCategory?.product ?? [],
    },
  });

  return (
    <Form {...form}>
      <DrawerForm onSubmit={form.handleSubmit(handleSubmit)}>
        <FormField
          control={form.control}
          name="name"
          render={({ field, fieldState }) => (
            <Input
              label={t('SolutionCategory.Form.Name')}
              placeholder={t('SolutionCategory.Form.Name')}
              error={fieldState.error?.message}
              {...field}
            />
          )}
        />
        <FormField
          control={form.control}
          name="product"
          render={({ field, fieldState }) => (
            <AppCombobox
              formField
              multiple
              label={t('SolutionCategory.Form.Product')}
              placeholder={t('SolutionCategory.Form.Product')}
              error={fieldState.error?.message}
              options={productOptionIds.ids}
              value={field.value ?? []}
              onValueChange={field.onChange}
              getOptionLabel={productOptionIds.getOptionLabel}
            />
          )}
        />
        <DrawerFooter>
          {solutionCategory && (
            <ConfirmDialog
              confirmAnalyticsId="admin_solution_category_deletion_confirm"
              title={t('MenuActions.Delete')}
              confirmLabel={t('MenuActions.Delete')}
              destructive
              trigger={
                <Button
                  className="mr-auto"
                  variant="destructive"
                  priority="secondary"
                  {...analyticsId('admin_solution_category_delete')}>
                  {t('MenuActions.Delete')}
                </Button>
              }
              onConfirm={() => handleDelete!()}>
              {t('SolutionCategory.Dialog.Text', {
                name: solutionCategory.name,
              })}
            </ConfirmDialog>
          )}
          <Button
            priority="secondary"
            type="button"
            {...analyticsId('admin_form_cancel')}
            onClick={(e) => handleCloseSheet(e)}>
            {t('Utils.Cancel')}
          </Button>
          <Button
            disabled={!form.formState.isDirty}
            type="submit"
            {...analyticsId('admin_solution_category_submit')}>
            {t('Utils.Validate')}
          </Button>
        </DrawerFooter>
      </DrawerForm>
    </Form>
  );
};

export default SolutionCategoryForm;
