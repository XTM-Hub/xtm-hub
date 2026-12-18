import { ConnectedPlatform } from '@/components/connected-products/useConnectedPlatforms';
import {
  buildClickParams,
  findTrackedElement,
} from '@/lib/analytics/analytics.click';
import testRender from '@/utils/test/test-render';
import { Menu, MenuContent } from '@filigran/design-system';
import {
  PlatformContract,
  ServiceDefinitionIdentifier,
} from '@graphql/generated';
import { screen } from '@testing-library/react';
import { useTranslations } from 'next-intl';
import { describe, expect, it } from 'vitest';
import { ConnectedProductItem } from './ConnectedProductItem';

const t = useTranslations();

const MONITORING_PAGE = 'Header.ConnectedProducts.MonitoringPage';
const GO_TO_APP =
  'Header.ConnectedProducts.GoToApp Accessibility.OpensInNewTab';
const DISABLED_REASON = 'Header.ConnectedProducts.DisabledReason';

const buildPlatform = (
  overrides: Partial<ConnectedPlatform> = {}
): ConnectedPlatform => ({
  id: 'platform-1',
  platform_id: 'platform-1',
  title: 'my openaev instance',
  url: 'https://openaev.example.com',
  contract: PlatformContract.Ce,
  identifier: ServiceDefinitionIdentifier.OpenaevRegistration,
  subscription: {
    end_date: null,
    start_date: null,
    service_instance: { id: 'service-instance-1', name: 'instance' },
  },
  deployment_request: null,
  ...overrides,
});

const renderItem = (platform: ConnectedPlatform) =>
  testRender(
    // MenuSubTrigger throws outside an open Menu
    <Menu defaultOpen>
      <MenuContent>
        <ConnectedProductItem
          platform={platform}
          t={t}
        />
      </MenuContent>
    </Menu>
  );

// the accessible name also carries the platform logo alternative text
const getRow = () =>
  screen.getByRole('menuitem', { name: /my openaev instance/ });

// The logo is the product icon followed by its name, drawn once for each
// theme: only one of the two images is visible.
const queryLogos = (row: HTMLElement) =>
  Array.from(row.querySelectorAll('img'));

// jsdom lays every element out at zero size, so Radix closes a sub-menu as soon
// as the pointer leaves its trigger: the sub-menu is opened by a click.
const openSubmenu = async (
  user: ReturnType<typeof testRender>['user'],
  title = 'my openaev instance'
) => {
  // the accessible name also carries the contract badge
  await user.click(
    await screen.findByRole('menuitem', { name: new RegExp(title) })
  );
};

describe('ConnectedProductItem', () => {
  it('shows the Trial badge when the contract is trial', () => {
    renderItem(buildPlatform({ contract: PlatformContract.Trial }));

    expect(
      screen.getByText('Header.ConnectedProducts.Trial')
    ).toBeInTheDocument();
  });

  it.each`
    contract               | description
    ${PlatformContract.Ce} | ${'CE'}
    ${PlatformContract.Ee} | ${'EE'}
  `(
    'does not show the Trial badge when the contract is $description',
    ({ contract }) => {
      renderItem(buildPlatform({ contract }));

      expect(
        screen.queryByText('Header.ConnectedProducts.Trial')
      ).not.toBeInTheDocument();
    }
  );

  it('shows the EE badge when the contract is EE', () => {
    renderItem(buildPlatform({ contract: PlatformContract.Ee }));

    expect(screen.getByText('Header.ConnectedProducts.EE')).toBeInTheDocument();
  });

  it.each`
    contract                  | description
    ${PlatformContract.Ce}    | ${'CE'}
    ${PlatformContract.Trial} | ${'trial'}
  `(
    'does not show the EE badge when the contract is $description',
    ({ contract }) => {
      renderItem(buildPlatform({ contract }));

      expect(
        screen.queryByText('Header.ConnectedProducts.EE')
      ).not.toBeInTheDocument();
    }
  );

  it.each`
    identifier                                         | description
    ${ServiceDefinitionIdentifier.OpenctiRegistration} | ${'OpenCTI'}
    ${ServiceDefinitionIdentifier.OpenaevRegistration} | ${'OpenAEV'}
    ${ServiceDefinitionIdentifier.XtmoneRegistration}  | ${'XTM One'}
  `(
    'renders the platform logo with its name for a $description platform',
    ({ identifier, description }) => {
      renderItem(buildPlatform({ identifier, subscription: null, url: '' }));

      const logos = queryLogos(getRow());
      expect(logos).toHaveLength(2);
      logos.forEach((logo) => expect(logo).toHaveAttribute('alt', description));
    }
  );

  it('renders no platform logo for an unmapped identifier', () => {
    renderItem(
      buildPlatform({
        identifier: ServiceDefinitionIdentifier.XtmPlatformBundle,
        subscription: null,
        url: '',
      })
    );

    expect(queryLogos(getRow())).toHaveLength(0);
  });

  it('renders the instance title in full under the logo', () => {
    const title =
      'XTM One - Filigran CTEM with a very long title that must wrap';

    renderItem(buildPlatform({ title }));

    expect(screen.getByText(title)).toBeInTheDocument();
  });

  it('does not show the actions before the row is opened', () => {
    renderItem(buildPlatform());

    expect(screen.queryByText(MONITORING_PAGE)).not.toBeInTheDocument();
  });

  it('links the monitoring page to the service detail page when a service instance is linked', async () => {
    const { user } = renderItem(buildPlatform());

    await openSubmenu(user);

    expect(
      await screen.findByRole('menuitem', { name: MONITORING_PAGE })
    ).toHaveAttribute(
      'href',
      '/app/service/openaev_registration/service-instance-1'
    );
  });

  it('links bundle products to the XTM Platform trial details page', async () => {
    const { user } = renderItem(
      buildPlatform({
        contract: PlatformContract.Trial,
        deployment_request: {
          parent_id: 'bundle-deployment-request-1',
        },
      })
    );

    await openSubmenu(user);

    expect(
      await screen.findByRole('menuitem', { name: MONITORING_PAGE })
    ).toHaveAttribute('href', '/app/service/xtm-platform-trial');
  });

  it('does not offer the monitoring page when no service instance is linked', async () => {
    const { user } = renderItem(buildPlatform({ subscription: null }));

    await openSubmenu(user);

    expect(
      await screen.findByRole('menuitem', { name: GO_TO_APP })
    ).toBeInTheDocument();
    expect(screen.queryByText(MONITORING_PAGE)).not.toBeInTheDocument();
  });

  it('separates the monitoring page from the app link when both are offered', async () => {
    const { user } = renderItem(
      buildPlatform({ url: 'https://openaev.example.com' })
    );

    await openSubmenu(user);

    await screen.findByRole('menuitem', { name: MONITORING_PAGE });
    expect(screen.getAllByRole('separator')).toHaveLength(1);
  });

  it('does not draw a separator when only one action is offered', async () => {
    const { user } = renderItem(buildPlatform({ subscription: null }));

    await openSubmenu(user);

    await screen.findByRole('menuitem', { name: GO_TO_APP });
    expect(screen.queryByRole('separator')).not.toBeInTheDocument();
  });

  it('opens the app in a new tab when a url is set', async () => {
    const { user } = renderItem(
      buildPlatform({ url: 'https://openaev.example.com' })
    );

    await openSubmenu(user);

    const link = await screen.findByRole('menuitem', { name: GO_TO_APP });
    expect(link).toHaveAttribute('href', 'https://openaev.example.com');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('does not offer the app when no url is set', async () => {
    const { user } = renderItem(buildPlatform({ url: '' }));

    await openSubmenu(user);

    expect(
      await screen.findByRole('menuitem', { name: MONITORING_PAGE })
    ).toBeInTheDocument();
    expect(screen.queryByText('Header.ConnectedProducts.GoToApp')).toBeNull();
  });

  it('resolves the product analytics context for a link of the opened sub-menu', async () => {
    const { user } = renderItem(buildPlatform());

    await openSubmenu(user);
    const link = await screen.findByRole('menuitem', { name: MONITORING_PAGE });

    const tracked = findTrackedElement(link);
    expect(tracked?.elementId).toBe('platform_details_open');
    expect(buildClickParams(tracked!, 'Home').product).toBe('OpenAEV');
  });

  describe('when neither a monitoring page nor an app is available', () => {
    const platformWithoutActions = () =>
      buildPlatform({ subscription: null, url: '' });

    it('disables the row', () => {
      renderItem(platformWithoutActions());

      expect(getRow()).toHaveAttribute('data-disabled');
    });

    it('explains why when the row wrapper is focused', async () => {
      const { user } = renderItem(platformWithoutActions());

      await user.tab();
      const wrapper = screen
        .getByRole('menuitem', { name: /my openaev instance/ })
        .closest('span[tabindex="0"]');
      expect(wrapper).toBeInstanceOf(HTMLElement);
      if (wrapper instanceof HTMLElement) {
        wrapper.focus();
      }

      expect(
        (await screen.findAllByText(DISABLED_REASON)).length
      ).toBeGreaterThan(0);
    });
  });
});
