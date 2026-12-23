'use client';
import { ProductReleaseGithubReleases } from '@/components/product-release/ProductReleaseGithubReleases';
import { IconActions, IconActionsItem } from '@/components/ui/IconActions';
import { ExpandableContent } from '@/components/ui/expandable-content';
import { MarkdownRenderer } from '@/components/ui/markdown-renderer';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { Chip } from '@filigran/design-system';
import { LogoFiligranIcon, MoreVertIcon } from '@filigran/icon';
import { ProductReleaseListFieldsFragment } from '@graphql/generated';
import { useId } from 'react';

interface ProductReleaseItemProps {
  release: ProductReleaseListFieldsFragment;
  isDraft?: boolean;
  onUpdate?: () => void;
}

export const ProductReleaseItem = ({
  release,
  isDraft = false,
  onUpdate,
}: ProductReleaseItemProps) => {
  const t = useTranslate('ProductRelease');
  const githubTitleId = useId();
  const title = release.title || (isDraft ? t('NewRelease') : '');

  return (
    <ExpandableContent
      className="ml-6 min-w-0 pb-4 md:ml-0"
      level="h2"
      toggleAnalyticsId="release_item_toggle"
      title={
        <span className="flex items-start gap-4">
          <LogoFiligranIcon
            aria-hidden={true}
            className="mt-1 size-6 shrink-0 text-filigran-brand-primary"
          />
          <span className="min-w-0">{title}</span>
        </span>
      }
      meta={
        isDraft && (
          <Chip
            severity="info"
            className="inset-ring-0"
            label={t('Draft')}
          />
        )
      }
      actions={
        isDraft &&
        onUpdate && (
          <IconActions
            analyticsId="release_actions_open"
            contentClassName="min-w-0"
            aria-label={t('OpenActions')}
            icon={<MoreVertIcon className="size-4 text-icon-highlight" />}>
            <IconActionsItem
              {...analyticsId('release_draft_edit')}
              onClick={onUpdate}>
              {t('Update')}
            </IconActionsItem>
          </IconActions>
        )
      }>
      {({ expanded, cut }) => (
        <div className="flex flex-col gap-4">
          {release.description && (
            <div className="flex flex-col gap-2">
              <span className="title-xs">{t('Description')}</span>
              <MarkdownRenderer
                source={release.description}
                linkAnalyticsId="release_description_link_open"
                interactive={expanded || !cut}
                linkClassName="font-normal text-filigran-brand-primary"
              />
            </div>
          )}
          {expanded && (
            <div className="flex flex-col gap-2">
              <span
                id={githubTitleId}
                className="title-xs">
                {t('Github.Release')}
              </span>
              <ProductReleaseGithubReleases
                sections={release.sections}
                labelledBy={githubTitleId}
              />
            </div>
          )}
        </div>
      )}
    </ExpandableContent>
  );
};
