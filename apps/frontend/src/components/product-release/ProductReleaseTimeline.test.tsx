import { ProductReleaseTimeline } from '@/components/product-release/ProductReleaseTimeline';
import testRender from '@/utils/test/test-render';
import { mockProductRelease } from '@graphql/mocks';
import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const release = (id: string, title: string) =>
  mockProductRelease({
    id,
    title,
    date: '2026-03-12T21:59:13.000Z',
    sections: [],
  });

describe('ProductReleaseTimeline', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should show the draft first, then the releases in the given order', () => {
    // When
    testRender(
      <ProductReleaseTimeline
        draft={release('draft', 'Draft title')}
        releases={[release('r1', 'First'), release('r2', 'Second')]}
      />
    );

    // Then
    expect(
      screen.getAllByRole('listitem').map((item) => item.textContent)
    ).toEqual([
      expect.stringContaining('Draft title'),
      expect.stringContaining('First'),
      expect.stringContaining('Second'),
    ]);
  });

  it('should show the date of each release, without the time', () => {
    // When
    testRender(<ProductReleaseTimeline releases={[release('r1', 'First')]} />);

    // Then
    expect(screen.getByText(/^March \d+, 2026$/)).toBeInTheDocument();
  });

  it('should show the UTC day of a release whatever the time zone', () => {
    // Given
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
      timeZone: 'Pacific/Auckland',
    } as Intl.ResolvedDateTimeFormatOptions);

    // When
    testRender(<ProductReleaseTimeline releases={[release('r1', 'First')]} />);

    // Then
    expect(screen.getByText('March 12, 2026')).toBeInTheDocument();
  });
});
