'use client';
import { GITHUB_RELEASES_PRODUCT_ORDER } from '@/components/product-release/product-release.utils';
import { NewTabHint } from '@/components/ui/NewTabHint';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { cn } from '@/lib/utils';
import { useDateFormatter } from '@/utils/date';
import { FiligranProductMapping } from '@/utils/filigran-product';
import {
  Icon,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@filigran/design-system';
import {
  FiligranProduct,
  ProductReleaseListFieldsFragment,
} from '@graphql/generated';
import { useMemo } from 'react';

const NO_VALUE = '-';

const PRODUCT_LOGO_COLOR: Partial<Record<FiligranProduct, string>> = {
  [FiligranProduct.Xtmone]: 'text-filigran-ia-primary',
};
const DEFAULT_PRODUCT_LOGO_COLOR = 'text-filigran-brand-primary';

interface ProductReleaseGithubReleasesProps {
  sections: ProductReleaseListFieldsFragment['sections'];
  labelledBy: string;
}

export const ProductReleaseGithubReleases = ({
  sections,
  labelledBy,
}: ProductReleaseGithubReleasesProps) => {
  const t = useTranslate('ProductRelease.Github');
  const formatDate = useDateFormatter();
  const orderedSections = useMemo(
    () =>
      GITHUB_RELEASES_PRODUCT_ORDER.flatMap((product) =>
        sections.filter((section) => section.product === product)
      ),
    [sections]
  );

  return (
    <TooltipProvider>
      <ul
        aria-labelledby={labelledBy}
        className="flex flex-col gap-1 pl-2 md:pl-8">
        {orderedSections.map((section) => {
          const { name, logo, githubReleasesUrl } =
            FiligranProductMapping[section.product];
          return (
            <li
              key={section.id}
              className="content-base flex items-center gap-4 border-b border-elevation-subtle-soft py-2 md:min-h-9 md:flex-wrap md:py-0">
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    className={cn(
                      'shrink-0',
                      PRODUCT_LOGO_COLOR[section.product] ??
                        DEFAULT_PRODUCT_LOGO_COLOR
                    )}>
                    {logo}
                  </span>
                </TooltipTrigger>
                <TooltipContent>{name}</TooltipContent>
              </Tooltip>
              <div className="flex min-w-0 flex-col md:contents">
                <span className="sr-only">{name}</span>
                <span>{t('Release')}</span>
                <span className="title-xs">
                  {section.latestVersion ?? NO_VALUE}
                </span>
                {/* A moment, so in the viewer's zone; the timeline date is a calendar day, in UTC */}
                <span>
                  {formatDate(section.shared_at, 'DATETIME_FULL') ?? NO_VALUE}
                </span>
              </div>
              <Tooltip>
                <TooltipTrigger asChild>
                  <a
                    {...analyticsId('release_github_link_open')}
                    href={githubReleasesUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-auto flex size-9 shrink-0 items-center justify-center rounded-sm border border-filigran-brand-primary/55 text-filigran-brand-primary md:size-auto md:rounded-none md:border-0">
                    <Icon
                      name="external-link"
                      size={24}
                    />
                    <span className="sr-only">
                      {t('OpenReleases', { product: name })}
                    </span>
                    <NewTabHint />
                  </a>
                </TooltipTrigger>
                <TooltipContent>{t('OpenOnGithub')}</TooltipContent>
              </Tooltip>
            </li>
          );
        })}
      </ul>
    </TooltipProvider>
  );
};
