import { Page } from '@playwright/test';
import { expect } from '../fixtures/baseFixtures';
import NavigationMenu from './navigation-menu.pageModel';

export default class OrganizationPage {
  constructor(private page: Page) {}

  async navigateToOrgaAdmin() {
    const organizationLink = await new NavigationMenu(
      this.page
    ).getSettingsLink('Access', 'Organization');
    await expect(organizationLink).toBeVisible();
    await organizationLink.click();
    await expect(this.page.getByRole('heading', { level: 1 })).toContainText(
      'Organization'
    );
  }

  async createOrganization(
    organizationName: string,
    organizationDomain: string
  ) {
    await this.page
      .getByRole('button', { name: 'Create Organization' })
      .click();
    await this.page.getByPlaceholder('Name').fill(organizationName);
    await this.page.getByPlaceholder('Add a domain').click();
    await this.page.getByPlaceholder('Add a domain').fill(organizationDomain);
    await this.page.getByPlaceholder('Add a domain').press('Enter');

    await this.page.getByRole('button', { name: 'Validate' }).click();
  }

  private getRow(organizationName: string) {
    return this.page
      .getByRole('row')
      .filter({ has: this.page.getByText(organizationName, { exact: true }) });
  }

  private async openRowMenu(organizationName: string) {
    await this.getRow(organizationName)
      .getByRole('button', { name: 'Open menu', exact: true })
      .click();
  }

  async editOrganization(
    organizationName: string,
    organizationNewName: string
  ) {
    await this.openRowMenu(organizationName);
    await this.page.getByRole('menuitem', { name: 'Update' }).click();
    await this.page.getByPlaceholder('Name').fill(organizationNewName);

    await this.page.getByRole('button', { name: 'Validate' }).click();
  }

  async deleteOrganization(organizationName: string) {
    await this.openRowMenu(organizationName);
    await this.page.getByRole('menuitem', { name: 'Delete' }).click();

    await this.page.getByRole('button', { name: 'Delete' }).click();
  }
}
