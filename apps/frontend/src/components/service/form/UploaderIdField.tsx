import { PortalContext } from '@/components/me/AppPortalContext';
import { useFormField } from '@/components/ui/form';
import SelectUsersFormField from '@/components/ui/SelectUsers';
import { useTranslate } from '@/hooks/use-translate';
import { formatPersonNames } from '@/utils/format/name';
import { DocumentItemFragment } from '@graphql/generated';
import { useContext } from 'react';
import { ControllerRenderProps, FieldValues } from 'react-hook-form';

interface ServiceFormUploaderIdFieldProps {
  field: ControllerRenderProps<FieldValues, string>;
  document?: DocumentItemFragment;
  disabled?: boolean;
}

export const ServiceFormUploaderIdField = ({
  field,
  document,
  disabled,
}: ServiceFormUploaderIdFieldProps) => {
  const t = useTranslate();
  const { me } = useContext(PortalContext);
  const { error } = useFormField();
  const uploader = document?.uploader;
  const uploaderLabel =
    uploader?.email ||
    formatPersonNames(uploader) ||
    t('UserDisplay.UnnamedUser');

  return (
    <SelectUsersFormField
      label={t('Service.Form.Author')}
      defaultUser={{
        value: uploader?.id ?? me!.id,
        label: uploader ? uploaderLabel : me!.email,
      }}
      value={field.value}
      onValueChange={field.onChange}
      disabled={disabled}
      error={error?.message}
    />
  );
};
