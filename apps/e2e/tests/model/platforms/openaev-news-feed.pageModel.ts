import { Page, Request, Route } from '@playwright/test';
import { expect } from '../../fixtures/baseFixtures';
import OpenaevPage from './openaev.pageModel';

// The tabs of the XTM Hub News Feed of a real OpenAEV: the path of each one under the admin path, and the category
// of items its list asks OpenAEV for.
const TABS = {
  blogposts: { adminPath: '/profile/news-feed', category: 'BLOG_POST' },
  releases: {
    adminPath: '/profile/news-feed/github-releases',
    category: 'GITHUB_RELEASE',
  },
} as const;

export type OpenaevNewsFeedTab = keyof typeof TABS;

const SEARCH_REQUEST_PATH = '/news-feed/me/search';

// The XTM Hub News Feed of a real OpenAEV: the blogposts are cards, the GitHub releases are the rows of a table.
export default class OpenaevNewsFeedPage {
  private openaev: OpenaevPage;

  constructor(
    private page: Page,
    openaevUrl: string
  ) {
    this.openaev = new OpenaevPage(page, openaevUrl);
  }

  // The title of a card heads it, and is the only text of the card that nothing else on the page repeats. The row of a
  // release shows its version, not its title: only the name of its link carries the title.
  getItem(tab: OpenaevNewsFeedTab, title: string) {
    return tab === 'blogposts'
      ? this.page.getByRole('heading', { level: 3, name: title, exact: true })
      : this.page
          .getByRole('row')
          .filter({ has: this.getItemLink(tab, title) });
  }

  // OpenAEV makes the whole blogpost card a button, named by its title. A release has a link, named after its title.
  getItemLink(tab: OpenaevNewsFeedTab, title: string) {
    return tab === 'blogposts'
      ? this.page.getByRole('button', { name: title, exact: true })
      : this.page.getByRole('link', {
          name: `Open on GitHub: ${title}`,
          exact: true,
        });
  }

  // Opens a tab and waits until OpenAEV answered the search of its items successfully: an absent item is only absent
  // from then on, not while the list is still loading or after the search failed. A tab OpenAEV does not show (XTM Hub
  // does not provision its type to this version) falls back to another one, which never asks for this category: the
  // wait then fails instead of passing.
  async navigateTo(tab: OpenaevNewsFeedTab) {
    const { adminPath, category } = TABS[tab];
    const listLoaded = this.page.waitForResponse(
      (response) =>
        response.url().includes(SEARCH_REQUEST_PATH) &&
        response.url().includes(`category=${category}`) &&
        response.ok(),
      { timeout: 10_000 }
    );
    await this.openaev.navigateTo(adminPath);
    await listLoaded;
  }

  // OpenAEV pulls the news feed from XTM Hub in a background collector, not when the page opens: reload until it shows.
  // The collector runs every second in the CI, and the wait must fit in what remains of the test timeout.
  async waitForItem(tab: OpenaevNewsFeedTab, title: string) {
    await expect(async () => {
      await this.navigateTo(tab);
      await expect(this.getItem(tab, title)).toBeVisible({ timeout: 3_000 });
    }).toPass({ timeout: 30_000 });
  }

  // For an item OpenAEV was told to delete or to replace: it is no longer in its list once OpenAEV applied the change,
  // which is after the Hub stopped holding the item to pull. Reload until it is gone.
  async expectNoItem(tab: OpenaevNewsFeedTab, title: string) {
    await expect(async () => {
      await this.navigateTo(tab);
      await expect(this.getItem(tab, title)).toHaveCount(0, { timeout: 1_000 });
    }).toPass({ timeout: 15_000 });
  }

  // Opens the link of an item, which sends the browser to XTM Hub, then on to a site outside of it. No test visits that
  // site: its requests are answered here. The destination is the address the browser navigated to, not the first request
  // to that site: the page it loads asks for more (a prefetch of another blogpost, the manifest of GitHub), and the
  // navigation of a new tab can start before this route applies to it, so only the request events see it.
  async openItemLink(
    tab: OpenaevNewsFeedTab,
    title: string,
    isDestination: (url: URL) => boolean
  ): Promise<URL> {
    const context = this.page.context();
    const reached: URL[] = [];
    const record = (request: Request) => {
      const url = new URL(request.url());
      if (request.isNavigationRequest() && isDestination(url)) {
        reached.push(url);
      }
    };
    const answer = (route: Route) =>
      route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: 'The destination of the link',
      });
    context.on('request', record);
    await context.route(isDestination, answer);
    try {
      await this.getItemLink(tab, title).click();
      await expect
        .poll(() => reached.length, {
          message: `The link of "${title}" did not lead outside of XTM Hub`,
          timeout: 15_000,
        })
        .toBeGreaterThan(0);
    } finally {
      context.off('request', record);
      await context.unroute(isDestination, answer);
    }
    const [destination] = reached;
    if (!destination) {
      throw new Error(`The link of "${title}" did not lead outside of XTM Hub`);
    }
    return destination;
  }
}
