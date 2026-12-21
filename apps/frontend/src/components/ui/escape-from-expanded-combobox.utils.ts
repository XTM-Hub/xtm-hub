const EXPANDED_COMBOBOX_SELECTOR = '[role="combobox"][aria-expanded="true"]';

// Radix catches Escape on the document before the input sees it, so an open
// suggestion list would close the whole panel instead of itself.
export const isEscapeFromExpandedCombobox = (event: KeyboardEvent): boolean =>
  event.target instanceof Element &&
  event.target.matches(EXPANDED_COMBOBOX_SELECTOR);
