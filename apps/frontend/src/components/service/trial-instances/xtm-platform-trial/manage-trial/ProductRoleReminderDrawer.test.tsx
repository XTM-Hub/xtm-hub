import { ProductRoleReminderDrawer } from '@/components/service/trial-instances/xtm-platform-trial/manage-trial/ProductRoleReminderDrawer';
import { ROLE_PANELS } from '@/components/service/trial-instances/xtm-platform-trial/manage-trial/manage-trial.const';
import testRender from '@/utils/test/test-render';
import { PlatformIdentifier } from '@graphql/generated';
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

const TITLE = 'Service.Bundle.ManageTrial.RoleReminder.Title';
const TRIGGER = 'Service.Bundle.ManageTrial.RoleReminder.Button';
const ROLES_NAMESPACE = 'Service.Bundle.ManageTrial.Roles';

const asPattern = (key: string) => new RegExp(key.replaceAll('.', '\\.'));

const renderDrawer = (products: PlatformIdentifier[]) =>
  testRender(
    <ProductRoleReminderDrawer
      products={products}
      triggerAnalyticsId="trial_role_reminder_open"
    />
  );

const openDrawer = async (products: PlatformIdentifier[]) => {
  const { user } = renderDrawer(products);
  await user.click(screen.getByRole('button', { name: TRIGGER }));
  return { user, drawer: await screen.findByRole('dialog', { name: TITLE }) };
};

describe('ProductRoleReminderDrawer', () => {
  it('renders a trigger button that does not open the drawer by itself', () => {
    renderDrawer(Object.values(PlatformIdentifier));

    expect(screen.getByRole('button', { name: TRIGGER })).toHaveAttribute(
      'type',
      'button'
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens a drawer named by the title when the trigger is clicked', async () => {
    const { drawer } = await openDrawer(Object.values(PlatformIdentifier));

    expect(drawer).toBeInTheDocument();
  });

  it('lists a heading and every role label and description of each given product', async () => {
    const { drawer } = await openDrawer(Object.values(PlatformIdentifier));

    for (const { platform, roles } of ROLE_PANELS) {
      expect(
        within(drawer).getByRole('heading', {
          name: `${ROLES_NAMESPACE}.${platform}.Title`,
        })
      ).toBeInTheDocument();
      for (const role of roles) {
        expect(
          within(drawer).getByText(
            asPattern(`${ROLES_NAMESPACE}.${platform}.${role}.Label`)
          )
        ).toBeInTheDocument();
        expect(
          within(drawer).getByText(
            `${ROLES_NAMESPACE}.${platform}.${role}.Description`
          )
        ).toBeInTheDocument();
      }
    }
  });

  it('only lists the given products', async () => {
    const { drawer } = await openDrawer([PlatformIdentifier.Xtmone]);

    expect(
      within(drawer).getByText(`${ROLES_NAMESPACE}.xtmone.Title`)
    ).toBeInTheDocument();
    expect(
      within(drawer).queryByText(`${ROLES_NAMESPACE}.opencti.Title`)
    ).not.toBeInTheDocument();
    expect(
      within(drawer).queryByText(`${ROLES_NAMESPACE}.openaev.Title`)
    ).not.toBeInTheDocument();
  });

  it('marks only the default role of a product', async () => {
    const { drawer } = await openDrawer([PlatformIdentifier.Xtmone]);

    expect(
      within(drawer).getAllByText(asPattern(`${ROLES_NAMESPACE}.DefaultSuffix`))
    ).toHaveLength(1);
    expect(
      within(drawer).getByText(
        asPattern(`${ROLES_NAMESPACE}.xtmone.User.Label`)
      ).textContent
    ).toContain(`${ROLES_NAMESPACE}.DefaultSuffix`);
  });

  it('closes the drawer with its close control', async () => {
    const { user, drawer } = await openDrawer(
      Object.values(PlatformIdentifier)
    );

    await user.click(
      within(drawer).getByRole('button', { name: 'Utils.Close' })
    );

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });
});
