import { ProductReleaseGithubReleases } from '@/components/product-release/ProductReleaseGithubReleases';
import testRender from '@/utils/test/test-render';
import { FiligranProduct } from '@graphql/generated';
import { mockProductReleaseSection } from '@graphql/mocks';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

describe('ProductReleaseGithubReleases', () => {
  it('should show a line per section with its latest version and link to its releases page', () => {
    // Given
    const sections = [
      mockProductReleaseSection({
        id: 'section-1',
        product: FiligranProduct.Opencti,
        latestVersion: '7.1.0',
      }),
      mockProductReleaseSection({
        id: 'section-2',
        product: FiligranProduct.Xtmhub,
        latestVersion: '2.4.0',
      }),
    ];

    // When
    testRender(
      <ProductReleaseGithubReleases
        sections={sections}
        labelledBy="github-title"
      />
    );

    // Then
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('7.1.0')).toBeInTheDocument();
    expect(screen.getByText('2.4.0')).toBeInTheDocument();
    expect(screen.getAllByRole('link')[0]).toHaveAttribute(
      'href',
      'https://github.com/OpenCTI-Platform/opencti/releases'
    );
    expect(screen.getAllByRole('link')[1]).toHaveAttribute(
      'href',
      'https://github.com/XTM-Hub/xtm-hub/releases'
    );
  });

  it('should open the GitHub link in a new tab without leaking the opener', () => {
    // When
    testRender(
      <ProductReleaseGithubReleases
        labelledBy="github-title"
        sections={[
          mockProductReleaseSection({ product: FiligranProduct.Openaev }),
        ]}
      />
    );

    // Then
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('should show a dash for a missing version and nothing for a missing date', () => {
    // When
    testRender(
      <ProductReleaseGithubReleases
        labelledBy="github-title"
        sections={[
          mockProductReleaseSection({
            product: FiligranProduct.Opencti,
            latestVersion: null,
            shared_at: null,
          }),
        ]}
      />
    );

    // Then
    expect(screen.getAllByText('-')).toHaveLength(1);
    expect(screen.getByRole('listitem')).not.toHaveTextContent(/2\d{3}/);
    expect(screen.getByRole('listitem').textContent).not.toMatch(/-\s*-/);
  });

  it('should show the recorded date of a section that has one', () => {
    // When
    testRender(
      <ProductReleaseGithubReleases
        labelledBy="github-title"
        sections={[
          mockProductReleaseSection({
            product: FiligranProduct.Opencti,
            shared_at: '2026-03-12T10:00:00.000Z',
          }),
        ]}
      />
    );

    // Then
    expect(screen.getByText(/2026/)).toBeInTheDocument();
    expect(screen.queryByText('-')).not.toBeInTheDocument();
  });

  it('should show no link for a product without GitHub releases', () => {
    // When
    testRender(
      <ProductReleaseGithubReleases
        labelledBy="github-title"
        sections={[
          mockProductReleaseSection({ product: FiligranProduct.Opencrq }),
        ]}
      />
    );

    // Then
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('should list the products in the display order, not the API order', () => {
    // When
    testRender(
      <ProductReleaseGithubReleases
        labelledBy="github-title"
        sections={[
          mockProductReleaseSection({
            id: 's1',
            product: FiligranProduct.Xtmhub,
          }),
          mockProductReleaseSection({
            id: 's2',
            product: FiligranProduct.Opencrq,
          }),
          mockProductReleaseSection({
            id: 's3',
            product: FiligranProduct.Opencti,
          }),
          mockProductReleaseSection({
            id: 's4',
            product: FiligranProduct.Xtmone,
          }),
          mockProductReleaseSection({
            id: 's5',
            product: FiligranProduct.Openaev,
          }),
        ]}
      />
    );

    // Then
    expect(
      screen.getAllByRole('listitem').map((item) => item.textContent)
    ).toEqual([
      expect.stringContaining('OpenCTI'),
      expect.stringContaining('OpenAEV'),
      expect.stringContaining('OpenCRQ'),
      expect.stringContaining('XTM One'),
      expect.stringContaining('XTM Hub'),
    ]);
  });

  it('should show the time with the date of a section', () => {
    // When
    testRender(
      <ProductReleaseGithubReleases
        labelledBy="github-title"
        sections={[
          mockProductReleaseSection({
            product: FiligranProduct.Opencti,
            shared_at: '2026-03-12T10:00:00.000Z',
          }),
        ]}
      />
    );

    // Then
    expect(screen.getByText(/2026 at \d{1,2}:\d{2}:\d{2}/)).toBeInTheDocument();
  });

  it('should open the releases page only from the link icon, not from the row', async () => {
    // Given
    const { user } = testRender(
      <ProductReleaseGithubReleases
        labelledBy="github-title"
        sections={[
          mockProductReleaseSection({
            product: FiligranProduct.Opencti,
            latestVersion: '7.1.0',
          }),
        ]}
      />
    );

    // When
    await user.click(screen.getByText('7.1.0'));

    // Then
    expect(screen.getByRole('link')).not.toContainElement(
      screen.getByText('7.1.0')
    );
    expect(screen.getByRole('link')).toHaveAttribute(
      'href',
      'https://github.com/OpenCTI-Platform/opencti/releases'
    );
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

  it('should keep the product name for assistive technology only', () => {
    // When
    testRender(
      <ProductReleaseGithubReleases
        labelledBy="github-title"
        sections={[
          mockProductReleaseSection({ product: FiligranProduct.Opencti }),
        ]}
      />
    );

    // Then
    expect(screen.getByText('OpenCTI')).toHaveClass('sr-only');
    expect(screen.getByRole('link')).toHaveAccessibleName(
      'OpenReleases Accessibility.OpensInNewTab'
    );
  });

  it('should show the product name in a tooltip on the logo', async () => {
    // Given
    const { user } = testRender(
      <ProductReleaseGithubReleases
        labelledBy="github-title"
        sections={[
          mockProductReleaseSection({ product: FiligranProduct.Opencti }),
        ]}
      />
    );

    // When
    await user.hover(screen.getByRole('listitem').firstElementChild!);

    // Then
    expect(await screen.findByRole('tooltip')).toHaveTextContent('OpenCTI');
  });

  it('should show an open on GitHub tooltip on the link when it is hovered', async () => {
    // Given
    const { user } = testRender(
      <ProductReleaseGithubReleases
        labelledBy="github-title"
        sections={[
          mockProductReleaseSection({ product: FiligranProduct.Opencti }),
        ]}
      />
    );
    const link = screen.getByRole('link');

    // When
    await user.hover(link);

    // Then
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'OpenOnGithub'
    );
    expect(link).toHaveAccessibleName(
      'OpenReleases Accessibility.OpensInNewTab'
    );
  });

  it('should show the open on GitHub tooltip when the link takes the keyboard focus', async () => {
    // Given
    const { user } = testRender(
      <ProductReleaseGithubReleases
        labelledBy="github-title"
        sections={[
          mockProductReleaseSection({ product: FiligranProduct.Opencti }),
        ]}
      />
    );

    // When
    await user.tab();

    // Then
    expect(screen.getByRole('link')).toHaveFocus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'OpenOnGithub'
    );
  });
});
