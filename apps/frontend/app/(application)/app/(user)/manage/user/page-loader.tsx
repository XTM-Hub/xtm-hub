'use client';

import GuardCapacityComponent from '@/components/AdminGuard';
import UserListPage from '@/components/admin/user/UserListPage';
import { PortalContext } from '@/components/me/AppPortalContext';
import { OrganizationMembersList } from '@/components/organization/members/OrganizationMembersList';
import { BreadcrumbNav } from '@/components/ui/BreadcrumbNav';
import useGranted from '@/hooks/use-granted';
import { useIsFeatureEnabled } from '@/hooks/use-is-feature-enabled';
import { useAdminByPass } from '@/hooks/use-portal-capability';
import { useTranslate } from '@/hooks/use-translate';
import { APP_PATH } from '@/utils/path/constant';
import { FeatureFlag, OrganizationCapability } from '@graphql/generated';
import { useContext } from 'react';

const breadcrumbValue = [
  {
    label: 'MenuLinks.Home',
    href: `/${APP_PATH}`,
  },
  {
    label: 'MenuLinks.Users',
  },
];

const myTeamBreadcrumbValue = [
  {
    label: 'MenuLinks.Home',
    href: `/${APP_PATH}`,
  },
  {
    label: 'MenuLinks.MyTeam',
  },
];

// Component
const PageLoader = () => {
  const t = useTranslate();
  const { me, isPersonalSpace } = useContext(PortalContext);
  const isMyTeamEnabled = useIsFeatureEnabled(FeatureFlag.MyTeam);
  // My team's admin predicate is the page guard's rule (its capabilities, or BYPASS), so its admins keep the user list
  const canAdministrateOrganization = useGranted(
    OrganizationCapability.AdministrateOrganization
  );
  const canManageAccess = useGranted(OrganizationCapability.ManageAccess);
  const isPlatformAdmin = useAdminByPass();

  if (!isMyTeamEnabled) {
    return (
      <GuardCapacityComponent
        displayError
        shouldNotBePersonalSpace
        capacityRestriction={[
          OrganizationCapability.AdministrateOrganization,
          OrganizationCapability.ManageAccess,
        ]}>
        <BreadcrumbNav value={breadcrumbValue} />
        <UserListPage organization={me?.selected_organization_id} />
      </GuardCapacityComponent>
    );
  }

  // The error of the page guard, which refuses the personal space to everyone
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
      <BreadcrumbNav value={myTeamBreadcrumbValue} />
      {isOrganizationAdmin ? (
        <UserListPage organization={me.selected_organization_id} />
      ) : (
        <>
          <h1 className="sr-only">{t('MenuLinks.MyTeam')}</h1>
          <OrganizationMembersList
            organizationId={me.selected_organization_id}
          />
        </>
      )}
    </>
  );
};

// Component export
export default PageLoader;
