import { IconActions, IconActionsItem } from '@/components/ui/IconActions';
import testRender from '@/utils/test/test-render';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

const renderIconActions = () =>
  testRender(
    <IconActions
      analyticsId="nav_user_menu_open"
      aria-label="Actions"
      icon={<span />}>
      <IconActionsItem>Edit</IconActionsItem>
    </IconActions>
  );

describe('IconActions', () => {
  it('should expose the menu state on the trigger button itself', () => {
    // When
    renderIconActions();

    // Then
    const trigger = screen.getByRole('button', { name: 'Actions' });
    expect(trigger.tagName).toBe('BUTTON');
    expect(trigger).toHaveAttribute('type', 'button');
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('should announce the menu as expanded once opened', async () => {
    // Given
    const { user } = renderIconActions();
    const trigger = screen.getByRole('button', { name: 'Actions' });

    // When
    await user.click(trigger);

    // Then
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menu')).toBeInTheDocument();
  });
});
