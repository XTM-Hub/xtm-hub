import { TrialsTabQuotasPlatformUpdateForm } from '@/components/trials/tab/quotas/TrialsTabQuotasPlatformUpdateForm';
import { trialsRegionKey } from '@/components/trials/trials.const';
import { SheetWithPreventingDialog } from '@/components/ui/SheetWithPreventingDialog';
import { useSheetOpenState } from '@/hooks/use-sheet-open-state';
import { useTranslate } from '@/hooks/use-translate';
import { TrialsQuotaFragment } from '@graphql/generated';
import { ReactNode } from 'react';

interface TrialsTabQuotasPlatformUpdateProps {
  quota: TrialsQuotaFragment;
  trigger?: ReactNode;
  onCloseSheet?: () => void;
  defaultStateOpen?: boolean;
}

export const TrialsTabQuotasPlatformUpdate = ({
  trigger,
  onCloseSheet,
  defaultStateOpen,
  quota,
}: TrialsTabQuotasPlatformUpdateProps) => {
  const t = useTranslate();
  const [openSheet, handleOpenSheet, handleExited] = useSheetOpenState(
    defaultStateOpen ?? false,
    onCloseSheet
  );

  const translatedRegion = t(trialsRegionKey(quota.region));

  return (
    <SheetWithPreventingDialog
      title={t('TrialsDashboard.UpdateQuotasForm.BundleTitle', {
        region: translatedRegion,
      })}
      open={openSheet}
      setOpen={handleOpenSheet}
      onExited={handleExited}
      trigger={trigger}>
      <TrialsTabQuotasPlatformUpdateForm
        quota={quota}
        callback={() => handleOpenSheet(false)}
      />
    </SheetWithPreventingDialog>
  );
};
