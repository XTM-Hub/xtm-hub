import { DocumentFacetsQuery } from '@graphql/generated';

export interface ServiceListFacetCounts {
  useCase?: Record<string, number>;
  entityType?: Record<string, number>;
  integrationType?: Record<string, number>;
  managerSupported?: Record<string, number>;
  verified?: Record<string, number>;
  solutionCategory?: Record<string, number>;
  licenseType?: Record<string, number>;
}

type FacetData = DocumentFacetsQuery['documentFacets'] | undefined;

// The count of each value of a facet. A value with no result is absent from the facet: the filter shows 0 for it.
export const toFacetCountMap = (
  values: ReadonlyArray<{ value: string; count: number }>
): Record<string, number> =>
  Object.fromEntries(values.map((item) => [item.value, item.count] as const));

/** Single source of truth for turning the GraphQL Facet payload into the
 *  per-filter count maps consumed by both the public and private lists. */
export const toServiceListFacetCounts = (
  facets: FacetData
): ServiceListFacetCounts => ({
  integrationType: toFacetCountMap(facets?.integration_type ?? []),
  licenseType: toFacetCountMap(facets?.license_type ?? []),
  managerSupported: toFacetCountMap(facets?.manager_supported ?? []),
  verified: toFacetCountMap(facets?.verified ?? []),
  solutionCategory: toFacetCountMap(facets?.solution_category ?? []),
  useCase: toFacetCountMap(facets?.use_case ?? []),
  entityType: toFacetCountMap(facets?.entity_type ?? []),
});
