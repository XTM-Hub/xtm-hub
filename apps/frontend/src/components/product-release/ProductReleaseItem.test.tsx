import { ProductReleaseItem } from '@/components/product-release/ProductReleaseItem';
import testRender from '@/utils/test/test-render';
import { FiligranProduct } from '@graphql/generated';
import { mockProductRelease, mockProductReleaseSection } from '@graphql/mocks';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const SHARE_LINK =
  'https://hub.test/redirect/xtm_platform_releases/UHJvZHVjdFJlbGVhc2U6MQ%3D%3D';
const SHARE_BUTTON_NAME = 'Service.ShareableResources.Share';

const RELEASE = mockProductRelease({
  id: 'release-1',
  title: 'Spring release',
  share_link: SHARE_LINK,
  description: 'What is new, see [the notes](https://example.com/notes)',
  date: '2026-03-12T10:00:00.000Z',
  sections: [
    mockProductReleaseSection({
      id: 'section-1',
      product: FiligranProduct.Opencti,
      latestVersion: '7.1.0',
    }),
  ],
});

const renderItem = (
  props: {
    isDraft?: boolean;
    release?: typeof RELEASE;
    onUpdate?: () => void;
  } = {}
) =>
  testRender(
    <ProductReleaseItem
      release={props.release ?? RELEASE}
      isDraft={props.isDraft}
      onUpdate={props.onUpdate}
    />
  );

describe('ProductReleaseItem', () => {
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
      configurable: true,
      get: () => 300,
    });
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
      configurable: true,
      get: () => 84,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollHeight');
    Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight');
  });

  it('should show the title, the description label and the description of a collapsed release', () => {
    // When
    renderItem();

    // Then
    expect(
      screen.getByRole('heading', { level: 2, name: 'Spring release' })
    ).toBeInTheDocument();
    expect(screen.getByText('Description')).toBeInTheDocument();
    expect(screen.getByText(/What is new/)).toBeInTheDocument();
    expect(screen.queryByText('7.1.0')).not.toBeInTheDocument();
  });

  it('should render the description links as plain text while collapsed', () => {
    // When
    renderItem();

    // Then
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText(/the notes/)).toBeInTheDocument();
  });

  it('should show the GitHub releases list under its heading with the description links active', async () => {
    // Given
    const { user } = renderItem();

    // When
    await user.click(
      screen.getByRole('button', { name: 'SeeMore Spring release' })
    );

    // Then
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(
      screen.getByRole('list', { name: 'Github.Release' })
    ).toBeInTheDocument();
    expect(screen.getByText('7.1.0')).toBeInTheDocument();
    expect(screen.getByText('Description')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'the notes' })).toHaveAttribute(
      'href',
      'https://example.com/notes'
    );
    expect(screen.getByRole('link', { name: 'the notes' })).toHaveClass(
      'text-filigran-brand-primary'
    );
  });

  it('should keep the links and the images interactive when the description is not cut', () => {
    // Given
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
      configurable: true,
      get: () => 84,
    });

    // When
    renderItem({
      release: {
        ...RELEASE,
        description:
          'See [the notes](https://example.com/notes)\n\n![A chart](https://example.com/chart.png)',
      },
    });

    // Then
    expect(screen.getByRole('link', { name: 'the notes' })).toHaveAttribute(
      'href',
      'https://example.com/notes'
    );
    expect(screen.getByRole('img', { name: 'A chart' })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { expanded: false })
    ).not.toBeInTheDocument();
  });

  it('should show no draft badge on a published release', () => {
    // When
    renderItem();

    // Then
    expect(screen.queryByText('Draft')).not.toBeInTheDocument();
  });

  it('should show the draft badge on a draft', () => {
    // When
    renderItem({ isDraft: true });

    // Then
    expect(screen.getByText('Draft')).toBeInTheDocument();
  });

  it('should show "New release" and no description on a draft without title', () => {
    // When
    renderItem({
      isDraft: true,
      release: mockProductRelease({
        title: null,
        description: null,
        sections: [],
      }),
    });

    // Then
    expect(screen.getByText('NewRelease')).toBeInTheDocument();
    expect(screen.queryByText('Description')).not.toBeInTheDocument();
  });

  it('should toggle with the analytics id of the release toggle', () => {
    // When
    renderItem();

    // Then
    expect(
      screen.getByRole('button', { name: 'SeeMore Spring release' })
    ).toHaveAttribute('data-analytics-id', 'release_item_toggle');
  });

  it('should name the toggle after the release title', () => {
    // When
    renderItem();

    // Then
    expect(
      screen.getByRole('button', { expanded: false })
    ).toHaveAccessibleName('SeeMore Spring release');
  });

  it('should open the release page from the Update entry of the actions menu of a draft', async () => {
    // Given
    const user = userEvent.setup();
    const onUpdate = vi.fn();
    renderItem({ isDraft: true, onUpdate });

    // When
    await user.click(screen.getByRole('button', { name: 'OpenActions' }));
    await user.click(screen.getByRole('menuitem', { name: 'Update' }));

    // Then
    expect(onUpdate).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a draft the user cannot update', { isDraft: true, onUpdate: undefined }],
    ['a published release', { isDraft: false, onUpdate: vi.fn() }],
  ])('should not show the actions menu on %s', (_case, props) => {
    // When
    renderItem(props);

    // Then
    expect(
      screen.queryByRole('button', { name: 'OpenActions' })
    ).not.toBeInTheDocument();
  });

  it('should not offer to share a draft', () => {
    // When
    renderItem({ isDraft: true, onUpdate: vi.fn() });

    // Then
    expect(
      screen.queryByRole('button', { name: SHARE_BUTTON_NAME })
    ).not.toBeInTheDocument();
  });

  it('should copy the share link of the release as is when the share button of a published release is clicked', async () => {
    // Given
    const { user } = renderItem();
    const copied = vi.spyOn(navigator.clipboard, 'writeText');

    // When
    await user.click(screen.getByRole('button', { name: SHARE_BUTTON_NAME }));

    // Then
    expect(copied).toHaveBeenCalledWith(SHARE_LINK);
  });
});
