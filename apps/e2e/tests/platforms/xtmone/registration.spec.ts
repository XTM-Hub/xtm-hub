import { Page } from '@playwright/test';
import { expect, test } from '../../fixtures/baseFixtures';
import { getLastConnectivityCheck } from '../../db-utils/platform-configuration.helper';
import { XtmHubRegistrationTab } from '../../model/register.pageModel';
import { getPlatformUrl } from '../../model/platforms/xtm-platform.pageModel';
import XtmOnePage, { XTMONE } from '../../model/platforms/xtmone.pageModel';
import {
  expectPlatformListedInXtmHub,
  signInToXtmHub,
  skipWithoutPlatform,
} from '../platform-registration';

// Signs in to XTM Hub and to XTM One, in the same browser context, and opens XTM One's Filigran Experience, where its
// XTM Hub card shows "Not connected".
const signInToXtmHubAndXtmOne = async (page: Page) => {
  await signInToXtmHub(page);

  const xtmOnePage = new XtmOnePage(page);
  await xtmOnePage.login();
  await xtmOnePage.navigateToExperience();
  // XTM Hub forgot any previous registration when its database was reset: the check XTM One runs as the page opens
  // makes it drop the registration too.
  // Waiting for the badge is enough: the card shows a spinner instead of the badge while it loads and checks.
  await expect(xtmOnePage.getRegistrationStatus('Not connected')).toBeVisible();
  return xtmOnePage;
};

// XTM One registers itself on XTM Hub the way a user does: from its Filigran Experience it opens XTM Hub in a new tab,
// and XTM Hub posts the platform token back to it. XTM One has no one-click deploy yet.
test.describe('XTM One registration', () => {
  skipWithoutPlatform(XTMONE);

  const displayedName = 'E2E XTM One';
  let xtmOnePage: XtmOnePage;

  test.beforeEach(async ({ page }) => {
    xtmOnePage = await signInToXtmHubAndXtmOne(page);
  });

  test('should register and unregister XTM One', async ({ page }) => {
    await test.step('register from XTM One', async () => {
      const xtmHubTab = new XtmHubRegistrationTab(
        await xtmOnePage.openRegistrationTab()
      );
      await expect(xtmHubTab.getConnectionHeading(XTMONE.name)).toBeVisible();
      await xtmHubTab.connect(displayedName);

      await expect(xtmOnePage.getToast(XTMONE.connectedToast)).toBeVisible();
      await expect(xtmOnePage.getRegistrationStatus('Connected')).toBeVisible();
    });

    await test.step('XTM One is listed in XTM Hub', async () => {
      await expectPlatformListedInXtmHub(page, XTMONE.name, displayedName);
    });

    await test.step('unregister from XTM One', async () => {
      await xtmOnePage.navigateToExperience();
      await expect(xtmOnePage.getRegistrationStatus('Connected')).toBeVisible();
      const xtmHubTab = new XtmHubRegistrationTab(
        await xtmOnePage.openUnregistrationTab()
      );
      await expect(
        xtmHubTab.getDisconnectionHeading(XTMONE.name)
      ).toBeVisible();
      await xtmHubTab.confirmDisconnection();

      await expect(xtmOnePage.getToast(XTMONE.disconnectedToast)).toBeVisible();
      await expect(
        xtmOnePage.getRegistrationStatus('Not connected')
      ).toBeVisible();
    });
  });

  test('should stay unregistered when the registration is canceled in XTM Hub', async () => {
    const xtmHubTab = new XtmHubRegistrationTab(
      await xtmOnePage.openRegistrationTab()
    );
    await expect(xtmHubTab.getConnectionHeading(XTMONE.name)).toBeVisible();
    await xtmHubTab.cancel();

    await expect(xtmOnePage.getConnectButton()).toBeEnabled();
    await expect(
      xtmOnePage.getRegistrationStatus('Not connected')
    ).toBeVisible();
  });

  test('should check its connectivity with XTM Hub each time the Filigran Experience opens', async () => {
    await xtmOnePage.registerOnXtmHub(displayedName);
    const xtmOneUrl = getPlatformUrl(XTMONE);

    // Two visits in a row: each one must reach XTM Hub, not only the first.
    for (const visit of [1, 2]) {
      await test.step(`visit ${visit} of the Filigran Experience`, async () => {
        const previousCheck = await getLastConnectivityCheck(xtmOneUrl);
        expect(previousCheck).not.toBeNull();

        const checkResponse = await xtmOnePage.checkFromExperience();
        expect(checkResponse.ok()).toBeTruthy();
        await expect(
          xtmOnePage.getRegistrationStatus('Connected')
        ).toBeVisible();

        await expect
          .poll(() => getLastConnectivityCheck(xtmOneUrl))
          .toBeGreaterThan(previousCheck ?? 0);
      });
    }
  });
});
