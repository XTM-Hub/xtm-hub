'use client';
import { NO_VALUE } from '@/components/product-release/ProductReleaseGithubReleases';
import type { ProductReleaseFormValues } from '@/components/product-release/product-release-form.schema';
import {
  ProductReleaseImageAcceptTypes,
  ProductReleaseImageMaxSize,
  type TrackImageUpload,
  uploadProductReleaseSectionImage,
} from '@/components/product-release/product-release-image-upload';
import { AppCombobox } from '@/components/ui/AppCombobox';
import { FieldInfoTip } from '@/components/ui/FieldInfoTip';
import { FormField } from '@/components/ui/form';
import { useTranslate } from '@/hooks/use-translate';
import { portalGraphqlClient } from '@/lib/graphql-client';
import { toComboboxOptionIds } from '@/utils/design-system/combobox';
import { getRichTextFieldLabels } from '@/utils/design-system/rich-text-field';
import { Input, Text } from '@filigran/design-system';
import { RichTextField } from '@filigran/design-system/rich-text-field';
import {
  ProductReleaseSectionFieldsFragment,
  useActiveUnfinishedEpicsQuery,
} from '@graphql/generated';
import { useId, useMemo } from 'react';
import { useFormContext } from 'react-hook-form';

const DescriptionHeight = 88;

interface ProductReleaseSectionFieldsProps {
  section: ProductReleaseSectionFieldsFragment;
  editable: boolean;
  trackImageUpload: TrackImageUpload;
}

const SelectableEpics = ({
  section,
}: Pick<ProductReleaseSectionFieldsProps, 'section'>) => {
  const t = useTranslate();
  const { control } = useFormContext<ProductReleaseFormValues>();
  const { data, isLoading } = useActiveUnfinishedEpicsQuery(
    portalGraphqlClient,
    {
      product: section.product,
    }
  );

  const epicOptions = useMemo(
    () =>
      toComboboxOptionIds(
        [...section.epics, ...(data?.activeUnfinishedEpics ?? [])],
        (epic) => epic.id,
        (epic) => epic.title
      ),
    [section.epics, data]
  );

  return (
    <FormField
      control={control}
      name={`sections.${section.id}.epicIds`}
      render={({ field }) => (
        <AppCombobox
          formField
          multiple
          label={t('ProductRelease.Section.CompletedEpics')}
          infoTooltip={
            <FieldInfoTip
              label={t('ProductRelease.Section.CompletedEpicsInfoLabel')}>
              {t('ProductRelease.Section.CompletedEpicsInfo')}
            </FieldInfoTip>
          }
          placeholder={t('ProductRelease.Section.CompletedEpicsPlaceholder')}
          options={epicOptions.ids}
          getOptionLabel={epicOptions.getOptionLabel}
          loading={isLoading}
          value={field.value}
          onValueChange={field.onChange}
          onBlur={field.onBlur}
        />
      )}
    />
  );
};

const ReadOnlyEpics = ({
  section,
}: Pick<ProductReleaseSectionFieldsProps, 'section'>) => {
  const t = useTranslate();
  const epicOptions = useMemo(
    () =>
      toComboboxOptionIds(
        section.epics,
        (epic) => epic.id,
        (epic) => epic.title
      ),
    [section.epics]
  );

  return (
    <AppCombobox
      formField
      multiple
      disabled
      required
      label={t('ProductRelease.Section.CompletedEpics')}
      placeholder={t('ProductRelease.Section.NoCompletedEpics')}
      options={epicOptions.ids}
      getOptionLabel={epicOptions.getOptionLabel}
      value={section.epics.map((epic) => epic.id)}
      onValueChange={() => undefined}
    />
  );
};

const ReadOnlyGithubReleases = ({
  section,
}: Pick<ProductReleaseSectionFieldsProps, 'section'>) => {
  const t = useTranslate();

  return (
    <Input
      disabled
      required
      label={t('ProductRelease.Section.LatestGithubRelease')}
      value={section.latestVersion ?? NO_VALUE}
    />
  );
};

export const ProductReleaseSectionFields = ({
  section,
  editable,
  trackImageUpload,
}: ProductReleaseSectionFieldsProps) => {
  const t = useTranslate();
  const { control } = useFormContext<ProductReleaseFormValues>();
  const labels = useMemo(
    () => ({
      ...getRichTextFieldLabels(t),
      imageRejectedFormat: t('ProductRelease.Form.ImageRejectedFormat'),
    }),
    [t]
  );
  const descriptionLabelId = useId();

  return (
    <div className="flex flex-col gap-4">
      <FormField
        control={control}
        name={`sections.${section.id}.description`}
        render={({ field }) => (
          <div className="flex flex-col gap-2">
            <Text
              as="span"
              id={descriptionLabelId}
              variant="content-compact-medium"
              className="text-input-label">
              {t('ProductRelease.Section.Description')}
              <span
                aria-hidden="true"
                className={editable ? 'text-input-required' : undefined}>
                {' '}
                *
              </span>
            </Text>
            <RichTextField
              aria-labelledby={descriptionLabelId}
              placeholder={t('ProductRelease.Section.DescriptionPlaceholder')}
              name={field.name}
              value={field.value}
              onValueChange={field.onChange}
              onBlur={field.onBlur}
              readOnly={!editable}
              height={DescriptionHeight}
              pageBreak={false}
              taskList={false}
              sourceHtml={false}
              labels={labels}
              onImageUpload={(file) =>
                trackImageUpload(() =>
                  uploadProductReleaseSectionImage(section.id, file)
                )
              }
              acceptImageTypes={ProductReleaseImageAcceptTypes}
              maxImageSize={ProductReleaseImageMaxSize}
            />
          </div>
        )}
      />
      {editable ? (
        <SelectableEpics section={section} />
      ) : (
        <ReadOnlyEpics section={section} />
      )}
      {section.shared_at ? (
        <ReadOnlyGithubReleases section={section} />
      ) : (
        <Text
          as="p"
          variant="content-compact"
          className="text-default-secondary">
          {t('ProductRelease.Section.LatestGithubReleaseOnShare')}
        </Text>
      )}
    </div>
  );
};
