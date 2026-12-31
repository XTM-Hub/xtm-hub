'use client';

import { MenuNavbar } from '@/components/menu/MenuNavbar';
import PrivateNavigation from '@/components/menu/navigation/private/PrivateNavigation';
import { APP_PATH } from '@/utils/path/constant';
import { useLocalStorage } from 'usehooks-ts';

const PrivateMenu = () => {
  const [open, setOpen] = useLocalStorage<boolean>(
    'is-private-menu-open',
    true
  );

  return (
    <MenuNavbar
      open={open}
      onOpenChange={setOpen}
      logoHref={`/${APP_PATH}`}>
      <PrivateNavigation />
    </MenuNavbar>
  );
};

export default PrivateMenu;
