import {
  BottomLink,
  SectionConfig,
} from '@/components/menu/navigation/shared/navigation.type';
import { SharedNavigation } from '@/components/menu/navigation/shared/SharedNavigation';
import testRender from '@/utils/test/test-render';
import { Navbar } from '@filigran/design-system';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { usePathname } from 'next/navigation';
import { describe, expect, it, vi } from 'vitest';

const TestIcon = () => <svg />;
const OPENCTI_PATH = '/app/service/opencti';
const OPENAEV_PATH = '/app/service/openaev';
const OPENCTI_ABOUT_PATH = `${OPENCTI_PATH}/about`;
const OPENAEV_ABOUT_PATH = `${OPENAEV_PATH}/about`;
const SETTINGS_PATH = '/app/admin';
const SETTINGS_PAGE_PATH = `${SETTINGS_PATH}/users`;
const OUTSIDE_PATH = '/app/profile';
const NESTED_PATH = `${OPENCTI_PATH}/library/abc`;
const SIBLING_NESTED_PATH = `${OPENCTI_PATH}/library/def`;

const sections: SectionConfig[] = [
  {
    key: 'opencti',
    label: 'OpenCTI',
    icon: TestIcon,
    pathPrefix: OPENCTI_PATH,
    analyticsId: 'nav_opencti_section_toggle',
    links: [
      {
        label: 'Libraries',
        analyticsId: 'nav_opencti_section_toggle',
        subLinks: [
          {
            href: NESTED_PATH,
            label: 'Library',
            analyticsId: 'nav_blog_open',
          },
          {
            href: SIBLING_NESTED_PATH,
            label: 'Other library',
            analyticsId: 'nav_blog_open',
          },
        ],
      },
      {
        href: OPENCTI_ABOUT_PATH,
        label: 'About',
        analyticsId: 'nav_blog_open',
      },
    ],
  },
  {
    key: 'openaev',
    label: 'OpenAEV',
    icon: TestIcon,
    pathPrefix: OPENAEV_PATH,
    analyticsId: 'nav_openaev_section_toggle',
    links: [
      {
        href: OPENAEV_ABOUT_PATH,
        label: 'AEV about',
        analyticsId: 'nav_blog_open',
      },
    ],
  },
];

const footerSections: SectionConfig[] = [
  {
    key: 'settings',
    label: 'Settings',
    icon: TestIcon,
    pathPrefix: SETTINGS_PATH,
    analyticsId: 'nav_settings_section_toggle',
    links: [
      {
        href: SETTINGS_PAGE_PATH,
        label: 'Users settings',
        analyticsId: 'nav_blog_open',
      },
    ],
  },
];

const BLOG_PATH = '/app/blog';
const bottomLinks: BottomLink[] = [
  {
    key: 'blog',
    href: BLOG_PATH,
    icon: TestIcon,
    label: 'Blog',
    analyticsId: 'nav_blog_open',
  },
];

const renderNavigation = (currentPath: string, collapsed = false) => {
  vi.mocked(usePathname).mockReturnValue(currentPath);
  const navigation = (isCollapsed: boolean) => (
    <Navbar
      aria-label="Menu.MainNavigation"
      collapsed={isCollapsed}>
      <SharedNavigation
        sections={sections}
        footerSections={footerSections}
        bottomLinks={bottomLinks}
      />
    </Navbar>
  );
  const { rerender } = testRender(navigation(collapsed));

  return {
    navigateTo: (path: string) => {
      vi.mocked(usePathname).mockReturnValue(path);
      rerender(navigation(collapsed));
    },
    setCollapsed: (isCollapsed: boolean) => {
      collapsed = isCollapsed;
      rerender(navigation(isCollapsed));
    },
  };
};

describe('SharedNavigation', () => {
  it('should open only the section of the current page when the page is inside a section', () => {
    // Given
    renderNavigation(OPENCTI_ABOUT_PATH);

    // When the navigation is rendered

    // Then
    expect(screen.getByRole('link', { name: 'About' })).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'AEV about' })
    ).not.toBeInTheDocument();
  });

  it('should open the footer section when the current page is inside it', () => {
    // Given
    renderNavigation(SETTINGS_PAGE_PATH);

    // When the navigation is rendered

    // Then
    expect(
      screen.getByRole('link', { name: 'Users settings' })
    ).toBeInTheDocument();
  });

  it('should keep every section closed when the current page is outside them', () => {
    // Given
    renderNavigation(OUTSIDE_PATH);

    // When the navigation is rendered

    // Then
    expect(
      screen.queryByRole('link', { name: 'About' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'AEV about' })
    ).not.toBeInTheDocument();
  });

  it('should close the other sections when the user opens one', async () => {
    // Given
    renderNavigation(OPENCTI_ABOUT_PATH);

    // When
    await userEvent.click(screen.getByRole('button', { name: 'OpenAEV' }));

    // Then
    expect(screen.getByRole('link', { name: 'AEV about' })).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'About' })
    ).not.toBeInTheDocument();
  });

  it('should close the section of the current page when the user clicks its header', async () => {
    // Given
    renderNavigation(OPENCTI_ABOUT_PATH);

    // When
    await userEvent.click(screen.getByRole('button', { name: 'OpenCTI' }));

    // Then
    expect(
      screen.queryByRole('link', { name: 'About' })
    ).not.toBeInTheDocument();
  });

  it('should keep the section closed when the user closed it and navigates inside it', async () => {
    // Given
    const { navigateTo } = renderNavigation(OPENCTI_ABOUT_PATH);
    await userEvent.click(screen.getByRole('button', { name: 'OpenCTI' }));

    // When
    navigateTo(NESTED_PATH);

    // Then
    expect(
      screen.queryByRole('link', { name: 'About' })
    ).not.toBeInTheDocument();
  });

  it('should open the other section when the navigation moves into it', () => {
    // Given
    const { navigateTo } = renderNavigation(OPENCTI_ABOUT_PATH);

    // When
    navigateTo(OPENAEV_ABOUT_PATH);

    // Then
    expect(screen.getByRole('link', { name: 'AEV about' })).toBeInTheDocument();
  });

  it('should keep the previous section open when the navigation leaves every section', () => {
    // Given
    const { navigateTo } = renderNavigation(OPENCTI_ABOUT_PATH);

    // When
    navigateTo(OUTSIDE_PATH);

    // Then
    expect(screen.getByRole('link', { name: 'About' })).toBeInTheDocument();
  });

  it('should select the section row when the current page is one of its links', () => {
    // Given
    renderNavigation(OPENCTI_ABOUT_PATH);

    // When the navigation is rendered

    // Then
    expect(screen.getByRole('button', { name: 'OpenCTI' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(screen.getByRole('button', { name: 'OpenAEV' })).not.toHaveAttribute(
      'aria-current'
    );
  });

  it('should select the footer section row when the current page is inside it', () => {
    // Given
    renderNavigation(SETTINGS_PAGE_PATH);

    // When the navigation is rendered

    // Then
    expect(screen.getByRole('button', { name: 'Settings' })).toHaveAttribute(
      'aria-current',
      'page'
    );
  });

  it('should select the nested group and the section when the current page is one of its sublinks', () => {
    // Given
    renderNavigation(NESTED_PATH);

    // When the navigation is rendered

    // Then
    expect(screen.getByRole('button', { name: 'Libraries' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(screen.getByRole('button', { name: 'OpenCTI' })).toHaveAttribute(
      'aria-current',
      'page'
    );
  });

  it('should list the sublinks of a nested group in its panel', async () => {
    // Given
    renderNavigation(NESTED_PATH);

    // When
    await userEvent.click(screen.getByRole('button', { name: 'Libraries' }));

    // Then
    expect(
      await screen.findByRole('menuitem', { name: 'Library' })
    ).toHaveAttribute('aria-current', 'page');
    expect(
      screen.getByRole('menuitem', { name: 'Other library' })
    ).toHaveAttribute('href', SIBLING_NESTED_PATH);
  });

  it('should show the section of the current page open when the collapsed navigation is expanded', () => {
    // Given
    const { setCollapsed } = renderNavigation(OPENCTI_ABOUT_PATH, true);

    // When
    setCollapsed(false);

    // Then
    expect(screen.getByRole('link', { name: 'About' })).toBeInTheDocument();
  });

  it('should close the open section when the navigation is collapsed', () => {
    // Given
    const { setCollapsed } = renderNavigation(OPENCTI_ABOUT_PATH);

    // When
    setCollapsed(true);

    // Then
    expect(
      screen.queryByRole('menuitem', { name: 'About' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'About' })
    ).not.toBeInTheDocument();
  });

  it('should open no flyout when the navigation loads collapsed on a section page', () => {
    // Given / When
    renderNavigation(OPENCTI_ABOUT_PATH, true);

    // Then
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('should not open the flyout of the section the navigation moves into while collapsed', () => {
    // Given
    const { navigateTo } = renderNavigation(OUTSIDE_PATH, true);

    // When
    navigateTo(OPENAEV_ABOUT_PATH);

    // Then
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'OpenAEV' })).toHaveAttribute(
      'aria-current',
      'page'
    );
  });

  it('should list the links of a section in a flyout when the collapsed section is clicked', async () => {
    // Given
    renderNavigation(OUTSIDE_PATH, true);

    // When
    await userEvent.click(screen.getByRole('button', { name: 'OpenAEV' }));

    // Then
    expect(
      await screen.findByRole('menuitem', { name: 'AEV about' })
    ).toHaveAttribute('href', OPENAEV_ABOUT_PATH);
  });

  it('should close the flyout when one of its links is clicked and not reopen it on the route change', async () => {
    // Given
    const { navigateTo } = renderNavigation(OUTSIDE_PATH, true);
    await userEvent.click(screen.getByRole('button', { name: 'OpenAEV' }));
    await userEvent.click(
      await screen.findByRole('menuitem', { name: 'AEV about' })
    );

    // When
    navigateTo(OPENAEV_ABOUT_PATH);

    // Then
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it.each([
    ['its page', BLOG_PATH, 'page'],
    ['a subpage', `${BLOG_PATH}/post`, 'page'],
    ['a sibling page', `${BLOG_PATH}-archive`, undefined],
  ])(
    'should handle the bottom link as %s of the current page',
    (_name, currentPath, expected) => {
      // When
      renderNavigation(currentPath);

      // Then
      const link = screen.getByRole('link', { name: 'Blog' });
      if (expected) {
        expect(link).toHaveAttribute('aria-current', expected);
      } else {
        expect(link).not.toHaveAttribute('aria-current');
      }
    }
  );

  it('should name the main navigation landmark', () => {
    // When
    renderNavigation(OUTSIDE_PATH);

    // Then
    expect(
      screen.getByRole('navigation', { name: 'Menu.MainNavigation' })
    ).toBeInTheDocument();
  });
});

describe('SharedNavigation outside a Navbar, as in the mobile sheets', () => {
  const renderBare = (currentPath: string) => {
    vi.mocked(usePathname).mockReturnValue(currentPath);
    testRender(
      <nav aria-label="Menu.MainNavigation">
        <SharedNavigation
          sections={sections}
          footerSections={footerSections}
          bottomLinks={bottomLinks}
        />
      </nav>
    );
  };

  it('should open the section of the current page and render its links', () => {
    // When
    renderBare(OPENCTI_ABOUT_PATH);

    // Then
    expect(screen.getByRole('link', { name: 'About' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'OpenCTI' })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
  });

  it('should open another section when the user clicks its header', async () => {
    // Given
    renderBare(OUTSIDE_PATH);

    // When
    await userEvent.click(screen.getByRole('button', { name: 'OpenAEV' }));

    // Then
    expect(screen.getByRole('link', { name: 'AEV about' })).toBeInTheDocument();
  });

  it('should reach the links of a nested group', async () => {
    // Given
    renderBare(NESTED_PATH);

    // When
    await userEvent.click(screen.getByRole('button', { name: 'Libraries' }));

    // Then
    expect(
      await screen.findByRole('menuitem', { name: 'Library' })
    ).toHaveAttribute('href', NESTED_PATH);
  });

  it('should render the bottom links', () => {
    // When
    renderBare(OUTSIDE_PATH);

    // Then
    expect(screen.getByRole('link', { name: 'Blog' })).toHaveAttribute(
      'href',
      BLOG_PATH
    );
  });
});
