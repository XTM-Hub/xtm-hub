import { VOTING_PRODUCTS } from '@/components/feature-voting/feature-voting.const';
import { ServiceFormUseCasesField } from '@/components/service/form/UseCasesField';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DrawerForm } from '@/components/ui/DrawerForm';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { MarkdownRenderer } from '@/components/ui/markdown-renderer/MarkdownRenderer';
import { SelectField } from '@/components/ui/SelectField';
import { useDialogContext } from '@/components/ui/SheetWithPreventingDialog';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import {
  fromFileSelectValue,
  getFileSelectLabels,
  toFileSelectValue,
} from '@/utils/design-system/file-select';
import { getMarkdownFieldLabels } from '@/utils/design-system/markdown-field';
import {
  Button,
  DrawerFooter,
  FileSelect,
  IconButton,
  Input,
  MarkdownField,
  Switch,
} from '@filigran/design-system';
import { DeleteIcon } from '@filigran/icon';
import { FiligranProduct } from '@graphql/generated';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

export interface VotableFeatureFormModel {
  id: string;
  title: string;
  short_description: string;
  description: string;
  product: FiligranProduct;
  use_cases: { id: string; name: string }[];
  illustration_document_id?: string | null;
  position: number;
  active: boolean;
}

const buildVotableFeatureFormSchema = (t: (key: string) => string) =>
  z.object({
    title: z.string().min(2, { error: t('VotingRound.Feature.Error.Title') }),
    short_description: z
      .string()
      .min(2, { error: t('VotingRound.Feature.Error.ShortDescription') })
      .max(215, { error: t('VotingRound.Feature.Error.ShortDescriptionMax') }),
    description: z
      .string()
      .min(2, { error: t('VotingRound.Feature.Error.Description') }),
    product: z.enum(VOTING_PRODUCTS),
    use_case_ids: z.array(z.string()),
    illustration_document: z.custom<FileList>().optional(),
    remove_illustration: z.boolean(),
    position: z.string().regex(/^\d+$/, {
      error: t('VotingRound.Feature.Error.Position'),
    }),
    active: z.boolean(),
  });

export const votableFeatureFormSchema = buildVotableFeatureFormSchema(
  (key) => key
);

export type VotableFeatureFormValues = z.infer<typeof votableFeatureFormSchema>;

const VotableFeatureForm = ({
  feature,
  serviceInstanceId,
  handleDelete,
  handleSubmit,
}: {
  feature?: VotableFeatureFormModel;
  serviceInstanceId: string;
  handleDelete?: () => void;
  handleSubmit: (values: VotableFeatureFormValues) => void;
}) => {
  const t = useTranslate();
  const { handleCloseSheet } = useDialogContext();
  const formSchema = useMemo(() => buildVotableFeatureFormSchema(t), [t]);
  const form = useForm<VotableFeatureFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: feature?.title ?? '',
      short_description: feature?.short_description ?? '',
      description: feature?.description ?? '',
      product: feature?.product ?? FiligranProduct.Opencti,
      use_case_ids: feature?.use_cases.map(({ id }) => id) ?? [],
      illustration_document: undefined,
      remove_illustration: false,
      position: String(feature?.position ?? 0),
      active: feature?.active ?? true,
    },
  });

  const selectedProduct = useWatch({
    control: form.control,
    name: 'product',
  });
  const removeIllustration = useWatch({
    control: form.control,
    name: 'remove_illustration',
  });
  const showCurrentIllustration =
    !!feature?.illustration_document_id && !removeIllustration;

  return (
    <Form {...form}>
      <DrawerForm onSubmit={form.handleSubmit(handleSubmit)}>
        <FormField
          control={form.control}
          name="title"
          render={({ field, fieldState }) => (
            <Input
              label={t('VotingRound.Feature.Title')}
              placeholder={t('VotingRound.Feature.Title')}
              error={fieldState.error?.message}
              {...field}
            />
          )}
        />
        <FormField
          control={form.control}
          name="product"
          render={({ field, fieldState }) => (
            <SelectField
              formField
              label={t('VotingRound.Feature.Product')}
              options={VOTING_PRODUCTS.map((product) => ({
                value: product,
                label: product.toUpperCase(),
              }))}
              value={field.value}
              onValueChange={(value) => {
                field.onChange(value);
                // Use cases are scoped per product, so the previous
                // selection no longer applies.
                form.setValue('use_case_ids', [], { shouldDirty: true });
              }}
              error={fieldState.error?.message}
            />
          )}
        />
        <FormField
          control={form.control}
          name="short_description"
          render={({ field, fieldState }) => (
            <Input
              label={t('VotingRound.Feature.ShortDescription')}
              placeholder={t('VotingRound.Feature.ShortDescription')}
              error={fieldState.error?.message}
              {...field}
            />
          )}
        />
        <FormField
          control={form.control}
          name="description"
          render={({ field, fieldState }) => (
            <MarkdownField
              name={field.name}
              ref={field.ref}
              label={t('VotingRound.Feature.Description')}
              placeholder={t('VotingRound.Feature.DescriptionPlaceholder')}
              rows={6}
              value={field.value}
              onValueChange={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
              labels={getMarkdownFieldLabels(t)}
              renderPreview={(source) => (
                <MarkdownRenderer
                  source={source}
                  linkAnalyticsId="roadmap_description_link_open"
                />
              )}
            />
          )}
        />
        <FormField
          control={form.control}
          name="use_case_ids"
          render={({ field }) => (
            <ServiceFormUseCasesField
              field={field}
              product={selectedProduct}
            />
          )}
        />
        <FormField
          control={form.control}
          name="illustration_document"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('VotingRound.Feature.Illustration')}</FormLabel>
              {showCurrentIllustration && (
                <div
                  style={{
                    backgroundImage: `url(/document/images/${serviceInstanceId}/${feature!.illustration_document_id})`,
                    backgroundSize: 'cover',
                  }}
                  className="relative min-h-[10rem] rounded border">
                  <div className="flex h-12 flex-row items-center justify-end layer-1 bg-elevation-default opacity-90">
                    <IconButton
                      variant="destructive"
                      priority="secondary"
                      type="button"
                      {...analyticsId(
                        'admin_votable_feature_illustration_remove'
                      )}
                      aria-label={t('VotingRound.Feature.RemoveIllustration')}
                      className="m-2"
                      icon={<DeleteIcon className="size-4" />}
                      onClick={() =>
                        form.setValue('remove_illustration', true, {
                          shouldDirty: true,
                        })
                      }
                    />
                  </div>
                </div>
              )}
              <FormControl>
                <FileSelect
                  {...getFileSelectLabels(t)}
                  aria-label={t('VotingRound.Feature.Illustration')}
                  triggerLabel={t('Service.FileForm.SelectDocument')}
                  placeholder={t('Service.FileForm.NoDocument')}
                  accept="image/jpeg, image/gif, image/png, image/svg+xml"
                  name={field.name}
                  ref={field.ref}
                  value={toFileSelectValue(field.value)}
                  onValueChange={(next) =>
                    field.onChange(fromFileSelectValue(next))
                  }
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="position"
          render={({ field, fieldState }) => (
            <Input
              label={t('VotingRound.Feature.Position')}
              type="number"
              min={0}
              error={fieldState.error?.message}
              {...field}
            />
          )}
        />
        <FormField
          control={form.control}
          name="active"
          render={({ field }) => (
            // eslint-disable-next-line no-restricted-syntax -- form field sent by its tagged submit button
            <Switch
              label={t('VotingRound.Feature.Active')}
              checked={field.value}
              onCheckedChange={field.onChange}
            />
          )}
        />
        <DrawerFooter>
          {feature && (
            <ConfirmDialog
              confirmAnalyticsId="admin_votable_feature_deletion_confirm"
              title={t('MenuActions.Delete')}
              confirmLabel={t('MenuActions.Delete')}
              destructive
              trigger={
                <Button
                  className="mr-auto"
                  variant="destructive"
                  priority="secondary"
                  {...analyticsId('admin_votable_feature_delete')}>
                  {t('MenuActions.Delete')}
                </Button>
              }
              onConfirm={() => handleDelete!()}>
              {t('VotingRound.Dialog.DeleteFeature', {
                title: feature.title,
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
            {...analyticsId('admin_votable_feature_submit')}>
            {t('Utils.Validate')}
          </Button>
        </DrawerFooter>
      </DrawerForm>
    </Form>
  );
};

export default VotableFeatureForm;
