import { Page } from '@playwright/test';
import { expect } from '../fixtures/baseFixtures';

export class CybersecuritySolutionsPage {
  constructor(private page: Page) {}

  // One click can be lost while the page is still settling, and nothing replays it: click again
  // until the browser leaves the public pages. Click only while still on them, so a redirect that
  // lands late is checked as a success and never clicked through on the auth provider page.
  async clickOnSignIn() {
    const isOnPublicPages = () =>
      new URL(this.page.url()).pathname.startsWith('/en');
    const logIn = this.page.getByRole('link', { name: /log in/i });
    await expect(async () => {
      if (isOnPublicPages()) {
        await logIn.click({ timeout: 3000 });
      }
      await this.page.waitForURL((url) => !url.pathname.startsWith('/en'), {
        timeout: 5000,
      });
    }).toPass({ timeout: 30000 });
  }

  async clickOnSignUp() {
    await this.page.getByRole('link', { name: /sign up/i }).click();
  }

  async navigateTo() {
    await this.page.goto('/');
  }

  async assertCurrentPage() {
    await this.page.waitForURL('/en');
    await expect(
      this.page.getByRole('heading', {
        level: 1,
        name: 'Extend and scale your XTM Platform',
      })
    ).toBeVisible();
  }
}
