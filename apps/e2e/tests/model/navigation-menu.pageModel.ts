import { Page } from '@playwright/test';
import { expect } from '../fixtures/baseFixtures';

export default class NavigationMenu {
  constructor(private page: Page) {}

  async expandSection(sectionName: string) {
    // Exact, because the footer of the menu holds buttons such as "Cookie settings".
    const trigger = this.page.getByRole('button', {
      name: sectionName,
      exact: true,
    });
    // A click landing before hydration is lost, so retry until the section reports it is expanded.
    await expect(async () => {
      if ((await trigger.getAttribute('aria-expanded')) !== 'true') {
        await trigger.click();
      }
      await expect(trigger).toHaveAttribute('aria-expanded', 'true', {
        timeout: 1_000,
      });
    }).toPass();
    return this.page.getByRole('region', { name: sectionName });
  }

  async getSectionLink(sectionName: string, linkName: string | RegExp) {
    const section = await this.expandSection(sectionName);
    return section.getByRole('link', { name: linkName });
  }

  // The link of a registered product, under the "My product" menu of its section.
  // That menu is a side panel rendered in a portal, so its rows are menu items of the page, not
  // links inside the section.
  async getMyProductLink(sectionName: string, productTitle: string) {
    const section = await this.expandSection(sectionName);
    const trigger = section.getByRole('button', { name: 'My product' });
    const row = this.page.getByRole('menuitem', {
      name: productTitle,
      exact: true,
    });
    // Hovering the trigger already opens the panel, and a click then closes it: click only a closed one.
    await expect(async () => {
      if (!(await row.isVisible())) {
        await trigger.click();
      }
      await expect(row).toBeVisible({ timeout: 1_000 });
    }).toPass();
    return row;
  }

  // A link of the Settings menu, under the nested menu of its group ("Access", "Community",
  // "Management"). A group of a single link is a plain link of the section, with no menu of its own.
  async getSettingsLink(groupName: string, linkName: string) {
    const section = await this.expandSection('Settings');
    const group = section.getByRole('button', {
      name: groupName,
      exact: true,
    });
    const link = section.getByRole('link', { name: linkName, exact: true });
    // Waits for whichever of the two the menu renders, instead of deciding on a single early look.
    await group.or(link).first().waitFor();
    if (await link.isVisible()) {
      return link;
    }
    const row = this.page.getByRole('menuitem', {
      name: linkName,
      exact: true,
    });
    await expect(async () => {
      if (!(await row.isVisible())) {
        await group.click();
      }
      await expect(row).toBeVisible({ timeout: 1_000 });
    }).toPass();
    return row;
  }

  async openMyProduct(sectionName: string, productTitle: string) {
    await (await this.getMyProductLink(sectionName, productTitle)).click();
  }
}
