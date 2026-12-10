import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { isEscapeFromExpandedCombobox } from '@/components/ui/escape-from-expanded-combobox.utils';
import { useTranslate } from '@/hooks/use-translate';
import { type AnalyticsContextAttributes } from '@/lib/analytics/analytics.context';
import { analyticsPanelClose } from '@/lib/analytics/analytics.ids';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  type DrawerSize,
  DrawerTrigger,
} from '@filigran/design-system';
import { createContext, ReactNode, useContext, useState } from 'react';

interface UserFormSheetProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  trigger?: ReactNode;
  title: string;
  titleBadge?: ReactNode;
  size?: DrawerSize;
  children: ReactNode;
  onOpenAutoFocus?: (event: Event) => void;
  analyticsContext?: AnalyticsContextAttributes;
  // The sheet is portaled out of the page: it must carry its own Clarity mask
  maskInClarity?: boolean;
}

interface DialogContextProps {
  handleCloseSheet: (e: React.MouseEvent<HTMLButtonElement>) => void;
  setIsDirty: (isDirty: boolean) => void;
  setUploadsDirty: (uploadsDirty: boolean) => void;
  setOpenSheet: (open: boolean) => void;
}
const DialogContext = createContext<DialogContextProps | undefined>(undefined);

export const useDialogContext = () => {
  const context = useContext(DialogContext);
  if (!context) {
    throw new Error('useDialogContext must be used within a DialogProvider');
  }
  return context;
};

export const SheetWithPreventingDialog = ({
  open,
  setOpen,
  trigger,
  title,
  titleBadge,
  size,
  children,
  onOpenAutoFocus,
  analyticsContext,
  maskInClarity = false,
}: UserFormSheetProps) => {
  const t = useTranslate();
  const closeLabel = t('Utils.Close');
  const [openDialog, setOpenDialog] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  // Raised by the file fields: an upload is not in the form state, so reverting a field cannot undo it
  const [uploadsDirty, setUploadsDirty] = useState(false);

  const closeOrAsk = () => {
    if (isDirty || uploadsDirty) {
      setOpenDialog(true);
    } else {
      setOpen(false);
    }
  };

  // The Drawer reports every dismissal (Escape, outside press, the header
  // control) through onOpenChange: one gate asks before losing input.
  const handleOpenChange = (nextOpen: boolean) =>
    nextOpen ? setOpen(true) : closeOrAsk();

  const handleCloseSheet = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    closeOrAsk();
  };

  return (
    <>
      <Drawer
        open={open}
        onOpenChange={handleOpenChange}>
        {trigger && <DrawerTrigger asChild>{trigger}</DrawerTrigger>}
        <DrawerContent
          {...analyticsContext}
          {...analyticsPanelClose(closeLabel)}
          data-clarity-mask={maskInClarity ? 'true' : undefined}
          size={size}
          // The Drawer has no description slot
          aria-describedby={undefined}
          onEscapeKeyDown={(e) => {
            if (isEscapeFromExpandedCombobox(e)) {
              e.preventDefault();
            }
          }}
          onOpenAutoFocus={onOpenAutoFocus}>
          <DrawerHeader
            title={title}
            badge={titleBadge}
            closeLabel={closeLabel}
          />
          <DialogContext.Provider
            value={{
              handleCloseSheet,
              setIsDirty,
              setUploadsDirty,
              setOpenSheet: setOpen,
            }}>
            {children}
          </DialogContext.Provider>
        </DrawerContent>
      </Drawer>
      <ConfirmDialog
        confirmAnalyticsId="common_unsaved_changes_confirm"
        analyticsContext={analyticsContext}
        title={t('DialogActions.PreventSheetTitle')}
        confirmLabel={t('MenuActions.Continue')}
        open={openDialog}
        onOpenChange={setOpenDialog}
        onConfirm={() => setOpen(false)}>
        {t('DialogActions.PreventSheetSentence')}
      </ConfirmDialog>
    </>
  );
};
