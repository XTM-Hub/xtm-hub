import testRender from '@/utils/test/test-render';
import ClientSection from '@app/(application)/app/(user)/service/xtm-platform-trial/[serviceInstanceId]/manage-users/client-section';
import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  use: <T,>(value: T) => value,
}));

vi.mock(
  '@/components/service/trial-instances/xtm-platform-trial/manage-trial/ManageTrialHeader',
  () => ({
    ManageTrialHeader: () => <div data-testid="manage-trial-header" />,
  })
);

vi.mock(
  '@/components/service/trial-instances/xtm-platform-trial/manage-trial/ManageTrialRoleDescriptions',
  () => ({ ManageTrialRoleDescriptions: () => <div /> })
);
vi.mock(
  '@/components/service/trial-instances/xtm-platform-trial/manage-trial/ManageTrialTable',
  () => ({ ManageTrialTable: () => <div /> })
);
vi.mock('@graphql/service-group/service-group.keys', () => ({
  bundleProductsKeys: { list: () => ['bundleProducts'] },
  bundleUserServiceGroupsKeys: { list: () => ['bundleUserServiceGroups'] },
}));

vi.mock('@graphql/generated', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@graphql/generated')>()),
  useBundleUserServiceGroupsQuery: () => ({
    data: { bundleUserServiceGroups: [] },
  }),
  useBundleProductsQuery: () => ({
    data: { bundleProducts: [] },
    isLoading: false,
    isError: false,
  }),
}));

const renderClientSection = (fromDashboard: boolean) =>
  testRender(
    <ClientSection
      params={
        { serviceInstanceId: 'bundle-1' } as unknown as Promise<{
          serviceInstanceId: string;
        }>
      }
      fromDashboard={fromDashboard}
    />
  );

describe('manage-users ClientSection', () => {
  it('renders Settings, a link to the trials dashboard and Manage users when opened from the dashboard', () => {
    renderClientSection(true);

    expect(screen.getByText('MenuLinks.Settings')).not.toHaveAttribute('href');
    expect(
      screen.getByRole('link', { name: 'MenuLinks.Trials' })
    ).toHaveAttribute('href', '/app/admin/manage-trials');
    expect(
      screen.getByText('Service.Bundle.ManageTrial.Breadcrumb.ManageUsers')
    ).toHaveAttribute('aria-current', 'page');
    expect(
      screen.queryByRole('link', {
        name: 'Service.Bundle.ManageTrial.Breadcrumb.BundleName',
      })
    ).not.toBeInTheDocument();
  });

  it('links the trial breadcrumb item to the welcome page', () => {
    renderClientSection(false);

    expect(
      screen.getByRole('link', {
        name: 'Service.Bundle.ManageTrial.Breadcrumb.BundleName',
      })
    ).toHaveAttribute('href', '/app/service/xtm-platform-trial');
    expect(
      screen.getByText('Service.Bundle.ManageTrial.Breadcrumb.ManageUsers')
    ).toHaveAttribute('aria-current', 'page');
  });
});
