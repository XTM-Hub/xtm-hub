import { Locator, Page } from '@playwright/test';
import { expect } from '../../fixtures/baseFixtures';
import { XtmHubRegistrationTab } from '../register.pageModel';
import { getPlatformUrl } from './xtm-platform.pageModel';

// A real XTM One, started by xtm-hub-dev/docker-compose-ci-xtmone.yml. Unlike OpenCTI and OpenAEV, XTM One registers
// itself from its Filigran Experience page, in a new tab on XTM Hub that posts the platform token back to it.
export const XTMONE = {
  name: 'XTM One',
  // Set by the CI compose override that starts XTM One.
  urlVariable: 'XTMONE_URL',
  adminEmail: process.env.XTMONE_ADMIN_EMAIL ?? 'admin@xtmone.io',
  adminPassword: process.env.XTMONE_ADMIN_PASSWORD ?? 'xtmone-e2e-admin',
  connectedToast: 'This platform is registered with the XTM Hub',
  disconnectedToast: 'This platform is no longer registered with the XTM Hub',
} as const;

// XTM One's URL, as the browser of the tests reaches it.
const getXtmOneUrl = () => getPlatformUrl(XTMONE);

export type XtmOneRegistrationStatus =
  'Connected' | 'Connectivity lost' | 'Not connected';

export default class XtmOnePage {
  constructor(private page: Page) {}

  // XTM One also copies each toast into an aria-live region, prefixed with "Notification": only the exact text is the
  // toast itself.
  getToast(text: string) {
    return this.page.getByText(text, { exact: true });
  }

  async login() {
    await this.page.goto(`${getXtmOneUrl()}/login`);
    await this.page.getByLabel('Email').fill(XTMONE.adminEmail);
    await this.page
      .getByLabel('Password', { exact: true })
      .fill(XTMONE.adminPassword);
    await this.page.getByRole('button', { name: 'Sign In' }).click();
    await expect(
      this.page.getByRole('link', { name: 'Home', exact: true })
    ).toBeVisible();
  }

  async navigateToExperience() {
    await this.page.goto(`${getXtmOneUrl()}/filigran-experience`);
    await expect(this.getXtmHubCard()).toBeVisible();
  }

  getXtmHubCard() {
    return this.page.getByTestId('experience-xtm-hub-card');
  }

  // The "Connection status" badge of the card. XTM One marks its badges with data-slot="badge".
  getRegistrationStatus(status: XtmOneRegistrationStatus) {
    return this.getXtmHubCard()
      .locator('[data-slot="badge"]')
      .filter({ hasText: new RegExp(`^${status}$`) });
  }

  getConnectButton() {
    return this.getXtmHubCard().getByRole('button', {
      name: 'Connect to XTM Hub',
    });
  }

  // Opening the Filigran Experience makes XTM One ask XTM Hub about its registration: returns XTM One's answer.
  async checkFromExperience() {
    const check = this.page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        response.url().endsWith('/xtm-hub/registration/check')
    );
    await this.navigateToExperience();
    return check;
  }

  // Clicks the given button and returns the XTM Hub tab XTM One opens for it.
  private async openXtmHubTab(button: Locator) {
    const popupPromise = this.page.waitForEvent('popup');
    await button.click();
    const popup = await popupPromise;
    await popup.waitForLoadState();
    return popup;
  }

  openRegistrationTab() {
    return this.openXtmHubTab(this.getConnectButton());
  }

  // Disconnecting asks for a confirmation first: the dialog's button is the one that opens XTM Hub.
  async openUnregistrationTab() {
    await this.getXtmHubCard()
      .getByRole('button', { name: 'Disconnect from XTM Hub' })
      .click();
    return this.openXtmHubTab(
      this.page
        .getByRole('dialog')
        .getByRole('button', { name: 'Disconnect', exact: true })
    );
  }

  // Registers XTM One from its Filigran Experience, the way the user does, and waits for it to show "Connected".
  async registerOnXtmHub(displayedName: string) {
    const xtmHubTab = new XtmHubRegistrationTab(
      await this.openRegistrationTab()
    );
    await xtmHubTab.connect(displayedName);
    await expect(this.getRegistrationStatus('Connected')).toBeVisible();
  }
}
