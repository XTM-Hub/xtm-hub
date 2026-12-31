import { Page } from '@playwright/test';
import { expect, test } from '../../fixtures/baseFixtures';
import {
  getLastConnectivityCheck,
  getStoredRegistrationStatus,
} from '../../db-utils/platform-configuration.helper';
import AppLayoutPage from '../../model/app-layout.pageModel';
import { HomePage } from '../../model/home.pageModel';
import NavigationMenu from '../../model/navigation-menu.pageModel';
import { XtmHubRegistrationTab } from '../../model/register.pageModel';
import RegisteredPlatformDetailPage from '../../model/registered-platform-detail.pageModel';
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

  test('should no longer list XTM One in XTM Hub once disconnected', async ({
    page,
  }) => {
    const homePage = new HomePage(page);
    const appLayout = new AppLayoutPage(page);
    const navigationMenu = new NavigationMenu(page);
    await xtmOnePage.registerOnXtmHub(displayedName);

    await test.step('XTM One counts as a connected product', async () => {
      expect(await homePage.navigateToAndListConnectedProducts()).toEqual([
        displayedName,
      ]);
      await expect(
        appLayout.getConnectedProductsButton('1 connected product')
      ).toBeVisible();
      await expect(
        await navigationMenu.getMyProductToggle(XTMONE.name)
      ).toBeVisible();
    });

    await test.step('unregister from XTM One', async () => {
      await xtmOnePage.navigateToExperience();
      const xtmHubTab = new XtmHubRegistrationTab(
        await xtmOnePage.openUnregistrationTab()
      );
      await xtmHubTab.confirmDisconnection();
      await expect(
        xtmOnePage.getRegistrationStatus('Not connected')
      ).toBeVisible();
    });

    await test.step('XTM One is not a connected product anymore', async () => {
      expect(await homePage.navigateToAndListConnectedProducts()).toEqual([]);
      await expect(
        appLayout.getConnectedProductsButton('No connected product')
      ).toBeVisible();
      // The section is open and rendered before "My product" is found absent from it.
      await expect(
        await navigationMenu.getSectionLink(XTMONE.name, 'Live Demo')
      ).toBeVisible();
      await expect(
        await navigationMenu.getMyProductToggle(XTMONE.name)
      ).toHaveCount(0);
      // Deactivated, not deleted
      expect(await getStoredRegistrationStatus(getPlatformUrl(XTMONE))).toBe(
        'inactive'
      );
    });
  });

  test('should lose its connectivity once disconnected from XTM Hub, then connect again', async ({
    page,
  }) => {
    await xtmOnePage.registerOnXtmHub(displayedName);

    await test.step('disconnect from XTM Hub', async () => {
      await new HomePage(page).navigateTo();
      await new NavigationMenu(page).openMyProduct(XTMONE.name, displayedName);
      const detailPage = new RegisteredPlatformDetailPage(page);
      await detailPage.assertCurrentPage('xtmone_registration');
      await detailPage.disconnect();
    });

    await test.step('XTM One reports the lost connectivity', async () => {
      await xtmOnePage.navigateToExperience();
      await expect(
        xtmOnePage.getRegistrationStatus('Connectivity lost')
      ).toBeVisible();
    });

    await test.step('connect again from XTM One', async () => {
      const xtmHubTab = new XtmHubRegistrationTab(
        await xtmOnePage.openRegistrationTab()
      );
      await expect(xtmHubTab.getConnectionHeading(XTMONE.name)).toBeVisible();
      await xtmHubTab.connect(displayedName);
      await expect(xtmOnePage.getRegistrationStatus('Connected')).toBeVisible();
    });

    await test.step('XTM One is listed in XTM Hub again', async () => {
      await expectPlatformListedInXtmHub(page, XTMONE.name, displayedName);
    });

    await test.step('the next check of XTM One succeeds', async () => {
      const checkResponse = await xtmOnePage.checkFromExperience();
      expect(checkResponse.ok()).toBeTruthy();
      await expect(xtmOnePage.getRegistrationStatus('Connected')).toBeVisible();
    });
  });
});
