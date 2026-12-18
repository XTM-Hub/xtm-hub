import { MenuLogo } from '@/components/menu/MenuLogo';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import testRender from '@/utils/test/test-render';
import { Navbar } from '@filigran/design-system';
import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/components/ui/DisplayLogo', () => ({
  DisplayLogo: () => <svg />,
}));

vi.mock('@public/logo.svg', () => ({
  default: () => <svg data-testid="logo-mark" />,
}));

const renderLogo = (collapsed = false) =>
  testRender(
    <Navbar
      aria-label="Menu.MainNavigation"
      collapsed={collapsed}
      header={<MenuLogo href="/app" />}>
      {null}
    </Navbar>
  );

describe('MenuLogo', () => {
  it('should link the logo to the home page with a translated name', () => {
    // When
    renderLogo();

    // Then
    expect(
      screen.getByRole('link', { name: 'Accessibility.HomeLinkLabel' })
    ).toHaveAttribute('href', '/app');
  });

  it('should carry the home analytics ID on the link', () => {
    // When
    renderLogo();

    // Then
    const [attribute, value] = Object.entries(analyticsId('nav_home_open'))[0];
    expect(
      screen.getByRole('link', { name: 'Accessibility.HomeLinkLabel' })
    ).toHaveAttribute(attribute, value);
  });

  it('should show the logo mark in the collapsed navbar and keep the link', () => {
    // When
    renderLogo(true);

    // Then
    expect(screen.getByTestId('logo-mark')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Accessibility.HomeLinkLabel' })
    ).toHaveAttribute('href', '/app');
  });
});
