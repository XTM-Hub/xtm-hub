'use client';

import UserListPage from '@/components/admin/user/UserListPage';
import { PortalContext } from '@/components/me/AppPortalContext';
import { OrganizationMembersList } from '@/components/organization/members/OrganizationMembersList';
import { BreadcrumbNav } from '@/components/ui/BreadcrumbNav';
import useGranted from '@/hooks/use-granted';
import { useAdminByPass } from '@/hooks/use-portal-capability';
import { useTranslate } from '@/hooks/use-translate';
import { APP_PATH } from '@/utils/path/constant';
import { OrganizationCapability } from '@graphql/generated';
import { useContext } from 'react';

const breadcrumbValue = [
  {
    label: 'MenuLinks.Home',
    href: `/${APP_PATH}`,
  },
  {
    label: 'MenuLinks.MyTeam',
  },
];

const PageLoader = () => {
  const t = useTranslate();
  const { me, isPersonalSpace } = useContext(PortalContext);
  // Organization admins (their capabilities, or BYPASS) get the user list, the other members the members list
  const canAdministrateOrganization = useGranted(
    OrganizationCapability.AdministrateOrganization
  );
  const canManageAccess = useGranted(OrganizationCapability.ManageAccess);
  const isPlatformAdmin = useAdminByPass();

  // My team does not exist in the personal space, for anyone
  if (isPersonalSpace) {
    return (
      <>
        <h2 className="title-2xl">{t('Utils.Error')}</h2>
        {t('Error.YouAreNotAuthorized')}
      </>
    );
  }

  if (!me) {
    return null;
  }

  const isOrganizationAdmin =
    canAdministrateOrganization || canManageAccess || isPlatformAdmin;

  return (
    <>
      <BreadcrumbNav value={breadcrumbValue} />
      <h1 className="sr-only">{t('MenuLinks.MyTeam')}</h1>
      {/* Personal data: masked in Clarity recordings. `contents` keeps the layout. */}
      <div
        data-clarity-mask="true"
        className="contents">
        {isOrganizationAdmin ? (
          <UserListPage organization={me.selected_organization_id} />
        ) : (
          <OrganizationMembersList
            organizationId={me.selected_organization_id}
          />
        )}
      </div>
    </>
  );
};

// Component export
export default PageLoader;
