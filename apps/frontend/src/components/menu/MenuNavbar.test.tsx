import { MenuNavbar } from '@/components/menu/MenuNavbar';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import testRender from '@/utils/test/test-render';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/components/ui/DisplayLogo', () => ({
  DisplayLogo: () => <svg />,
}));
vi.mock('@public/logo.svg', () => ({
  default: () => <svg />,
}));

const renderNavbar = (open: boolean, onOpenChange = vi.fn()) => {
  testRender(
    <MenuNavbar
      open={open}
      onOpenChange={onOpenChange}
      logoHref="/app">
      <div>Rows</div>
    </MenuNavbar>
  );
  return { onOpenChange };
};

describe('MenuNavbar', () => {
  it('should name the navigation landmark', () => {
    // When
    renderNavbar(true);

    // Then
    expect(
      screen.getByRole('navigation', { name: 'Menu.MainNavigation' })
    ).toBeInTheDocument();
  });

  it('should render the rows, the logo and the footer', () => {
    // When
    renderNavbar(true);

    // Then
    expect(screen.getByText('Rows')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Accessibility.HomeLinkLabel' })
    ).toHaveAttribute('href', '/app');
    expect(screen.getByText(/App\.MadeBy/)).toBeInTheDocument();
  });

  it('should name the toggle after the action it performs while the menu is open', () => {
    // When
    renderNavbar(true);

    // Then
    expect(
      screen.getByRole('button', { name: 'App.Collapse' })
    ).toBeInTheDocument();
  });

  it('should name the toggle after the action it performs while the menu is collapsed', () => {
    // When
    renderNavbar(false);

    // Then
    expect(
      screen.getByRole('button', { name: 'App.Expand' })
    ).toBeInTheDocument();
  });

  it('should carry the toggle analytics ID on the toggle', () => {
    // When
    renderNavbar(true);

    // Then
    const [attribute, value] = Object.entries(
      analyticsId('nav_side_menu_toggle')
    )[0];
    expect(
      screen.getByRole('button', { name: 'App.Collapse' })
    ).toHaveAttribute(attribute, value);
  });

  it('should ask to collapse the menu when the toggle of an open menu is clicked', async () => {
    // Given
    const { onOpenChange } = renderNavbar(true);

    // When
    await userEvent.click(screen.getByRole('button', { name: 'App.Collapse' }));

    // Then
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('should ask to open the menu when the toggle of a collapsed menu is clicked', async () => {
    // Given
    const { onOpenChange } = renderNavbar(false);

    // When
    await userEvent.click(screen.getByRole('button', { name: 'App.Expand' }));

    // Then
    expect(onOpenChange).toHaveBeenCalledWith(true);
  });
});
