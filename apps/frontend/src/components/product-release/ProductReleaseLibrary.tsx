'use client';
import {
  buildProductReleasesVariables,
  isProductReleasesNotFound,
  productReleaseElementId,
} from '@/components/product-release/product-release.utils';
import { ProductReleaseSkeleton } from '@/components/product-release/ProductReleaseSkeleton';
import { ProductReleaseTimeline } from '@/components/product-release/ProductReleaseTimeline';
import { usePrependScrollAnchor } from '@/components/product-release/use-prepend-scroll-anchor';
import { showSnackbar } from '@/components/ui/snackbar/snackbar-store';
import { useDebouncedSearch } from '@/hooks/use-debounced-search';
import { useInfiniteScrollSentinel } from '@/hooks/use-infinite-scroll-sentinel';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { portalGraphqlClient } from '@/lib/graphql-client';
import { throwOnFirstLoadError } from '@/lib/query-client';
import { SHARED_RELEASE_PARAM } from '@/utils/path/constant';
import { Button, SearchField, Spinner } from '@filigran/design-system';
import {
  useDraftProductReleaseQuery,
  useInfiniteProductReleasesQuery,
} from '@graphql/generated';
import { productReleaseKeys } from '@graphql/product-release/product-release.keys';
import { keepPreviousData } from '@tanstack/react-query';
import { notFound, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';

interface ProductReleaseLibraryProps {
  showDraft?: boolean;
  onUpdateDraft?: () => void;
}

export const ProductReleaseLibrary = ({
  showDraft = false,
  onUpdateDraft,
}: ProductReleaseLibraryProps) => {
  const t = useTranslate();
  const sharedReleaseId = useSearchParams().get(SHARED_RELEASE_PARAM);
  const [searchTerm, setSearchTerm] = useState('');
  const variables = useMemo(
    () => buildProductReleasesVariables(searchTerm, sharedReleaseId),
    [searchTerm, sharedReleaseId]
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
    isPlaceholderData,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchPreviousPage,
    hasPreviousPage,
    isFetchingPreviousPage,
    isFetchPreviousPageError,
  } = useInfiniteProductReleasesQuery(portalGraphqlClient, variables, {
    // The key the server prefetches for the public page
    queryKey: productReleaseKeys.list(variables),
    initialPageParam: null,
    getNextPageParam: ({ productReleases }) =>
      productReleases.pageInfo.hasNextPage
        ? { after: productReleases.pageInfo.endCursor, releaseId: null }
        : undefined,
    getPreviousPageParam: ({ productReleases: { pageInfo } }) => {
      if (!pageInfo.hasPreviousPage) {
        return undefined;
      }
      return { before: pageInfo.startCursor, releaseId: null };
    },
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
  const markScrollAnchor = usePrependScrollAnchor(releases);
  const fetchNewerReleases = () => {
    markScrollAnchor();
    void fetchPreviousPage();
  };
  const previousSentinelRef = useInfiniteScrollSentinel(
    fetchNewerReleases,
    hasPreviousPage && !isFetchingPreviousPage && !isFetchPreviousPageError
  );

  const handledSharedReleaseIdRef = useRef<string | null | undefined>(null);
  useEffect(() => {
    const releaseId = variables.releaseId;
    if (!releaseId) {
      handledSharedReleaseIdRef.current = null;
      return;
    }
    if (
      !data ||
      isPlaceholderData ||
      handledSharedReleaseIdRef.current === releaseId
    ) {
      return;
    }
    handledSharedReleaseIdRef.current = releaseId;
    if (releases.some(({ id }) => id === releaseId)) {
      document
        .getElementById(productReleaseElementId(releaseId))
        ?.scrollIntoView({ block: 'start' });
    } else {
      showSnackbar({
        severity: 'warning',
        title: t('ProductRelease.SharedReleaseUnavailable'),
      });
    }
  }, [data, isPlaceholderData, releases, variables.releaseId, t]);

  if (isProductReleasesNotFound(error)) {
    notFound();
  }

  return (
    <div
      className="flex flex-col gap-4"
      aria-busy={isFetchingNextPage || isFetchingPreviousPage}>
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
      {hasPreviousPage && (
        <div
          ref={previousSentinelRef}
          className="flex min-h-px justify-center">
          {isFetchingPreviousPage && (
            <Spinner label={t('ProductRelease.LoadingMore')} />
          )}
        </div>
      )}
      {isFetchPreviousPageError && (
        <div
          role="alert"
          className="flex items-center gap-2">
          <p>{t('ProductRelease.LoadNewerError')}</p>
          <Button
            priority="secondary"
            disabled={isFetchingPreviousPage}
            onClick={fetchNewerReleases}
            {...analyticsId('release_newer_list_refresh')}>
            {t('ProductRelease.LoadMoreRetry')}
          </Button>
        </div>
      )}
      {!data ? (
        <ProductReleaseSkeleton />
      ) : (
        <>
          <ProductReleaseTimeline
            releases={releases}
            draft={draft}
            expandedReleaseId={variables.releaseId}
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
