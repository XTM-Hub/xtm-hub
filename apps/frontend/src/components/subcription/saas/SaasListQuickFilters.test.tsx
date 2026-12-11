import { SaasListQuickFilters } from '@/components/subcription/saas/SaasListQuickFilters';
import testRender from '@/utils/test/test-render';
import { SaasPlatformQuickFilter } from '@graphql/generated';
import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const GROUP_LABEL = 'CSMBoard.QuickFilters.Title';
const NEEDS_ATTENTION_LABEL = 'CSMBoard.QuickFilters.NeedsAttention.Label';

const renderTiles = (
  props: Partial<Parameters<typeof SaasListQuickFilters>[0]> = {}
) => {
  const onChange = vi.fn();
  const rendered = testRender(
    <SaasListQuickFilters
      selected={null}
      onChange={onChange}
      {...props}
    />
  );
  return { ...rendered, onChange };
};

describe('SaasListQuickFilters', () => {
  it('should render the five tiles in a labelled group', () => {
    // Given / When
    renderTiles();

    // Then
    const group = screen.getByRole('group', { name: GROUP_LABEL });
    expect(within(group).getAllByRole('button')).toHaveLength(5);
  });

  it('should show the count of each tile, a tile with no bucket at 0', () => {
    // Given
    renderTiles({
      countBuckets: [
        { value: SaasPlatformQuickFilter.NeedsAttention, count: 7 },
      ],
    });

    // When / Then
    expect(
      screen.getByRole('button', { name: new RegExp(NEEDS_ATTENTION_LABEL) })
    ).toHaveTextContent('7');
    expect(
      screen.getByRole('button', {
        name: /CSMBoard.QuickFilters.NotConnected/,
      })
    ).toHaveTextContent('0');
  });

  it('should show a placeholder instead of a count, and leave the tiles usable, while the counts are not available', async () => {
    // Given no counts
    const { user, onChange } = renderTiles();

    // When
    await user.click(
      screen.getByRole('button', { name: /CSMBoard.QuickFilters.Renewals/ })
    );

    // Then
    const tile = screen.getByRole('button', {
      name: new RegExp(NEEDS_ATTENTION_LABEL),
    });
    expect(tile).toHaveTextContent('-');
    expect(screen.getAllByText('-')[0]).toHaveAttribute('aria-hidden', 'true');
    expect(
      screen.getAllByText('CSMBoard.QuickFilters.CountUnavailable')
    ).toHaveLength(5);
    expect(onChange).toHaveBeenCalledWith(
      SaasPlatformQuickFilter.RenewalsUnder_90Days
    );
  });

  it('should show the count of an urgent tile in the error colour', () => {
    // Given
    renderTiles({
      countBuckets: [
        { value: SaasPlatformQuickFilter.NeedsAttention, count: 7 },
      ],
    });

    // When / Then
    expect(screen.getByText('7')).toHaveClass('text-feedback-error-primary');
  });

  it('should press the selected tile only', () => {
    // Given
    renderTiles({ selected: SaasPlatformQuickFilter.SlaBelowTarget });

    // When
    const pressed = screen
      .getAllByRole('button')
      .filter((button) => button.getAttribute('aria-pressed') === 'true');

    // Then
    expect(pressed).toHaveLength(1);
    expect(pressed[0]).toHaveTextContent('CSMBoard.QuickFilters.Sla.Label');
  });

  it('should call back with null when the user clicks the selected tile', async () => {
    // Given
    const { user, onChange } = renderTiles({
      selected: SaasPlatformQuickFilter.NeedsAttention,
    });

    // When
    await user.click(
      screen.getByRole('button', { name: new RegExp(NEEDS_ATTENTION_LABEL) })
    );

    // Then
    expect(onChange).toHaveBeenCalledWith(null);
  });
});
