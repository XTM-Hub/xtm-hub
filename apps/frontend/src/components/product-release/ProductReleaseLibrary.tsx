'use client';
import { ProductReleaseTimeline } from '@/components/product-release/ProductReleaseTimeline';
import {
  buildProductReleasesVariables,
  isProductReleasesRefused,
} from '@/components/product-release/product-release.utils';
import { Skeleton } from '@/components/ui/skeleton';
import { useDebouncedSearch } from '@/hooks/use-debounced-search';
import { useInfiniteScrollSentinel } from '@/hooks/use-infinite-scroll-sentinel';
import { useTranslate } from '@/hooks/use-translate';
import { portalGraphqlClient } from '@/lib/graphql-client';
import { throwOnFirstLoadError } from '@/lib/query-client';
import { SearchField } from '@filigran/design-system';
import {
  useDraftProductReleaseQuery,
  useInfiniteProductReleasesQuery,
} from '@graphql/generated';
import { productReleaseKeys } from '@graphql/product-release/product-release.keys';
import { keepPreviousData } from '@tanstack/react-query';
import { notFound } from 'next/navigation';
import { useMemo, useState } from 'react';

interface ProductReleaseLibraryProps {
  showDraft?: boolean;
}

export const ProductReleaseLibrary = ({
  showDraft = false,
}: ProductReleaseLibraryProps) => {
  const t = useTranslate();
  const [searchTerm, setSearchTerm] = useState('');
  const variables = useMemo(
    () => buildProductReleasesVariables(searchTerm),
    [searchTerm]
  );
  const searchHandlers = useDebouncedSearch({ apply: setSearchTerm });

  const { data: draftData } = useDraftProductReleaseQuery(
    portalGraphqlClient,
    {},
    { enabled: showDraft, queryKey: productReleaseKeys.draft({}) }
  );
  const {
    data,
    error,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
  } = useInfiniteProductReleasesQuery(portalGraphqlClient, variables, {
    // The key the server prefetches for the public page
    queryKey: productReleaseKeys.list(variables),
    initialPageParam: null,
    getNextPageParam: ({ productReleases }) =>
      productReleases.pageInfo.hasNextPage
        ? { after: productReleases.pageInfo.endCursor }
        : undefined,
    placeholderData: keepPreviousData,
    throwOnError: (queryError, query) =>
      !isProductReleasesRefused(queryError) &&
      throwOnFirstLoadError(queryError, query),
  });

  const releases = useMemo(
    () =>
      data?.pages.flatMap(({ productReleases }) =>
        productReleases.edges.map(({ node }) => node)
      ) ?? [],
    [data]
  );
  const draft = showDraft ? draftData?.draftProductRelease : null;
  const sentinelRef = useInfiniteScrollSentinel(
    () => void fetchNextPage(),
    hasNextPage && !isFetchingNextPage && !isFetchNextPageError
  );

  if (isProductReleasesRefused(error)) {
    notFound();
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="max-w-sm">
        <SearchField
          fullWidth
          aria-label={t('GenericActions.Search')}
          placeholder={t('GenericActions.Search')}
          clearLabel={t('DesignSystem.SearchField.Clear')}
          onChange={searchHandlers.onChange}
          onClear={searchHandlers.onClear}
        />
      </div>
      {!data ? (
        <Skeleton
          role="status"
          aria-label={t('Utils.Loading')}
          className="h-32"
        />
      ) : (
        <>
          <ProductReleaseTimeline
            releases={releases}
            draft={draft}
          />
          {releases.length === 0 && (searchTerm || !draft) && (
            <p>{t('ProductRelease.Empty')}</p>
          )}
        </>
      )}
      {hasNextPage && (
        <div
          ref={sentinelRef}
          className="min-h-px">
          {isFetchingNextPage && (
            <Skeleton
              role="status"
              aria-label={t('Utils.Loading')}
              className="h-32"
            />
          )}
        </div>
      )}
    </div>
  );
};
