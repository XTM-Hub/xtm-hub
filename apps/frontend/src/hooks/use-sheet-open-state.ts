import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Open state of a sheet that notifies its parent once the sheet is gone.
 * `onClose` runs from `handleExited` (wired to the sheet's `onExited`), not when
 * `open` turns false: a parent that unmounts the sheet in `onClose` then lets the
 * exit animation finish. It runs once per open-to-closed transition, however many
 * closes follow, and not at all when the component using the hook is unmounting.
 */
export const useSheetOpenState = (
  initialOpen: boolean,
  onClose?: () => void
): [boolean, (open: boolean) => void, () => void] => {
  const [openSheet, setOpenSheet] = useState(initialOpen);
  // Shared by every closure, so a repeated or late close notifies once.
  const openSheetRef = useRef(initialOpen);
  const closePendingRef = useRef(false);
  const mountedRef = useRef(true);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // The cleanup of a component runs before the one of its children: by the time
  // the sheet reports its exit while this component unmounts, `mountedRef` is
  // false, so a parent already showing another panel is not told to clear it.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleOpenSheet = useCallback((open: boolean) => {
    if (openSheetRef.current && !open) {
      closePendingRef.current = true;
    }
    if (open) {
      closePendingRef.current = false;
    }
    openSheetRef.current = open;
    setOpenSheet(open);
  }, []);

  const handleExited = useCallback(() => {
    if (!closePendingRef.current || !mountedRef.current) {
      return;
    }
    closePendingRef.current = false;
    onCloseRef.current?.();
  }, []);

  return [openSheet, handleOpenSheet, handleExited];
};
