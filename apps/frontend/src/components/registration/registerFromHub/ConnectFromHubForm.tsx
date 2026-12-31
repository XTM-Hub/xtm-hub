'use client';

import { AutoForm } from '@/components/ui/auto-form';
import type { AutoFormInputComponentProps } from '@/components/ui/auto-form/types';
import { FormItem, useFormField } from '@/components/ui/form';
import { SelectField } from '@/components/ui/SelectField';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { Button } from '@filigran/design-system';
import { z } from 'zod';

export enum CONNECTABLE_PRODUCTS {
  OpenCTI = 'OpenCTI',
  OpenAEV = 'OpenAEV',
  XtmOne = 'XTM One',
}

// First version of each product that handles /redirect/connect-xtm-hub.
const MINIMUM_VERSIONS: Record<CONNECTABLE_PRODUCTS, string> = {
  [CONNECTABLE_PRODUCTS.OpenCTI]: '7.260728.0',
  [CONNECTABLE_PRODUCTS.OpenAEV]: '3.260729.0',
  [CONNECTABLE_PRODUCTS.XtmOne]: '1.261228.0',
};

export const connectFromHubFormSchema = z.object({
  product: z.enum(CONNECTABLE_PRODUCTS),
  productUrl: z.url({ error: 'Product URL must be a valid URL' }),
});

interface ConnectFromHubFormProps {
  onSubmit: (values: z.infer<typeof connectFromHubFormSchema>) => void;
}

const ProductField = ({
  field,
  label,
  isRequired,
  fieldConfigItem,
}: AutoFormInputComponentProps) => {
  const t = useTranslate();
  const { error } = useFormField();
  const selectedProduct = field.value as CONNECTABLE_PRODUCTS | undefined;

  return (
    <FormItem>
      <SelectField
        formField
        name={field.name}
        value={field.value ?? ''}
        onValueChange={field.onChange}
        label={fieldConfigItem.label ?? label}
        required={isRequired}
        placeholder={fieldConfigItem.inputProps?.placeholder}
        options={Object.values(CONNECTABLE_PRODUCTS).map((product) => ({
          value: product,
          label: product,
        }))}
        error={error?.message}
        helperText={
          selectedProduct
            ? t('Register.ConnectFromHub.MinimumVersionRequired', {
                version: MINIMUM_VERSIONS[selectedProduct],
              })
            : undefined
        }
      />
    </FormItem>
  );
};

const ConnectFromHubForm = ({ onSubmit }: ConnectFromHubFormProps) => {
  const t = useTranslate();

  return (
    <AutoForm
      formSchema={connectFromHubFormSchema}
      onSubmit={onSubmit}
      fieldConfig={{
        product: {
          label: t('Register.Details.Product'),
          fieldType: ProductField,
          inputProps: {
            placeholder: CONNECTABLE_PRODUCTS.OpenCTI,
          },
        },
        productUrl: {
          label: t('Register.Details.ProductURL'),
          inputProps: {
            placeholder: t('Register.Details.ProductURL'),
          },
        },
      }}>
      <div className="flex justify-end">
        <Button
          {...analyticsId('platform_connection_confirm')}
          type="submit">
          {t('Utils.Continue')}
        </Button>
      </div>
    </AutoForm>
  );
};

export default ConnectFromHubForm;
