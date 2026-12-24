export const PUBLIC_CYBERSECURITY_SOLUTIONS_PATH = 'cybersecurity-solutions';

export const XTM_PLATFORM_ROADMAP_SLUG = 'xtm-platform-roadmap';

export const XTM_PLATFORM_RELEASES_SLUG = 'xtm-platform-releases';

export const SHARED_RELEASE_PARAM = 'releaseId';

export const XTM_PLATFORM_TRIAL_SLUG = 'xtm-platform-trial';

export const FEATURE_VOTING_SEGMENT = 'feature-voting';

export const APP_PATH = 'app';

export const XTM_PLATFORM_TRIAL_PATH = `/${APP_PATH}/service/${XTM_PLATFORM_TRIAL_SLUG}`;

export const xtmPlatformTrialBundlePath = (serviceInstanceId: string) =>
  `${XTM_PLATFORM_TRIAL_PATH}/${serviceInstanceId}`;

export const xtmPlatformTrialManageUsersPath = (serviceInstanceId: string) =>
  `${xtmPlatformTrialBundlePath(serviceInstanceId)}/manage-users`;

export const MANAGE_USERS_ORIGIN_PARAM = 'from';
export const MANAGE_USERS_ORIGIN_DASHBOARD = 'dashboard';

export const xtmPlatformTrialManageUsersFromDashboardPath = (
  serviceInstanceId: string
) =>
  `${xtmPlatformTrialManageUsersPath(serviceInstanceId)}?${MANAGE_USERS_ORIGIN_PARAM}=${MANAGE_USERS_ORIGIN_DASHBOARD}`;

export const XTM_PLATFORM_TRIAL_GUIDE_PATH = `/${APP_PATH}/service/xtm-platform-trial-guide`;

export const ADMIN_MANAGE_TRIALS_PATH = `/${APP_PATH}/admin/manage-trials`;

export const ADMIN_CSM_BOARD_PATH = `/${APP_PATH}/admin/csm-board`;
export const ADMIN_SERVICE_CATALOG_PATH = `/${APP_PATH}/admin/service-catalog`;

// Tells the page of a registered platform it was opened from the CSM board, to lead back to it.
export const REGISTERED_PLATFORM_ORIGIN_PARAM = 'from';
export const REGISTERED_PLATFORM_ORIGIN_CSM_BOARD = 'csm-board';
