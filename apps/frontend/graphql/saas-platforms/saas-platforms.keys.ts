import {
  type SaasManagerPlatformFacetsQueryVariables,
  type SaasManagerPlatformsListQueryVariables,
  useSaasManagerPlatformFacetsQuery,
  useSaasManagerPlatformsListQuery,
} from '@graphql/generated';

export const saasPlatformsKeys = {
  all: useSaasManagerPlatformsListQuery.getRootKey,
  list: (variables: SaasManagerPlatformsListQueryVariables) =>
    useSaasManagerPlatformsListQuery.getKey(variables),
};

export const saasPlatformFacetsKeys = {
  all: useSaasManagerPlatformFacetsQuery.getRootKey,
  list: (variables: SaasManagerPlatformFacetsQueryVariables) =>
    useSaasManagerPlatformFacetsQuery.getKey(variables),
};
