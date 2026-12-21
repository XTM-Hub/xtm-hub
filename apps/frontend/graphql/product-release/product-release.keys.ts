import {
  ProductReleasesQueryVariables,
  useDraftProductReleaseQuery,
  useInfiniteProductReleasesQuery,
} from '@graphql/generated';

export const productReleaseKeys = {
  draft: useDraftProductReleaseQuery.getKey,
  all: useInfiniteProductReleasesQuery.getRootKey,
  list: (variables: ProductReleasesQueryVariables) =>
    useInfiniteProductReleasesQuery.getKey(variables),
};
