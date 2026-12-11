import { PublicHeaderAuthButtons } from '@/components/layout/PublicHeaderAuthButtons';
import { PublicMobileMenuButton } from '@/components/menu/navigation/public/PublicMobileMenuButton';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { HeaderGroup } from '@filigran/design-system';
import LogoXTMDark from '@public/logo_xtm_hub_dark.svg';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';

interface PublicHeaderContentProps {
  locale: string;
  visibleServiceSlugs: string[];
}

export const PublicHeaderContent = async ({
  locale,
  visibleServiceSlugs,
}: PublicHeaderContentProps) => {
  const t = await getTranslations();

  return (
    <>
      <HeaderGroup className="sm:hidden">
        <Link
          {...analyticsId('nav_home_open')}
          href={`/${locale}`}>
          <LogoXTMDark className="text-icon-highlight h-8" />
          <span className="sr-only">{t('Metadata.SiteName')}</span>
        </Link>
      </HeaderGroup>
      <HeaderGroup className="ml-auto">
        <PublicHeaderAuthButtons />
        <div className="sm:hidden flex items-center">
          <PublicMobileMenuButton visibleServiceSlugs={visibleServiceSlugs} />
        </div>
      </HeaderGroup>
    </>
  );
};
