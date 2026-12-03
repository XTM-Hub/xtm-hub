import { AppShell } from '@/components/layout/AppShell';
import testRender from '@/utils/test/test-render';
import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/components/AppFooter', () => ({ AppFooter: () => <div /> }));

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
});
