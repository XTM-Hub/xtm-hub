'use client';
import { useTranslate } from '@/hooks/use-translate';
import { Skeleton, SkeletonGroup } from '@filigran/design-system';

export const ProductReleaseSkeleton = () => {
  const t = useTranslate();

  return (
    <SkeletonGroup
      loading
      label={t('Utils.Loading')}>
      <ol>
        <li className="relative grid gap-y-2 py-6 before:absolute before:inset-y-0 first:before:top-10 before:left-1 before:w-px before:bg-filigran-brand-primary md:grid-cols-[14rem_1fr]">
          <div className="flex h-8 items-center gap-3">
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-full bg-filigran-brand-primary"
            />
            <Skeleton className="h-4 w-28" />
          </div>
          <div className="flex flex-col gap-3">
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
          </div>
        </li>
      </ol>
    </SkeletonGroup>
  );
};
