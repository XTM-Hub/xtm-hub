import { Page } from '@playwright/test';

export default class AppLayoutPage {
  constructor(private page: Page) {}

  getMainContent() {
    return this.page.getByRole('main');
  }

  async getDocumentScroll() {
    return this.page.evaluate(() => ({
      scrollHeight: document.documentElement.scrollHeight,
      clientHeight: document.documentElement.clientHeight,
    }));
  }

  async getMainContentScroll() {
    return this.getMainContent().evaluate((main) => ({
      scrollHeight: main.scrollHeight,
      clientHeight: main.clientHeight,
    }));
  }
}
