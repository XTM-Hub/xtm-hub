import { prefetchProductReleases } from '@/components/product-release/prefetch-product-releases';
import { fetchSeoServiceInstanceBySlug } from '@/utils/seo-service-instance/utils/seo-service-instance.server.utils';
import testRender from '@/utils/test/test-render';
import Page, {
  generateMetadata,
} from '@app/(public)/[locale]/cybersecurity-solutions/xtm-platform-releases/page';
import { mockSeoServiceInstance } from '@graphql/mocks';
import { screen } from '@testing-library/react';
import { notFound } from 'next/navigation';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const NOT_FOUND_SENTINEL = new Error('NEXT_NOT_FOUND');
const SERVICE_INSTANCE = mockSeoServiceInstance({
  id: 'instance-1',
  name: 'XTM Platform Releases',
  slug: 'xtm-platform-releases',
  description: 'Monthly releases',
  illustration_document_id: null,
});

vi.mock(
  '@/utils/seo-service-instance/utils/seo-service-instance.server.utils',
  () => ({ fetchSeoServiceInstanceBySlug: vi.fn() })
);

vi.mock('next-intl/server', () => ({
  getTranslations: async () => Object.assign((key: string) => key, {}),
  setRequestLocale: vi.fn(),
}));

vi.mock('@/utils/generate-metadata', () => ({
  buildSeoPageMetadata: vi.fn((options: { title: string }) => ({
    title: options.title,
  })),
  buildFiligranOrganizationJsonLd: vi.fn(() => ({ '@type': 'Organization' })),
  getBaseUrl: vi.fn(async () => 'https://hub.filigran.io'),
  stringifyJsonLd: (data: Record<string, unknown>) => JSON.stringify(data),
}));

vi.mock('@/components/product-release/prefetch-product-releases', () => ({
  prefetchProductReleases: vi.fn(),
}));

vi.mock('@/components/product-release/ProductReleaseLibrary', () => ({
  ProductReleaseLibrary: ({ showDraft }: { showDraft?: boolean }) => (
    <div data-testid="release-library">{String(showDraft ?? false)}</div>
  ),
}));

const renderPage = async () =>
  testRender(await Page({ params: Promise.resolve({ locale: 'en' }) }));

describe('public releases page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchSeoServiceInstanceBySlug).mockResolvedValue(
      SERVICE_INSTANCE
    );
    vi.mocked(prefetchProductReleases).mockResolvedValue({
      queries: [],
      mutations: [],
    });
  });

  it('should render the title and the release library without the draft', async () => {
    // When
    await renderPage();

    // Then
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Service.Cards.xtm-platform-releases.Name',
      })
    ).toBeInTheDocument();
    expect(screen.getByTestId('release-library')).toHaveTextContent('false');
  });

  it('should describe the page to search engines', async () => {
    // When
    const { container } = await renderPage();

    // Then
    const jsonLd = JSON.parse(
      container.querySelector('script[type="application/ld+json"]')!
        .textContent!
    );
    expect(jsonLd).toMatchObject({
      '@type': 'CollectionPage',
      name: 'XTM Platform Releases | XTM Hub',
    });
    await expect(
      generateMetadata({ params: Promise.resolve({ locale: 'en' }) })
    ).resolves.toMatchObject({ title: 'XTM Platform Releases | XTM Hub' });
  });

  it('should render the not found page while the service is hidden', async () => {
    // Given
    vi.mocked(fetchSeoServiceInstanceBySlug).mockResolvedValue(null);
    vi.mocked(notFound).mockImplementationOnce(() => {
      throw NOT_FOUND_SENTINEL;
    });

    // When
    const result = Page({ params: Promise.resolve({ locale: 'en' }) });

    // Then
    await expect(result).rejects.toBe(NOT_FOUND_SENTINEL);
  });

  it('should render the not found page when the releases are refused', async () => {
    // Given
    vi.mocked(prefetchProductReleases).mockRejectedValue(NOT_FOUND_SENTINEL);

    // When
    const result = Page({ params: Promise.resolve({ locale: 'en' }) });

    // Then
    await expect(result).rejects.toBe(NOT_FOUND_SENTINEL);
  });
});
