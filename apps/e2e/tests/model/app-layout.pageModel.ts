import { Page } from '@playwright/test';

export default class AppLayoutPage {
  constructor(private page: Page) {}

  // The header button that counts the connected products: "No connected product", "1 connected product"...
  getConnectedProductsButton(label: string) {
    return this.page.getByRole('button', { name: label, exact: true });
  }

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
