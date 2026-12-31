'use client';

import { NavigationNextLink } from '@/components/menu/navigation/shared/NavigationNextLink';
import { DisplayLogo } from '@/components/ui/DisplayLogo';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { NavbarLogo } from '@filigran/design-system';
import Logo from '@public/logo.svg';
import { ComponentPropsWithoutRef, forwardRef } from 'react';

interface MenuLogoProps {
  href: string;
}

// The logo renders its own wrapper and gives the link component only the anchor:
// the click context is read on the closest interactive element, so the ID goes here.
const HomeLink = forwardRef<
  HTMLAnchorElement,
  ComponentPropsWithoutRef<typeof NavigationNextLink>
>((props, ref) => (
  <NavigationNextLink
    ref={ref}
    {...analyticsId('nav_home_open')}
    {...props}
  />
));
HomeLink.displayName = 'HomeLink';

export const MenuLogo = ({ href }: MenuLogoProps) => {
  const t = useTranslate();
  return (
    <NavbarLogo
      logo={<DisplayLogo className="h-7 w-full" />}
      logoCollapsed={
        <Logo
          aria-hidden={true}
          className="h-7 w-7"
        />
      }
      logoTo={href}
      logoLabel={t('Accessibility.HomeLinkLabel')}
      linkComponent={HomeLink}
    />
  );
};
