'use client';
import { showProductReleaseError } from '@/components/product-release/product-release-snackbar';
import { editableProductsOf } from '@/components/product-release/product-release.utils';
import { ProductReleaseForm } from '@/components/product-release/ProductReleaseForm';
import { useProductReleaseCapabilities } from '@/components/product-release/use-product-release-capabilities';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DisabledActionTooltip } from '@/components/ui/DisabledActionTooltip';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { portalGraphqlClient } from '@/lib/graphql-client';
import { Button, Drawer, Icon } from '@filigran/design-system';
import {
  DraftProductReleaseQuery,
  ServiceInstanceItemFragment,
  useCreateProductReleaseMutation,
  useDraftProductReleaseQuery,
} from '@graphql/generated';
import { productReleaseKeys } from '@graphql/product-release/product-release.keys';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

interface ProductReleaseCreationProps {
  serviceInstance: ServiceInstanceItemFragment;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export const ProductReleaseCreation = ({
  serviceInstance,
  open: controlledOpen,
  onOpenChange: onControlledOpenChange,
}: ProductReleaseCreationProps) => {
  const t = useTranslate();
  const queryClient = useQueryClient();
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = onControlledOpenChange ?? setInternalOpen;
  const [isDirty, setIsDirty] = useState(false);
  const [isCloseConfirmOpen, setIsCloseConfirmOpen] = useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && isDirty) {
      setIsCloseConfirmOpen(true);
      return;
    }
    setOpen(nextOpen);
  };
  const {
    manageCapabilities,
    isProductManager,
    managesMarketing,
    canReadReleases,
  } = useProductReleaseCapabilities(serviceInstance);

  const { data, isLoading } = useDraftProductReleaseQuery(
    portalGraphqlClient,
    undefined,
    { enabled: canReadReleases }
  );
  const draft = data?.draftProductRelease;

  const { mutate: createRelease, isPending } = useCreateProductReleaseMutation(
    portalGraphqlClient,
    {
      onSuccess: ({ createProductRelease }) => {
        queryClient.setQueryData<DraftProductReleaseQuery>(
          productReleaseKeys.draft(),
          { draftProductRelease: createProductRelease }
        );
        setOpen(true);
      },
      onError: (error) => showProductReleaseError(t, error),
    }
  );

  const disabledReason = !isProductManager
    ? t('ProductRelease.Create.MissingCapability')
    : draft
      ? t('ProductRelease.Create.DraftExists')
      : undefined;

  const createButton = (
    <Button
      {...analyticsId('release_create')}
      priority="secondary"
      startIcon={<Icon name="plus" />}
      disabled={!!disabledReason || isLoading || isPending}
      onClick={() => createRelease({})}>
      {t('Utils.Create')}
    </Button>
  );

  return (
    <>
      {disabledReason ? (
        <DisabledActionTooltip reason={disabledReason}>
          {createButton}
        </DisabledActionTooltip>
      ) : (
        createButton
      )}
      {draft && (
        <Drawer
          open={open}
          onOpenChange={handleOpenChange}>
          <ProductReleaseForm
            release={draft}
            editableProducts={editableProductsOf(
              draft.sections,
              manageCapabilities
            )}
            managesMarketing={managesMarketing}
            onDirtyChange={setIsDirty}
            onPublished={() => setOpen(false)}
          />
        </Drawer>
      )}
      <ConfirmDialog
        confirmAnalyticsId="common_unsaved_changes_confirm"
        title={t('DialogActions.PreventSheetTitle')}
        confirmLabel={t('MenuActions.Continue')}
        open={isCloseConfirmOpen}
        onOpenChange={setIsCloseConfirmOpen}
        onConfirm={() => setOpen(false)}>
        {t('DialogActions.PreventSheetSentence')}
      </ConfirmDialog>
    </>
  );
};
