'use client';
import { ProductReleaseItem } from '@/components/product-release/ProductReleaseItem';
import { useDateFormatter } from '@/utils/date';
import { ProductReleaseListFieldsFragment } from '@graphql/generated';

interface ProductReleaseTimelineProps {
  releases: ProductReleaseListFieldsFragment[];
  draft?: ProductReleaseListFieldsFragment | null;
  onUpdateDraft?: () => void;
}

export const ProductReleaseTimeline = ({
  releases,
  draft,
  onUpdateDraft,
}: ProductReleaseTimelineProps) => {
  const formatDate = useDateFormatter('UTC');
  const items = [
    ...(draft ? [{ release: draft, isDraft: true }] : []),
    ...releases.map((release) => ({ release, isDraft: false })),
  ];

  return (
    <ol>
      {items.map(({ release, isDraft }) => (
        <li
          key={release.id}
          className="relative grid gap-y-2 py-6 before:absolute before:inset-y-0 first:before:top-10 before:left-1 before:w-px before:bg-filigran-brand-primary md:grid-cols-[14rem_1fr]">
          <div className="flex h-8 items-center gap-3">
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-full bg-filigran-brand-primary"
            />
            <time
              dateTime={release.date}
              className="content-compact text-default-secondary">
              {formatDate(release.date, 'DATE_FULL')}
            </time>
          </div>
          <ProductReleaseItem
            release={release}
            isDraft={isDraft}
            onUpdate={isDraft ? onUpdateDraft : undefined}
          />
        </li>
      ))}
    </ol>
  );
};
