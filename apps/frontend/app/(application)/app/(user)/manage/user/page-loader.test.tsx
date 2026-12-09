import { useIsFeatureEnabled } from '@/hooks/use-is-feature-enabled';
import testRender from '@/utils/test/test-render';
import {
  FeatureFlag,
  OrganizationCapability,
  PortalCapability,
  type OrganizationMembersQuery,
  type PendingUsersQuery,
} from '@graphql/generated';
import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PageLoader from './page-loader';

const mocks = vi.hoisted(() => ({
  useOrganizationMembersQuery: vi.fn(),
  usePendingUsersQuery: vi.fn(),
  useUsersListQuery: vi.fn(),
}));

vi.mock('@graphql/generated', async (importOriginal) => {
  const { mockGeneratedQueryHooks } =
    await import('@/utils/test/mock-generated-query');
  return mockGeneratedQueryHooks(importOriginal, {
    useOrganizationMembersQuery: mocks.useOrganizationMembersQuery,
    usePendingUsersQuery: mocks.usePendingUsersQuery,
    useUsersListQuery: mocks.useUsersListQuery,
  });
});

vi.mock('@/lib/graphql-client', () => ({
  portalGraphqlClient: { _mock: 'portalGraphqlClient' },
}));

// generateMockUser: the selected organization of the default user, and their personal space
const SELECTED_ORGANIZATION_ID = 'org-test-456';
const PERSONAL_SPACE_ID = 'mock_id';
const MEMBER_EMAIL = 'member@filigran.io';
const HOME_LABEL = 'MenuLinks.Home';
const USERS_LABEL = 'MenuLinks.Users';
const MY_TEAM_LABEL = 'MenuLinks.MyTeam';
const BREADCRUMB_LABEL = 'DesignSystem.Breadcrumbs.Label';
const ADMIN_VIEW_TITLE = 'UserListPage.Title';
const ADMIN_VIEW_USERS_TAB = 'UserListPage.TabTitle';
const NOT_AUTHORIZED_MESSAGE = 'Error.YouAreNotAuthorized';
// A member of the selected organization, without any administration capability
const MEMBER = { capabilities: [], selected_org_capabilities: [] };
const ORGANIZATION_ADMIN = {
  capabilities: [],
  selected_org_capabilities: [OrganizationCapability.AdministrateOrganization],
};
const PLATFORM_ADMIN = {
  capabilities: [{ name: PortalCapability.Bypass }],
  selected_org_capabilities: [],
};
const MEMBERS: OrganizationMembersQuery = {
  organizationMembers: {
    totalCount: 1,
    edges: [
      {
        node: {
          id: 'member-1',
          email: MEMBER_EMAIL,
          first_name: null,
          last_name: null,
          capabilities: [],
        },
      },
    ],
  },
};
const PENDING_USERS: PendingUsersQuery = {
  pendingUsers: { totalCount: 0, edges: [] },
};

const getBreadcrumbTexts = () =>
  within(screen.getByRole('navigation', { name: BREADCRUMB_LABEL }))
    .getAllByRole('listitem')
    .map((item) => item.textContent);

describe('Manage users page loader', () => {
  beforeEach(() => {
    mocks.useOrganizationMembersQuery.mockReset();
    mocks.useOrganizationMembersQuery.mockReturnValue({
      data: MEMBERS,
      error: null,
      isLoading: false,
    });
    mocks.usePendingUsersQuery.mockReset();
    mocks.usePendingUsersQuery.mockReturnValue({ data: PENDING_USERS });
    mocks.useUsersListQuery.mockReset();
    mocks.useUsersListQuery.mockReturnValue({
      data: undefined,
      isLoading: true,
    });
  });

  it.each([
    { description: 'My team is disabled', myTeam: false },
    { description: 'My team is enabled', myTeam: true },
  ])(
    'should mask the page from Clarity recordings when $description',
    ({ myTeam }) => {
      // Given
      vi.mocked(useIsFeatureEnabled).mockImplementation(
        (flag) => myTeam && flag === FeatureFlag.MyTeam
      );

      // When
      const { container } = testRender(<PageLoader />, {
        me: ORGANIZATION_ADMIN,
      });

      // Then
      expect(
        container.querySelector('[data-clarity-mask="true"]')
      ).toBeInTheDocument();
    }
  );

  describe('when My team is disabled', () => {
    it('should show the users list page to an organization admin', () => {
      // Given / When
      testRender(<PageLoader />, { me: ORGANIZATION_ADMIN });

      // Then
      expect(
        screen.getByRole('heading', { level: 1, name: ADMIN_VIEW_TITLE })
      ).toBeInTheDocument();
    });

    it('should tell a member they are not authorized', () => {
      // Given / When
      testRender(<PageLoader />, { me: MEMBER });

      // Then
      expect(screen.getByText(NOT_AUTHORIZED_MESSAGE)).toBeInTheDocument();
    });

    it('should end the breadcrumb with Users', () => {
      // Given / When
      testRender(<PageLoader />, { me: ORGANIZATION_ADMIN });

      // Then
      expect(getBreadcrumbTexts()).toEqual([HOME_LABEL, USERS_LABEL]);
    });
  });

  describe('when My team is enabled', () => {
    beforeEach(() => {
      vi.mocked(useIsFeatureEnabled).mockImplementation(
        (flag) => flag === FeatureFlag.MyTeam
      );
    });

    it('should show the members of the organization to a member', () => {
      // Given / When
      testRender(<PageLoader />, { me: MEMBER });

      // Then
      expect(screen.getByText(MEMBER_EMAIL)).toBeInTheDocument();
    });

    it.each([
      { query: 'pending users', hook: mocks.usePendingUsersQuery },
      { query: 'users', hook: mocks.useUsersListQuery },
    ])('should send no $query query for a member', ({ hook }) => {
      // Given / When
      testRender(<PageLoader />, { me: MEMBER });

      // Then
      expect(hook).not.toHaveBeenCalled();
    });

    it.each([
      { description: 'administers the organization', me: ORGANIZATION_ADMIN },
      {
        description: 'manages its access',
        me: {
          capabilities: [],
          selected_org_capabilities: [OrganizationCapability.ManageAccess],
        },
      },
      { description: 'holds BYPASS', me: PLATFORM_ADMIN },
    ])(
      'should show the users list page when the user $description',
      ({ me }) => {
        // Given / When
        testRender(<PageLoader />, { me });

        // Then
        expect(
          screen.getByRole('tab', { name: ADMIN_VIEW_USERS_TAB })
        ).toBeInTheDocument();
      }
    );

    it.each([
      { description: 'a member', me: MEMBER },
      { description: 'an organization admin', me: ORGANIZATION_ADMIN },
    ])(
      'should title the page with a single My team h1 for $description',
      ({ me }) => {
        // Given / When
        testRender(<PageLoader />, { me });

        // Then
        expect(
          screen
            .getAllByRole('heading', { level: 1 })
            .map((heading) => heading.textContent)
        ).toEqual([MY_TEAM_LABEL]);
      }
    );

    it.each([
      { description: 'administers the organization', me: ORGANIZATION_ADMIN },
      { description: 'holds BYPASS', me: PLATFORM_ADMIN },
    ])(
      'should tell the user they are not authorized in their personal space when the user $description',
      ({ me }) => {
        // Given / When
        testRender(<PageLoader />, {
          me: { ...me, selected_organization_id: PERSONAL_SPACE_ID },
        });

        // Then
        expect(screen.getByText(NOT_AUTHORIZED_MESSAGE)).toBeInTheDocument();
      }
    );

    it.each([
      { description: 'a member', me: MEMBER },
      { description: 'an organization admin', me: ORGANIZATION_ADMIN },
    ])('should end the breadcrumb with My team for $description', ({ me }) => {
      // Given / When
      testRender(<PageLoader />, { me });

      // Then
      expect(getBreadcrumbTexts()).toEqual([HOME_LABEL, MY_TEAM_LABEL]);
    });

    it('should ask for the members of the selected organization', () => {
      // Given / When
      testRender(<PageLoader />, { me: MEMBER });

      // Then
      expect(mocks.useOrganizationMembersQuery).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ organizationId: SELECTED_ORGANIZATION_ID }),
        expect.anything()
      );
    });
  });
});
