import {
  FiligranProduct,
  OrganizationCapability,
  PortalCapability,
  ProductReleaseFieldsFragment,
  ProductReleaseSectionFieldsFragment,
  ServiceDefinitionIdentifier,
  ServiceInstanceItemFragment,
  ServiceRestriction,
  ServiceUserCapabilitiesQuery,
} from '@graphql/generated';

type UserServiceCapability = NonNullable<
  ServiceUserCapabilitiesQuery['userServiceCapabilities']
>['userServiceCapabilities'][number];

export const SERVICE_INSTANCE: ServiceInstanceItemFragment = {
  id: 'releases-service-instance',
  name: 'XTM Platform Releases',
  description: null,
  slug: 'xtm-platform-releases',
  capabilities: [],
  service_definition: {
    identifier: ServiceDefinitionIdentifier.XtmPlatformReleases,
  },
};

export const PLATFORM_ADMIN = {
  capabilities: [{ id: 'bypass', name: PortalCapability.Bypass }],
  selected_org_capabilities: [OrganizationCapability.AdministrateOrganization],
};

export const makeServiceCapabilities = (
  restrictions: ServiceRestriction[]
): ServiceUserCapabilitiesQuery => ({
  userServiceCapabilities: {
    subscription_id: 'releases-subscription',
    userServiceCapabilities: restrictions.map(
      (restriction): UserServiceCapability => ({
        id: `user-service-capability-${restriction}`,
        user_service_id: 'user-service',
        generic_service_capability: null,
        subscription_capability: {
          id: `subscription-capability-${restriction}`,
          service_capability: {
            id: `service-capability-${restriction}`,
            name: restriction,
          },
        },
      })
    ),
  },
});

export const makeSection = (
  product: FiligranProduct,
  overrides?: Partial<ProductReleaseSectionFieldsFragment>
): ProductReleaseSectionFieldsFragment => ({
  id: `section-${product}`,
  product,
  description: '',
  shared_at: null,
  latestVersion: null,
  epics: [],
  ...overrides,
});

export const makeRelease = (
  sections: ProductReleaseSectionFieldsFragment[],
  overrides?: Partial<ProductReleaseFieldsFragment>
): ProductReleaseFieldsFragment => ({
  id: 'release-draft',
  title: 'Next release',
  description: null,
  date: '2026-03-12T10:00:00.000Z',
  sections,
  ...overrides,
});
