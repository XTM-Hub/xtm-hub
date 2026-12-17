import PrivateNavigation from '@/components/menu/navigation/private/PrivateNavigation';
import { usePrivateNavigation } from '@/components/menu/navigation/private/use-private-navigation';
import { ANALYTICS_ID_ATTRIBUTE } from '@/lib/analytics/analytics.consts';
import { APP_PATH } from '@/utils/path/constant';
import testRender, { testRenderHook } from '@/utils/test/test-render';
import { Navbar } from '@filigran/design-system';
import {
  OrganizationCapability,
  PlatformTrialStatusQuery,
  PortalCapability,
  RegisteredPlatformsListQuery,
  ServiceDefinitionIdentifier,
  ServiceInstancesListQuery,
} from '@graphql/generated';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { usePathname } from 'next/navigation';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const graphqlMocks = vi.hoisted(() => ({
  useServiceInstancesListQuery: Object.assign(vi.fn(), {
    getKey: vi.fn((_variables: unknown) => ['ServiceInstancesList']),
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
    getKey: vi.fn((_variables: unknown) => ['PlatformTrialStatus']),
    getRootKey: vi.fn(() => ['PlatformTrialStatus']),
  }),
}));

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

const privateNavigationServiceInstancesResponse: ServiceInstancesListQuery = {
  __typename: 'Query',
  serviceInstances: {
    __typename: 'ServiceConnection',
    edges: [
      {
        __typename: 'ServiceInstanceEdge',
        node: {
          __typename: 'ServiceInstance',
          id: 'service-instance-custom-dashboards',
          name: 'Custom dashboards',
          service_definition: {
            __typename: 'ServiceDefinition',
            identifier: ServiceDefinitionIdentifier.OpenctiCustomDashboards,
          },
          links: [],
        },
      },
      {
        __typename: 'ServiceInstanceEdge',
        node: {
          __typename: 'ServiceInstance',
          id: 'service-instance-integrations',
          name: 'Integrations',
          service_definition: {
            __typename: 'ServiceDefinition',
            identifier: ServiceDefinitionIdentifier.OpenctiIntegrations,
          },
          links: [],
        },
      },
      {
        __typename: 'ServiceInstanceEdge',
        node: {
          __typename: 'ServiceInstance',
          id: 'service-instance-openaev-scenarios',
          name: 'Scenarios',
          service_definition: {
            __typename: 'ServiceDefinition',
            identifier: ServiceDefinitionIdentifier.OpenaevScenarios,
          },
          links: [],
        },
      },
    ],
  },
};

const privateNavigationRegisteredPlatformsResponse: RegisteredPlatformsListQuery =
  {
    __typename: 'Query',
    registeredPlatforms: [
      {
        __typename: 'RegisteredPlatform',
        title: 'OpenCTI Alpha Platform',
        url: 'https://opencti.example.com',
        identifier: ServiceDefinitionIdentifier.OpenctiRegistration,
        subscription: {
          __typename: 'SubscriptionModel',
          service_instance: {
            __typename: 'ServiceInstance',
            id: 'service-instance-opencti-alpha',
          },
        },
      },
      {
        __typename: 'RegisteredPlatform',
        title: 'OpenAEV Alpha Platform',
        url: 'https://openaev.example.com',
        identifier: ServiceDefinitionIdentifier.OpenaevRegistration,
        subscription: {
          __typename: 'SubscriptionModel',
          service_instance: {
            __typename: 'ServiceInstance',
            id: 'service-instance-openaev-alpha',
          },
        },
      },
    ],
  };

const privateNavigationPlatformTrialStatusResponse: PlatformTrialStatusQuery = {
  platformTrialStatus: {
    __typename: 'PlatformTrialStatus',
    isBlacklisted: false,
    hub_status: null,
    end_date: null,
  },
};

const TEST_SELECTED_ORGANIZATION_ID = 'org-test-456';

type NavigationRenderOptions = NonNullable<Parameters<typeof testRender>[1]>;

const renderNavigation = (
  collapsed: boolean,
  options?: NavigationRenderOptions
) =>
  testRender(
    <Navbar
      aria-label="Menu.MainNavigation"
      collapsed={collapsed}>
      <PrivateNavigation />
    </Navbar>,
    options
  );

const expandSection = async (
  user: ReturnType<typeof userEvent.setup>,
  name: string
) => {
  const trigger = screen.getByRole('button', { name });
  await user.click(trigger);
  await waitFor(() => {
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });
  return trigger;
};

const mockNavigationQueries = () => {
  graphqlMocks.useServiceInstancesListQuery.mockReturnValue({
    data: privateNavigationServiceInstancesResponse,
  });
  graphqlMocks.useRegisteredPlatformsListQuery.mockReturnValue({
    data: privateNavigationRegisteredPlatformsResponse,
  });
  graphqlMocks.usePlatformTrialStatusQuery.mockReturnValue({
    data: privateNavigationPlatformTrialStatusResponse,
    isLoading: false,
    isPending: false,
  });
};

describe('PrivateNavigation component — expanded navbar', () => {
  beforeEach(mockNavigationQueries);

  it('renders section labels and bottom links in accordion mode', () => {
    renderNavigation(false);

    expect(screen.getByText('Home')).toBeInTheDocument();
    expect(screen.getByText('OpenCTI')).toBeInTheDocument();
    expect(screen.getByText('OpenAEV')).toBeInTheDocument();
    expect(screen.getByText('XTM One')).toBeInTheDocument();
    expect(screen.getByText('OpenCRQ')).toBeInTheDocument();

    expect(screen.getByText('FiligranAcademy')).toBeInTheDocument();
    expect(screen.getByText('Blog')).toBeInTheDocument();
    expect(screen.getByText('Slack')).toBeInTheDocument();

    expect(screen.getAllByRole('separator')).toHaveLength(2);
  });

  it('renders My team and Settings after Slack with a dedicated separator', async () => {
    const user = userEvent.setup();

    renderNavigation(false, {
      me: {
        capabilities: [{ name: PortalCapability.Bypass } as never],
        selected_org_capabilities: [
          OrganizationCapability.AdministrateOrganization,
        ],
      },
    });

    const slackLink = screen.getByRole('link', {
      name: 'Slack Accessibility.OpensInNewTab',
    });
    const usersLink = screen.getByRole('link', {
      name: 'MyTeam',
    });

    expect(
      slackLink.compareDocumentPosition(usersLink) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(usersLink).toHaveAttribute('href', `/${APP_PATH}/manage/user`);
    expect(screen.getAllByRole('separator')).toHaveLength(2);

    await expandSection(user, 'Settings');

    const settings = screen.getByRole('button', { name: 'Settings' });
    expect(settings).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'SettingsAccess' })
    ).toBeInTheDocument();
  });

  it('renders each settings group as a nested submenu listing its links', async () => {
    const user = userEvent.setup();
    renderNavigation(false, {
      me: { capabilities: [{ name: PortalCapability.Bypass } as never] },
    });

    await expandSection(user, 'Settings');
    await user.click(screen.getByRole('button', { name: 'SettingsAccess' }));

    expect(
      await screen.findByRole('menuitem', { name: 'Security' })
    ).toHaveAttribute('href', `/${APP_PATH}/admin/user`);
    expect(screen.getByRole('menuitem', { name: 'Parameters' })).toBeVisible();

    await user.click(
      screen.getByRole('button', { name: 'SettingsManagement' })
    );

    expect(
      await screen.findByRole('menuitem', { name: 'Trials' })
    ).toHaveAttribute('href', `/${APP_PATH}/admin/manage-trials`);
  });

  it('tags each settings group trigger with its own analytics ID', async () => {
    const user = userEvent.setup();
    renderNavigation(false, {
      me: { capabilities: [{ name: PortalCapability.Bypass } as never] },
    });

    await expandSection(user, 'Settings');

    const triggerIds = Object.fromEntries(
      ['SettingsAccess', 'SettingsCommunity', 'SettingsManagement'].map(
        (name) => [
          name,
          screen
            .getByRole('button', { name })
            .getAttribute(ANALYTICS_ID_ATTRIBUTE),
        ]
      )
    );
    expect(triggerIds).toEqual({
      SettingsAccess: 'nav_settings_access_toggle',
      SettingsCommunity: 'nav_settings_community_toggle',
      SettingsManagement: 'nav_settings_management_toggle',
    });
  });

  it('renders a settings group of a single link as a plain row', async () => {
    const user = userEvent.setup();
    renderNavigation(false, {
      me: { capabilities: [{ name: PortalCapability.ReadTrials } as never] },
    });

    await expandSection(user, 'Settings');

    expect(screen.getByRole('link', { name: 'Trials' })).toHaveAttribute(
      'href',
      `/${APP_PATH}/admin/manage-trials`
    );
    expect(
      screen.queryByRole('button', { name: 'SettingsManagement' })
    ).not.toBeInTheDocument();
    expect(screen.queryByText('SettingsAccess')).not.toBeInTheDocument();
    expect(screen.queryByText('SettingsCommunity')).not.toBeInTheDocument();
  });

  it('renders Home as a link, not as an accordion trigger', () => {
    renderNavigation(false);

    const homeLink = screen.getByRole('link', {
      name: 'Home',
    });
    expect(homeLink).toBeInTheDocument();
    expect(homeLink).not.toHaveAttribute('aria-expanded');
  });

  it('expands OpenCTI accordion and renders expected sub-links', async () => {
    const user = userEvent.setup();
    renderNavigation(false);

    await expandSection(user, 'OpenCTI');

    expect(screen.getByText('CustomDashboards')).toBeInTheDocument();
    expect(screen.getByText('Integrations')).toBeInTheDocument();
    expect(screen.getByText('LiveDemo')).toBeInTheDocument();
    expect(screen.getByText('Documentation')).toBeInTheDocument();
  });

  it('omits services the user cannot access instead of rendering a disabled entry', async () => {
    const user = userEvent.setup();
    renderNavigation(false);

    await expandSection(user, 'OpenCTI');

    expect(screen.queryByText('Playbooks')).not.toBeInTheDocument();
    expect(screen.queryByText('CustomViews')).not.toBeInTheDocument();
  });

  it('renders external OpenCTI links with target and rel attributes', async () => {
    const user = userEvent.setup();
    renderNavigation(false);

    await expandSection(user, 'OpenCTI');

    const liveDemoLink = screen.getByRole('link', {
      name: 'LiveDemo Accessibility.OpensInNewTab',
    });
    expect(liveDemoLink).toHaveAttribute('target', '_blank');
    expect(liveDemoLink).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('selects the Home link when the current pathname matches it', () => {
    vi.mocked(usePathname).mockReturnValue(`/${APP_PATH}`);
    renderNavigation(false);

    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute(
      'aria-current',
      'page'
    );
  });

  it('selects the OpenCTI section and its My product row when a connected platform is the current page', async () => {
    const user = userEvent.setup();
    vi.mocked(usePathname).mockReturnValue(
      '/app/service/opencti_registration/service-instance-opencti-alpha'
    );
    renderNavigation(false);

    expect(screen.getByRole('button', { name: 'OpenCTI' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    const myProductTrigger = screen.getByRole('button', {
      name: 'MyProduct',
    });
    expect(myProductTrigger).toHaveAttribute('aria-current', 'page');

    await user.click(myProductTrigger);

    expect(
      await screen.findByRole('menuitem', { name: 'OpenCTI Alpha Platform' })
    ).toHaveAttribute('aria-current', 'page');
  });

  it('renders the nested MyProduct submenu with the platform links and no count', async () => {
    const user = userEvent.setup();
    renderNavigation(false);

    await expandSection(user, 'OpenCTI');

    const myProductTrigger = screen.getByRole('button', {
      name: 'MyProduct',
    });
    expect(within(myProductTrigger).queryByText('1')).not.toBeInTheDocument();

    await user.click(myProductTrigger);

    const platformLink = await screen.findByRole('menuitem', {
      name: 'OpenCTI Alpha Platform',
    });
    expect(platformLink).toHaveAttribute(
      'href',
      '/app/service/opencti_registration/service-instance-opencti-alpha'
    );
    expect(platformLink).toHaveAttribute(
      'title',
      'https://opencti.example.com'
    );
  });

  it('renders the AI Catalog entry of XTM One as a disabled row without a badge', async () => {
    const user = userEvent.setup();
    renderNavigation(false);

    await expandSection(user, 'XTM One');

    const aiCatalogRow = screen.getByText('AICatalog').closest('a');
    expect(aiCatalogRow).toHaveAttribute('aria-disabled', 'true');
    expect(aiCatalogRow).not.toHaveAttribute('href');
    expect(screen.queryByText('ComingSoon')).not.toBeInTheDocument();
  });

  it('renders the OpenCRQ About entry as a plain external link without a badge', async () => {
    const user = userEvent.setup();
    renderNavigation(false);

    await expandSection(user, 'OpenCRQ');

    const aboutLink = screen.getByRole('link', {
      name: 'About Accessibility.OpensInNewTab',
    });
    expect(aboutLink).toHaveAttribute('target', '_blank');
    expect(aboutLink).not.toHaveAttribute('aria-disabled');
    expect(screen.queryByText('ComingSoon')).not.toBeInTheDocument();
  });
});

describe('PrivateNavigation component — collapsed navbar', () => {
  beforeEach(mockNavigationQueries);

  it('renders section buttons and keeps Home as link', () => {
    renderNavigation(true);

    expect(screen.getByRole('button', { name: 'OpenCTI' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'OpenAEV' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'XTM One' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'OpenCRQ' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
  });

  it('renders bottom link labels as sr-only in collapsed mode', () => {
    renderNavigation(true);

    const academyLabel = screen.getByText('FiligranAcademy');
    expect(academyLabel.className).toContain('sr-only');
  });

  it('keeps footer settings as a flyout in collapsed mode when visible', async () => {
    const user = userEvent.setup();
    renderNavigation(true, {
      me: {
        capabilities: [{ name: PortalCapability.Bypass } as never],
      },
    });

    const settingsButton = screen.getByRole('button', { name: 'Settings' });
    await user.hover(settingsButton);

    await waitFor(() => {
      expect(
        screen.getByRole('menuitem', { name: 'SettingsAccess' })
      ).toBeInTheDocument();
    });

    await user.unhover(settingsButton);

    await waitFor(() => {
      expect(
        screen.queryByRole('menuitem', { name: 'SettingsAccess' })
      ).not.toBeInTheDocument();
    });
  });

  it('shows and hides OpenCTI flyout links on hover/unhover', async () => {
    const user = userEvent.setup();
    renderNavigation(true);

    const openctiButton = screen.getByRole('button', { name: 'OpenCTI' });
    await user.hover(openctiButton);

    await waitFor(() => {
      expect(
        screen.getByRole('menuitem', { name: 'CustomDashboards' })
      ).toBeInTheDocument();
    });

    await user.unhover(openctiButton);

    await waitFor(() => {
      expect(
        screen.queryByRole('menuitem', { name: 'CustomDashboards' })
      ).not.toBeInTheDocument();
    });
  });
});

describe('PrivateNavigation hook behavior', () => {
  beforeEach(() => {
    graphqlMocks.useServiceInstancesListQuery.mockReturnValue({
      data: privateNavigationServiceInstancesResponse,
    });
    graphqlMocks.useRegisteredPlatformsListQuery.mockReturnValue({
      data: privateNavigationRegisteredPlatformsResponse,
    });
    graphqlMocks.usePlatformTrialStatusQuery.mockReturnValue({
      data: privateNavigationPlatformTrialStatusResponse,
      isLoading: false,
      isPending: false,
    });
  });

  it('should not render admin panel without capabilities', async () => {
    renderNavigation(false);

    expect(screen.queryByText('MenuLinks.Settings')).not.toBeInTheDocument();
  });

  it('builds private service links using fetched service instance ids', () => {
    const { result } = testRenderHook(() => usePrivateNavigation(), {
      me: { selected_organization_id: TEST_SELECTED_ORGANIZATION_ID },
    });

    const openctiSection = result.current.sections.find(
      (section) => section.key === 'opencti'
    );
    const openaevSection = result.current.sections.find(
      (section) => section.key === 'openaev'
    );

    const customDashboardsLink = openctiSection?.links.find((link) =>
      link.href?.includes('opencti_custom_dashboards')
    );
    const integrationsLink = openctiSection?.links.find((link) =>
      link.href?.includes('opencti_integrations')
    );
    const scenariosLink = openaevSection?.links.find((link) =>
      link.href?.includes('openaev_scenarios')
    );

    expect(customDashboardsLink?.href).toBe(
      '/app/service/opencti_custom_dashboards/service-instance-custom-dashboards'
    );
    expect(integrationsLink?.href).toBe(
      '/app/service/opencti_integrations/service-instance-integrations'
    );
    expect(scenariosLink?.href).toBe(
      '/app/service/openaev_scenarios/service-instance-openaev-scenarios'
    );
  });

  it('builds MyProduct nested entries with subLinks', () => {
    const { result } = testRenderHook(() => usePrivateNavigation(), {
      me: { selected_organization_id: TEST_SELECTED_ORGANIZATION_ID },
    });

    const openctiSection = result.current.sections.find(
      (section) => section.key === 'opencti'
    );

    const myProductLink = openctiSection?.links.find(
      (link) => link.label === 'MyProduct'
    );

    expect(myProductLink?.subLinks?.[0]).toEqual({
      label: 'OpenCTI Alpha Platform',
      href: '/app/service/opencti_registration/service-instance-opencti-alpha',
      analyticsId: 'nav_connected_platform_open',
      tooltip: 'https://opencti.example.com',
    });
  });

  it('renders MyProduct without a count in the collapsed flyout', async () => {
    const user = userEvent.setup();
    renderNavigation(true);

    await user.hover(screen.getByRole('button', { name: 'OpenCTI' }));

    const myProductTrigger = await screen.findByRole('menuitem', {
      name: 'MyProduct',
    });
    expect(myProductTrigger).not.toHaveTextContent('1');

    await user.click(myProductTrigger);

    expect(
      await screen.findByRole('menuitem', { name: 'OpenCTI Alpha Platform' })
    ).toBeInTheDocument();
  });

  it('renders plural MyProduct label when a section has more than one linked platform', async () => {
    const user = userEvent.setup();

    graphqlMocks.useServiceInstancesListQuery.mockReturnValue({
      data: {
        ...privateNavigationServiceInstancesResponse,
      },
    });
    graphqlMocks.useRegisteredPlatformsListQuery.mockReturnValue({
      data: {
        ...privateNavigationRegisteredPlatformsResponse,
        registeredPlatforms: [
          ...privateNavigationRegisteredPlatformsResponse.registeredPlatforms,
          {
            __typename: 'RegisteredPlatform',
            title: 'OpenCTI Beta Platform',
            url: 'https://opencti-beta.example.com',
            identifier: ServiceDefinitionIdentifier.OpenctiRegistration,
            subscription: {
              __typename: 'SubscriptionModel',
              service_instance: {
                __typename: 'ServiceInstance',
                id: 'service-instance-opencti-beta',
              },
            },
          },
        ],
      },
    });

    renderNavigation(false);

    await expandSection(user, 'OpenCTI');

    expect(
      await screen.findByRole('button', { name: 'MyProducts' })
    ).toBeInTheDocument();
  });
});
