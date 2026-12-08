import { AppShell } from '@/components/layout/AppShell';
import testRender from '@/utils/test/test-render';
import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/components/AppFooter', () => ({
  AppFooter: () => <div data-testid="app-footer" />,
}));

describe('AppShell', () => {
  it('should let keyboard users skip the menu and header to the main content', async () => {
    // Given
    const { user } = testRender(
      <AppShell
        menu={<button type="button">Menu entry</button>}
        headerContent={<button type="button">Header action</button>}>
        <p>Page content</p>
      </AppShell>
    );

    // When
    await user.tab();
    await user.keyboard('{Enter}');

    // Then
    expect(screen.getByRole('main')).toHaveFocus();
  });

  it('should position the main content so its absolute descendants stay in its scroll area', () => {
    // Given / When
    testRender(
      <AppShell
        menu={<nav aria-label="menu" />}
        headerContent={<span>header content</span>}>
        <p>page content</p>
      </AppShell>
    );

    // Then
    expect(screen.getByRole('main')).toHaveClass('relative');
  });

  it('should expose the header content in a single banner landmark', () => {
    // Given / When
    testRender(
      <AppShell
        menu={<nav aria-label="menu" />}
        headerContent={<button type="button">header action</button>}>
        <p>page content</p>
      </AppShell>
    );

    // Then
    expect(screen.getAllByRole('banner')).toHaveLength(1);
    expect(
      within(screen.getByRole('banner')).getByRole('button', {
        name: 'header action',
      })
    ).toBeInTheDocument();
  });

  it('should render the page content outside the banner', () => {
    // Given / When
    testRender(
      <AppShell
        menu={<nav aria-label="menu" />}
        headerContent={<span>header content</span>}>
        <p>page content</p>
      </AppShell>
    );

    // Then
    expect(
      within(screen.getByRole('banner')).queryByText('page content')
    ).not.toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveTextContent('page content');
  });
});
