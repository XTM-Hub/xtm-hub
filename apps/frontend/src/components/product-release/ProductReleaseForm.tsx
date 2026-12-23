'use client';
import {
  productReleaseFormSchema,
  type ProductReleaseFormValues,
} from '@/components/product-release/product-release-form.schema';
import { type TrackImageUpload } from '@/components/product-release/product-release-image-upload';
import { showProductReleaseError } from '@/components/product-release/product-release-snackbar';
import {
  isProductReleaseMarketingEditable,
  isProductReleaseSectionEditable,
  sanitizeSectionDescription,
} from '@/components/product-release/product-release.utils';
import { ProductReleaseMarketingFields } from '@/components/product-release/ProductReleaseMarketingFields';
import { ProductReleaseSectionFields } from '@/components/product-release/ProductReleaseSectionFields';
import { ProductReleaseSectionShare } from '@/components/product-release/ProductReleaseSectionShare';
import { SettingsContext } from '@/components/settings/EnvPortalContext';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DisabledActionTooltip } from '@/components/ui/DisabledActionTooltip';
import { Form } from '@/components/ui/form';
import { showSnackbar } from '@/components/ui/snackbar/snackbar-store';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { portalGraphqlClient } from '@/lib/graphql-client';
import { cn } from '@/lib/utils';
import { FiligranProductMapping } from '@/utils/filigran-product';
import {
  Button,
  Chip,
  DrawerBody,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  Separator,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Text,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@filigran/design-system';
import {
  FiligranProduct,
  ProductReleaseFieldsFragment,
  ProductReleaseSectionFieldsFragment,
  usePublishProductReleaseMutation,
  useUpdateProductReleaseMarketingMutation,
  useUpdateProductReleaseSectionMutation,
} from '@graphql/generated';
import { productReleaseKeys } from '@graphql/product-release/product-release.keys';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useContext, useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

interface ProductReleaseFormProps {
  release: ProductReleaseFieldsFragment;
  editableProducts: ReadonlySet<FiligranProduct>;
  managesMarketing: boolean;
  onDirtyChange: (isDirty: boolean) => void;
  onPublished: () => void;
}

const toSectionValues = (
  section: ProductReleaseSectionFieldsFragment,
  ownOrigin?: string
) => ({
  description: sanitizeSectionDescription(section.description, ownOrigin),
  epicIds: section.epics.map((epic) => epic.id),
});

export const ProductReleaseForm = ({
  release,
  editableProducts,
  managesMarketing,
  onDirtyChange,
  onPublished,
}: ProductReleaseFormProps) => {
  const t = useTranslate();
  const queryClient = useQueryClient();
  const { settings } = useContext(SettingsContext);
  const ownOrigin = settings?.base_url_front;

  const { sections } = release;
  const [activeSectionId, setActiveSectionId] = useState(sections[0]?.id);
  const activeSection = sections.find(({ id }) => id === activeSectionId);

  const form = useForm<ProductReleaseFormValues>({
    resolver: zodResolver(productReleaseFormSchema),
    defaultValues: {
      title: release.title ?? '',
      description: release.description ?? '',
      sections: Object.fromEntries(
        sections.map((section) => [
          section.id,
          toSectionValues(section, ownOrigin),
        ])
      ),
    },
  });
  const { isDirty } = form.formState;

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  const [isSaving, setIsSaving] = useState(false);
  const { mutateAsync: updateSection } =
    useUpdateProductReleaseSectionMutation(portalGraphqlClient);

  const isMarketingEditable = isProductReleaseMarketingEditable(
    sections,
    managesMarketing
  );
  const [title, description] = useWatch({
    control: form.control,
    name: ['title', 'description'],
  });
  const [isPublishConfirmOpen, setIsPublishConfirmOpen] = useState(false);

  const resetMarketingFields = (
    savedRelease: Pick<ProductReleaseFieldsFragment, 'title' | 'description'>
  ) => {
    form.resetField('title', { defaultValue: savedRelease.title ?? '' });
    form.resetField('description', {
      defaultValue: savedRelease.description ?? '',
    });
  };

  const { mutate: updateMarketing, isPending: isSavingMarketing } =
    useUpdateProductReleaseMarketingMutation(portalGraphqlClient, {
      onSuccess: async ({ updateProductReleaseMarketing }) => {
        resetMarketingFields(updateProductReleaseMarketing);
        showSnackbar({ severity: 'success', title: t('Utils.Success') });
        await queryClient.invalidateQueries({
          queryKey: productReleaseKeys.draft(),
        });
      },
      onError: (error) => showProductReleaseError(t, error),
    });

  const { mutate: publishRelease, isPending: isPublishing } =
    usePublishProductReleaseMutation(portalGraphqlClient, {
      onSuccess: async ({ publishProductRelease }) => {
        resetMarketingFields(publishProductRelease);
        showSnackbar({
          severity: 'success',
          title: t('ProductRelease.Publish.Published'),
        });
        onPublished();
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: productReleaseKeys.draft(),
          }),
          queryClient.invalidateQueries({
            queryKey: productReleaseKeys.all(),
          }),
        ]);
      },
      onError: (error) => showProductReleaseError(t, error),
    });

  const isBusy = isSaving || isSavingMarketing || isPublishing;

  const [pendingImageUploads, setPendingImageUploads] = useState(0);
  const isUploadingImage = pendingImageUploads > 0;
  const trackImageUpload: TrackImageUpload = async (startUpload) => {
    setPendingImageUploads((count) => count + 1);
    try {
      if (isBusy) {
        throw new Error('PRODUCT_RELEASE_SAVE_IN_PROGRESS');
      }
      return await startUpload();
    } catch (error) {
      showProductReleaseError(t, error);
      throw error;
    } finally {
      setPendingImageUploads((count) => count - 1);
    }
  };

  const { dirtyFields } = form.formState;
  const watchedSections = useWatch({ control: form.control, name: 'sections' });
  const changedSections = sections.filter(
    (section) =>
      isProductReleaseSectionEditable(section, editableProducts) &&
      dirtyFields.sections?.[section.id]
  );
  const isActiveSectionEditable =
    !!activeSection &&
    isProductReleaseSectionEditable(activeSection, editableProducts);
  const sectionsToSave =
    changedSections.length > 0
      ? changedSections
      : activeSection && isActiveSectionEditable
        ? [activeSection]
        : [];

  const readOnlyReason = (section: ProductReleaseSectionFieldsFragment) =>
    section.shared_at
      ? t('ProductRelease.Form.SectionShared')
      : t('ProductRelease.Form.MissingProductCapability', {
          product: t(`PlatformIdentifier.${section.product}`),
        });

  const saveSection = async (
    section: ProductReleaseSectionFieldsFragment,
    values: ProductReleaseFormValues
  ) => {
    const sectionValues = values.sections[section.id];
    const { updateProductReleaseSection: savedSection } = await updateSection({
      id: section.id,
      description: sectionValues?.description ?? '',
      epicIds: sectionValues?.epicIds ?? [],
    });
    const savedValues = toSectionValues(savedSection, ownOrigin);
    form.resetField(`sections.${savedSection.id}.description`, {
      defaultValue: savedValues.description,
    });
    form.resetField(`sections.${savedSection.id}.epicIds`, {
      defaultValue: savedValues.epicIds,
    });
  };

  const handlePublish = (values: ProductReleaseFormValues) =>
    publishRelease({
      id: release.id,
      title: values.title,
      description: values.description,
    });
  const saveBeforeShare = async (
    section: ProductReleaseSectionFieldsFragment
  ) => {
    if (!dirtyFields.sections?.[section.id]) {
      return true;
    }
    setIsSaving(true);
    try {
      await saveSection(section, form.getValues());
      await queryClient.invalidateQueries({
        queryKey: productReleaseKeys.draft(),
      });
      return true;
    } catch (error) {
      showProductReleaseError(
        t,
        error,
        t('ProductRelease.Form.SectionNotSaved', {
          product: t(`PlatformIdentifier.${section.product}`),
        })
      );
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = async (values: ProductReleaseFormValues) => {
    if (isMarketingEditable) {
      updateMarketing({
        id: release.id,
        title: values.title,
        description: values.description,
      });
      return;
    }
    setIsSaving(true);
    const outcomes = await Promise.all(
      sectionsToSave.map((section) =>
        saveSection(section, values).then(
          () => ({ section, saved: true, error: undefined }),
          (error: unknown) => ({ section, saved: false, error })
        )
      )
    );
    setIsSaving(false);
    const productName = (section: ProductReleaseSectionFieldsFragment) =>
      t(`PlatformIdentifier.${section.product}`);
    const savedSections = outcomes
      .filter(({ saved }) => saved)
      .map(({ section }) => section);
    outcomes
      .filter(({ saved }) => !saved)
      .forEach(({ section, error }) =>
        showProductReleaseError(
          t,
          error,
          t('ProductRelease.Form.SectionNotSaved', {
            product: productName(section),
          })
        )
      );
    if (savedSections.length === outcomes.length) {
      showSnackbar({ severity: 'success', title: t('Utils.Success') });
    } else if (savedSections.length > 0) {
      showSnackbar({
        severity: 'success',
        title: t('ProductRelease.Form.SectionsSaved', {
          products: savedSections.map(productName).join(', '),
        }),
      });
    }
    await queryClient.invalidateQueries({
      queryKey: productReleaseKeys.draft(),
    });
  };

  const canSaveDraft = isMarketingEditable || sectionsToSave.length > 0;

  const getSaveDisabledReason = () => {
    if (activeSection && !canSaveDraft) {
      return readOnlyReason(activeSection);
    }
    if (isUploadingImage) {
      return t('ProductRelease.Form.ImageUploading');
    }
    return undefined;
  };
  const saveDisabledReason = getSaveDisabledReason();

  const saveButton = (
    <Button
      {...analyticsId('release_draft_submit')}
      priority="secondary"
      type="submit"
      disabled={!canSaveDraft || isBusy || isUploadingImage}>
      {t('ProductRelease.Form.SaveDraft')}
    </Button>
  );

  const getPublishDisabledReason = () => {
    if (!managesMarketing) {
      return t('ProductRelease.Publish.MissingCapability');
    }
    if (!isMarketingEditable) {
      return t('ProductRelease.Publish.SectionsNotShared');
    }
    if (!title.trim() || !description.trim()) {
      return t('ProductRelease.Publish.MarketingIncomplete');
    }
    if (isUploadingImage) {
      return t('ProductRelease.Form.ImageUploading');
    }
    return undefined;
  };
  const publishDisabledReason = getPublishDisabledReason();

  const publishButton = (
    <Button
      {...analyticsId('release_publication_open')}
      priority="primary"
      type="button"
      disabled={!!publishDisabledReason || isBusy}
      onClick={() => setIsPublishConfirmOpen(true)}>
      {t('ProductRelease.Publish.Action')}
    </Button>
  );

  return (
    <DrawerContent
      size="md"
      busy={isBusy || isUploadingImage}>
      <DrawerHeader
        title={t('ProductRelease.Form.SheetTitle')}
        closeLabel={t('Utils.Close')}
        actions={
          <Chip
            label={t('ProductRelease.Form.DraftStatus')}
            severity="info"
          />
        }
      />
      <Form {...form}>
        <DrawerBody asChild>
          <form onSubmit={form.handleSubmit(handleSubmit)}>
            <ProductReleaseMarketingFields
              productReleaseId={release.id}
              editable={isMarketingEditable}
              trackImageUpload={trackImageUpload}
            />
            <Separator />
            {activeSection && (
              <section className="flex flex-col gap-4">
                <Text
                  as="h3"
                  variant="title-sm"
                  className="text-default-primary">
                  {t('ProductRelease.Form.Product')}
                </Text>
                <Tabs
                  value={activeSection.id}
                  onValueChange={setActiveSectionId}>
                  <TabsList>
                    {sections.map((section) => {
                      const isLockedByUpload =
                        isUploadingImage && section.id !== activeSection.id;
                      const tab = (
                        <TabsTrigger
                          key={section.id}
                          value={section.id}
                          disabled={isLockedByUpload}
                          icon={FiligranProductMapping[section.product].logo}
                          className={cn(
                            'data-[state=active]:text-(--product-color)',
                            FiligranProductMapping[section.product]
                              .colorClassName
                          )}
                          {...analyticsId('release_section_select')}>
                          {t(`PlatformIdentifier.${section.product}`)}
                        </TabsTrigger>
                      );
                      return isLockedByUpload ? (
                        <DisabledActionTooltip
                          key={section.id}
                          reason={t('ProductRelease.Form.ImageUploading')}>
                          {tab}
                        </DisabledActionTooltip>
                      ) : (
                        tab
                      );
                    })}
                  </TabsList>
                  {sections.map((section) => (
                    <TabsContent
                      key={section.id}
                      value={section.id}
                      className="flex flex-col gap-4 pt-4">
                      <ProductReleaseSectionFields
                        section={section}
                        editable={isProductReleaseSectionEditable(
                          section,
                          editableProducts
                        )}
                        trackImageUpload={trackImageUpload}
                      />
                      <div className="flex justify-end">
                        <ProductReleaseSectionShare
                          section={section}
                          editable={isProductReleaseSectionEditable(
                            section,
                            editableProducts
                          )}
                          description={
                            watchedSections?.[section.id]?.description ?? ''
                          }
                          epicCount={
                            watchedSections?.[section.id]?.epicIds?.length ?? 0
                          }
                          isUploadingImage={isUploadingImage}
                          beforeShare={() => saveBeforeShare(section)}
                        />
                      </div>
                    </TabsContent>
                  ))}
                </Tabs>
              </section>
            )}
            <Separator className="mt-auto" />
            <DrawerFooter className="mt-0">
              {saveDisabledReason ? (
                <DisabledActionTooltip reason={saveDisabledReason}>
                  {saveButton}
                </DisabledActionTooltip>
              ) : (
                saveButton
              )}
              {publishDisabledReason ? (
                <DisabledActionTooltip reason={publishDisabledReason}>
                  {publishButton}
                </DisabledActionTooltip>
              ) : (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>{publishButton}</TooltipTrigger>
                    <TooltipContent>
                      {t('ProductRelease.Publish.Destinations')}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
            </DrawerFooter>
          </form>
        </DrawerBody>
      </Form>
      <ConfirmDialog
        confirmAnalyticsId="release_publication_confirm"
        title={t('ProductRelease.Publish.ConfirmTitle')}
        description={t('ProductRelease.Publish.ConfirmDescription')}
        confirmLabel={t('Utils.Confirm')}
        open={isPublishConfirmOpen}
        onOpenChange={setIsPublishConfirmOpen}
        onConfirm={() => void form.handleSubmit(handlePublish)()}
      />
    </DrawerContent>
  );
};
