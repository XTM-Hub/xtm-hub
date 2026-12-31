'use client';

import { ConnectedProductsDropdown } from '@/components/connected-products/ConnectedProductsDropdown';
import { PortalContext } from '@/components/me/AppPortalContext';
import PrivateNavigation from '@/components/menu/navigation/private/PrivateNavigation';
import HeaderOrganizationSwitcher from '@/components/menu/organization-switcher/HeaderOrganizationSwitcher';
import { NotificationButton } from '@/components/notification/NotificationButton';
import { DisplayLogo } from '@/components/ui/DisplayLogo';
import { IconActions, IconActionsItem } from '@/components/ui/IconActions';
import { Avatar } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { portalGraphqlClient } from '@/lib/graphql-client';
import { cn } from '@/lib/utils';
import { clearFiltersStorage } from '@/utils/filters-storage.utils';
import { getAvatarPictureSource } from '@/utils/format/user-picture';
import { APP_PATH } from '@/utils/path/constant';

import { useTranslate } from '@/hooks/use-translate';
import { Button, HeaderGroup } from '@filigran/design-system';
import { MenuIcon } from '@filigran/icon';
import Link from 'next/link';

import { OrganizationCapability, useLogoutMutation } from '@graphql/generated';
import { usePathname } from 'next/navigation';
import { useCallback, useContext, useEffect, useState } from 'react';

// Displayed size of the user avatar in px: keep it in step with the size-6 of its wrapper.
const HEADER_AVATAR_SIZE = 24;

// Component interface
interface PrivateHeaderContentProps {
  displayLogo?: boolean;
}

export const PrivateHeaderContent = ({
  displayLogo,
}: PrivateHeaderContentProps) => {
  const { me, hasOrganizationCapability } = useContext(PortalContext);
  const [open, setOpen] = useState(false);
  const currentPath = usePathname();
  const t = useTranslate();
  const { mutate: logout } = useLogoutMutation(portalGraphqlClient, {
    onSuccess() {
      clearFiltersStorage();
      window.location.href = '/';
    },
  });

  // Legitimate effect: close the menu on route change.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setOpen(false), [currentPath]);
  const canManageUser =
    hasOrganizationCapability &&
    (hasOrganizationCapability(
      OrganizationCapability.AdministrateOrganization
    ) ||
      hasOrganizationCapability(OrganizationCapability.ManageAccess));

  const handleLogout = useCallback(() => logout({}), [logout]);

  const headerContent = (
    <>
      <HeaderGroup className="max-sm:hidden min-w-0 shrink">
        <DisplayLogo
          className={cn(
            'text-icon-highlight mr-2 h-8',
            displayLogo ? '' : 'hidden'
          )}
        />
        <HeaderOrganizationSwitcher />
      </HeaderGroup>

      <HeaderGroup className="sm:hidden">
        <Link
          {...analyticsId('nav_home_open')}
          href={`/${APP_PATH}`}>
          <DisplayLogo className="text-icon-highlight h-8" />
          <span className="sr-only">{t('Metadata.SiteName')}</span>
        </Link>
      </HeaderGroup>

      <HeaderGroup>
        <div className="max-sm:hidden flex items-center">
          <ConnectedProductsDropdown />
        </div>
        {canManageUser && <NotificationButton />}
        <div className="max-sm:hidden flex items-center">
          <IconActions
            analyticsId="nav_user_menu_open"
            aria-label={t('MenuUser.ToggleUser')}
            icon={
              <div className="my-auto size-6">
                <Avatar
                  {...getAvatarPictureSource(me?.picture, HEADER_AVATAR_SIZE)}
                  size={HEADER_AVATAR_SIZE}
                  loading="eager"
                />
              </div>
            }>
            <IconActionsItem asChild>
              <Link
                {...analyticsId('account_profile_open')}
                href={`/${APP_PATH}/profile`}>
                {t('MenuUser.Profile')}
              </Link>
            </IconActionsItem>
            <IconActionsItem
              {...analyticsId('account_session_close')}
              onClick={handleLogout}>
              {t('LoginPage.Logout')}
            </IconActionsItem>
          </IconActions>
        </div>
        <div className="flex items-center sm:hidden">
          <Sheet
            open={open}
            onOpenChange={setOpen}>
            <SheetTrigger {...analyticsId('nav_mobile_menu_open')}>
              <span className="sr-only">
                {open ? t('Header.CloseMenu') : t('Header.OpenMenu')}
              </span>
              <MenuIcon
                aria-hidden={true}
                focusable={false}
                className="h-6 w-6"
              />
            </SheetTrigger>
            <SheetContent
              closeLabel={t('Header.CloseMenu')}
              className="bg-gradient-default">
              <SheetHeader className="flex flex-row justify-between pl-4 bg-gradient-default">
                <div className="flex items-center gap-2">
                  <DisplayLogo className="text-icon-highlight h-8" />
                  <SheetTitle className="sr-only">
                    {t('Header.BrandName')}
                  </SheetTitle>
                </div>
              </SheetHeader>
              <div className="flex flex-col h-full">
                <div>
                  <nav
                    aria-label={t('Menu.MainNavigation')}
                    className="flex flex-col">
                    <PrivateNavigation />
                  </nav>
                  <Separator className="my-2" />
                  <div className="flex flex-col gap-3 pl-5">
                    <HeaderOrganizationSwitcher fitContainer />
                  </div>
                </div>
                <div className="mt-auto pt-4 pb-6 flex flex-col text-center">
                  <Link
                    {...analyticsId('account_profile_open')}
                    href={`/${APP_PATH}/profile`}>
                    <div className="w-full p-2 hover:bg-elevation-hover rounded">
                      {t('MenuUser.Profile')}
                    </div>
                  </Link>
                  <Button
                    {...analyticsId('account_session_close')}
                    type="button"
                    priority="tertiary"
                    fullWidth
                    onClick={handleLogout}>
                    {t('LoginPage.Logout')}
                  </Button>
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </HeaderGroup>
    </>
  );
  return headerContent;
};
