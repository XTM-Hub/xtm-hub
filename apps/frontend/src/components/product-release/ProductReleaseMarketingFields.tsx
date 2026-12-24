'use client';
import {
  ProductReleaseDescriptionMaxLength,
  type ProductReleaseFormValues,
} from '@/components/product-release/product-release-form.schema';
import {
  getProductReleaseImageRejectionMessage,
  ProductReleaseImageAcceptTypes,
  ProductReleaseImageMaxSize,
  type TrackImageUpload,
  uploadProductReleaseMarketingImage,
} from '@/components/product-release/product-release-image-upload';
import { FormField } from '@/components/ui/form';
import { MarkdownRenderer } from '@/components/ui/markdown-renderer';
import { useTranslate } from '@/hooks/use-translate';
import { getMarkdownFieldLabels } from '@/utils/design-system/markdown-field';
import { Input, MarkdownField, Text } from '@filigran/design-system';
import { useMemo } from 'react';
import { useFormContext } from 'react-hook-form';

interface ProductReleaseMarketingFieldsProps {
  productReleaseId: string;
  editable: boolean;
  trackImageUpload: TrackImageUpload;
}

export const ProductReleaseMarketingFields = ({
  productReleaseId,
  editable,
  trackImageUpload,
}: ProductReleaseMarketingFieldsProps) => {
  const t = useTranslate();
  const { control } = useFormContext<ProductReleaseFormValues>();
  const labels = useMemo(() => getMarkdownFieldLabels(t), [t]);

  return (
    <section className="flex flex-col gap-4">
      <Text
        as="h3"
        variant="title-sm"
        className="text-default-primary">
        {t('ProductRelease.Form.Marketing')}
      </Text>
      <FormField
        control={control}
        name="title"
        render={({ field, fieldState }) => (
          <Input
            label={t('ProductRelease.Form.Title')}
            placeholder={t('ProductRelease.Form.TitlePlaceholder')}
            disabled={!editable}
            error={
              fieldState.error
                ? t('Error.Server.PRODUCT_RELEASE_TITLE_TOO_LONG')
                : undefined
            }
            {...field}
          />
        )}
      />
      <FormField
        control={control}
        name="description"
        render={({ field, fieldState }) => (
          <MarkdownField
            ref={field.ref}
            name={field.name}
            label={t('ProductRelease.Description')}
            placeholder={t('ProductRelease.Form.DescriptionPlaceholder')}
            value={field.value}
            onValueChange={field.onChange}
            onBlur={field.onBlur}
            characterLimit={ProductReleaseDescriptionMaxLength}
            error={
              fieldState.error
                ? t('Error.Server.PRODUCT_RELEASE_DESCRIPTION_TOO_LONG')
                : undefined
            }
            labels={labels}
            renderPreview={(source) => (
              <MarkdownRenderer
                source={source}
                linkAnalyticsId="release_description_link_open"
              />
            )}
            disabled={!editable}
            onImageUpload={(file) =>
              trackImageUpload(() =>
                uploadProductReleaseMarketingImage(productReleaseId, file)
              )
            }
            acceptImageTypes={ProductReleaseImageAcceptTypes}
            maxImageSize={ProductReleaseImageMaxSize}
            imageRejectionMessage={(rejections) =>
              rejections
                .map(({ reason }) =>
                  getProductReleaseImageRejectionMessage(t, reason)
                )
                .join(' ')
            }
          />
        )}
      />
    </section>
  );
};
