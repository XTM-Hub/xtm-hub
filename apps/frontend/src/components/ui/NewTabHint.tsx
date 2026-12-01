'use client';

import { useTranslate } from '@/hooks/use-translate';

// Visually hidden "(opens in a new tab)" warning (WCAG 3.2.5, technique G201):
// place it as the last child of every link that opens in a new tab, so screen
// readers announce it with the link name.
export const NewTabHint = () => {
  const t = useTranslate();
  // The space keeps the warning a separate word in the accessible name.
  return (
    <>
      {' '}
      <span className="sr-only">{t('Accessibility.OpensInNewTab')}</span>
    </>
  );
};
