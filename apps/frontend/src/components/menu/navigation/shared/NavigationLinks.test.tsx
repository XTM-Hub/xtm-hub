import {
  NavigationHighlightLink,
  NavigationLink,
  renderSubLink,
} from '@/components/menu/navigation/shared/NavigationLinks';
import { analyticsProduct } from '@/lib/analytics/analytics.context';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import testRender from '@/utils/test/test-render';
import { Navbar } from '@filigran/design-system';
import { PlatformIdentifier } from '@graphql/generated';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

const LINK_HREF = '/en/link';
const ANALYTICS_ID = 'nav_blog_open';
const LABEL = 'Tableaux de bord personnalisés';
const TestIcon = () => <svg />;

const ROADMAP_HREF =
  '/app/service/xtm_platform_roadmap/U2VydmljZUluc3RhbmNlOjEyMw==';
const ROADMAP_ENCODED_PATH =
  '/app/service/xtm_platform_roadmap/U2VydmljZUluc3RhbmNlOjEyMw%3D%3D';
const ROADMAP_SUBPAGE_PATH = `${ROADMAP_HREF}/feature-voting`;
const ACTIVE_PATHS: [string, string][] = [
  ['the raw path', ROADMAP_HREF],
  ['the encoded path', ROADMAP_ENCODED_PATH],
  ['a subpage', ROADMAP_SUBPAGE_PATH],
];
const SIBLING_PATH = `${ROADMAP_HREF}2`;

const renderInNavbar = (children: ReactNode, collapsed = false) =>
  testRender(
    <Navbar
      aria-label="Menu.MainNavigation"
      collapsed={collapsed}>
      {children}
    </Navbar>
  );

describe('NavigationLink', () => {
  it('should be selected when it is the active page', () => {
    // When
    renderInNavbar(
      <NavigationLink
        href={ROADMAP_HREF}
        icon={TestIcon}
        label={LABEL}
        active
        analyticsId={ANALYTICS_ID}
      />
    );

    // Then
    expect(screen.getByRole('link', { name: LABEL })).toHaveAttribute(
      'aria-current',
      'page'
    );
  });

  it('should not be selected when it is not the active page', () => {
    // When
    renderInNavbar(
      <NavigationLink
        href={ROADMAP_HREF}
        icon={TestIcon}
        label={LABEL}
        active={false}
        analyticsId={ANALYTICS_ID}
      />
    );

    // Then
    expect(screen.getByRole('link', { name: LABEL })).not.toHaveAttribute(
      'aria-current'
    );
  });

  it('should carry its analytics ID on the link', () => {
    // When
    renderInNavbar(
      <NavigationLink
        href={LINK_HREF}
        icon={TestIcon}
        label={LABEL}
        active={false}
        analyticsId={ANALYTICS_ID}
      />
    );

    // Then
    const [attribute, value] = Object.entries(analyticsId(ANALYTICS_ID))[0];
    expect(screen.getByRole('link', { name: LABEL })).toHaveAttribute(
      attribute,
      value
    );
  });

  it('should open an external link in a new tab and announce it', () => {
    // When
    renderInNavbar(
      <NavigationLink
        href="https://academy.example.com"
        icon={TestIcon}
        label={LABEL}
        active={false}
        external
        analyticsId={ANALYTICS_ID}
      />
    );

    // Then
    const link = screen.getByRole('link', {
      name: `${LABEL} Accessibility.OpensInNewTab`,
    });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('should not open an internal link in a new tab', () => {
    // When
    renderInNavbar(
      <NavigationLink
        href={LINK_HREF}
        icon={TestIcon}
        label={LABEL}
        active={false}
        analyticsId={ANALYTICS_ID}
      />
    );

    // Then
    const link = screen.getByRole('link', { name: LABEL });
    expect(link).not.toHaveAttribute('target');
    expect(link).not.toHaveAttribute('rel');
  });

  it('should hide its icon from assistive technology', () => {
    // When
    renderInNavbar(
      <NavigationLink
        href={LINK_HREF}
        icon={TestIcon}
        label={LABEL}
        active={false}
        analyticsId={ANALYTICS_ID}
      />
    );

    // Then
    const icon = screen.getByRole('link', { name: LABEL }).querySelector('svg');
    expect(icon?.parentElement).toHaveAttribute('aria-hidden', 'true');
  });

  it('should name the link through its hidden label when the navbar is collapsed', () => {
    // When
    renderInNavbar(
      <NavigationLink
        href={LINK_HREF}
        icon={TestIcon}
        label={LABEL}
        active={false}
        analyticsId={ANALYTICS_ID}
      />,
      true
    );

    // Then
    expect(screen.getByText(LABEL)).toHaveClass('sr-only');
    expect(screen.getByRole('link', { name: LABEL })).toBeInTheDocument();
  });

  it('should show the label in a tooltip when the collapsed link is hovered', async () => {
    // Given
    renderInNavbar(
      <NavigationLink
        href={LINK_HREF}
        icon={TestIcon}
        label={LABEL}
        active={false}
        analyticsId={ANALYTICS_ID}
      />,
      true
    );

    // When
    await userEvent.hover(screen.getByRole('link', { name: LABEL }));

    // Then
    expect(await screen.findByRole('tooltip')).toHaveTextContent(LABEL);
  });

  it('should keep its label visible when the navbar is expanded', () => {
    // When
    renderInNavbar(
      <NavigationLink
        href={LINK_HREF}
        icon={TestIcon}
        label={LABEL}
        active={false}
        analyticsId={ANALYTICS_ID}
      />
    );

    // Then
    expect(screen.getByText(LABEL)).not.toHaveClass('sr-only');
  });
});

describe('NavigationHighlightLink', () => {
  it('should show its text when the navbar is expanded', () => {
    // When
    renderInNavbar(
      <NavigationHighlightLink
        href={LINK_HREF}
        icon={TestIcon}
        label={LABEL}
        analyticsId={ANALYTICS_ID}
      />
    );

    // Then
    expect(screen.getByRole('link', { name: LABEL })).toHaveAttribute(
      'href',
      LINK_HREF
    );
  });

  // jsdom leaves the aria-label of a nested button out of the link name, which
  // browsers include: the collapsed tests read the name on the button, in the link.
  it('should keep its name without any text in its button when the navbar is collapsed', () => {
    // When
    renderInNavbar(
      <NavigationHighlightLink
        href={LINK_HREF}
        icon={TestIcon}
        label={LABEL}
        analyticsId={ANALYTICS_ID}
      />,
      true
    );

    // Then
    const button = screen.getByRole('button', { name: LABEL });
    expect(button.closest('a')).toHaveAttribute('href', LINK_HREF);
    expect(button).toHaveTextContent(/^$/);
  });

  it('should announce the new tab of a highlighted external link when the navbar is collapsed', () => {
    // When
    renderInNavbar(
      <NavigationHighlightLink
        href="https://filigran.io"
        icon={TestIcon}
        label={LABEL}
        analyticsId={ANALYTICS_ID}
        external
      />,
      true
    );

    // Then
    const link = screen.getByRole('link', {
      name: 'Accessibility.OpensInNewTab',
    });
    expect(link).toContainElement(
      screen.getByRole('button', { name: LABEL })
    );
  });
});

describe('renderSubLink', () => {
  it.each(ACTIVE_PATHS)(
    'should be selected when the current path is %s',
    (_name, currentPath) => {
      // When
      renderInNavbar(
        renderSubLink(
          { href: ROADMAP_HREF, label: LABEL, analyticsId: ANALYTICS_ID },
          currentPath
        )
      );

      // Then
      expect(screen.getByRole('link', { name: LABEL })).toHaveAttribute(
        'aria-current',
        'page'
      );
    }
  );

  it('should not be selected when the current path is a sibling page', () => {
    // When
    renderInNavbar(
      renderSubLink(
        { href: ROADMAP_HREF, label: LABEL, analyticsId: ANALYTICS_ID },
        SIBLING_PATH
      )
    );

    // Then
    expect(screen.getByRole('link', { name: LABEL })).not.toHaveAttribute(
      'aria-current'
    );
  });

  it('should link an internal page through its destination, in the same tab', () => {
    // When
    renderInNavbar(
      renderSubLink(
        { href: LINK_HREF, label: LABEL, analyticsId: ANALYTICS_ID },
        '/en'
      )
    );

    // Then
    const link = screen.getByRole('link', { name: LABEL });
    expect(link).toHaveAttribute('href', LINK_HREF);
    expect(link).not.toHaveAttribute('target');
  });

  it('should open an external link in a new tab and announce it', () => {
    // When
    renderInNavbar(
      renderSubLink(
        {
          href: 'https://docs.example.com',
          label: LABEL,
          analyticsId: ANALYTICS_ID,
          external: true,
        },
        '/en'
      )
    );

    // Then
    const link = screen.getByRole('link', {
      name: `${LABEL} Accessibility.OpensInNewTab`,
    });
    expect(link).toHaveAttribute('href', 'https://docs.example.com');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('should hide the external link icon from assistive technology', () => {
    // When
    renderInNavbar(
      renderSubLink(
        {
          href: 'https://docs.example.com',
          label: LABEL,
          analyticsId: ANALYTICS_ID,
          external: true,
        },
        '/en'
      )
    );

    // Then
    const icon = screen
      .getByRole('link', { name: `${LABEL} Accessibility.OpensInNewTab` })
      .querySelector('svg');
    expect(icon).toHaveAttribute('aria-hidden', 'true');
  });

  it('should render a row without destination disabled and out of the tab order', async () => {
    // Given
    renderInNavbar(renderSubLink({ label: LABEL }, '/en'));

    // When
    await userEvent.tab();

    // Then
    const row = screen.getByText(LABEL).closest('a');
    expect(row).toHaveAttribute('aria-disabled', 'true');
    expect(row).not.toHaveAttribute('href');
    expect(screen.queryByRole('link', { name: LABEL })).not.toBeInTheDocument();
    expect(row).not.toHaveFocus();
  });

  it('should expose the tooltip as the native title of the row', () => {
    // When
    renderInNavbar(
      renderSubLink(
        {
          href: LINK_HREF,
          label: LABEL,
          analyticsId: ANALYTICS_ID,
          tooltip: 'https://platform.example.com',
        },
        '/en'
      )
    );

    // Then
    expect(screen.getByRole('link', { name: LABEL })).toHaveAttribute(
      'title',
      'https://platform.example.com'
    );
  });

  it('should carry the analytics ID and the product of the section on the row', () => {
    // When
    renderInNavbar(
      renderSubLink(
        { href: LINK_HREF, label: LABEL, analyticsId: ANALYTICS_ID },
        '/en',
        PlatformIdentifier.Opencti
      )
    );

    // Then
    const link = screen.getByRole('link', { name: LABEL });
    const [idAttribute, idValue] = Object.entries(analyticsId(ANALYTICS_ID))[0];
    const [productAttribute, productValue] = Object.entries(
      analyticsProduct(PlatformIdentifier.Opencti)
    )[0];
    expect(link).toHaveAttribute(idAttribute, idValue);
    expect(link).toHaveAttribute(productAttribute, productValue);
  });
});
