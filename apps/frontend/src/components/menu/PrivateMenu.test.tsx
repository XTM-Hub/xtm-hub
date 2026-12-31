import PrivateMenu from '@/components/menu/PrivateMenu';
import testRender from '@/utils/test/test-render';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/components/ui/DisplayLogo', () => ({
  DisplayLogo: () => <svg />,
}));
vi.mock('@public/logo.svg', () => ({
  default: () => <svg />,
}));
vi.mock('@/components/menu/navigation/private/PrivateNavigation', () => ({
  default: () => <div>Rows</div>,
}));

const STORAGE_KEY = 'is-private-menu-open';

describe('PrivateMenu', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('should be open when nothing is stored', () => {
    // When
    testRender(<PrivateMenu />);

    // Then
    expect(
      screen.getByRole('button', { name: 'App.Collapse' })
    ).toBeInTheDocument();
  });

  it('should load collapsed when the stored preference is collapsed', () => {
    // Given
    window.localStorage.setItem(STORAGE_KEY, 'false');

    // When
    testRender(<PrivateMenu />);

    // Then
    expect(
      screen.getByRole('button', { name: 'App.Expand' })
    ).toBeInTheDocument();
  });

  it('should store the collapsed preference when the toggle is clicked', async () => {
    // Given
    testRender(<PrivateMenu />);

    // When
    await userEvent.click(screen.getByRole('button', { name: 'App.Collapse' }));

    // Then
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('false');
    expect(
      screen.getByRole('button', { name: 'App.Expand' })
    ).toBeInTheDocument();
  });
});
