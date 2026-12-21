'use client';
import { DocumentItemFragment, ServiceRestriction } from '@graphql/generated';

import { DocumentStatusChip } from '@/components/service/components/DocumentStatusChip';
import { useServiceContext } from '@/components/service/components/ServiceContext';
import { ServiceFormValues } from '@/components/service/components/subscribable-services.types';

import { SheetWithPreventingDialog } from '@/components/ui/SheetWithPreventingDialog';
import { showSnackbar } from '@/components/ui/snackbar/snackbar-store';
import useServiceCapability from '@/hooks/use-service-capability';
import { useTranslate } from '@/hooks/use-translate';
import {
  analyticsResource,
  toAnalyticsResourceData,
} from '@/lib/analytics/analytics.context';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import revalidatePathActions from '@/utils/actions/revalidate-path.actions';
import { PUBLIC_CYBERSECURITY_SOLUTIONS_PATH } from '@/utils/path/constant';
import { Button } from '@filigran/design-system';
import { useState } from 'react';

interface ServiceManageSheetProps {
  document?: DocumentItemFragment;
  variant?: 'menu' | 'button';
  open?: boolean;
  setOpen?: (open: boolean) => void;
}

export const ServiceManageSheet = ({
  document,
  variant,
  open: externalOpen,
  setOpen: externalSetOpen,
}: ServiceManageSheetProps) => {
  const t = useTranslate();
  const [internalOpenSheet, setInternalOpenSheet] = useState(false);

  // Use external state if provided, otherwise use internal state
  const openSheet =
    externalOpen !== undefined ? externalOpen : internalOpenSheet;
  const setOpenSheet =
    externalSetOpen !== undefined ? externalSetOpen : setInternalOpenSheet;

  const {
    serviceInstance,
    translationKey,
    ServiceForm,
    handleAddSheet,
    handleUpdateSheet,
    isSubmitting,
  } = useServiceContext();

  const userCanUpdate = useServiceCapability(
    ServiceRestriction.Upload,
    serviceInstance
  );

  function onUpdateSuccess(serviceName: string) {
    // If the service has changed, we need to revalidate the path
    // If the slug has changed, it's necessary to revalidate the previous path, as the new one may not yet be cached.
    revalidatePathActions([
      `/${PUBLIC_CYBERSECURITY_SOLUTIONS_PATH}/${serviceInstance.slug}/${document!.slug}`,
      `/${PUBLIC_CYBERSECURITY_SOLUTIONS_PATH}/${serviceInstance.slug}`,
    ]);
    setOpenSheet(false);
    showSnackbar({
      severity: 'success',
      title: t('Utils.Success'),
      description: t('ServiceActions.DocumentUpdated', {
        file_name: serviceName,
      }),
    });
  }
  function onError(error: Error) {
    showSnackbar({
      severity: 'error',
      title: t('Utils.Error'),
      description: t(`Error.Server.${error.message}`),
    });
  }

  function onCreateSuccess(serviceName: string) {
    setOpenSheet(false);

    showSnackbar({
      severity: 'success',
      title: t('Utils.Success'),
      description: t(`${translationKey}.Actions.Added`, {
        name: serviceName,
      }),
    });
  }

  // we are in update/delete case
  if (document) {
    return (
      <>
        {userCanUpdate && (
          <SheetWithPreventingDialog
            busy={isSubmitting}
            open={openSheet}
            setOpen={setOpenSheet}
            trigger={
              variant === 'button' ? (
                <Button
                  {...analyticsId('resource_edit')}
                  priority="secondary">
                  {t('Utils.Update')}
                </Button>
              ) : undefined
            }
            analyticsContext={analyticsResource(
              toAnalyticsResourceData(document)
            )}
            title={t(`${translationKey}.UpdateService`, {
              name: document.name ?? '',
            })}
            titleBadge={<DocumentStatusChip status={document.status} />}>
            <ServiceForm
              document={document}
              handleSubmit={(values: ServiceFormValues) =>
                handleUpdateSheet(values, document, onUpdateSuccess, onError)
              }
            />
          </SheetWithPreventingDialog>
        )}
      </>
    );
  }

  // we are in new case
  return (
    <>
      {userCanUpdate && (
        <SheetWithPreventingDialog
          busy={isSubmitting}
          open={openSheet}
          setOpen={setOpenSheet}
          trigger={
            variant === 'button' ? (
              <Button {...analyticsId('resource_create')}>
                {t(`${translationKey}.AddService`)}
              </Button>
            ) : undefined
          }
          title={t(`${translationKey}.AddService`)}>
          {
            <ServiceForm
              handleSubmit={(values: ServiceFormValues) =>
                handleAddSheet(values, onCreateSuccess, onError)
              }
              document={undefined}
            />
          }
        </SheetWithPreventingDialog>
      )}
    </>
  );
};
