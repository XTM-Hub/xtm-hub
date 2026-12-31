import { useState } from 'react';

// Opens the item when it becomes the active one, then leaves the user free to close it.
// Radix reads the empty string as "every item closed".
//
// The rail and the flyout share one open state: collapsing closes every item, so no flyout
// opens by itself, and an item never opens from the active page while the rail is collapsed.
// Expanding again shows the active item open.
export const useActiveAccordionItem = (
  activeKey?: string,
  collapsed = false
) => {
  const [openKey, setOpenKey] = useState(collapsed ? '' : (activeKey ?? ''));
  const [previousActiveKey, setPreviousActiveKey] = useState(activeKey);
  const [previousCollapsed, setPreviousCollapsed] = useState(collapsed);

  if (collapsed !== previousCollapsed) {
    setPreviousCollapsed(collapsed);
    setOpenKey(collapsed ? '' : (activeKey ?? ''));
  }

  if (activeKey !== previousActiveKey) {
    setPreviousActiveKey(activeKey);
    if (activeKey && !collapsed) {
      setOpenKey(activeKey);
    }
  }

  return [openKey, setOpenKey] as const;
};
