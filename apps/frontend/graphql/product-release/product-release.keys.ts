import {
  ProductReleaseEpicsQueryVariables,
  useDraftProductReleaseQuery,
  useProductReleaseEpicsQuery,
} from '@graphql/generated';

export const productReleaseKeys = {
  draft: useDraftProductReleaseQuery.getKey,
  epics: (variables: ProductReleaseEpicsQueryVariables) =>
    useProductReleaseEpicsQuery.getKey(variables),
};
