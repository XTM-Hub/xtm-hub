'use client';

import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { Button } from '@filigran/design-system';
import { type MouseEvent } from 'react';

// Id of the landmark the skip link moves the focus to. The element carrying it
// needs tabIndex={-1} so it can take the focus.
export const MAIN_CONTENT_ID = 'main-content';

// "Skip to main content" link (WCAG 2.4.1 Bypass Blocks): the first focusable
// element of a layout, visually hidden until it gets the keyboard focus.
export const SkipLink = () => {
  const t = useTranslate();

  // Focus the target ourselves rather than following the hash: the URL keeps
  // no #main-content and the focus lands even inside a scrolling container.
  const focusMainContent = (event: MouseEvent<HTMLAnchorElement>) => {
    const target = document.getElementById(MAIN_CONTENT_ID);
    if (!target) {
      return;
    }
    event.preventDefault();
    target.focus();
  };

  return (
    <Button
      asChild
      priority="primary"
      className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50">
      <a
        {...analyticsId('nav_main_content_open')}
        href={`#${MAIN_CONTENT_ID}`}
        onClick={focusMainContent}>
        {t('SkipLink.Label')}
      </a>
    </Button>
  );
};
