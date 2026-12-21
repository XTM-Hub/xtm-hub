import { expect, test } from '../fixtures/baseFixtures';
import LoginPage from '../model/login.pageModel';
import XTMPlatformRoadmapPage from '../model/xtm-platform-roadmap.pageModel';
import { addEpic } from '../db-utils/epic.helper';
import { ADMIN_USER } from '../db-utils/const';

test.describe('XTM Platform Roadmap', () => {
  let loginPage: LoginPage;
  let xtmPlatformRoadmapPage: XTMPlatformRoadmapPage;
  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    xtmPlatformRoadmapPage = new XTMPlatformRoadmapPage(page);
  });

  async function seedNextEpics() {
    await addEpic({
      title: 'TitleDraft1',
      short_description: 'Short description for a draft',
      description: 'This is a draft epic',
      products: ['opencti'],
      active: false,
      timeline: 'next',
      uploader_id: ADMIN_USER.ID,
    });
    await addEpic({
      title: 'Title2',
      short_description: 'Short description',
      description: 'This is an epic',
      products: ['opencti'],
      active: true,
      timeline: 'next',
      uploader_id: ADMIN_USER.ID,
    });
    await addEpic({
      title: 'Title3',
      short_description: 'Short description for another epic',
      description: 'This is a second epic',
      problem_to_solve: 'Problem of the second epic',
      proposed_solution: 'Solution of the second epic',
      expected_value: 'Value of the second epic',
      products: ['openaev'],
      active: true,
      timeline: 'next',
      uploader_id: ADMIN_USER.ID,
    });
  }

  test('Should allow Filigran user to perform a CRUD of an epic', async ({
    page,
  }) => {
    await loginPage.navigateToAndLogin();
    await xtmPlatformRoadmapPage.navigateToService();
    await test.step('Add an epic', async () => {
      await xtmPlatformRoadmapPage.addEpic({
        title: 'Title',
        short_description: 'Short description',
        description: 'This is a test epic',
        problem_to_solve: 'Users lose track of indicators',
        proposed_solution: 'Watch them around the clock',
        expected_value: 'Indicators triaged in time',
        edition_type: 'EE',
      });

      await expect(
        xtmPlatformRoadmapPage.getSelectedProductFilter('OpenCTI (1)')
      ).toBeVisible();

      await expect(page.getByText(/^Title$/)).toBeVisible();
      await expect(page.getByText(/^EE$/)).toBeVisible();

      const detail = await xtmPlatformRoadmapPage.openEpicDetail('Title');
      await expect(detail.getByText('Short description')).toBeVisible();
      await expect(
        detail.getByRole('heading', { level: 3, name: 'Problem to Solve' })
      ).toBeVisible();
      await expect(
        detail.getByText('Users lose track of indicators')
      ).toBeVisible();
      await xtmPlatformRoadmapPage.closeEpicDetail();
    });
    await test.step('Update an epic', async () => {
      await xtmPlatformRoadmapPage.updateEpic({
        title: 'TitleModified',
        description: '',
        problem_to_solve: 'Problem modified',
        draft: false,
      });
      await expect(
        xtmPlatformRoadmapPage.getSelectedProductFilter('OpenCTI (1)')
      ).toBeVisible();
      await expect(page.getByText('TitleModified')).toBeVisible();

      const detail =
        await xtmPlatformRoadmapPage.openEpicDetail('TitleModified');
      await expect(detail.getByText('This is a test epic')).not.toBeVisible();
      await expect(detail.getByText('Problem modified')).toBeVisible();
      await xtmPlatformRoadmapPage.closeEpicDetail();
    });
    await test.step('Delete an epic', async () => {
      await xtmPlatformRoadmapPage.deleteEpic();
      await expect(
        xtmPlatformRoadmapPage.getSelectedProductFilter('OpenCTI (0)')
      ).toBeVisible();
    });
    await test.step('Create an epic integration', async () => {
      await xtmPlatformRoadmapPage.addEpic({
        title: 'Title integration',
        short_description: 'Short description for an integration',
        description: 'This is an integration epic',
        integration: true,
      });
      await expect(
        xtmPlatformRoadmapPage.getSelectedProductFilter('OpenCTI (1)')
      ).toBeVisible();
      await expect(page.getByText(/^integration$/)).toBeVisible();
      await expect(page.getByText(/^EE$/)).not.toBeVisible();
      await expect(page.getByText(/^CE$/)).not.toBeVisible();
      await expect(page.getByText(/^Partial EE$/)).not.toBeVisible();
    });
    await test.step('Create an epic draft', async () => {
      await xtmPlatformRoadmapPage.addEpic({
        title: 'TitleDraft',
        short_description: 'Short description for a draft',
        description: 'This is a draft epic',
        draft: true,
      });
      await expect(
        xtmPlatformRoadmapPage.getSelectedProductFilter('OpenCTI (2)')
      ).toBeVisible();
    });
    await test.step('Create an epic on several products', async () => {
      await xtmPlatformRoadmapPage.addEpic({
        title: 'TitleMultiProduct',
        short_description: 'Short description for several products',
        description: 'This is a multi product epic',
        products: ['OpenCTI', 'OpenAEV'],
      });

      await xtmPlatformRoadmapPage.filterByProducts(['OpenAEV (1)']);
      await expect(page.getByText('TitleMultiProduct')).toBeVisible();

      await xtmPlatformRoadmapPage.filterByProducts(['OpenCTI (3)']);
      await expect(page.getByText('TitleMultiProduct')).toBeVisible();
    });
    await test.step('Create an epic with a slack link picked from the list', async () => {
      await xtmPlatformRoadmapPage.addEpic({
        title: 'TitleSlackOption',
        short_description: 'Short description for a picked slack link',
        description: 'This is an epic with a picked slack link',
        slackLinkOption: 'XTM Hub',
      });

      const detail =
        await xtmPlatformRoadmapPage.openEpicDetail('TitleSlackOption');
      await expect(
        detail.getByRole('link', {
          name: 'Stay in the loop on the Filigran Community',
        })
      ).toHaveAttribute(
        'href',
        'https://filigran-community.slack.com/archives/C08HU35NPD4'
      );
      await xtmPlatformRoadmapPage.closeEpicDetail();
    });
    await test.step('Create an epic with a slack link typed by hand', async () => {
      await xtmPlatformRoadmapPage.addEpic({
        title: 'TitleSlackFreeText',
        short_description: 'Short description for a typed slack link',
        description: 'This is an epic with a typed slack link',
        slackLink: 'https://filigran-community.slack.com/archives/C0BMANSB4CW',
      });

      const detail =
        await xtmPlatformRoadmapPage.openEpicDetail('TitleSlackFreeText');
      await expect(
        detail.getByRole('link', {
          name: 'Stay in the loop on the Filigran Community',
        })
      ).toHaveAttribute(
        'href',
        'https://filigran-community.slack.com/archives/C0BMANSB4CW'
      );
      await xtmPlatformRoadmapPage.closeEpicDetail();
    });
  });

  test('Should keep the scroll position when opening and closing an epic detail', async ({
    page,
  }) => {
    // Zero-padded so the title sort keeps the last epic at the bottom
    const epicTitles = Array.from(
      { length: 12 },
      (_, index) => `Scrollable epic ${String(index + 1).padStart(2, '0')}`
    );
    for (const title of epicTitles) {
      await addEpic({
        title,
        // Must not contain the title: opening the detail matches it by substring
        short_description: 'Short description of a scroll test epic',
        description: `Full description of ${title}`,
        products: ['opencti'],
        active: true,
        timeline: 'next',
        uploader_id: ADMIN_USER.ID,
      });
    }
    const lastEpicTitle = epicTitles.at(-1)!;

    await loginPage.navigateToAndLogin();
    await xtmPlatformRoadmapPage.navigateToService();
    const lastEpic = page.getByText(lastEpicTitle, { exact: true });
    await expect(lastEpic).toBeVisible();

    await xtmPlatformRoadmapPage.scrollToBottom();
    await expect(lastEpic).toBeInViewport();
    const scrollOffset = await xtmPlatformRoadmapPage.getScrollOffset();
    expect(scrollOffset).toBeGreaterThan(0);

    await test.step('Opening the detail keeps the scroll position', async () => {
      const detail = await xtmPlatformRoadmapPage.openEpicDetail(lastEpicTitle);
      await expect(
        detail.getByText(`Full description of ${lastEpicTitle}`)
      ).toBeVisible();
      await expect(page).toHaveURL(/epicId=/);
      expect(await xtmPlatformRoadmapPage.getScrollOffset()).toBe(scrollOffset);
    });

    await test.step('Closing the detail keeps the scroll position', async () => {
      await xtmPlatformRoadmapPage.closeEpicDetail();
      await expect(page).not.toHaveURL(/epicId=/);
      expect(await xtmPlatformRoadmapPage.getScrollOffset()).toBe(scrollOffset);
    });
  });

  test('Should allow users that are not connected to view the xtm platform roadmap', async ({
    page,
  }) => {
    await testXTMPlatformRoadmapForUser(page);
  });

  test('Should allow community user to view the xtm platform roadmap', async ({
    page,
  }) => {
    await testXTMPlatformRoadmapForUser(page, 'user15@test.fr');
  });

  test('Should display added epics timeline counts on the homepage roadmap section', async ({
    page,
  }) => {
    await seedNextEpics();

    await page.goto('/en');

    const roadmapSection = page.locator('section').filter({
      has: page.getByRole('heading', {
        level: 2,
        name: 'XTM Platform Roadmap',
      }),
    });

    await test.step('roadmap section is visible on the homepage', async () => {
      await expect(roadmapSection).toBeVisible();
    });

    await test.step('Next timeline label is visible', async () => {
      await expect(
        roadmapSection.getByText('Next', { exact: true })
      ).toBeVisible();
    });

    await test.step('"See more" navigates to the roadmap page', async () => {
      // One click can be lost while the homepage is still settling, and nothing replays it: click
      // again until the address shows the roadmap page, never once the page has left the homepage.
      const seeMore = page.getByRole('link', { name: 'See more' });
      await expect(async () => {
        if (!/xtm-platform-roadmap/.test(page.url())) {
          await seeMore.click({ timeout: 3000 });
        }
        await expect(page).toHaveURL(/xtm-platform-roadmap/, { timeout: 3000 });
      }).toPass({ timeout: 30000 });
    });
  });

  async function testXTMPlatformRoadmapForUser(page, userEmail?: string) {
    if (userEmail) {
      await loginPage.navigateToAndLogin(userEmail);
      // The sign-in ends with a redirect to /app: navigating before it lands races with it.
      await page.waitForURL('/app');
    } else {
      await loginPage.navigateToPublicPages();
    }

    await seedNextEpics();

    await page.goto('/cybersecurity-solutions/xtm-platform-roadmap');

    await test.step("It should display the epics' page correctly", async () => {
      await expect(
        page.getByRole('button', { name: 'Create' })
      ).not.toBeVisible();

      await expect(
        page.getByText('TitleDraft1', { exact: true })
      ).not.toBeVisible();
      await expect(page.getByText('Title2', { exact: true })).toBeVisible();
      await expect(page.getByText('Title3', { exact: true })).toBeVisible();
    });
    await test.step('It should filter on a single product', async () => {
      await xtmPlatformRoadmapPage.filterByProducts(['OpenAEV (1)']);
      await expect(page.getByText('Title2', { exact: true })).not.toBeVisible();
      await expect(page.getByText('Title3', { exact: true })).toBeVisible();
    });

    await test.step('It should filter on several products', async () => {
      await xtmPlatformRoadmapPage.filterByProducts([
        'OpenAEV (1)',
        'OpenCTI (1)',
      ]);
      await expect(page.getByText('Title2', { exact: true })).toBeVisible();
      await expect(page.getByText('Title3', { exact: true })).toBeVisible();
    });

    await test.step('It should display details', async () => {
      const detail = await xtmPlatformRoadmapPage.openEpicDetail('Title3');
      await expect(
        detail.getByText('Short description for another epic', { exact: true })
      ).toBeVisible();
      await expect(
        detail.getByText('This is a second epic', { exact: true })
      ).toBeVisible();
      await expect(
        detail.getByText('Problem of the second epic', { exact: true })
      ).toBeVisible();
      await expect(
        detail.getByText('Solution of the second epic', { exact: true })
      ).toBeVisible();
      await expect(
        detail.getByText('Value of the second epic', { exact: true })
      ).toBeVisible();
    });
  }
});
