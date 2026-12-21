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
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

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
  // Runs once the panel has left the screen after `open` turned false: after its
  // slide-out, or at once when nothing animates. A parent that unmounts the panel
  // on close does it from here, so the exit animation is not cut short.
  onExited?: () => void;
  // The sheet is portaled out of the page: it must carry its own Clarity mask
  maskInClarity?: boolean;
  // A save is in flight: no way of closing the panel works until it settles.
  // A form that owns its mutation reports it with `useReportBusy` instead.
  busy?: boolean;
}

interface DialogContextProps {
  handleCloseSheet: (e: React.MouseEvent<HTMLButtonElement>) => void;
  setIsDirty: (isDirty: boolean) => void;
  setUploadsDirty: (uploadsDirty: boolean) => void;
  setBusy: (busy: boolean) => void;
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

// Reports that a save of the form is in flight, so the panel cannot be closed
// until it settles. The cleanup lifts it when the form goes away.
export const useReportBusy = (busy: boolean) => {
  const { setBusy } = useDialogContext();
  useEffect(() => {
    setBusy(busy);
    return () => setBusy(false);
  }, [busy, setBusy]);
};

// Rendered inside the Drawer content, which the Drawer unmounts when its exit
// animation ends: its cleanup is the "panel is gone" signal.
const ExitNotifier = ({ onExit }: { onExit: () => void }) => {
  useEffect(() => onExit, [onExit]);
  return null;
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
  onExited,
  maskInClarity = false,
  busy = false,
}: UserFormSheetProps) => {
  const t = useTranslate();
  const openRef = useRef(open);
  const onExitedRef = useRef(onExited);
  useEffect(() => {
    openRef.current = open;
    onExitedRef.current = onExited;
  });
  // The content also unmounts with the sheet itself (a parent removing an open
  // panel): only a panel that was closed has "exited"
  const handleExit = useCallback(() => {
    if (!openRef.current) {
      onExitedRef.current?.();
    }
  }, []);
  const closeLabel = t('Utils.Close');
  const [openDialog, setOpenDialog] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  // Raised by the file fields: an upload is not in the form state, so reverting a field cannot undo it
  const [uploadsDirty, setUploadsDirty] = useState(false);
  // Raised by a form that owns its mutation, next to the `busy` prop of a parent that owns it
  const [formBusy, setFormBusy] = useState(false);
  const isBusy = busy || formBusy;

  const closeOrAsk = () => {
    // The Drawer ignores Escape, an outside press and its own controls while
    // busy; Cancel and the confirmation reach this code without it
    if (isBusy) {
      return;
    }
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
          busy={isBusy}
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
              setBusy: setFormBusy,
              setOpenSheet: setOpen,
            }}>
            <ExitNotifier onExit={handleExit} />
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
        onConfirm={() => !isBusy && setOpen(false)}>
        {t('DialogActions.PreventSheetSentence')}
      </ConfirmDialog>
    </>
  );
};
