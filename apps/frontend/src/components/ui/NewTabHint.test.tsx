import { NewTabHint } from '@/components/ui/NewTabHint';
import testRender from '@/utils/test/test-render';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

describe('NewTabHint', () => {
  it('should add the new tab warning to the name of the link', () => {
    // When
    testRender(
      <a
        href="https://filigran.io"
        target="_blank"
        rel="noopener noreferrer">
        Filigran
        <NewTabHint />
      </a>
    );

    // Then
    expect(
      screen.getByRole('link', {
        name: 'Filigran Accessibility.OpensInNewTab',
      })
    ).toBeInTheDocument();
  });

  it('should add nothing visible to the link, not even a space', () => {
    // When
    testRender(
      <a
        href="https://filigran.io"
        target="_blank"
        rel="noopener noreferrer">
        Filigran
        <NewTabHint />
      </a>
    );

    // Then
    const hint = screen.getByText('Accessibility.OpensInNewTab');
    expect(hint).toHaveClass('sr-only');
    // All the link text but its visible label is in the hidden warning.
    expect(screen.getByRole('link').textContent).toBe(
      `Filigran${hint.textContent}`
    );
  });
});
