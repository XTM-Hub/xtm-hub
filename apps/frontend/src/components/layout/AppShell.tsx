import { AppFooter } from '@/components/AppFooter';
import { SharedContent } from '@/components/layout/SharedContent';
import { SkipLink } from '@/components/layout/SkipLink';
import { BannerStack, Header } from '@filigran/design-system';
import { ReactNode } from 'react';

interface AppShellProps {
  banners?: ReactNode;
  menu: ReactNode;
  headerContent: ReactNode;
  contentClassName?: string;
  children: ReactNode;
}

export const AppShell = ({
  banners,
  menu,
  headerContent,
  contentClassName,
  children,
}: AppShellProps) => {
  return (
    <div className="flex flex-col w-full h-[calc(100dvh-var(--cookie-banner-height,0px))] min-h-0">
      <SkipLink />
      {/* Hidden while every banner renders nothing: no empty landmark. */}
      <BannerStack className="shrink-0 empty:hidden">{banners}</BannerStack>
      <div className="flex flex-row grow min-h-0">
        {menu}
        <div className="flex flex-col w-full h-full min-h-0 min-w-0">
          <Header className="shrink-0">{headerContent}</Header>
          <SharedContent className={contentClassName}>
            {children}
            <AppFooter className="mt-auto mx-0" />
          </SharedContent>
        </div>
      </div>
    </div>
  );
};
