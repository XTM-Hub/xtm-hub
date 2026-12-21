'use client';

import { useTranslate } from '@/hooks/use-translate';

// Visually hidden "(opens in a new tab)" warning (WCAG 3.2.5, technique G201):
// place it as the last child of every link that opens in a new tab, so screen
// readers announce it with the link name.
export const NewTabHint = () => {
  const t = useTranslate();
  // The space stays inside the hidden span: outside, it shows as an underlined
  // space before the punctuation that follows the link. sr-only is absolutely
  // positioned, which browsers render as a block, so they already separate the
  // warning from the link text; display: block says it to name computations
  // that do not load the CSS (jsdom in the tests).
  return (
    <span
      className="sr-only"
      style={{ display: 'block' }}>
      {' '}
      {t('Accessibility.OpensInNewTab')}
    </span>
  );
};
