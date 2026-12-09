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

const homeBreadcrumb = {
  label: 'MenuLinks.Home',
  href: `/${APP_PATH}`,
};

const breadcrumbValue = [
  homeBreadcrumb,
  {
    label: 'MenuLinks.Users',
  },
];

const myTeamBreadcrumbValue = [
  homeBreadcrumb,
  {
    label: 'MenuLinks.MyTeam',
  },
];

const LegacyUsersView = () => {
  const { me } = useContext(PortalContext);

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
};

const MyTeamView = () => {
  const t = useTranslate();
  const { me, isPersonalSpace } = useContext(PortalContext);
  // My team's admin predicate is GuardCapacityComponent's rule (its capabilities, or BYPASS), so its admins keep the user list
  const canAdministrateOrganization = useGranted(
    OrganizationCapability.AdministrateOrganization
  );
  const canManageAccess = useGranted(OrganizationCapability.ManageAccess);
  const isPlatformAdmin = useAdminByPass();

  // The error of GuardCapacityComponent, which refuses the personal space to everyone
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
      <h1 className="sr-only">{t('MenuLinks.MyTeam')}</h1>
      {isOrganizationAdmin ? (
        <UserListPage organization={me.selected_organization_id} />
      ) : (
        <OrganizationMembersList organizationId={me.selected_organization_id} />
      )}
    </>
  );
};

// Component
const PageLoader = () => {
  const isMyTeamEnabled = useIsFeatureEnabled(FeatureFlag.MyTeam);

  // Personal data: masked in Clarity recordings. `contents` keeps the layout.
  return (
    <div
      data-clarity-mask="true"
      className="contents">
      {isMyTeamEnabled ? <MyTeamView /> : <LegacyUsersView />}
    </div>
  );
};

// Component export
export default PageLoader;
