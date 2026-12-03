import { MenuLogo } from '@/components/menu/MenuLogo';
import testRender from '@/utils/test/test-render';
import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/components/ui/DisplayLogo', () => ({
  DisplayLogo: () => <svg />,
}));

describe('MenuLogo', () => {
  it('should link the logo to the home page with a translated name', () => {
    // When
    testRender(<MenuLogo href="/app" />);

    // Then
    expect(
      screen.getByRole('link', { name: 'Accessibility.HomeLinkLabel' })
    ).toHaveAttribute('href', '/app');
  });
});
