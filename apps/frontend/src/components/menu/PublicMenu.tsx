'use client';

import { MenuNavbar } from '@/components/menu/MenuNavbar';
import PublicNavigation from '@/components/menu/navigation/public/PublicNavigation';
import { useLocale } from 'next-intl';
import { useLocalStorage } from 'usehooks-ts';

interface PublicMenuProps {
  visibleServiceSlugs: string[];
}

const PublicMenu = ({ visibleServiceSlugs }: PublicMenuProps) => {
  const locale = useLocale();
  const [open, setOpen] = useLocalStorage<boolean>(
    'is-public-menu-open',
    true,
    { initializeWithValue: false }
  );

  return (
    <MenuNavbar
      open={open}
      onOpenChange={setOpen}
      logoHref={`/${locale}`}>
      <PublicNavigation visibleServiceSlugs={visibleServiceSlugs} />
    </MenuNavbar>
  );
};

export default PublicMenu;
