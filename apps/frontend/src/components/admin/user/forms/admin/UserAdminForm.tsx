import {
  AutocompleteOrganization,
  UserOrganizationFormProps,
} from '@/components/admin/user/AutocompleteOrganization';
import { CapabilityDescription } from '@/components/admin/user/CapabilityDescription';
import { userAdminFormSchema } from '@/components/admin/user/forms/user-form.schema';
import { SettingsContext } from '@/components/settings/EnvPortalContext';
import { CapabilityMultiSelect } from '@/components/ui/capability/MultiSelect';
import { Form, FormField } from '@/components/ui/form';
import { Label } from '@/components/ui/label';
import { useDialogContext } from '@/components/ui/SheetWithPreventingDialog';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { cn, isEmpty } from '@/lib/utils';
import {
  Button,
  DrawerBody,
  DrawerFooter,
  IconButton,
  Input,
} from '@filigran/design-system';
import { DeleteIcon } from '@filigran/icon';
import { zodResolver } from '@hookform/resolvers/zod';
import { useContext, useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { z } from 'zod';

interface UserAdminFormProps {
  handleSubmit: (values: z.infer<typeof userAdminFormSchema>) => void;
}
export const UserAdminForm = ({ handleSubmit }: UserAdminFormProps) => {
  const { handleCloseSheet, setIsDirty } = useDialogContext();
  const t = useTranslate();
  const { settings } = useContext(SettingsContext);
  const [userOrganization, setUserOrganization] = useState<
    UserOrganizationFormProps[]
  >([]);

  const addUserOrganization = (value: UserOrganizationFormProps) => {
    setUserOrganization([...userOrganization, value]);
  };

  const isDevelopmentEnvSetting =
    settings?.environment && settings.environment !== 'production';

  const form = useForm<z.infer<typeof userAdminFormSchema>>({
    resolver: zodResolver(userAdminFormSchema),
    defaultValues: {
      password: '',
      organization_capabilities: [],
    },
  });
  const { fields, append, remove } = useFieldArray({
    name: 'organization_capabilities',
    control: form.control,
  });
  const onChangeAutocompleteOrganizationValue = (
    value?: UserOrganizationFormProps
  ) => {
    if (value) {
      append({
        organization_id: value.id,
        capabilities: [],
      });
      addUserOrganization(value);
    }
  };
  // Some issue with addUser, the formState isDirty without any modification, so for now we check if dirtyFields get any key
  setIsDirty(!isEmpty(form.formState.dirtyFields));

  const onSubmit = (values: z.infer<typeof userAdminFormSchema>) => {
    handleSubmit({
      ...values,
    });
  };
  return (
    <Form {...form}>
      <DrawerBody asChild>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <FormField
            control={form.control}
            name="email"
            render={({ field, fieldState }) => (
              <Input
                label={t('UserForm.Email')}
                placeholder={t('UserForm.Email')}
                error={fieldState.error?.message}
                {...field}
              />
            )}
          />
          <FormField
            control={form.control}
            name="first_name"
            render={({ field, fieldState }) => (
              <Input
                label={t('UserForm.FirstName')}
                placeholder={t('UserForm.FirstName')}
                error={fieldState.error?.message}
                {...field}
              />
            )}
          />
          <FormField
            control={form.control}
            name="last_name"
            render={({ field, fieldState }) => (
              <Input
                label={t('UserForm.LastName')}
                placeholder={t('UserForm.LastName')}
                error={fieldState.error?.message}
                {...field}
              />
            )}
          />
          {isDevelopmentEnvSetting && (
            <FormField
              control={form.control}
              name="password"
              render={({ field, fieldState }) => (
                <Input
                  label={t('UserForm.Password')}
                  type="password"
                  placeholder={t('UserForm.Password')}
                  error={fieldState.error?.message}
                  {...field}
                />
              )}
            />
          )}

          <CapabilityDescription />

          <div className="flex items-center gap-3">
            <Label>{t('UserForm.Organizations')}</Label>
            <AutocompleteOrganization
              selectedOrganizationCapabilities={form.getValues(
                'organization_capabilities'
              )}
              onValueChange={onChangeAutocompleteOrganizationValue}
            />
          </div>

          <div
            className={cn(
              '!mt-3 px-4 py-2 space-y-2',
              fields.length > 0 && 'layer-1 border bg-elevation-default rounded'
            )}>
            {fields.map((field, index) => {
              return (
                <FormField
                  control={form.control}
                  key={`organization_capabilities.${index}.capabilities`}
                  name={`organization_capabilities.${index}.capabilities`}
                  render={({ field: formField, fieldState }) => {
                    const organizationName = userOrganization.find(
                      ({ id }) => id === field.organization_id
                    )?.name;
                    return (
                      <div className="grid gap-3 items-center grid-cols-[1fr_4fr_3rem]">
                        <Label>{organizationName}</Label>
                        <CapabilityMultiSelect
                          accessibleName={organizationName}
                          value={formField.value}
                          onChange={formField.onChange}
                          error={fieldState.error?.message}
                          // The box is layer 1, where a layer-1 panel paints the input colour.
                          contentClassName="layer-0"
                        />
                        <IconButton
                          type="button"
                          priority="tertiary"
                          {...analyticsId('admin_user_organization_remove')}
                          aria-label={t('MenuActions.Remove')}
                          icon={<DeleteIcon className="h-4 w-4" />}
                          onClick={() => remove(index)}
                        />
                      </div>
                    );
                  }}
                />
              );
            })}
          </div>

          <DrawerFooter>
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
              {...analyticsId('admin_user_submit')}>
              {t('Utils.Validate')}
            </Button>
          </DrawerFooter>
        </form>
      </DrawerBody>
    </Form>
  );
};
