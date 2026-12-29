import { prefetchProductReleases } from '@/components/product-release/prefetch-product-releases';
import { ProductReleaseLibrary } from '@/components/product-release/ProductReleaseLibrary';
import { BreadcrumbNav } from '@/components/ui/BreadcrumbNav';
import type { PublicLocale } from '@/i18n/config';
import {
  buildFiligranOrganizationJsonLd,
  buildSeoPageMetadata,
  getBaseUrl,
  stringifyJsonLd,
} from '@/utils/generate-metadata';
import {
  PUBLIC_CYBERSECURITY_SOLUTIONS_PATH,
  XTM_PLATFORM_RELEASES_SLUG,
} from '@/utils/path/constant';
import { fetchSeoServiceInstanceBySlug } from '@/utils/seo-service-instance/utils/seo-service-instance.server.utils';
import { HydrationBoundary } from '@tanstack/react-query';
import { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { cache } from 'react';

const RELEASES_TITLE_KEY = 'Service.Cards.xtm-platform-releases.Name';

const getPageData = cache(async () => {
  const serviceInstance = await fetchSeoServiceInstanceBySlug(
    XTM_PLATFORM_RELEASES_SLUG
  );
  if (!serviceInstance) {
    notFound();
  }
  const baseUrl = await getBaseUrl();
  return { baseUrl, serviceInstance };
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: PublicLocale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const { baseUrl, serviceInstance } = await getPageData();
  const pathname = `/${PUBLIC_CYBERSECURITY_SOLUTIONS_PATH}/${serviceInstance.slug}`;
  const tMeta = await getTranslations({ locale, namespace: 'Metadata' });

  return buildSeoPageMetadata({
    baseUrl,
    locale,
    pathname,
    title: `${serviceInstance.name} | XTM Hub`,
    description:
      serviceInstance.description || tMeta('ServiceFallbackDescription'),
    imageAlt: serviceInstance.name,
    imageUrl: serviceInstance.illustration_document_id
      ? `${baseUrl}/document/images/${serviceInstance.id}/${serviceInstance.illustration_document_id}`
      : undefined,
  });
}

const Page = async ({
  params,
}: {
  params: Promise<{ locale: PublicLocale }>;
}) => {
  const { locale } = await params;
  setRequestLocale(locale);

  const { baseUrl, serviceInstance } = await getPageData();
  const t = await getTranslations({ locale });
  const dehydratedState = await prefetchProductReleases();

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `${serviceInstance.name} | XTM Hub`,
    description: serviceInstance.description,
    provider: buildFiligranOrganizationJsonLd(baseUrl),
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `${baseUrl}/${PUBLIC_CYBERSECURITY_SOLUTIONS_PATH}/${serviceInstance.slug}`,
    },
    image: `${baseUrl}/seo_default.png`,
  };

  const breadcrumbs = [
    {
      label: 'MenuLinks.Home',
      href: `/`,
    },
    {
      label: RELEASES_TITLE_KEY,
    },
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: stringifyJsonLd(jsonLd) }}
      />
      <BreadcrumbNav value={breadcrumbs} />
      <h1>{t(RELEASES_TITLE_KEY)}</h1>
      <HydrationBoundary state={dehydratedState}>
        <ProductReleaseLibrary />
      </HydrationBoundary>
    </>
  );
};

export default Page;
