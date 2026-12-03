import { AppShell } from '@/components/layout/AppShell';
import { PublicHeaderContent } from '@/components/layout/PublicHeaderContent';
import testRender from '@/utils/test/test-render';
import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next-intl/server', () => ({
  getTranslations: vi.fn(async () => (key: string) => key),
}));

vi.mock('@/components/AppFooter', () => ({
  AppFooter: () => <div />,
}));
vi.mock('@/components/layout/PublicHeaderAuthButtons', () => ({
  PublicHeaderAuthButtons: () => <button type="button">auth buttons</button>,
}));
vi.mock('@/components/menu/navigation/public/PublicMobileMenuButton', () => ({
  PublicMobileMenuButton: () => <button type="button">mobile menu</button>,
}));
// The SVG-to-component transform is a build step that Vitest does not run.
vi.mock('@public/logo_xtm_hub_dark.svg', async () => {
  const React = await import('react');
  return { default: () => React.createElement('svg') };
});

describe('PublicHeaderContent', () => {
  it('should render the auth buttons and the mobile menu button in the shell banner', async () => {
    // Given
    const headerContent = await PublicHeaderContent({
      locale: 'en',
      visibleServiceSlugs: [],
    });

    // When
    testRender(
      <AppShell
        menu={<nav aria-label="menu" />}
        headerContent={headerContent}>
        <p>page content</p>
      </AppShell>
    );

    // Then
    const banner = screen.getByRole('banner');
    expect(
      within(banner).getByRole('button', { name: 'auth buttons' })
    ).toBeInTheDocument();
    expect(
      within(banner).getByRole('button', { name: 'mobile menu' })
    ).toBeInTheDocument();
  });

  it('should link the mobile logo to the home page of the locale', async () => {
    // Given
    const headerContent = await PublicHeaderContent({
      locale: 'fr',
      visibleServiceSlugs: [],
    });

    // When
    testRender(
      <AppShell
        menu={<nav aria-label="menu" />}
        headerContent={headerContent}>
        <p>page content</p>
      </AppShell>
    );

    // Then
    expect(
      within(screen.getByRole('banner')).getByRole('link', {
        name: 'Metadata.SiteName',
      })
    ).toHaveAttribute('href', '/fr');
  });
});
