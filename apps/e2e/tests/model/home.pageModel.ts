import { Page } from '@playwright/test';
import { expect } from '../fixtures/baseFixtures';

export class HomePage {
  constructor(private page: Page) {}

  async navigateTo() {
    await this.page.goto('/app');
  }

  // An empty list of connected products looks like one still loading: this waits for XTM Hub to answer the list the
  // header and the left menu render, and returns the names it holds.
  async navigateToAndListConnectedProducts() {
    const listResponse = this.page.waitForResponse((response) => {
      const request = response.request();
      if (
        request.method() !== 'POST' ||
        !request.url().endsWith('/graphql-api')
      ) {
        return false;
      }
      const body = request.postDataJSON();
      return (
        body?.operationName === 'RegisteredPlatformsList' &&
        body.variables?.input?.onlyActive === true
      );
    });
    await this.navigateTo();
    const { data } = await (await listResponse).json();
    return (data.registeredPlatforms as { title: string }[]).map(
      ({ title }) => title
    );
  }

  async assertCurrentPage() {
    await this.page.waitForURL('/app');
    await expect(
      this.page.getByText('XTM Platform', { exact: true })
    ).toBeVisible();
  }
}
