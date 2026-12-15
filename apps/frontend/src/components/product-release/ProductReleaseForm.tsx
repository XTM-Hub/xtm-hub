'use client';
import { FiligranProductMapping } from '@/components/epic/epic-item/FiligranProductMapping';
import {
  productReleaseFormSchema,
  type ProductReleaseFormValues,
} from '@/components/product-release/product-release-form.schema';
import { showProductReleaseError } from '@/components/product-release/product-release-snackbar';
import {
  isProductReleaseSectionEditable,
  sanitizeSectionDescription,
} from '@/components/product-release/product-release.utils';
import { ProductReleaseSectionFields } from '@/components/product-release/ProductReleaseSectionFields';
import { SettingsContext } from '@/components/settings/EnvPortalContext';
import { DisabledActionTooltip } from '@/components/ui/DisabledActionTooltip';
import { Form } from '@/components/ui/form';
import { showSnackbar } from '@/components/ui/snackbar/snackbar-store';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { portalGraphqlClient } from '@/lib/graphql-client';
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
} from '@filigran/design-system';
import {
  FiligranProduct,
  ProductReleaseFieldsFragment,
  ProductReleaseSectionFieldsFragment,
  useUpdateProductReleaseSectionMutation,
} from '@graphql/generated';
import { productReleaseKeys } from '@graphql/product-release/product-release.keys';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useContext, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';

interface ProductReleaseFormProps {
  release: ProductReleaseFieldsFragment;
  editableProducts: ReadonlySet<FiligranProduct>;
  onDirtyChange: (isDirty: boolean) => void;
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
  onDirtyChange,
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

  const { mutate: updateSection, isPending } =
    useUpdateProductReleaseSectionMutation(portalGraphqlClient, {
      onSuccess: async ({ updateProductReleaseSection: savedSection }) => {
        const savedValues = toSectionValues(savedSection, ownOrigin);
        form.resetField(`sections.${savedSection.id}.description`, {
          defaultValue: savedValues.description,
        });
        form.resetField(`sections.${savedSection.id}.epicIds`, {
          defaultValue: savedValues.epicIds,
        });
        showSnackbar({ severity: 'success', title: t('Utils.Success') });
        await queryClient.invalidateQueries({
          queryKey: productReleaseKeys.draft(),
        });
      },
      onError: (error) => showProductReleaseError(t, error),
    });

  const isActiveSectionEditable =
    !!activeSection &&
    isProductReleaseSectionEditable(activeSection, editableProducts);

  const readOnlyReason = (section: ProductReleaseSectionFieldsFragment) =>
    section.shared_at
      ? t('ProductRelease.Form.SectionShared')
      : t('ProductRelease.Form.MissingProductCapability', {
          product: t(`PlatformIdentifier.${section.product}`),
        });

  const handleSubmit = (values: ProductReleaseFormValues) => {
    if (!activeSection || !isActiveSectionEditable) {
      return;
    }
    const sectionValues = values.sections[activeSection.id];
    updateSection({
      id: activeSection.id,
      description: sectionValues?.description ?? '',
      epicIds: sectionValues?.epicIds ?? [],
    });
  };

  const saveButton = (
    <Button
      {...analyticsId('release_draft_submit')}
      priority="secondary"
      type="submit"
      disabled={!isActiveSectionEditable || isPending}>
      {t('ProductRelease.Form.SaveDraft')}
    </Button>
  );

  return (
    <DrawerContent
      size="md"
      busy={isPending}>
      <DrawerHeader
        title={t('ProductRelease.Form.SheetTitle')}
        closeLabel={t('Utils.Close')}
        badge={
          <Chip
            label={t('ProductRelease.Form.DraftStatus')}
            severity="info"
          />
        }
      />
      <Form {...form}>
        <DrawerBody asChild>
          <form onSubmit={form.handleSubmit(handleSubmit)}>
            {activeSection && (
              <section className="flex flex-col gap-4">
                <Separator className="my-1" />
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
                    {sections.map((section) => (
                      <TabsTrigger
                        key={section.id}
                        value={section.id}
                        icon={FiligranProductMapping[section.product].logo}
                        className="[&_svg]:text-icon-default data-[state=active]:text-filigran-ia-primary data-[state=active]:[&_svg]:text-filigran-ia-primary"
                        {...analyticsId('release_section_select')}>
                        {t(`PlatformIdentifier.${section.product}`)}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                  {sections.map((section) => (
                    <TabsContent
                      key={section.id}
                      value={section.id}
                      className="pt-4">
                      <ProductReleaseSectionFields
                        section={section}
                        editable={isProductReleaseSectionEditable(
                          section,
                          editableProducts
                        )}
                      />
                    </TabsContent>
                  ))}
                </Tabs>
              </section>
            )}
            <Separator />
            <DrawerFooter>
              {activeSection && !isActiveSectionEditable ? (
                <DisabledActionTooltip reason={readOnlyReason(activeSection)}>
                  {saveButton}
                </DisabledActionTooltip>
              ) : (
                saveButton
              )}
            </DrawerFooter>
          </form>
        </DrawerBody>
      </Form>
    </DrawerContent>
  );
};
