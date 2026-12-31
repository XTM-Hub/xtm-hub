import { PortalContext } from '@/components/me/AppPortalContext';
import { PortalUser } from '@/components/me/portal-user.utils';
import {
  getPrivateNavigationRegisteredPlatformsByIdentifier,
  getPrivateNavigationServiceHrefs,
} from '@/components/menu/navigation/private/private-navigation.utils';
import { usePrivateNavigation } from '@/components/menu/navigation/private/use-private-navigation';
import { findActiveSectionKey } from '@/components/menu/navigation/shared/navigation-path.utils';
import { portalGraphqlClient } from '@/lib/graphql-client';
import { APP_PATH, XTM_PLATFORM_TRIAL_PATH } from '@/utils/path/constant';
import {
  OrderingMode,
  OrganizationCapability,
  PlatformIdentifier,
  PortalCapability,
  ServiceDefinitionIdentifier,
  ServiceInstanceFilterKey,
  ServiceInstanceOrdering,
} from '@graphql/generated';
import { renderHook } from '@testing-library/react';
import { createElement, PropsWithChildren } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const graphqlMocks = vi.hoisted(() => ({
  useServiceInstancesListQuery: Object.assign(vi.fn(), {
    getKey: vi.fn((variables: unknown) => ['ServiceInstancesList', variables]),
    getRootKey: vi.fn(() => ['ServiceInstancesList']),
  }),
  useRegisteredPlatformsListQuery: Object.assign(vi.fn(), {
    getKey: vi.fn((variables?: unknown) =>
      variables === undefined
        ? ['RegisteredPlatformsList']
        : ['RegisteredPlatformsList', variables]
    ),
    getRootKey: vi.fn(() => ['RegisteredPlatformsList']),
  }),
  usePlatformTrialStatusQuery: Object.assign(vi.fn(), {
    getKey: vi.fn((variables: unknown) => ['PlatformTrialStatus', variables]),
    getRootKey: vi.fn(() => ['PlatformTrialStatus']),
  }),
}));

const XTM_ONE_LIVE_DEMO_URL = 'https://demo.xtmone.io/login';
const XTM_ONE_DOCUMENTATION_URL = 'https://filigran.io/docs/xtm-one/';
const ROADMAP_HREF = '/app/service/xtm_platform_roadmap/roadmap-1';
const RELEASES_HREF = '/app/service/xtm_platform_releases/releases-1';
const ROADMAP_LINK = {
  href: ROADMAP_HREF,
  label: 'XTMRoadmap',
  analyticsId: 'nav_roadmap_open',
};
const RELEASES_LINK = {
  href: RELEASES_HREF,
  label: 'XTMReleases',
  analyticsId: 'nav_releases_open',
};

vi.mock('@graphql/generated', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@graphql/generated')>();

  return {
    ...actual,
    useServiceInstancesListQuery: graphqlMocks.useServiceInstancesListQuery,
    useRegisteredPlatformsListQuery:
      graphqlMocks.useRegisteredPlatformsListQuery,
    usePlatformTrialStatusQuery: graphqlMocks.usePlatformTrialStatusQuery,
  };
});

vi.mock(
  '@/components/menu/navigation/private/private-navigation.utils',
  () => ({
    getPrivateNavigationServiceHrefs: vi.fn(),
    getPrivateNavigationRegisteredPlatformsByIdentifier: vi.fn(),
  })
);

vi.mock('@/lib/graphql-client', () => ({
  portalGraphqlClient: { _mock: 'portalGraphqlClient' },
}));

type RenderOptions = {
  selectedOrganizationId?: string;
  capabilities?: PortalCapability[];
  organizationCapabilities?: OrganizationCapability[];
  selectedOrganizationPersonalSpace?: boolean;
};

const buildHasCapability = (capabilities: PortalCapability[]) => {
  return (capability: PortalCapability) =>
    capabilities.includes(PortalCapability.Bypass) ||
    capabilities.includes(capability);
};

const buildHasOrganizationCapability = (
  capabilities: OrganizationCapability[]
) => {
  return (capability: OrganizationCapability) =>
    capabilities.includes(capability);
};

const renderUsePrivateNavigation = ({
  selectedOrganizationId,
  capabilities = [],
  organizationCapabilities = [],
  selectedOrganizationPersonalSpace = false,
}: RenderOptions = {}) => {
  const me = selectedOrganizationId
    ? ({
        selected_organization_id: selectedOrganizationId,
        organizations: [
          {
            id: selectedOrganizationId,
            personal_space: selectedOrganizationPersonalSpace,
          },
        ],
      } as Partial<PortalUser> as PortalUser)
    : undefined;

  const wrapper = ({ children }: PropsWithChildren) =>
    createElement(
      PortalContext.Provider,
      {
        value: {
          me,
          isPersonalSpace: selectedOrganizationPersonalSpace,
          hasCapability: buildHasCapability(capabilities),
          hasOrganizationCapability: buildHasOrganizationCapability(
            organizationCapabilities
          ),
        },
      },
      children
    );

  return renderHook(() => usePrivateNavigation(), { wrapper });
};

const getSection = (
  sections: ReturnType<typeof usePrivateNavigation>['sections'],
  key: string
) => sections.find((section) => section.key === key);

const getFooterSection = (
  footerSections: ReturnType<
    typeof usePrivateNavigation
  >['footerSections'] = [],
  key: string
) => footerSections.find((section) => section.key === key);

describe('usePrivateNavigation', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(getPrivateNavigationServiceHrefs).mockReturnValue(new Map());
    vi.mocked(
      getPrivateNavigationRegisteredPlatformsByIdentifier
    ).mockReturnValue([]);

    graphqlMocks.useServiceInstancesListQuery.mockReturnValue({
      data: undefined,
    });

    graphqlMocks.useRegisteredPlatformsListQuery.mockReturnValue({
      data: undefined,
    });

    graphqlMocks.usePlatformTrialStatusQuery.mockReturnValue({
      data: {
        platformTrialStatus: {
          isBlacklisted: false,
          hub_status: null,
          end_date: null,
        },
      },
      isLoading: false,
      isPending: false,
      isError: false,
    });
  });

  it('returns base sections and bottom links with translated labels', () => {
    const { result } = renderUsePrivateNavigation({
      selectedOrganizationId: 'org-1',
    });

    expect(result.current.sections.map((section) => section.key)).toEqual([
      'home',
      'opencti',
      'openaev',
      'xtm-one',
      'opencrq',
    ]);
    expect(
      result.current.footerSections?.map((section) => section.key)
    ).toEqual(['users']);
    expect(result.current.bottomLinks).toEqual([
      {
        key: 'filigran-academy',
        analyticsId: 'nav_academy_open',
        href: 'https://academy.filigran.io/',
        icon: expect.any(Function),
        label: 'FiligranAcademy',
        external: true,
      },
      {
        key: 'filigran-blog',
        analyticsId: 'nav_blog_open',
        href: 'https://filigran.io/blog?utm_source=xtm_hub&utm_medium=referral&utm_campaign=sidebar&utm_content=blog',
        icon: expect.any(Function),
        label: 'Blog',
        external: true,
      },
      {
        key: 'slack',
        analyticsId: 'nav_slack_join',
        href: 'https://filigran-community.slack.com',
        icon: expect.any(Function),
        label: 'Slack',
        external: true,
      },
      {
        key: 'xtm-platform-trial',
        analyticsId: 'nav_trial_open',
        href: `/${APP_PATH}/service/xtm-platform-trial`,
        icon: expect.any(Function),
        label: 'XTMPlatformTrial',
        highlight: true,
      },
    ]);
  });

  it('should return an external About link without a badge when building the OpenCRQ section', () => {
    const { result } = renderUsePrivateNavigation({
      selectedOrganizationId: 'org-1',
    });

    const opencrqSection = getSection(result.current.sections, 'opencrq');

    expect(opencrqSection?.label).toBe('OpenCRQ');
    expect(opencrqSection?.links).toEqual([
      {
        href: 'https://filigran.io/products/opencrq?utm_source=xtm_hub&utm_medium=referral&utm_campaign=sidebar&utm_content=opencrq_about',
        label: 'About',
        external: true,
        analyticsId: 'nav_product_about_open',
      },
    ]);
  });

  it('should return the AI Catalog of the XTM One section as an entry without link or badge', () => {
    // Given / When
    const { result } = renderUsePrivateNavigation({
      selectedOrganizationId: 'org-1',
    });

    // Then
    const xtmOneSection = getSection(result.current.sections, 'xtm-one');
    expect(xtmOneSection?.links.at(-1)).toEqual({ label: 'AICatalog' });
  });

  it('should return an external Live Demo link to the XTM One public demo as the first link when building the XTM One section', () => {
    // Given / When
    const { result } = renderUsePrivateNavigation({
      selectedOrganizationId: 'org-1',
    });

    // Then
    const xtmOneSection = getSection(result.current.sections, 'xtm-one');
    expect(xtmOneSection?.links[0]).toEqual({
      href: XTM_ONE_LIVE_DEMO_URL,
      label: 'LiveDemo',
      external: true,
      analyticsId: 'nav_live_demo_open',
    });
  });

  it('should return an external Documentation link to the XTM One documentation after the Live Demo link when building the XTM One section', () => {
    // Given / When
    const { result } = renderUsePrivateNavigation({
      selectedOrganizationId: 'org-1',
    });

    // Then
    const xtmOneSection = getSection(result.current.sections, 'xtm-one');
    expect(xtmOneSection?.links[1]).toEqual({
      href: XTM_ONE_DOCUMENTATION_URL,
      label: 'Documentation',
      external: true,
      analyticsId: 'nav_documentation_open',
    });
  });

  it('should scope the XTM One section to the XTM One Hub service pages', () => {
    // Given / When
    const { result } = renderUsePrivateNavigation({
      selectedOrganizationId: 'org-1',
    });

    // Then
    const xtmOneSection = getSection(result.current.sections, 'xtm-one');
    expect(xtmOneSection?.pathPrefix).toBe(`/${APP_PATH}/service/xtmone`);
  });

  it('hides the xtm-platform-trial bottom link when organization is blacklisted', () => {
    graphqlMocks.usePlatformTrialStatusQuery.mockReturnValue({
      data: {
        platformTrialStatus: {
          isBlacklisted: true,
          hub_status: null,
          end_date: null,
        },
      },
      isLoading: false,
      isPending: false,
    });

    const { result } = renderUsePrivateNavigation({
      selectedOrganizationId: 'org-1',
    });

    expect(result.current.bottomLinks.map((link) => link.key)).not.toContain(
      'xtm-platform-trial'
    );
  });

  it('adds settings as a footer section when user is authorized', () => {
    const { result } = renderUsePrivateNavigation({
      selectedOrganizationId: 'org-1',
      capabilities: [PortalCapability.Bypass],
    });

    expect(result.current.sections.map((section) => section.key)).toEqual([
      'home',
      'opencti',
      'openaev',
      'xtm-one',
      'opencrq',
    ]);
    expect(
      result.current.footerSections?.map((section) => section.key)
    ).toEqual(['users', 'settings']);
  });

  it('hides settings footer section when user has no authorized settings links', () => {
    const { result } = renderUsePrivateNavigation({
      selectedOrganizationId: 'org-1',
      capabilities: [],
    });

    expect(
      getFooterSection(result.current.footerSections, 'settings')
    ).toBeUndefined();
  });

  it.each`
    capabilities                                                                                           | expectedSettingsLabels
    ${[PortalCapability.Bypass]}                                                                           | ${['Organization', 'Parameters', 'Roles', 'Security', 'VotingRound', 'NewsFeed', 'Competitors', 'CSMBoard', 'RegisteredPlatforms', 'ServiceCatalog', 'Trials']}
    ${[PortalCapability.ReadTrials]}                                                                       | ${['Trials']}
    ${[PortalCapability.ReadSaasMetrics]}                                                                  | ${['CSMBoard']}
    ${[PortalCapability.ReadOrganizationMembers]}                                                          | ${['Organization']}
    ${[PortalCapability.ModifyCompetitors]}                                                                | ${['Competitors']}
    ${[PortalCapability.ReadTrials, PortalCapability.ModifyCompetitors]}                                   | ${['Competitors', 'Trials']}
    ${[PortalCapability.ReadTrials, PortalCapability.ReadSaasMetrics, PortalCapability.ModifyCompetitors]} | ${['Competitors', 'CSMBoard', 'Trials']}
  `(
    'filters settings links according to portal capabilities $capabilities',
    ({ capabilities, expectedSettingsLabels }) => {
      const { result } = renderUsePrivateNavigation({
        selectedOrganizationId: 'org-1',
        capabilities,
      });

      const settingsSection = getSection(result.current.sections, 'settings');
      const settingsFooterSection = getFooterSection(
        result.current.footerSections,
        'settings'
      );

      expect(settingsSection).toBeUndefined();
      expect(settingsFooterSection?.links.map((link) => link.label)).toEqual(
        expectedSettingsLabels
      );
    }
  );

  it('gives each settings group its own analytics ID', () => {
    const { result } = renderUsePrivateNavigation({
      selectedOrganizationId: 'org-1',
      capabilities: [PortalCapability.Bypass],
    });

    const settingsFooterSection = getFooterSection(
      result.current.footerSections,
      'settings'
    );

    const groupIds = new Map(
      settingsFooterSection?.links.map(({ group }) => [
        group?.label,
        group?.analyticsId,
      ])
    );
    expect(Object.fromEntries(groupIds)).toEqual({
      SettingsAccess: 'nav_settings_access_toggle',
      SettingsCommunity: 'nav_settings_community_toggle',
      SettingsManagement: 'nav_settings_management_toggle',
    });
  });

  it('groups settings links under Access, Community and Management', () => {
    const { result } = renderUsePrivateNavigation({
      selectedOrganizationId: 'org-1',
      capabilities: [PortalCapability.Bypass],
    });

    const settingsFooterSection = getFooterSection(
      result.current.footerSections,
      'settings'
    );

    expect(
      settingsFooterSection?.links.map(({ label, group }) => [
        group?.label,
        label,
      ])
    ).toEqual([
      ['SettingsAccess', 'Organization'],
      ['SettingsAccess', 'Parameters'],
      ['SettingsAccess', 'Roles'],
      ['SettingsAccess', 'Security'],
      ['SettingsCommunity', 'VotingRound'],
      ['SettingsCommunity', 'NewsFeed'],
      ['SettingsManagement', 'Competitors'],
      ['SettingsManagement', 'CSMBoard'],
      ['SettingsManagement', 'RegisteredPlatforms'],
      ['SettingsManagement', 'ServiceCatalog'],
      ['SettingsManagement', 'Trials'],
    ]);
  });

  it.each([
    {
      services: 'the roadmap and the releases',
      serviceHrefs: [
        [ServiceDefinitionIdentifier.XtmPlatformRoadmap, ROADMAP_HREF],
        [ServiceDefinitionIdentifier.XtmPlatformReleases, RELEASES_HREF],
      ] as const,
      expectedLinks: [ROADMAP_LINK, RELEASES_LINK],
    },
    {
      services: 'the roadmap only',
      serviceHrefs: [
        [ServiceDefinitionIdentifier.XtmPlatformRoadmap, ROADMAP_HREF],
      ] as const,
      expectedLinks: [ROADMAP_LINK],
    },
  ])(
    'should list $services in the XTM Platform section, right after Home, when the API returns them',
    ({ serviceHrefs, expectedLinks }) => {
      // Given
      vi.mocked(getPrivateNavigationServiceHrefs).mockReturnValue(
        new Map<ServiceDefinitionIdentifier, string>(serviceHrefs)
      );

      // When
      const { result } = renderUsePrivateNavigation({
        selectedOrganizationId: 'org-1',
      });

      // Then
      expect(result.current.sections[1]).toMatchObject({
        key: 'xtm-platform',
        label: 'XTMPlatform',
        analyticsId: 'nav_xtm_platform_section_toggle',
        links: expectedLinks,
      });
    }
  );

  it.each([
    { page: 'the roadmap', path: ROADMAP_HREF, isActive: true },
    { page: 'the releases', path: RELEASES_HREF, isActive: true },
    { page: 'the trial', path: XTM_PLATFORM_TRIAL_PATH, isActive: false },
  ])(
    'should set the XTM Platform section active state to $isActive when the current page is $page',
    ({ path, isActive }) => {
      // Given
      vi.mocked(getPrivateNavigationServiceHrefs).mockReturnValue(
        new Map([
          [ServiceDefinitionIdentifier.XtmPlatformRoadmap, ROADMAP_HREF],
        ])
      );

      // When
      const { result } = renderUsePrivateNavigation({
        selectedOrganizationId: 'org-1',
      });

      // Then
      expect(
        findActiveSectionKey(result.current.sections, path) === 'xtm-platform'
      ).toBe(isActive);
    }
  );

  it.each([
    {
      selectedOrganizationId: 'org-1',
      expectedEnabled: true,
      expectedOrganizationId: 'org-1',
    },
    {
      selectedOrganizationId: undefined,
      expectedEnabled: false,
      expectedOrganizationId: '',
    },
  ])(
    'calls GraphQL hooks with expected variables for selected org $selectedOrganizationId',
    ({ selectedOrganizationId, expectedEnabled, expectedOrganizationId }) => {
      renderUsePrivateNavigation({ selectedOrganizationId });

      const expectedServiceVariables = {
        count: 50,
        orderBy: ServiceInstanceOrdering.Ordering,
        orderMode: OrderingMode.Asc,
        filters: [
          {
            key: ServiceInstanceFilterKey.ServiceDefinitionIdentifier,
            value: [
              ServiceDefinitionIdentifier.OpenctiCustomDashboards,
              ServiceDefinitionIdentifier.OpenctiCustomViews,
              ServiceDefinitionIdentifier.OpenctiIntegrations,
              ServiceDefinitionIdentifier.OpenctiPlaybooks,
              ServiceDefinitionIdentifier.OpenaevScenarios,
              ServiceDefinitionIdentifier.XtmPlatformRoadmap,
              ServiceDefinitionIdentifier.XtmPlatformReleases,
            ],
          },
        ],
        searchTerm: null,
      };
      const expectedTrialVariables = {
        organizationId: expectedOrganizationId,
      };

      expect(graphqlMocks.useServiceInstancesListQuery).toHaveBeenCalledWith(
        portalGraphqlClient,
        expectedServiceVariables,
        {
          queryKey: ['ServiceInstancesList', expectedServiceVariables],
        }
      );

      expect(graphqlMocks.useRegisteredPlatformsListQuery).toHaveBeenCalledWith(
        portalGraphqlClient,
        {
          input: {
            identifier: null,
            onlyActive: true,
            onlyTrial: null,
            hasDeployedResources: null,
          },
        },
        {
          queryKey: [
            'RegisteredPlatformsList',
            {
              input: {
                identifier: null,
                onlyActive: true,
                onlyTrial: null,
                hasDeployedResources: null,
              },
            },
          ],
        }
      );

      expect(graphqlMocks.usePlatformTrialStatusQuery).toHaveBeenCalledWith(
        portalGraphqlClient,
        expectedTrialVariables,
        {
          enabled: expectedEnabled,
          queryKey: ['PlatformTrialStatus', expectedTrialVariables],
        }
      );
    }
  );

  it('includes MyProduct nested links as first link in OpenCTI and OpenAEV sections when registrations exist', () => {
    vi.mocked(getPrivateNavigationRegisteredPlatformsByIdentifier)
      .mockReturnValueOnce([
        {
          serviceInstanceId: 'opencti-service-instance-id',
          title: 'OpenCTI Production Platform',
          url: 'https://opencti.example.com',
        },
      ])
      .mockReturnValueOnce([
        {
          serviceInstanceId: 'openaev-service-instance-id',
          title: 'OpenAEV Production Platform',
          url: 'https://openaev.example.com',
        },
      ]);

    const { result } = renderUsePrivateNavigation({
      selectedOrganizationId: 'org-1',
    });

    const openctiSection = getSection(result.current.sections, 'opencti');
    const openaevSection = getSection(result.current.sections, 'openaev');

    expect(openctiSection?.links[0]).toEqual({
      label: 'MyProduct',
      analyticsId: 'nav_my_products_section_toggle',
      subLinks: [
        {
          label: 'OpenCTI Production Platform',
          href: '/app/service/opencti_registration/opencti-service-instance-id',
          analyticsId: 'nav_connected_platform_open',
          tooltip: 'https://opencti.example.com',
        },
      ],
    });

    expect(openaevSection?.links[0]).toEqual({
      label: 'MyProduct',
      analyticsId: 'nav_my_products_section_toggle',
      subLinks: [
        {
          label: 'OpenAEV Production Platform',
          href: '/app/service/openaev_registration/openaev-service-instance-id',
          analyticsId: 'nav_connected_platform_open',
          tooltip: 'https://openaev.example.com',
        },
      ],
    });
  });

  it('links XTM One registered platforms to their Hub details page', () => {
    vi.mocked(
      getPrivateNavigationRegisteredPlatformsByIdentifier
    ).mockImplementation((_queryData, platformIdentifier) =>
      platformIdentifier === PlatformIdentifier.Xtmone
        ? [
            {
              serviceInstanceId: 'xtmone-service-instance-id',
              title: 'XTM One Production Platform',
              url: 'https://xtmone.example.com',
            },
          ]
        : []
    );

    const { result } = renderUsePrivateNavigation({
      selectedOrganizationId: 'org-1',
    });

    const xtmOneSection = getSection(result.current.sections, 'xtm-one');

    expect(xtmOneSection?.links[0]).toEqual({
      label: 'MyProduct',
      analyticsId: 'nav_my_products_section_toggle',
      subLinks: [
        {
          label: 'XTM One Production Platform',
          href: '/app/service/xtmone_registration/xtmone-service-instance-id',
          analyticsId: 'nav_connected_platform_open',
          tooltip: 'https://xtmone.example.com',
        },
      ],
    });
  });

  it('uses plural MyProduct label when more than one platform is linked', () => {
    vi.mocked(getPrivateNavigationRegisteredPlatformsByIdentifier)
      .mockReturnValueOnce([
        {
          serviceInstanceId: 'opencti-service-instance-id-1',
          title: 'OpenCTI Production Platform 1',
          url: 'https://opencti-1.example.com',
        },
        {
          serviceInstanceId: 'opencti-service-instance-id-2',
          title: 'OpenCTI Production Platform 2',
          url: 'https://opencti-2.example.com',
        },
      ])
      .mockReturnValueOnce([]);

    const { result } = renderUsePrivateNavigation({
      selectedOrganizationId: 'org-1',
    });

    const openctiSection = getSection(result.current.sections, 'opencti');

    expect(openctiSection?.links[0]).toMatchObject({
      label: 'MyProducts',
    });
  });

  it('hides MyProduct links when no registration exists for a section', () => {
    const { result } = renderUsePrivateNavigation({
      selectedOrganizationId: 'org-1',
    });

    const openctiSection = getSection(result.current.sections, 'opencti');
    const openaevSection = getSection(result.current.sections, 'openaev');

    expect(
      openctiSection?.links.some((link) => link.label === 'MyProduct')
    ).toBe(false);
    expect(
      openctiSection?.links.some((link) => link.label === 'MyProducts')
    ).toBe(false);
    expect(
      openaevSection?.links.some((link) => link.label === 'MyProduct')
    ).toBe(false);
    expect(
      openaevSection?.links.some((link) => link.label === 'MyProducts')
    ).toBe(false);
  });

  it.each`
    organizationCapabilities
    ${[OrganizationCapability.AdministrateOrganization]}
    ${[OrganizationCapability.ManageAccess]}
  `(
    'shows Users and Settings as footer sections when org capability allows it',
    ({ organizationCapabilities }) => {
      const { result } = renderUsePrivateNavigation({
        selectedOrganizationId: 'org-1',
        capabilities: [PortalCapability.Bypass],
        organizationCapabilities,
        selectedOrganizationPersonalSpace: false,
      });

      expect(result.current.sections.map((section) => section.key)).toEqual([
        'home',
        'opencti',
        'openaev',
        'xtm-one',
        'opencrq',
      ]);
      expect(
        result.current.footerSections?.map((section) => section.key)
      ).toEqual(['users', 'settings']);

      const usersSection = getFooterSection(
        result.current.footerSections,
        'users'
      );
      const settingsSection = getFooterSection(
        result.current.footerSections,
        'settings'
      );

      expect(usersSection).toMatchObject({
        key: 'users',
        label: 'MyTeam',
        href: `/${APP_PATH}/manage/user`,
        pathPrefix: `/${APP_PATH}/manage/user`,
      });
      expect(getSection(result.current.sections, 'users')).toBeUndefined();
      expect(
        settingsSection?.links.some((link) => link.label === 'MyTeam')
      ).toBe(false);
    }
  );

  it('hides Users footer section when selected organization is a personal space', () => {
    const { result } = renderUsePrivateNavigation({
      selectedOrganizationId: 'org-1',
      organizationCapabilities: [
        OrganizationCapability.AdministrateOrganization,
      ],
      selectedOrganizationPersonalSpace: true,
      capabilities: [PortalCapability.Bypass],
    });

    expect(
      getFooterSection(result.current.footerSections, 'users')
    ).toBeUndefined();
  });

  it('should show the My team footer section to a member without capability', () => {
    // When
    const { result } = renderUsePrivateNavigation({
      selectedOrganizationId: 'org-1',
      selectedOrganizationPersonalSpace: false,
    });

    // Then
    expect(
      getFooterSection(result.current.footerSections, 'users')
    ).toMatchObject({
      key: 'users',
      label: 'MyTeam',
      href: `/${APP_PATH}/manage/user`,
    });
  });

  it('should hide the My team footer section when the selected organization is a personal space', () => {
    // When
    const { result } = renderUsePrivateNavigation({
      selectedOrganizationId: 'org-1',
      selectedOrganizationPersonalSpace: true,
    });

    // Then
    expect(
      getFooterSection(result.current.footerSections, 'users')
    ).toBeUndefined();
  });
});
