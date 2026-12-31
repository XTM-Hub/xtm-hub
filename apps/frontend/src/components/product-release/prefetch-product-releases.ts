import { buildProductReleasesVariables } from '@/components/product-release/product-release.utils';
import {
  GraphqlRequestError,
  NOT_FOUND_ERROR_CODE,
} from '@/lib/graphql-fetch.utils';
import { getQueryClient } from '@/lib/query-client';
import { serverGraphqlFetch } from '@/lib/server-graphql-fetch';
import { PUBLIC_PAGE_REVALIDATE_SECONDS } from '@/utils/constant';
import {
  ProductReleasesDocument,
  ProductReleasesQuery,
  ProductReleasesQueryVariables,
} from '@graphql/generated';
import { productReleaseKeys } from '@graphql/product-release/product-release.keys';
import { dehydrate } from '@tanstack/react-query';
import { notFound } from 'next/navigation';

export const prefetchProductReleases = async () => {
  const queryClient = getQueryClient();
  const variables = buildProductReleasesVariables();

  try {
    await queryClient.fetchInfiniteQuery({
      queryKey: productReleaseKeys.list(variables),
      initialPageParam: null,
      pages: 1,
      getNextPageParam: () => undefined,
      queryFn: () =>
        serverGraphqlFetch<ProductReleasesQuery, ProductReleasesQueryVariables>(
          ProductReleasesDocument,
          variables,
          {
            // Must stay cookie-free (anonymous): the result is shared between visitors.
            cache: 'force-cache',
            next: { revalidate: PUBLIC_PAGE_REVALIDATE_SECONDS },
          }
        ),
    });
  } catch (error: unknown) {
    if (
      error instanceof GraphqlRequestError &&
      error.code === NOT_FOUND_ERROR_CODE
    ) {
      notFound();
    }
    throw error;
  }

  return dehydrate(queryClient);
};
