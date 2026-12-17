import { useFormField } from '@/components/ui/form';
import { MarkdownRenderer } from '@/components/ui/markdown-renderer/MarkdownRenderer';
import { useTranslate } from '@/hooks/use-translate';
import { getMarkdownFieldLabels } from '@/utils/design-system/markdown-field';
import { MarkdownField } from '@filigran/design-system';
import { ControllerRenderProps, FieldValues } from 'react-hook-form';

interface ServiceFormDescriptionFieldProps {
  field: ControllerRenderProps<FieldValues, string>;
  documentType: string;
  disabled?: boolean;
  required?: boolean;
}

export const ServiceFormDescriptionField = ({
  field,
  documentType,
  disabled,
  required,
}: ServiceFormDescriptionFieldProps) => {
  const t = useTranslate();
  const { error } = useFormField();
  const { name, ref, value, onChange, onBlur } = field;
  return (
    <MarkdownField
      name={name}
      ref={ref}
      label={t('Service.Form.DescriptionLabel')}
      required={required}
      disabled={disabled}
      placeholder={t('Service.Form.DescriptionPlaceholder', { documentType })}
      rows={6}
      value={value ?? ''}
      onValueChange={onChange}
      onBlur={onBlur}
      error={error?.message}
      labels={getMarkdownFieldLabels(t)}
      renderPreview={(source) => (
        <MarkdownRenderer
          source={source}
          linkAnalyticsId="resource_description_link_open"
        />
      )}
    />
  );
};
