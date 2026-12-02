import { MAIN_CONTENT_ID, SkipLink } from '@/components/layout/SkipLink';
import testRender from '@/utils/test/test-render';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

describe('SkipLink', () => {
  it('should be the first element reached with Tab', async () => {
    // Given
    const { user } = testRender(
      <>
        <SkipLink />
        <button type="button">Banner action</button>
        <main
          id={MAIN_CONTENT_ID}
          tabIndex={-1}
        />
      </>
    );

    // When
    await user.tab();

    // Then
    expect(screen.getByRole('link', { name: 'SkipLink.Label' })).toHaveFocus();
  });

  it('should move the focus to the main content when activated', async () => {
    // Given
    const { user } = testRender(
      <>
        <SkipLink />
        <button type="button">Banner action</button>
        <main
          id={MAIN_CONTENT_ID}
          tabIndex={-1}
        />
      </>
    );
    await user.tab();

    // When
    await user.keyboard('{Enter}');

    // Then
    expect(screen.getByRole('main')).toHaveFocus();
  });

  it('should let the browser follow the link when the page has no main content', () => {
    // Given
    testRender(<SkipLink />);
    const link = screen.getByRole('link', { name: 'SkipLink.Label' });

    // When
    const isFollowed = fireEvent.click(link);

    // Then
    expect(isFollowed).toBe(true);
    expect(link).toHaveAttribute('href', `#${MAIN_CONTENT_ID}`);
  });
});
