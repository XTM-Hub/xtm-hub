import { zodResolver } from '@hookform/resolvers/zod';

import { Form, FormField } from '@/components/ui/form';
import { useDialogContext } from '@/components/ui/SheetWithPreventingDialog';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import {
  fromFileSelectValue,
  getFileSelectLabels,
  toFileSelectValue,
} from '@/utils/design-system/file-select';
import {
  Button,
  DrawerBody,
  DrawerFooter,
  FileSelect,
} from '@filigran/design-system';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

export const newPicturesSchema = z.object({
  illustration_document: z.custom<FileList>(),
  logo_document: z.custom<FileList>(),
});

interface ServiceFormProps {
  handleSubmit: (values: z.infer<typeof newPicturesSchema>) => void;
}

export const ServiceForm = ({ handleSubmit }: ServiceFormProps) => {
  const t = useTranslate();
  const { handleCloseSheet } = useDialogContext();
  const form = useForm<z.infer<typeof newPicturesSchema>>({
    resolver: zodResolver(newPicturesSchema),
    defaultValues: {
      illustration_document: undefined,
      logo_document: undefined,
    },
  });

  const onSubmit = (values: z.infer<typeof newPicturesSchema>) => {
    handleSubmit({
      ...values,
    });
    form.reset();
  };

  return (
    <div className="absolute inset-0 p-6 pt-[5rem]">
      <Form {...form}>
        <DrawerBody asChild>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <FormField
              control={form.control}
              name="illustration_document"
              render={({ field, fieldState }) => (
                <FileSelect
                  {...getFileSelectLabels(t)}
                  label={t('ServiceForm.Illustration')}
                  triggerLabel={t('Service.FileForm.SelectDocument')}
                  placeholder={t('Service.FileForm.NoDocument')}
                  accept="image/jpeg, image/gif, image/png, image/svg+xml"
                  name={field.name}
                  ref={field.ref}
                  value={toFileSelectValue(field.value)}
                  onValueChange={(next) =>
                    field.onChange(fromFileSelectValue(next))
                  }
                  error={fieldState.error?.message}
                />
              )}
            />
            <FormField
              control={form.control}
              name="logo_document"
              render={({ field, fieldState }) => (
                <FileSelect
                  {...getFileSelectLabels(t)}
                  label={t('ServiceForm.Logo')}
                  triggerLabel={t('Service.FileForm.SelectDocument')}
                  placeholder={t('Service.FileForm.NoDocument')}
                  accept="image/jpeg, image/gif, image/png, image/svg+xml"
                  name={field.name}
                  ref={field.ref}
                  value={toFileSelectValue(field.value)}
                  onValueChange={(next) =>
                    field.onChange(fromFileSelectValue(next))
                  }
                  error={fieldState.error?.message}
                />
              )}
            />

            <DrawerFooter>
              <Button
                {...analyticsId('admin_form_cancel')}
                priority="secondary"
                type="button"
                onClick={(e) => handleCloseSheet(e)}>
                {t('Utils.Cancel')}
              </Button>
              <Button
                {...analyticsId('admin_service_pictures_submit')}
                type="submit">
                {t('Utils.Validate')}
              </Button>
            </DrawerFooter>
          </form>
        </DrawerBody>
      </Form>
    </div>
  );
};
