import { createUserWithPersonalSpace } from '../db-utils/user.helper';
import { expect, test } from '../fixtures/baseFixtures';
import AppLayoutPage from '../model/app-layout.pageModel';
import LoginPage from '../model/login.pageModel';
import UserPage from '../model/user.pageModel';

test.describe('App layout', () => {
  test('Should scroll a long list inside the main content, not the whole page', async ({
    page,
  }) => {
    // Enough rows, on a short enough viewport, for the hidden inputs of the lower rows to sit below the fold.
    for (let index = 0; index < 20; index++) {
      await createUserWithPersonalSpace(`layout-user-${index}@e2e-layout.com`);
    }
    await page.setViewportSize({ width: 1280, height: 600 });
    const loginPage = new LoginPage(page);
    const userPage = new UserPage(page);
    const appLayoutPage = new AppLayoutPage(page);

    await loginPage.navigateToAndLogin();
    await userPage.navigateToUserListAdmin();
    await expect(page.getByRole('table')).toBeVisible();

    const mainContentScroll = await appLayoutPage.getMainContentScroll();
    expect(mainContentScroll.scrollHeight).toBeGreaterThan(
      mainContentScroll.clientHeight
    );
    const documentScroll = await appLayoutPage.getDocumentScroll();
    expect(documentScroll.scrollHeight).toBe(documentScroll.clientHeight);
  });
});
