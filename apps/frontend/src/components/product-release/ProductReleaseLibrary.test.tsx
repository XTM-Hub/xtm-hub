import { ProductReleaseLibrary } from '@/components/product-release/ProductReleaseLibrary';
import { useInfiniteScrollSentinel } from '@/hooks/use-infinite-scroll-sentinel';
import testRender from '@/utils/test/test-render';
import { ProductReleasesQuery } from '@graphql/generated';
import { mockProductRelease } from '@graphql/mocks';
import { keepPreviousData } from '@tanstack/react-query';
import { act, screen } from '@testing-library/react';
import {
  notFound,
  ReadonlyURLSearchParams,
  useSearchParams,
} from 'next/navigation';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  useInfiniteProductReleasesQuery: vi.fn(),
  useDraftProductReleaseQuery: vi.fn(),
  showSnackbar: vi.fn(),
}));

vi.mock('@/components/ui/snackbar/snackbar-store', () => ({
  showSnackbar: mocks.showSnackbar,
}));

vi.mock('@graphql/generated', async (importOriginal) => {
  const { mockGeneratedQueryHooks } =
    await import('@/utils/test/mock-generated-query');
  return mockGeneratedQueryHooks(importOriginal, {
    useInfiniteProductReleasesQuery: mocks.useInfiniteProductReleasesQuery,
    useDraftProductReleaseQuery: mocks.useDraftProductReleaseQuery,
  });
});

vi.mock('@/hooks/use-infinite-scroll-sentinel', () => ({
  useInfiniteScrollSentinel: vi.fn(() => vi.fn()),
}));

vi.mock('@/hooks/use-debounced-search', () => ({
  useDebouncedSearch: ({ apply }: { apply: (term: string) => void }) => ({
    onChange: (event: { target: { value: string } }) =>
      apply(event.target.value),
    onClear: () => apply(''),
  }),
}));

const buildPage = (
  titles: string[],
  hasNextPage = false,
  hasPreviousPage = false
): ProductReleasesQuery => ({
  productReleases: {
    totalCount: titles.length,
    edges: titles.map((title, index) => ({
      cursor: `cursor-${title}`,
      node: mockProductRelease({
        id: `release-${index}-${title}`,
        title,
        sections: [],
      }),
    })),
    pageInfo: {
      startCursor: 'cursor-start',
      endCursor: 'cursor-end',
      hasNextPage,
      hasPreviousPage,
    },
  },
});

const givenPages = (
  pages: ProductReleasesQuery[],
  overrides: Record<string, unknown> = {}
) =>
  mocks.useInfiniteProductReleasesQuery.mockReturnValue({
    data: { pages, pageParams: [] },
    fetchNextPage: vi.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
    ...overrides,
  });

const lastQueryOptions = () =>
  mocks.useInfiniteProductReleasesQuery.mock.lastCall?.[2];

const lastSentinels = () => {
  const [next, previous] = vi
    .mocked(useInfiniteScrollSentinel)
    .mock.calls.slice(-2);
  return { next: next!, previous: previous! };
};

describe('ProductReleaseLibrary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useDraftProductReleaseQuery.mockReturnValue({ data: undefined });
    givenPages([buildPage(['Release B', 'Release A'])]);
  });

  it('should list the published releases of every loaded page', () => {
    // Given
    givenPages([buildPage(['Release B']), buildPage(['Release A'])]);

    // When
    testRender(<ProductReleaseLibrary />);

    // Then
    expect(screen.getByText('Release B')).toBeInTheDocument();
    expect(screen.getByText('Release A')).toBeInTheDocument();
  });

  it('should announce a loading status while the first page loads', () => {
    // Given
    mocks.useInfiniteProductReleasesQuery.mockReturnValue({
      data: undefined,
      hasNextPage: false,
      isFetchingNextPage: false,
    });

    // When
    testRender(<ProductReleaseLibrary />);

    // Then
    expect(screen.getByRole('status')).toHaveTextContent('Utils.Loading');
  });

  it('should tell when no release matches', () => {
    // Given
    givenPages([buildPage([])]);

    // When
    testRender(<ProductReleaseLibrary />);

    // Then
    expect(screen.getByText('ProductRelease.Empty')).toBeInTheDocument();
  });

  it('should search the releases on the typed term, keeping the current ones on screen meanwhile', async () => {
    // Given
    const { user } = testRender(<ProductReleaseLibrary />);

    // When
    await user.type(
      screen.getByRole('searchbox', { name: 'GenericActions.Search' }),
      'zero'
    );

    // Then
    expect(lastQueryOptions().placeholderData).toBe(keepPreviousData);
    expect(mocks.useInfiniteProductReleasesQuery.mock.lastCall?.[1]).toEqual({
      first: 10,
      after: null,
      searchTerm: 'zero',
    });
  });

  it('should ask for the next page with the end cursor of the last one', () => {
    // Given
    testRender(<ProductReleaseLibrary />);
    const { getNextPageParam } = lastQueryOptions();

    // When / Then
    expect(getNextPageParam(buildPage(['A'], true))).toEqual({
      after: 'cursor-end',
      releaseId: null,
    });
    expect(getNextPageParam(buildPage(['A'], false))).toBeUndefined();
  });

  it('should fetch the next page when the sentinel comes into view', () => {
    // Given
    const fetchNextPage = vi.fn();
    givenPages([buildPage(['A'], true)], {
      hasNextPage: true,
      fetchNextPage,
    });
    testRender(<ProductReleaseLibrary />);
    const [onReach, enabled] = lastSentinels().next;

    // When
    act(() => onReach());

    // Then
    expect(enabled).toBe(true);
    expect(fetchNextPage).toHaveBeenCalledTimes(1);
  });

  it('should not watch the end of the list while a page is loading or none is left', () => {
    // Given
    givenPages([buildPage(['A'], true)], {
      hasNextPage: true,
      isFetchingNextPage: true,
    });

    // When
    testRender(<ProductReleaseLibrary />);

    // Then
    expect(lastSentinels().next[1]).toBe(false);
    expect(screen.getByText('ProductRelease.LoadingMore')).toBeInTheDocument();
    expect(screen.queryByText('Utils.Loading')).not.toBeInTheDocument();
  });

  it('should stop fetching on its own once the next page failed', () => {
    // Given
    givenPages([buildPage(['A'], true)], {
      hasNextPage: true,
      isFetchNextPageError: true,
    });

    // When
    testRender(<ProductReleaseLibrary />);

    // Then
    expect(lastSentinels().next[1]).toBe(false);
  });

  describe('when the next page failed', () => {
    it('should tell it and offer a retry that fetches the next page again', async () => {
      // Given
      const fetchNextPage = vi.fn();
      givenPages([buildPage(['A'], true)], {
        hasNextPage: true,
        isFetchNextPageError: true,
        fetchNextPage,
      });
      const { user } = testRender(<ProductReleaseLibrary />);

      // When
      await user.click(
        screen.getByRole('button', { name: 'ProductRelease.LoadMoreRetry' })
      );

      // Then
      expect(screen.getByRole('alert')).toHaveTextContent(
        'ProductRelease.LoadMoreError'
      );
      expect(fetchNextPage).toHaveBeenCalledTimes(1);
    });

    it('should disable the retry while the next page is loading', () => {
      // Given
      givenPages([buildPage(['A'], true)], {
        hasNextPage: true,
        isFetchNextPageError: true,
        isFetchingNextPage: true,
      });

      // When
      testRender(<ProductReleaseLibrary />);

      // Then
      expect(
        screen.getByRole('button', { name: 'ProductRelease.LoadMoreRetry' })
      ).toBeDisabled();
    });

    it('should show neither the alert nor the retry otherwise', () => {
      // Given
      givenPages([buildPage(['A'], true)], { hasNextPage: true });

      // When
      testRender(<ProductReleaseLibrary />);

      // Then
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: 'ProductRelease.LoadMoreRetry' })
      ).not.toBeInTheDocument();
    });
  });

  describe('newer releases', () => {
    it('should ask for the newer page with the start cursor of the first one', () => {
      // Given
      testRender(<ProductReleaseLibrary />);
      const { getPreviousPageParam } = lastQueryOptions();

      // When / Then
      expect(getPreviousPageParam(buildPage(['A'], false, true))).toEqual({
        before: 'cursor-start',
        releaseId: null,
      });
      expect(
        getPreviousPageParam(buildPage(['A'], false, false))
      ).toBeUndefined();
    });

    it('should fetch the newer page when the top sentinel comes into view', () => {
      // Given
      const fetchPreviousPage = vi.fn();
      givenPages([buildPage(['A'], false, true)], {
        hasPreviousPage: true,
        fetchPreviousPage,
      });
      testRender(<ProductReleaseLibrary />);
      const [onReach, enabled] = lastSentinels().previous;

      // When
      act(() => onReach());

      // Then
      expect(enabled).toBe(true);
      expect(fetchPreviousPage).toHaveBeenCalledTimes(1);
    });

    it('should not watch the top of the list while the newer page is loading', () => {
      // Given
      givenPages([buildPage(['A'], false, true)], {
        hasPreviousPage: true,
        isFetchingPreviousPage: true,
      });

      // When
      testRender(<ProductReleaseLibrary />);

      // Then
      expect(lastSentinels().previous[1]).toBe(false);
      expect(
        screen.getByText('ProductRelease.LoadingMore')
      ).toBeInTheDocument();
    });

    it('should stop fetching on its own once the newer page failed', () => {
      // Given
      givenPages([buildPage(['A'], false, true)], {
        hasPreviousPage: true,
        isFetchPreviousPageError: true,
      });

      // When
      testRender(<ProductReleaseLibrary />);

      // Then
      expect(lastSentinels().previous[1]).toBe(false);
    });

    it('should tell when the newer page failed and offer a retry that fetches it again', async () => {
      // Given
      const fetchPreviousPage = vi.fn();
      givenPages([buildPage(['A'], false, true)], {
        hasPreviousPage: true,
        isFetchPreviousPageError: true,
        fetchPreviousPage,
      });
      const { user } = testRender(<ProductReleaseLibrary />);

      // When
      await user.click(
        screen.getByRole('button', { name: 'ProductRelease.LoadMoreRetry' })
      );

      // Then
      expect(screen.getByRole('alert')).toHaveTextContent(
        'ProductRelease.LoadNewerError'
      );
      expect(fetchPreviousPage).toHaveBeenCalledTimes(1);
    });

    it('should disable the retry while the newer page is loading', () => {
      // Given
      givenPages([buildPage(['A'], false, true)], {
        hasPreviousPage: true,
        isFetchPreviousPageError: true,
        isFetchingPreviousPage: true,
      });

      // When
      testRender(<ProductReleaseLibrary />);

      // Then
      expect(
        screen.getByRole('button', { name: 'ProductRelease.LoadMoreRetry' })
      ).toBeDisabled();
    });
  });

  describe('shared release', () => {
    const SHARED_RELEASE_TITLE = 'Release B';
    const SHARED_RELEASE_ID = `release-1-${SHARED_RELEASE_TITLE}`;
    const SHARED_PAGE = buildPage([
      'Release C',
      SHARED_RELEASE_TITLE,
      'Release A',
    ]);

    const givenSharedRelease = (releaseId: string) =>
      vi
        .mocked(useSearchParams)
        .mockReturnValue(new ReadonlyURLSearchParams({ releaseId }));

    beforeEach(() => {
      givenSharedRelease(SHARED_RELEASE_ID);
    });

    it('should open the list around the release of the URL', () => {
      // When
      testRender(<ProductReleaseLibrary />);

      // Then
      expect(mocks.useInfiniteProductReleasesQuery.mock.lastCall?.[1]).toEqual({
        first: 10,
        after: null,
        searchTerm: null,
        releaseId: SHARED_RELEASE_ID,
      });
    });

    it('should scroll to the shared release and expand it when it is in the list', () => {
      // Given
      givenPages([SHARED_PAGE]);

      // When
      testRender(<ProductReleaseLibrary />);

      // Then
      const sharedItem = screen
        .getByRole('heading', { level: 2, name: SHARED_RELEASE_TITLE })
        .closest('li');
      expect(
        vi.mocked(HTMLElement.prototype.scrollIntoView).mock.contexts
      ).toEqual([sharedItem]);
      expect(
        screen.getByRole('button', { expanded: true })
      ).toHaveAccessibleName(`SeeLess ${SHARED_RELEASE_TITLE}`);
    });

    it.each([
      { case: 'an unknown release', draft: null },
      {
        case: 'the draft',
        draft: mockProductRelease({ id: 'draft-id', title: 'Draft title' }),
      },
    ])(
      'should tell the release is no longer available and keep the list from the top when the URL names $case',
      ({ draft }) => {
        // Given
        givenSharedRelease('draft-id');
        mocks.useDraftProductReleaseQuery.mockReturnValue({
          data: { draftProductRelease: draft },
        });
        givenPages([SHARED_PAGE]);

        // When
        testRender(<ProductReleaseLibrary showDraft />);

        // Then
        expect(mocks.showSnackbar).toHaveBeenCalledWith({
          severity: 'warning',
          title: 'ProductRelease.SharedReleaseUnavailable',
        });
        expect(HTMLElement.prototype.scrollIntoView).not.toHaveBeenCalled();
      }
    );

    it('should handle the shared release only once when the list is loaded again', () => {
      // Given
      givenSharedRelease('unknown-id');
      givenPages([SHARED_PAGE]);
      const { rerender } = testRender(<ProductReleaseLibrary />);

      // When
      givenPages([buildPage(['Release D', 'Release C'])]);
      rerender(<ProductReleaseLibrary />);

      // Then
      expect(mocks.showSnackbar).toHaveBeenCalledTimes(1);
    });

    it('should expand the shared release again when a typed search is cleared, even after it was collapsed', async () => {
      // Given
      givenPages([SHARED_PAGE]);
      const { user } = testRender(<ProductReleaseLibrary />);
      await user.click(screen.getByRole('button', { expanded: true }));
      const searchbox = screen.getByRole('searchbox', {
        name: 'GenericActions.Search',
      });
      await user.type(searchbox, 'zero');

      // When
      await user.clear(searchbox);

      // Then
      expect(
        screen.getByRole('button', { expanded: true })
      ).toHaveAccessibleName(`SeeLess ${SHARED_RELEASE_TITLE}`);
    });

    it('should scroll to the shared release again when a typed search is cleared', async () => {
      // Given
      givenPages([SHARED_PAGE]);
      const { user } = testRender(<ProductReleaseLibrary />);
      const searchbox = screen.getByRole('searchbox', {
        name: 'GenericActions.Search',
      });
      await user.type(searchbox, 'zero');

      // When
      await user.clear(searchbox);

      // Then
      expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalledTimes(2);
    });
  });

  describe('draft', () => {
    const DRAFT = mockProductRelease({ id: 'draft', title: 'Draft title' });

    it('should pin the draft on top of the releases when the user may read it', () => {
      // Given
      mocks.useDraftProductReleaseQuery.mockReturnValue({
        data: { draftProductRelease: DRAFT },
      });

      // When
      testRender(<ProductReleaseLibrary showDraft />);

      // Then
      expect(screen.getByText('Draft')).toBeInTheDocument();
      const items = screen.getAllByRole('listitem');
      expect(items[0]).toHaveTextContent('Draft title');
      expect(
        mocks.useDraftProductReleaseQuery.mock.lastCall?.[2]
      ).toMatchObject({ enabled: true });
    });

    it('should not request the draft when the user may not read it', () => {
      // Given
      mocks.useDraftProductReleaseQuery.mockReturnValue({
        data: { draftProductRelease: DRAFT },
      });

      // When
      testRender(<ProductReleaseLibrary />);

      // Then
      expect(
        mocks.useDraftProductReleaseQuery.mock.lastCall?.[2]
      ).toMatchObject({ enabled: false });
      expect(screen.queryByText('Draft title')).not.toBeInTheDocument();
    });

    it('should tell when the search matches no published release, keeping the draft', async () => {
      // Given
      mocks.useDraftProductReleaseQuery.mockReturnValue({
        data: { draftProductRelease: DRAFT },
      });
      givenPages([buildPage([])]);
      const { user } = testRender(<ProductReleaseLibrary showDraft />);
      expect(
        screen.queryByText('ProductRelease.Empty')
      ).not.toBeInTheDocument();

      // When
      await user.type(
        screen.getByRole('searchbox', { name: 'GenericActions.Search' }),
        'zero'
      );

      // Then
      expect(screen.getByText('Draft title')).toBeInTheDocument();
      expect(
        await screen.findByText('ProductRelease.Empty')
      ).toBeInTheDocument();
    });

    it('should show nothing when there is no published release and the draft is pinned', () => {
      // Given
      mocks.useDraftProductReleaseQuery.mockReturnValue({
        data: { draftProductRelease: DRAFT },
      });
      givenPages([buildPage([])]);

      // When
      testRender(<ProductReleaseLibrary showDraft />);

      // Then
      expect(screen.getByText('Draft title')).toBeInTheDocument();
      expect(
        screen.queryByText('ProductRelease.Empty')
      ).not.toBeInTheDocument();
    });

    it('should show nothing pinned when there is no draft', () => {
      // Given
      mocks.useDraftProductReleaseQuery.mockReturnValue({
        data: { draftProductRelease: null },
      });

      // When
      testRender(<ProductReleaseLibrary showDraft />);

      // Then
      expect(screen.queryByText('Draft')).not.toBeInTheDocument();
    });
  });

  describe('refused query', () => {
    it('should lead to the not found page when the API refuses the list', () => {
      // Given
      mocks.useInfiniteProductReleasesQuery.mockReturnValue({
        data: undefined,
        error: new Error('NOT_FOUND'),
        hasNextPage: false,
        isFetchingNextPage: false,
      });

      // When
      testRender(<ProductReleaseLibrary />);

      // Then
      expect(notFound).toHaveBeenCalled();
    });

    it('should not lead to the not found page while the list loads', () => {
      // When
      testRender(<ProductReleaseLibrary />);

      // Then
      expect(notFound).not.toHaveBeenCalled();
    });

    it('should let any other failure reach the error boundary, but not a refusal', () => {
      // Given
      testRender(<ProductReleaseLibrary />);
      const { throwOnError } = lastQueryOptions();
      const noData = { state: { data: undefined } };

      // When / Then
      expect(throwOnError(new Error('NOT_FOUND'), noData)).toBe(false);
      expect(throwOnError(new Error('Boom'), noData)).toBe(true);
    });
  });
});
