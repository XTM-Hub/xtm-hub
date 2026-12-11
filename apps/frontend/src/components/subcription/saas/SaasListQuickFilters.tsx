import {
  SAAS_PLATFORM_QUICK_FILTERS,
  toSaasListQuickFilterCounts,
} from '@/components/subcription/saas/saas-list.utils';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsSection } from '@/lib/analytics/analytics.context';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { cn } from '@/lib/utils';
import {
  SaasPlatformQuickFilter,
  type SaasPlatformQuickFilterCountFragment,
} from '@graphql/generated';
import { useMemo } from 'react';

const COUNT_PLACEHOLDER = '-';

interface SaasListQuickFiltersProps {
  // Undefined while the counts load or when they failed: the tiles stay usable without numbers.
  countBuckets?: SaasPlatformQuickFilterCountFragment[];
  selected: SaasPlatformQuickFilter | null;
  // Null when the active tile is clicked again.
  onChange: (quickFilter: SaasPlatformQuickFilter | null) => void;
}

export const SaasListQuickFilters = ({
  countBuckets,
  selected,
  onChange,
}: SaasListQuickFiltersProps) => {
  const t = useTranslate();
  const counts = useMemo(
    () => countBuckets && toSaasListQuickFilterCounts(countBuckets),
    [countBuckets]
  );

  return (
    <div
      role="group"
      aria-label={t('CSMBoard.QuickFilters.Title')}
      className="mb-3 grid grid-cols-1 gap-3 sm:mb-4 sm:grid-cols-2 lg:grid-cols-5">
      {SAAS_PLATFORM_QUICK_FILTERS.map(
        ({ value, labelKey, hintKey, isUrgent }) => (
          <div
            key={value}
            {...analyticsSection(value)}
            className="contents">
            <button
              {...analyticsId('admin_saas_quick_filter_toggle')}
              type="button"
              aria-pressed={selected === value}
              onClick={() => onChange(selected === value ? null : value)}
              className={cn(
                'flex flex-col items-start gap-1 rounded border bg-elevation-default p-4 text-left',
                'hover:bg-elevation-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-filigran-brand-primary focus-visible:ring-offset-2 focus-visible:ring-offset-focus',
                selected === value
                  ? 'border-filigran-brand-primary'
                  : 'border-elevation-subtle'
              )}>
              <span className="title-xs w-full truncate">{t(labelKey)}</span>
              <span
                className={cn(
                  'title-2xl',
                  isUrgent && 'text-feedback-error-primary'
                )}>
                {counts?.[value] ?? (
                  <>
                    <span aria-hidden="true">{COUNT_PLACEHOLDER}</span>
                    <span className="sr-only">
                      {t('CSMBoard.QuickFilters.CountUnavailable')}
                    </span>
                  </>
                )}
              </span>
              <span className="content-base w-full truncate text-default-secondary">
                {t(hintKey)}
              </span>
            </button>
          </div>
        )
      )}
    </div>
  );
};
