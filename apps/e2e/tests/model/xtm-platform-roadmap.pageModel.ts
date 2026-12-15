import { expect, Locator, Page } from '@playwright/test';

export default class XTMPlatformRoadmapPage {
  constructor(private page: Page) {}

  private async openForm() {
    const form = this.page.locator('body > [role="dialog"]').last();
    await expect(form).toBeVisible();
    return form;
  }

  private async waitForFormToClose() {
    await expect(this.page.locator('body > [role="dialog"]')).toHaveCount(0);
  }

  async openEpicDetail(title: string) {
    await this.page.getByText(title).click();
    return this.openForm();
  }

  // Not Escape: right after opening, the dialog only listens for it once Radix
  // makes it the top layer, so the success snackbar of a fresh epic can take it
  async closeEpicDetail() {
    const detail = await this.openForm();
    await detail.getByRole('button', { name: 'Close', exact: true }).click();
    await this.waitForFormToClose();
  }

  // The page scrolls inside the app shell's <main>, not the window
  private getScrollContainer() {
    return this.page.locator('main');
  }

  async scrollToBottom() {
    await this.getScrollContainer().evaluate((main) =>
      main.scrollTo({ top: main.scrollHeight })
    );
  }

  getScrollOffset() {
    return this.getScrollContainer().evaluate((main) => main.scrollTop);
  }

  // Scoped to the field: the Slack link and search fields have their own Clear
  private getProductsField(container: Locator, name: string) {
    const input = this.page.getByRole('combobox', { name, exact: true });
    const root = container
      .locator('[data-combobox-root]')
      .filter({ has: input });
    return { root, input: root.getByRole('combobox', { name, exact: true }) };
  }

  private async selectProducts(form: Locator, products: string[]) {
    const field = this.getProductsField(form, 'Product');
    await field.root.getByRole('button', { name: 'Clear' }).click();
    await field.input.click();
    for (const product of products) {
      const option = this.page.getByRole('option', {
        name: product,
        exact: true,
      });
      await expect(option).toBeVisible();
      await option.click();
    }
    await this.page.keyboard.press('Escape');
  }

  getSelectedProductFilter(label: string) {
    return this.getProductsField(this.page.locator('main'), 'Filter by product')
      .root.getByRole('listitem')
      .filter({ hasText: label });
  }

  async filterByProducts(products: string[]) {
    const field = this.getProductsField(
      this.page.locator('main'),
      'Filter by product'
    );
    const clearAll = field.root.getByRole('button', { name: 'Clear' });
    if (await clearAll.isVisible()) {
      await clearAll.click();
    }
    await field.input.click();
    for (const product of products) {
      const option = this.page.getByRole('option', { name: product });
      await expect(option).toBeVisible();
      await option.click();
      await expect(option).toHaveAttribute('aria-selected', 'true');
    }
    await this.page.keyboard.press('Escape');
  }

  private async selectTimeline(form: Locator, timeline: string) {
    await form.getByRole('combobox', { name: 'Timeline' }).click();
    const option = this.page.getByRole('option', {
      name: timeline,
      exact: true,
    });
    await expect(option).toBeVisible();
    await option.click();
  }

  private async fillSlackLink(
    form: Locator,
    {
      slackLinkOption,
      slackLink,
    }: {
      slackLinkOption?: string;
      slackLink?: string;
    }
  ) {
    const field = form.getByRole('combobox', { name: 'Slack link' });
    if (slackLinkOption) {
      await field.click();
      const option = this.page
        .getByRole('listbox', { name: 'Slack link' })
        .getByRole('option', { name: slackLinkOption, exact: false });
      await expect(option).toBeVisible();
      await option.click();
      return;
    }
    if (slackLink) {
      await field.fill(slackLink);
      await this.page.keyboard.press('Escape');
    }
  }

  async addEpic({
    title,
    short_description,
    description,
    products = ['OpenCTI'],
    timeline = 'Now',
    integration = false,
    draft = true,
    edition_type = 'CE',
    slackLinkOption,
    slackLink,
    problem_to_solve = 'Problem to solve',
    proposed_solution = 'Proposed solution',
    expected_value = 'Expected value',
  }: {
    title: string;
    short_description: string;
    description?: string;
    problem_to_solve?: string;
    proposed_solution?: string;
    expected_value?: string;
    products?: string[];
    timeline?: string;
    integration?: boolean;
    draft?: boolean;
    edition_type?: string;
    slackLinkOption?: string;
    slackLink?: string;
  }) {
    await this.page
      .locator('main')
      .getByRole('button', { name: 'Create' })
      .click();
    const form = await this.openForm();
    await form.getByRole('textbox', { name: 'Title' }).fill(title);
    await form
      .getByRole('textbox', { name: 'Short description' })
      .fill(short_description);
    await this.fillDescriptionSections(form, {
      description,
      problem_to_solve,
      proposed_solution,
      expected_value,
    });
    await this.selectProducts(form, products);
    await this.fillSlackLink(form, { slackLinkOption, slackLink });
    await form.getByRole('radio', { name: edition_type, exact: true }).click();
    await this.selectTimeline(form, timeline);
    if (!draft) {
      await form.getByRole('checkbox', { name: 'Publish now' }).check();
    }
    if (integration) {
      await form.getByRole('checkbox', { name: 'Is an integration' }).click();
    }
    await form.getByRole('button', { name: 'Create epic' }).click();
    await this.waitForFormToClose();
  }

  async deleteEpic() {
    await this.page
      .getByRole('button', { name: 'Open menu', exact: true })
      .click();
    await this.page.getByRole('menuitem', { name: 'Delete' }).click();
    await this.page.getByRole('button', { name: 'Delete' }).click();
  }

  async updateEpic({
    title,
    short_description,
    description,
    products,
    timeline,
    draft,
    edition_type,
    slackLinkOption,
    slackLink,
    problem_to_solve,
    proposed_solution,
    expected_value,
  }: {
    title?: string;
    short_description?: string;
    description?: string;
    problem_to_solve?: string;
    proposed_solution?: string;
    expected_value?: string;
    products?: string[];
    timeline?: string;
    draft: boolean;
    edition_type?: string;
    slackLinkOption?: string;
    slackLink?: string;
  }) {
    await this.page
      .getByRole('button', { name: 'Open menu', exact: true })
      .click();
    await this.page.getByRole('menuitem', { name: 'Update' }).click();
    const form = await this.openForm();
    if (title) await form.getByRole('textbox', { name: 'Title' }).fill(title);
    if (short_description)
      await form
        .getByRole('textbox', { name: 'Short description' })
        .fill(short_description);
    await this.fillDescriptionSections(form, {
      description,
      problem_to_solve,
      proposed_solution,
      expected_value,
    });
    if (products) {
      await this.selectProducts(form, products);
    }
    await this.fillSlackLink(form, { slackLinkOption, slackLink });
    if (edition_type) {
      await form
        .getByRole('radio', { name: edition_type, exact: true })
        .click();
    }
    if (timeline) {
      await this.selectTimeline(form, timeline);
    }
    const publishedCheckbox = form.getByRole('checkbox', {
      name: 'Publish now',
    });
    if (!draft) {
      await publishedCheckbox.check();
    }
    if (draft) {
      await publishedCheckbox.uncheck();
    }
    await form.getByRole('button', { name: 'Update epic' }).click();
    await this.waitForFormToClose();
  }

  private async fillDescriptionSections(
    form: Locator,
    sections: {
      description?: string;
      problem_to_solve?: string;
      proposed_solution?: string;
      expected_value?: string;
    }
  ) {
    const fields = [
      { name: 'Full description', value: sections.description },
      { name: 'Problem to Solve', value: sections.problem_to_solve },
      { name: 'Proposed Solution', value: sections.proposed_solution },
      { name: 'Expected Value', value: sections.expected_value },
    ];
    for (const { name, value } of fields) {
      if (value !== undefined) {
        await form.getByRole('textbox', { name }).fill(value);
      }
    }
  }

  async navigateToService() {
    const menu = this.page.getByRole('navigation', { name: 'Main navigation' });
    await menu
      .getByRole('button', { name: 'XTM Platform', exact: true })
      .click();
    await menu.getByRole('link', { name: 'Roadmap', exact: true }).click();
  }
}
