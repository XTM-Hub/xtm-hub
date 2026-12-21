import { useDialogContext } from '@/components/ui/SheetWithPreventingDialog';
import { useTranslate } from '@/hooks/use-translate';
import {
  type AnalyticsElementId,
  analyticsId,
} from '@/lib/analytics/analytics.ids';
import { Button, DrawerFooter } from '@filigran/design-system';
import { useEffect } from 'react';

interface SheetFormFooterProps {
  isDirty: boolean;
  submitLabel: string;
  submitAnalyticsId: AnalyticsElementId;
}

// Cancel and submit of a panel form, and the form's dirty state reported to the panel
export const SheetFormFooter = ({
  isDirty,
  submitLabel,
  submitAnalyticsId,
}: SheetFormFooterProps) => {
  const t = useTranslate();
  const { handleCloseSheet, setIsDirty } = useDialogContext();

  // The sheet unmounts its content on close: the cleanup resets the dirty
  // state so the next opening does not inherit the previous draft's.
  useEffect(() => {
    setIsDirty(isDirty);
    return () => setIsDirty(false);
  }, [isDirty, setIsDirty]);

  return (
    <DrawerFooter>
      <Button
        type="button"
        priority="secondary"
        {...analyticsId('admin_form_cancel')}
        onClick={(e) => handleCloseSheet(e)}>
        {t('Utils.Cancel')}
      </Button>
      <Button
        {...analyticsId(submitAnalyticsId)}
        type="submit">
        {submitLabel}
      </Button>
    </DrawerFooter>
  );
};
