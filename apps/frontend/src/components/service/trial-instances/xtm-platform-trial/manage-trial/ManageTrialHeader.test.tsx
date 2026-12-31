import { ManageTrialHeader } from '@/components/service/trial-instances/xtm-platform-trial/manage-trial/ManageTrialHeader';
import { mockGraphqlQuery } from '@/utils/test/msw/graphql-api';
import { mswServer } from '@/utils/test/msw/server';
import testRender from '@/utils/test/test-render';
import {
  BundleUserServiceGroupsQuery,
  OrganizationMembersForTrialPickerQuery,
  PlatformIdentifier,
  RemoveUsersFromBundleGroupsMutationVariables,
} from '@graphql/generated';
import { mockOrganizationMemberConnection } from '@graphql/mocks';
import { screen, waitFor, within } from '@testing-library/react';
import { graphql, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const showSnackbarMock = vi.hoisted(() => vi.fn());

vi.mock('@/components/ui/snackbar/snackbar-store', () => ({
  showSnackbar: showSnackbarMock,
}));

const GQL_OPERATION_REMOVE_USERS_FROM_BUNDLE_GROUPS =
  'RemoveUsersFromBundleGroups';

const bundleUserServiceGroupsResponse: BundleUserServiceGroupsQuery = {
  __typename: 'Query',
  bundleUserServiceGroups: [],
};

const usersResponse: OrganizationMembersForTrialPickerQuery = {
  __typename: 'Query',
  organizationMembers: mockOrganizationMemberConnection({ edges: [] }),
};

const setupQueryMocks = () => {
  mswServer.use(
    mockGraphqlQuery({
      queryName: 'BundleUserServiceGroups',
      data: bundleUserServiceGroupsResponse,
    }),
    mockGraphqlQuery({
      queryName: 'OrganizationMembersForTrialPicker',
      data: usersResponse,
    })
  );
};

const openBulkDeleteDialog = async (user: {
  click: (el: Element) => unknown;
}) => {
  await user.click(screen.getByLabelText('Utils.Delete'));
  return screen.getByRole('alertdialog');
};

describe('ManageTrialHeader', () => {
  beforeEach(() => {
    showSnackbarMock.mockReset();
  });

  it('renders no back button, the breadcrumb is the way back', () => {
    setupQueryMocks();

    testRender(
      <ManageTrialHeader
        serviceInstanceId="bundle-1"
        products={Object.values(PlatformIdentifier)}
        selectedUsers={[]}
        onUsersRemoved={vi.fn()}
      />
    );

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Service.Bundle.ManageTrial.BackButton')
    ).not.toBeInTheDocument();
  });

  it('opens the product role reminder drawer from the page actions', async () => {
    setupQueryMocks();

    const { user } = testRender(
      <ManageTrialHeader
        serviceInstanceId="bundle-1"
        products={[PlatformIdentifier.Xtmone]}
        selectedUsers={[]}
        onUsersRemoved={vi.fn()}
      />
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Service.Bundle.ManageTrial.RoleReminder.Button',
      })
    );

    expect(
      await screen.findByRole('dialog', {
        name: 'Service.Bundle.ManageTrial.RoleReminder.Title',
      })
    ).toBeInTheDocument();
  });

  it('puts the role reminder button before Group action and Add trial user', () => {
    setupQueryMocks();

    testRender(
      <ManageTrialHeader
        serviceInstanceId="bundle-1"
        products={Object.values(PlatformIdentifier)}
        selectedUsers={[{ id: 'user-1', email: 'user1@filigran.io' }]}
        onUsersRemoved={vi.fn()}
      />
    );

    const names = screen
      .getAllByRole('button')
      .map((button) => button.textContent);

    expect(
      names.indexOf('Service.Bundle.ManageTrial.RoleReminder.Button')
    ).toBe(0);
    expect(names).toEqual(
      expect.arrayContaining([
        'Service.Bundle.ManageTrial.GroupAction',
        'Service.Bundle.ManageTrial.AddTrialUser',
      ])
    );
    expect(
      names.indexOf('Service.Bundle.ManageTrial.RoleReminder.Button')
    ).toBeLessThan(names.indexOf('Service.Bundle.ManageTrial.GroupAction'));
    expect(
      names.indexOf('Service.Bundle.ManageTrial.GroupAction')
    ).toBeLessThan(names.indexOf('Service.Bundle.ManageTrial.AddTrialUser'));
  });

  it('opens the role reminder drawer above the add trial user dialog and keeps the form', async () => {
    setupQueryMocks();

    const { user } = testRender(
      <ManageTrialHeader
        serviceInstanceId="bundle-1"
        products={[PlatformIdentifier.Xtmone]}
        selectedUsers={[]}
        onUsersRemoved={vi.fn()}
      />
    );
    await user.click(
      screen.getByRole('button', {
        name: 'Service.Bundle.ManageTrial.AddTrialUser',
      })
    );
    const addDialog = await screen.findByRole('dialog', {
      name: 'Service.Bundle.ManageTrial.AddUserDialog.Title',
    });
    const email = within(addDialog).getByRole('combobox', {
      name: 'Service.Bundle.ManageTrial.AddUserDialog.EmailPlaceholder',
    });
    await user.type(email, 'new.user');

    await user.click(
      within(addDialog).getByRole('button', {
        name: 'Service.Bundle.ManageTrial.RoleReminder.Button',
      })
    );
    const drawer = await screen.findByRole('dialog', {
      name: 'Service.Bundle.ManageTrial.RoleReminder.Title',
    });
    expect(drawer).toBeInTheDocument();
    expect(email).toHaveValue('new.user');

    // Escape closes the drawer only, then the dialog
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', {
          name: 'Service.Bundle.ManageTrial.RoleReminder.Title',
        })
      ).not.toBeInTheDocument();
    });
    expect(addDialog).toBeInTheDocument();
    expect(email).toHaveValue('new.user');

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', {
          name: 'Service.Bundle.ManageTrial.AddUserDialog.Title',
        })
      ).not.toBeInTheDocument();
    });
  });

  it('opens the add trial user dialog when the button is clicked', async () => {
    setupQueryMocks();

    const { user } = testRender(
      <ManageTrialHeader
        serviceInstanceId="bundle-1"
        products={Object.values(PlatformIdentifier)}
        selectedUsers={[]}
        onUsersRemoved={vi.fn()}
      />
    );

    expect(
      screen.queryByText('Service.Bundle.ManageTrial.AddUserDialog.Title')
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Service.Bundle.ManageTrial.AddTrialUser',
      })
    );

    expect(
      await screen.findByText('Service.Bundle.ManageTrial.AddUserDialog.Title')
    ).toBeInTheDocument();
  });

  it('only shows role pickers for the given products in the add trial user dialog', async () => {
    setupQueryMocks();

    const { user } = testRender(
      <ManageTrialHeader
        serviceInstanceId="bundle-1"
        products={[PlatformIdentifier.Xtmone]}
        selectedUsers={[]}
        onUsersRemoved={vi.fn()}
      />
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Service.Bundle.ManageTrial.AddTrialUser',
      })
    );

    expect(
      await screen.findByRole('combobox', {
        name: 'Service.Bundle.ManageTrial.Roles.xtmone.Title',
      })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('combobox', {
        name: 'Service.Bundle.ManageTrial.Roles.opencti.Title',
      })
    ).not.toBeInTheDocument();
  });

  it('does not show the bulk-delete button when no users are selected', () => {
    setupQueryMocks();

    testRender(
      <ManageTrialHeader
        serviceInstanceId="bundle-1"
        products={Object.values(PlatformIdentifier)}
        selectedUsers={[]}
        onUsersRemoved={vi.fn()}
      />
    );

    expect(screen.queryByLabelText('Utils.Delete')).not.toBeInTheDocument();
  });

  it('disables the GroupAction button when no users are selected', () => {
    setupQueryMocks();

    testRender(
      <ManageTrialHeader
        serviceInstanceId="bundle-1"
        products={Object.values(PlatformIdentifier)}
        selectedUsers={[]}
        onUsersRemoved={vi.fn()}
      />
    );

    const buttons = screen.getAllByRole('button', {
      name: 'Service.Bundle.ManageTrial.GroupAction',
    });
    expect(buttons.some((button) => button.hasAttribute('disabled'))).toBe(
      true
    );
  });

  it('enables the GroupAction button when users are selected', () => {
    setupQueryMocks();

    testRender(
      <ManageTrialHeader
        serviceInstanceId="bundle-1"
        products={Object.values(PlatformIdentifier)}
        selectedUsers={[{ id: 'user-1', email: 'user1@filigran.io' }]}
        onUsersRemoved={vi.fn()}
      />
    );

    expect(
      screen.getByRole('button', {
        name: 'Service.Bundle.ManageTrial.GroupAction',
      })
    ).not.toBeDisabled();
  });

  it('opens the edit users dialog when the GroupAction button is clicked', async () => {
    setupQueryMocks();

    const { user } = testRender(
      <ManageTrialHeader
        serviceInstanceId="bundle-1"
        products={Object.values(PlatformIdentifier)}
        selectedUsers={[{ id: 'user-1', email: 'user1@filigran.io' }]}
        onUsersRemoved={vi.fn()}
      />
    );

    expect(
      screen.queryByText('Service.Bundle.ManageTrial.EditUsersDialog.Title')
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Service.Bundle.ManageTrial.GroupAction',
      })
    );

    expect(
      await screen.findByText(
        'Service.Bundle.ManageTrial.EditUsersDialog.Title'
      )
    ).toBeInTheDocument();
  });

  it('shows the bulk-delete button and dialog with the correct title and text keys when users are selected', async () => {
    setupQueryMocks();

    const { user } = testRender(
      <ManageTrialHeader
        serviceInstanceId="bundle-1"
        products={Object.values(PlatformIdentifier)}
        selectedUsers={[
          { id: 'user-1', email: 'user1@filigran.io' },
          { id: 'user-2', email: 'user2@filigran.io' },
        ]}
        onUsersRemoved={vi.fn()}
      />
    );

    const dialog = await openBulkDeleteDialog(user);

    expect(
      within(dialog).getByText(
        'Service.Bundle.ManageTrial.BulkDeleteDialog.Title'
      )
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        'Service.Bundle.ManageTrial.BulkDeleteDialog.Text'
      )
    ).toBeInTheDocument();
  });

  it('calls the remove mutation with every selected user id, shows a success toast and clears the selection', async () => {
    setupQueryMocks();
    let capturedVariables:
      RemoveUsersFromBundleGroupsMutationVariables | undefined;
    mswServer.use(
      graphql.mutation(
        GQL_OPERATION_REMOVE_USERS_FROM_BUNDLE_GROUPS,
        async ({ variables }) => {
          capturedVariables =
            variables as RemoveUsersFromBundleGroupsMutationVariables;
          return HttpResponse.json({
            data: { removeUsersFromBundleGroups: capturedVariables.userIds },
          });
        }
      )
    );

    const onUsersRemoved = vi.fn();
    const { user } = testRender(
      <ManageTrialHeader
        serviceInstanceId="bundle-1"
        products={Object.values(PlatformIdentifier)}
        selectedUsers={[
          { id: 'user-1', email: 'user1@filigran.io' },
          { id: 'user-2', email: 'user2@filigran.io' },
        ]}
        onUsersRemoved={onUsersRemoved}
      />
    );

    const dialog = await openBulkDeleteDialog(user);
    await user.click(
      within(dialog).getByRole('button', { name: 'Utils.Delete' })
    );

    await waitFor(() => {
      expect(capturedVariables).toEqual({
        serviceInstanceId: 'bundle-1',
        userIds: ['user-1', 'user-2'],
      });
    });
    expect(showSnackbarMock).toHaveBeenCalledWith({
      severity: 'success',
      title: 'Utils.Success',
    });
    expect(onUsersRemoved).toHaveBeenCalledTimes(1);
  });

  it('shows a destructive toast and keeps the selection when the removal fails', async () => {
    setupQueryMocks();
    mswServer.use(
      graphql.mutation(GQL_OPERATION_REMOVE_USERS_FROM_BUNDLE_GROUPS, () =>
        HttpResponse.json({ errors: [{ message: 'UNKNOWN_ERROR' }] })
      )
    );

    const onUsersRemoved = vi.fn();
    const { user } = testRender(
      <ManageTrialHeader
        serviceInstanceId="bundle-1"
        products={Object.values(PlatformIdentifier)}
        selectedUsers={[{ id: 'user-1', email: 'user1@filigran.io' }]}
        onUsersRemoved={onUsersRemoved}
      />
    );

    const dialog = await openBulkDeleteDialog(user);
    await user.click(
      within(dialog).getByRole('button', { name: 'Utils.Delete' })
    );

    await waitFor(() => {
      expect(showSnackbarMock).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'error',
          title: 'Utils.Error',
        })
      );
    });
    expect(onUsersRemoved).not.toHaveBeenCalled();
  });
});
