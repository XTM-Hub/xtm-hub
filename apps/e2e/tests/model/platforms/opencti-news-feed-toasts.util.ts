import { Page } from '@playwright/test';

// OpenCTI stacks News Feed toasts over the top right of its pages, with a "Dismiss all" button. They cover the buttons
// the platform tests click, and Playwright then waits for a click until its timeout ("subtree intercepts pointer events").
//
// Runs `action` and dismisses the toasts whenever they cover what it clicks. It is not registered for the whole test on
// purpose: the News Feed tests (see OpenctiNewsFeedPage) assert on those toasts and must still see them.
export async function withNewsFeedToastsDismissed<T>(
  page: Page,
  action: () => Promise<T>
): Promise<T> {
  const dismissAllButton = page.getByRole('button', { name: 'Dismiss all' });
  await page.addLocatorHandler(dismissAllButton, async () => {
    await dismissAllButton.click();
  });
  try {
    return await action();
  } finally {
    await page.removeLocatorHandler(dismissAllButton);
  }
}
