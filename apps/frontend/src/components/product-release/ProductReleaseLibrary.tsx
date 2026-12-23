'use client';
import {
  buildProductReleasesVariables,
  isProductReleasesNotFound,
} from '@/components/product-release/product-release.utils';
import { ProductReleaseSkeleton } from '@/components/product-release/ProductReleaseSkeleton';
import { ProductReleaseTimeline } from '@/components/product-release/ProductReleaseTimeline';
import { useDebouncedSearch } from '@/hooks/use-debounced-search';
import { useInfiniteScrollSentinel } from '@/hooks/use-infinite-scroll-sentinel';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { portalGraphqlClient } from '@/lib/graphql-client';
import { throwOnFirstLoadError } from '@/lib/query-client';
import { Button, SearchField, Spinner } from '@filigran/design-system';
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
  onUpdateDraft?: () => void;
}

export const ProductReleaseLibrary = ({
  showDraft = false,
  onUpdateDraft,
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
    undefined,
    { enabled: showDraft }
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
      !isProductReleasesNotFound(queryError) &&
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

  if (isProductReleasesNotFound(error)) {
    notFound();
  }

  return (
    <div
      className="flex flex-col gap-4"
      aria-busy={isFetchingNextPage}>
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
        <ProductReleaseSkeleton />
      ) : (
        <>
          <ProductReleaseTimeline
            releases={releases}
            draft={draft}
            onUpdateDraft={onUpdateDraft}
          />
          {releases.length === 0 && (searchTerm || !draft) && (
            <p>{t('ProductRelease.Empty')}</p>
          )}
        </>
      )}
      {isFetchNextPageError && (
        <div
          role="alert"
          className="flex items-center gap-2">
          <p>{t('ProductRelease.LoadMoreError')}</p>
          <Button
            priority="secondary"
            disabled={isFetchingNextPage}
            onClick={() => void fetchNextPage()}
            {...analyticsId('release_list_refresh')}>
            {t('ProductRelease.LoadMoreRetry')}
          </Button>
        </div>
      )}
      {hasNextPage && (
        <div
          ref={sentinelRef}
          className="flex min-h-px justify-center">
          {isFetchingNextPage && (
            <Spinner label={t('ProductRelease.LoadingMore')} />
          )}
        </div>
      )}
    </div>
  );
};
