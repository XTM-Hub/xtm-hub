import cron from 'node-cron';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const cronMocks = vi.hoisted(() => ({
  scheduledCallbacks: [] as Array<() => Promise<void> | void>,
  scheduledTaskStops: [] as Array<ReturnType<typeof vi.fn>>,
  requestContextRunMock: vi.fn(
    async (_context: unknown, callback: () => Promise<void> | void) =>
      callback()
  ),
  expireTrialsMock: vi.fn(async () => undefined),
  sendPendingUsersDigestMock: vi.fn(async () => undefined),
  sendPublicRoadmapMonthlyReminderMock: vi.fn(async () => undefined),
  sendProductReleaseMonthlyReminderMock: vi.fn(async () => undefined),
  isProductReleaseEnabled: vi.fn(() => false),
  removeExpiredGroupsMock: vi.fn(async () => undefined),
  cleanExpiredNewsFeedItemsMock: vi.fn(async () => undefined),
  sendResourceNotPublishedReminderMock: vi.fn(async () => undefined),
  syncUserAccountStatusWithAuth0Mock: vi.fn(async () => undefined),
  purgeExpiredAssertionIdsMock: vi.fn(async () => undefined),
  auth0Sync: { enabled: true },
}));

vi.mock('./config', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./config')>();
  return {
    default: { ...actual.default, auth0_sync: cronMocks.auth0Sync },
  };
});

vi.mock('node-cron', () => ({
  default: {
    schedule: vi.fn(
      (_expression: string, callback: () => Promise<void> | void) => {
        cronMocks.scheduledCallbacks.push(callback);
        const stop = vi.fn();
        cronMocks.scheduledTaskStops.push(stop);
        return { stop };
      }
    ),
  },
}));

vi.mock('./context/request.context', () => ({
  requestContext: {
    run: cronMocks.requestContextRunMock,
  },
}));

vi.mock('./modules/deployment/deployment.app', () => ({
  DeploymentApp: {
    expireTrials: cronMocks.expireTrialsMock,
  },
}));

vi.mock(
  './modules/organization-management/user/user-organization/user-organization.app',
  () => ({
    UserOrganizationApp: {
      sendPendingUsersDigest: cronMocks.sendPendingUsersDigestMock,
    },
  })
);

vi.mock('./modules/xtm-platform-roadmap/epic.app', () => ({
  EpicApp: {
    sendPublicRoadmapMonthlyReminder:
      cronMocks.sendPublicRoadmapMonthlyReminderMock,
  },
}));

vi.mock('./modules/product-release/product-release.app', () => ({
  ProductReleaseApp: {
    sendMonthlyReminder: cronMocks.sendProductReleaseMonthlyReminderMock,
  },
}));

vi.mock('./utils/feature-flag.util', () => ({
  isFeatureEnabled: cronMocks.isProductReleaseEnabled,
}));

vi.mock('./modules/deployment/group/service-group.app', () => ({
  ServiceGroupApp: {
    removeExpiredGroups: cronMocks.removeExpiredGroupsMock,
  },
}));

vi.mock('./utils/app-logger.util', () => ({
  logApp: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('./modules/document/document.app', () => ({
  DocumentApp: {
    sendResourceNotPublishedReminder:
      cronMocks.sendResourceNotPublishedReminderMock,
  },
}));

vi.mock('./modules/news-feed/news-feed.app', () => ({
  NewsFeedApp: {
    cleanExpiredNewsFeedItems: cronMocks.cleanExpiredNewsFeedItemsMock,
  },
}));

vi.mock(
  './modules/organization-management/user/user-account-status-sync/user-account-status-sync.app',
  () => ({
    UserAccountStatusSyncApp: {
      syncUserAccountStatusWithAuth0:
        cronMocks.syncUserAccountStatusWithAuth0Mock,
    },
  })
);

vi.mock(
  './modules/registration/platform-assertion/platform-assertion.app',
  () => ({
    PlatformAssertionApp: {
      purgeExpiredAssertionIds: cronMocks.purgeExpiredAssertionIdsMock,
    },
  })
);

import { initCronJobs, stopCronJobs } from './crons';
import { CRONS_USER_CONTEXT } from './portal.const';
import { logApp } from './utils/app-logger.util';

describe('crons', () => {
  beforeEach(() => {
    cronMocks.scheduledCallbacks.length = 0;
    cronMocks.scheduledTaskStops.length = 0;
    cronMocks.auth0Sync.enabled = true;
    vi.clearAllMocks();
    cronMocks.isProductReleaseEnabled.mockReturnValue(false);
    stopCronJobs();
  });

  it('should set CRONS_USER_CONTEXT for every cron task execution', async () => {
    initCronJobs();

    expect(cronMocks.scheduledCallbacks).toHaveLength(8);

    for (const callback of cronMocks.scheduledCallbacks) {
      await callback();
    }

    expect(cronMocks.requestContextRunMock).toHaveBeenCalledTimes(8);
    expect(cronMocks.requestContextRunMock).toHaveBeenNthCalledWith(
      1,
      CRONS_USER_CONTEXT,
      expect.any(Function)
    );
    expect(cronMocks.requestContextRunMock).toHaveBeenNthCalledWith(
      2,
      CRONS_USER_CONTEXT,
      expect.any(Function)
    );
    expect(cronMocks.requestContextRunMock).toHaveBeenNthCalledWith(
      3,
      CRONS_USER_CONTEXT,
      expect.any(Function)
    );
    expect(cronMocks.requestContextRunMock).toHaveBeenNthCalledWith(
      4,
      CRONS_USER_CONTEXT,
      expect.any(Function)
    );
    expect(cronMocks.requestContextRunMock).toHaveBeenNthCalledWith(
      5,
      CRONS_USER_CONTEXT,
      expect.any(Function)
    );
    expect(cronMocks.requestContextRunMock).toHaveBeenNthCalledWith(
      6,
      CRONS_USER_CONTEXT,
      expect.any(Function)
    );
    expect(cronMocks.requestContextRunMock).toHaveBeenNthCalledWith(
      7,
      CRONS_USER_CONTEXT,
      expect.any(Function)
    );
    expect(cronMocks.requestContextRunMock).toHaveBeenNthCalledWith(
      8,
      CRONS_USER_CONTEXT,
      expect.any(Function)
    );

    expect(cronMocks.expireTrialsMock).toHaveBeenCalledTimes(1);
    expect(cronMocks.sendPendingUsersDigestMock).toHaveBeenCalledTimes(1);
    expect(
      cronMocks.sendPublicRoadmapMonthlyReminderMock
    ).toHaveBeenCalledTimes(1);
    expect(cronMocks.removeExpiredGroupsMock).toHaveBeenCalledTimes(1);
    expect(cronMocks.cleanExpiredNewsFeedItemsMock).toHaveBeenCalledTimes(1);
    expect(
      cronMocks.sendResourceNotPublishedReminderMock
    ).toHaveBeenCalledTimes(1);
    expect(cronMocks.syncUserAccountStatusWithAuth0Mock).toHaveBeenCalledTimes(
      1
    );
    expect(cronMocks.purgeExpiredAssertionIdsMock).toHaveBeenCalledTimes(1);
  });

  it('should send the product release reminder instead of the roadmap email when PRODUCT_RELEASE is enabled', async () => {
    // Given
    cronMocks.isProductReleaseEnabled.mockReturnValue(true);
    initCronJobs();

    // When
    await cronMocks.scheduledCallbacks[2]!();

    // Then
    expect(
      cronMocks.sendProductReleaseMonthlyReminderMock
    ).toHaveBeenCalledTimes(1);
    expect(
      cronMocks.sendPublicRoadmapMonthlyReminderMock
    ).not.toHaveBeenCalled();
  });

  it('should schedule the purge of expired platform assertion ids every day at 05:00', () => {
    initCronJobs();

    expect(cron.schedule).toHaveBeenCalledWith(
      '0 5 * * *',
      expect.any(Function)
    );
  });

  it('should schedule the Auth0 sync hourly without overlap', () => {
    initCronJobs();

    expect(cron.schedule).toHaveBeenCalledWith(
      '0 * * * *',
      expect.any(Function),
      { noOverlap: true }
    );
  });

  it('should schedule the not published resources reminder every Monday at 10:00', () => {
    initCronJobs();

    expect(cron.schedule).toHaveBeenCalledWith(
      '0 10 * * 1',
      expect.any(Function)
    );
  });

  it('should log and swallow the error when the not published resources reminder fails', async () => {
    cronMocks.sendResourceNotPublishedReminderMock.mockRejectedValueOnce(
      new Error('reminder failed')
    );
    initCronJobs();
    const reminderCall = vi
      .mocked(cron.schedule)
      .mock.calls.find(([expression]) => expression === '0 10 * * 1');
    const reminder = reminderCall?.[1] as () => Promise<void>;

    await expect(reminder()).resolves.toBeUndefined();

    expect(logApp.error).toHaveBeenCalledWith(
      'sendResourceNotPublishedReminder job failed:',
      { error: new Error('reminder failed') }
    );
  });

  it('should not schedule the Auth0 sync when it is disabled', () => {
    cronMocks.auth0Sync.enabled = false;

    initCronJobs();

    expect(cronMocks.scheduledCallbacks).toHaveLength(7);
    expect(cron.schedule).not.toHaveBeenCalledWith(
      '0 * * * *',
      expect.any(Function),
      expect.anything()
    );
  });

  it('should stop all scheduled tasks', () => {
    initCronJobs();

    stopCronJobs();

    expect(cronMocks.scheduledTaskStops).toHaveLength(8);
    for (const stop of cronMocks.scheduledTaskStops) {
      expect(stop).toHaveBeenCalledTimes(1);
    }
  });
});
