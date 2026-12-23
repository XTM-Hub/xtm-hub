import {
  ProductReleasesQueryVariables,
  useActiveUnfinishedEpicsQuery,
  useDraftProductReleaseQuery,
  useInfiniteProductReleasesQuery,
  useProductReleaseTeamsChannelsQuery,
} from '@graphql/generated';

export const productReleaseKeys = {
  draft: useDraftProductReleaseQuery.getKey,
  unfinishedEpics: useActiveUnfinishedEpicsQuery.getRootKey,
  teamsChannels: useProductReleaseTeamsChannelsQuery.getKey,
  all: useInfiniteProductReleasesQuery.getRootKey,
  list: (variables: ProductReleasesQueryVariables) =>
    useInfiniteProductReleasesQuery.getKey(variables),
};
