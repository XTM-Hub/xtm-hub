import { prefetchProductReleases } from '@/components/product-release/prefetch-product-releases';
import {
  GraphqlRequestError,
  NOT_FOUND_ERROR_CODE,
} from '@/lib/graphql-fetch.utils';
import { serverGraphqlFetch } from '@/lib/server-graphql-fetch';
import { productReleaseKeys } from '@graphql/product-release/product-release.keys';
import { notFound } from 'next/navigation';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/server-graphql-fetch', () => ({
  serverGraphqlFetch: vi.fn(),
}));

const NOT_FOUND_SENTINEL = new Error('NEXT_NOT_FOUND');
const PAGE = {
  productReleases: {
    totalCount: 0,
    edges: [],
    pageInfo: {
      startCursor: null,
      endCursor: null,
      hasNextPage: false,
      hasPreviousPage: false,
    },
  },
};

describe('prefetchProductReleases', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(serverGraphqlFetch).mockResolvedValue(PAGE);
  });

  it('should dehydrate the first page under the key the library reads', async () => {
    // When
    const state = await prefetchProductReleases();

    // Then
    expect(state.queries).toHaveLength(1);
    expect(state.queries[0].queryKey).toEqual(
      productReleaseKeys.list({
        first: 10,
        after: null,
        before: undefined,
        searchTerm: null,
        releaseId: undefined,
      })
    );
    expect(state.queries[0].state.data).toEqual({
      pages: [PAGE],
      pageParams: [null],
    });
  });

  it('should fetch it for every visitor through the shared data cache', async () => {
    // When
    await prefetchProductReleases();

    // Then
    expect(serverGraphqlFetch).toHaveBeenCalledWith(
      expect.stringContaining('productReleases'),
      { first: 10, after: null, searchTerm: null },
      expect.objectContaining({ cache: 'force-cache' })
    );
  });

  it('should lead to the not found page when the API answers not found', async () => {
    // Given
    vi.mocked(serverGraphqlFetch).mockRejectedValue(
      new GraphqlRequestError('Not found', NOT_FOUND_ERROR_CODE)
    );
    vi.mocked(notFound).mockImplementationOnce(() => {
      throw NOT_FOUND_SENTINEL;
    });

    // When
    const result = prefetchProductReleases();

    // Then
    await expect(result).rejects.toBe(NOT_FOUND_SENTINEL);
  });

  it('should rethrow any other failure', async () => {
    // Given
    const failure = new GraphqlRequestError('Boom', 'INTERNAL_SERVER_ERROR');
    vi.mocked(serverGraphqlFetch).mockRejectedValue(failure);

    // When
    const result = prefetchProductReleases();

    // Then
    await expect(result).rejects.toBe(failure);
    expect(notFound).not.toHaveBeenCalled();
  });
});
