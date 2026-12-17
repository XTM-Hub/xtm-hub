'use client';

import { MenuFooter } from '@/components/menu/MenuFooter';
import { MenuLogo } from '@/components/menu/MenuLogo';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { Navbar } from '@filigran/design-system';
import { ReactNode } from 'react';

interface MenuNavbarProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  logoHref: string;
  children: ReactNode;
}

// The Navbar owns its width, surface and scroll: the menu only wires the persisted state.
export const MenuNavbar = ({
  open,
  onOpenChange,
  logoHref,
  children,
}: MenuNavbarProps) => {
  const t = useTranslate();

  return (
    <Navbar
      aria-label={t('Menu.MainNavigation')}
      collapsed={!open}
      onCollapsedChange={(collapsed) => onOpenChange(!collapsed)}
      collapseLabel={t('App.Collapse')}
      expandLabel={t('App.Expand')}
      toggleProps={{ ...analyticsId('nav_side_menu_toggle') }}
      header={<MenuLogo href={logoHref} />}
      footer={<MenuFooter />}
      className="max-sm:hidden shrink-0">
      {children}
    </Navbar>
  );
};
