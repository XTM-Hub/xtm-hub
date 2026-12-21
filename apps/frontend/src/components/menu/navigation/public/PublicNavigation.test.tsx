import testRender from '@/utils/test/test-render';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { usePathname } from 'next/navigation';
import { describe, expect, it, vi } from 'vitest';
import PublicNavigation from './PublicNavigation';

const ALL_SERVICE_SLUGS = [
  'opencti-custom-dashboards',
  'opencti-custom-views',
  'opencti-integrations',
  'opencti-playbooks',
  'openaev-scenarios',
  'xtm-platform-roadmap',
];

const XTM_ONE_LIVE_DEMO_URL = 'https://demo.xtmone.io/login';
const XTM_ONE_DOCUMENTATION_URL = 'https://filigran.io/docs/xtm-one/';
const ROADMAP_PATH = '/en/cybersecurity-solutions/xtm-platform-roadmap';
const TRIAL_PATH = '/en/cybersecurity-solutions/xtm-platform-trial';

const renderPublicNavigation = (
  open = true,
  visibleServiceSlugs = ALL_SERVICE_SLUGS
) =>
  testRender(
    <PublicNavigation
      open={open}
      visibleServiceSlugs={visibleServiceSlugs}
    />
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

describe('PublicNavigation — open={true}', () => {
  it('renders all section labels in the accordion', () => {
    renderPublicNavigation();

    expect(screen.getByText('MenuLinks.Home')).toBeInTheDocument();
    expect(screen.getByText('Menu.XTMPlatform')).toBeInTheDocument();
    // Hardcoded labels
    expect(screen.getByText('OpenCTI')).toBeInTheDocument();
    expect(screen.getByText('OpenAEV')).toBeInTheDocument();
    expect(screen.getByText('XTM One')).toBeInTheDocument();
    expect(screen.getByText('OpenCRQ')).toBeInTheDocument();
  });

  it('renders bottom links with their labels', () => {
    renderPublicNavigation();

    expect(screen.getByText('Menu.FiligranAcademy')).toBeInTheDocument();
    expect(screen.getByText('Menu.Blog')).toBeInTheDocument();
    expect(screen.getByText('Menu.Slack')).toBeInTheDocument();
    expect(screen.getByText('Menu.XTMPlatformTrial')).toBeInTheDocument();
  });

  it('Home renders as a link, not an accordion trigger', () => {
    renderPublicNavigation();

    // LinkedSection renders a plain <a> (via next/link), not a button with aria-expanded
    const homeLink = screen.getByRole('link', {
      name: 'MenuLinks.Home',
    });
    expect(homeLink).toBeInTheDocument();
    expect(homeLink).not.toHaveAttribute('aria-expanded');
  });

  it('should show the Roadmap link in the XTM Platform section when the section is expanded', async () => {
    // Given
    const user = userEvent.setup();
    renderPublicNavigation();

    // When
    await expandSection(user, 'Menu.XTMPlatform');

    // Then
    const xtmPlatformSection = screen.getByRole('region', {
      name: 'Menu.XTMPlatform',
    });
    const roadmapLink = within(xtmPlatformSection).getByRole('link', {
      name: 'Menu.XTMRoadmap',
    });
    expect(roadmapLink).toHaveAttribute('href', ROADMAP_PATH);
    expect(roadmapLink).toHaveAttribute(
      'data-analytics-id',
      'nav_roadmap_open'
    );
  });

  it('expanding the OpenCTI accordion shows its sub-links', async () => {
    const user = userEvent.setup();
    renderPublicNavigation();

    await expandSection(user, 'OpenCTI');

    expect(screen.getByText('Menu.CustomDashboards')).toBeInTheDocument();
    expect(screen.getByText('Menu.Integrations')).toBeInTheDocument();
    expect(screen.getByText('Menu.LiveDemo')).toBeInTheDocument();
    expect(screen.getByText('Menu.Documentation')).toBeInTheDocument();
  });

  it('expanding the OpenAEV accordion shows its sub-links', async () => {
    const user = userEvent.setup();
    renderPublicNavigation();

    await expandSection(user, 'OpenAEV');

    expect(screen.getByText('Menu.Scenarios')).toBeInTheDocument();
  });

  it('expanding XTM One accordion shows the badge-only AI Catalog entry', async () => {
    const user = userEvent.setup();
    renderPublicNavigation();

    await expandSection(user, 'XTM One');

    expect(screen.getByText('Menu.AICatalog')).toBeInTheDocument();
    expect(screen.getByText('Menu.ComingSoon')).toBeInTheDocument();
  });

  it('should show an external About link with a coming soon badge when the OpenCRQ section is expanded', async () => {
    const user = userEvent.setup();
    renderPublicNavigation();

    await expandSection(user, 'OpenCRQ');

    const aboutLink = screen.getByRole('link', { name: /Menu.About/ });
    expect(aboutLink).toHaveAttribute(
      'href',
      'https://filigran.io/products/opencrq?utm_source=xtm_hub&utm_medium=referral&utm_campaign=sidebar&utm_content=opencrq_about'
    );
    expect(aboutLink).toHaveAttribute('target', '_blank');
    expect(within(aboutLink).getByText('Menu.ComingSoon')).toBeInTheDocument();
  });

  it('should show an external Live Demo link to the XTM One public demo when the XTM One section is expanded', async () => {
    // Given
    const user = userEvent.setup();
    renderPublicNavigation();

    // When
    await expandSection(user, 'XTM One');

    // Then
    const xtmOneSection = screen.getByRole('region', { name: 'XTM One' });
    const liveDemoLink = within(xtmOneSection).getByRole('link', {
      name: /Menu\.LiveDemo/,
    });
    expect(liveDemoLink).toHaveAttribute('href', XTM_ONE_LIVE_DEMO_URL);
    expect(liveDemoLink).toHaveAttribute('target', '_blank');
    expect(liveDemoLink).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('should show an external Documentation link to the XTM One documentation when the XTM One section is expanded', async () => {
    // Given
    const user = userEvent.setup();
    renderPublicNavigation();

    // When
    await expandSection(user, 'XTM One');

    // Then
    const xtmOneSection = screen.getByRole('region', { name: 'XTM One' });
    const documentationLink = within(xtmOneSection).getByRole('link', {
      name: /Menu\.Documentation/,
    });
    expect(documentationLink).toHaveAttribute(
      'href',
      XTM_ONE_DOCUMENTATION_URL
    );
    expect(documentationLink).toHaveAttribute('target', '_blank');
    expect(documentationLink).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('external sub-links have target="_blank" and rel="noopener noreferrer"', async () => {
    const user = userEvent.setup();
    renderPublicNavigation();

    await expandSection(user, 'OpenCTI');

    const liveDemoLinks = screen.getAllByRole('link', {
      name: /Menu\.LiveDemo/,
    });
    // At least one "Live Demo" link should be external
    const externalLink = liveDemoLinks.find(
      (l) => l.getAttribute('target') === '_blank'
    );
    expect(externalLink).toBeDefined();
    expect(externalLink).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('applies active styles to the link matching the current pathname', () => {
    vi.mocked(usePathname).mockReturnValue('/en');
    renderPublicNavigation();

    const homeLink = screen.getByRole('link', {
      name: 'MenuLinks.Home',
    });
    // Active class contains bg-filigran-brand-primary-transparency-10
    expect(homeLink).toHaveClass('bg-filigran-brand-primary-transparency-10');
  });

  it.each([
    { page: 'the roadmap', path: ROADMAP_PATH, expanded: 'true' },
    { page: 'the trial', path: TRIAL_PATH, expanded: 'false' },
  ])(
    'should set the XTM Platform section aria-expanded to $expanded when the current page is $page',
    ({ path, expanded }) => {
      // Given
      vi.mocked(usePathname).mockReturnValue(path);

      // When
      renderPublicNavigation();

      // Then
      expect(
        screen.getByRole('button', { name: 'Menu.XTMPlatform' })
      ).toHaveAttribute('aria-expanded', expanded);
    }
  );

  it('locale is injected into internal link hrefs', async () => {
    const user = userEvent.setup();
    renderPublicNavigation();

    await expandSection(user, 'OpenCTI');

    const dashboardsLink = screen.getByRole('link', {
      name: 'Menu.CustomDashboards',
    });
    expect(dashboardsLink).toHaveAttribute(
      'href',
      '/en/cybersecurity-solutions/opencti-custom-dashboards'
    );
  });

  it('XTM One badge-only entry renders without a link', async () => {
    const user = userEvent.setup();
    renderPublicNavigation();

    await expandSection(user, 'XTM One');

    const aiCatalogText = screen.getByText('Menu.AICatalog');
    // Rendered as a <span>, not a link
    expect(aiCatalogText.closest('a')).toBeNull();
  });

  it('omits service entries whose slug is not visible', async () => {
    const user = userEvent.setup();
    renderPublicNavigation(
      true,
      ALL_SERVICE_SLUGS.filter(
        (slug) =>
          slug !== 'opencti-custom-views' && slug !== 'xtm-platform-roadmap'
      )
    );

    await expandSection(user, 'OpenCTI');

    expect(screen.queryByText('Menu.CustomViews')).not.toBeInTheDocument();
    expect(screen.queryByText('Menu.XTMPlatform')).not.toBeInTheDocument();
    expect(screen.getByText('Menu.CustomDashboards')).toBeInTheDocument();
    expect(screen.getByText('Menu.Integrations')).toBeInTheDocument();
  });

  it('keeps non-service entries when no service is visible', async () => {
    const user = userEvent.setup();
    renderPublicNavigation(true, []);

    await expandSection(user, 'OpenCTI');

    expect(screen.getByText('Menu.Documentation')).toBeInTheDocument();
    expect(screen.getByText('Menu.FiligranAcademy')).toBeInTheDocument();
    expect(screen.queryByText('Menu.CustomDashboards')).not.toBeInTheDocument();
  });
});

describe('PublicNavigation — open={false}', () => {
  it('renders section buttons with aria-labels for accessibility', () => {
    renderPublicNavigation(false);

    expect(screen.getByRole('button', { name: 'OpenCTI' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'OpenAEV' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'XTM One' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'OpenCRQ' })).toBeInTheDocument();
  });

  it('section labels are visually hidden (sr-only) in closed mode', () => {
    renderPublicNavigation(false);

    // Bottom links use PublicLinkMenu which renders the label with sr-only when closed
    const academyLabel = screen.getByText('Menu.FiligranAcademy');
    expect(academyLabel.className).toContain('sr-only');
  });

  it('Home renders as a link with aria-label in closed mode', () => {
    renderPublicNavigation(false);

    const homeLink = screen.getByRole('link', {
      name: 'MenuLinks.Home',
    });
    expect(homeLink).toBeInTheDocument();
  });

  it('hovering a closed section button opens the popover with sub-links', async () => {
    const user = userEvent.setup();
    renderPublicNavigation(false);

    const openctiButton = screen.getByRole('button', { name: 'OpenCTI' });
    await user.hover(openctiButton);

    await waitFor(() => {
      expect(screen.getByText('Menu.Documentation')).toBeInTheDocument();
    });
  });

  it('moving the mouse away from a closed section closes the popover', async () => {
    const user = userEvent.setup();
    renderPublicNavigation(false);

    const openctiButton = screen.getByRole('button', { name: 'OpenCTI' });
    await user.hover(openctiButton);

    await waitFor(() => {
      expect(screen.getByText('Menu.Documentation')).toBeInTheDocument();
    });

    await user.unhover(openctiButton);

    await waitFor(() => {
      expect(screen.queryByText('Menu.Documentation')).not.toBeInTheDocument();
    });
  });

  it('does not show product Start Free Trial entries in public navigation', async () => {
    const user = userEvent.setup();
    renderPublicNavigation(false);

    const openctiButton = screen.getByRole('button', { name: 'OpenCTI' });
    await user.hover(openctiButton);

    await waitFor(() => {
      expect(screen.queryByText('Menu.StartFreeTrial')).not.toBeInTheDocument();
    });
  });
});
