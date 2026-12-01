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
});
