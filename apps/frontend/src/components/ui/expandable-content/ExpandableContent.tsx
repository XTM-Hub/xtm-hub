'use client';

import { useTranslate } from '@/hooks/use-translate';
import {
  analyticsId,
  type AnalyticsElementId,
} from '@/lib/analytics/analytics.ids';
import { cn } from '@/lib/utils';
import { Icon, Text } from '@filigran/design-system';
import {
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

export interface ExpandableContentProps {
  title: ReactNode;
  level?: 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
  meta?: ReactNode;
  actions?: ReactNode;
  children:
    ReactNode | ((state: { expanded: boolean; cut: boolean }) => ReactNode);
  defaultExpanded?: boolean;
  id?: string;
  toggleAnalyticsId: AnalyticsElementId;
  className?: string;
}

export const ExpandableContent = ({
  title,
  level = 'h3',
  meta,
  actions,
  children,
  defaultExpanded = false,
  id,
  toggleAnalyticsId,
  className,
}: ExpandableContentProps) => {
  const t = useTranslate('Utils');
  const generatedId = useId();
  const baseId = id ?? generatedId;
  const contentId = `${baseId}-content`;
  const titleId = `${baseId}-title`;
  const toggleId = `${baseId}-toggle`;
  const [expanded, setExpanded] = useState(defaultExpanded);
  const contentRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  const [cut, setCut] = useState(false);

  useLayoutEffect(() => {
    const region = contentRef.current;
    if (!region || expanded) {
      return;
    }
    // Sticky against height changes (the interactive swap drops images); a width change measures afresh.
    let lastWidth: number | null = null;
    const measure = () => {
      const overflows = region.scrollHeight > region.clientHeight + 1;
      const widthChanged = region.clientWidth !== lastWidth;
      lastWidth = region.clientWidth;
      setCut((wasCut) => overflows || (!widthChanged && wasCut));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(region);
    if (region.firstElementChild) {
      observer.observe(region.firstElementChild);
    }
    return () => observer.disconnect();
  }, [expanded]);

  const toggle = useCallback(() => {
    if (
      expanded &&
      contentRef.current?.contains(document.activeElement) === true
    ) {
      toggleRef.current?.focus();
    }
    setExpanded(!expanded);
  }, [expanded]);

  return (
    <section
      id={id}
      className={cn('flex flex-col gap-4', className)}>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2 md:flex-nowrap">
        <Text
          as={level}
          id={titleId}
          variant="title-md"
          className="min-w-0 basis-full break-words md:flex-1">
          {title}
        </Text>
        {(meta || actions) && (
          <div className="flex min-h-8 w-full items-center gap-2 md:w-auto md:shrink-0">
            {meta}
            {actions && (
              <div className="ml-auto flex items-center gap-2">{actions}</div>
            )}
          </div>
        )}
      </div>
      <div
        id={contentId}
        ref={contentRef}
        // The cut part must leave the tab order and the accessibility tree
        inert={!expanded && cut}
        className={cn(
          'content-base',
          !expanded && [
            'max-h-[4lh] overflow-hidden',
            cut &&
              '[mask-image:linear-gradient(to_bottom,black_calc(100%-35px),transparent)]',
          ]
        )}>
        {typeof children === 'function'
          ? children({ expanded, cut })
          : children}
      </div>
      {(expanded || cut) && (
        <div className="flex items-center gap-4">
          <span
            aria-hidden="true"
            className="flex-1 border-t border-elevation-subtle"
          />
          <button
            ref={toggleRef}
            id={toggleId}
            type="button"
            aria-expanded={expanded}
            aria-controls={contentId}
            aria-labelledby={`${toggleId} ${titleId}`}
            {...analyticsId(toggleAnalyticsId)}
            onClick={toggle}
            className="content-compact inline-flex cursor-pointer items-center gap-1 text-filigran-brand-primary focus-visible:outline-2 focus-visible:outline-offset-2 outline-focus">
            <span
              aria-hidden="true"
              className={cn(
                'inline-flex transition-transform duration-150 motion-reduce:transition-none',
                expanded && 'rotate-180'
              )}>
              <Icon
                name="chevron-down"
                size={16}
              />
            </span>
            {expanded ? t('SeeLess') : t('SeeMore')}
          </button>
          <span
            aria-hidden="true"
            className="flex-1 border-t border-elevation-subtle"
          />
        </div>
      )}
    </section>
  );
};
