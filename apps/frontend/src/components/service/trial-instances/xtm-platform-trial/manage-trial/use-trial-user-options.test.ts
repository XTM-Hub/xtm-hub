import { toNewEmailEntry } from '@/components/service/trial-instances/xtm-platform-trial/manage-trial/manage-trial.const';
import { useTrialUserOptions } from '@/components/service/trial-instances/xtm-platform-trial/manage-trial/use-trial-user-options';
import { DEBOUNCE_TIME } from '@/utils/constant';
import { testRenderHook } from '@/utils/test/test-render';
import {
  OrganizationCapability,
  OrganizationMembersForTrialPickerQueryVariables,
} from '@graphql/generated';
import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ACTIVE_USER = { id: 'user-1', email: 'active@filigran.io', status: null };
const OTHER_USER = { id: 'user-2', email: 'other@filigran.io', status: null };
const NEW_EMAIL = 'new@filigran.io';
const ORGANIZATION_ID = 'org-1';
// The personal space of the user testRenderHook signs in
const PERSONAL_SPACE_ID = 'mock_id';
// The answer of organizationMembers for a personal space that is not the
// user's, which a platform administrator may reach
const ORGANIZATION_NOT_FOUND = new Error('ORGANIZATION_NOT_FOUND');

const graphqlMocks = vi.hoisted(() => ({
  useOrganizationMembersForTrialPickerQuery: Object.assign(vi.fn(), {
    getKey: vi.fn((variables: unknown) => [
      'OrganizationMembersForTrialPicker',
      variables,
    ]),
    getRootKey: vi.fn(() => ['OrganizationMembersForTrialPicker']),
  }),
}));

vi.mock('@graphql/generated', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@graphql/generated')>()),
  useOrganizationMembersForTrialPickerQuery:
    graphqlMocks.useOrganizationMembersForTrialPickerQuery,
}));

vi.mock('@/lib/graphql-client', () => ({
  portalGraphqlClient: { _mock: 'portalGraphqlClient' },
}));

const renderUseTrialUserOptions = (
  organizationId = ORGANIZATION_ID,
  selectedOrgCapabilities: OrganizationCapability[] = []
) =>
  testRenderHook(
    () =>
      useTrialUserOptions({
        organizationId,
        bundleUsers: [],
        canInviteUsers: true,
        // Disables the organization domains query, covered by the form tests
        canInviteOutsideOrganizationDomains: true,
      }),
    { me: { selected_org_capabilities: selectedOrgCapabilities } }
  );

const search = (onUsersInputChange: (value: string) => void, value: string) => {
  act(() => {
    onUsersInputChange(value);
    vi.advanceTimersByTime(DEBOUNCE_TIME);
  });
};

describe('useTrialUserOptions', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    graphqlMocks.useOrganizationMembersForTrialPickerQuery.mockImplementation(
      (
        _client: unknown,
        { searchTerm }: OrganizationMembersForTrialPickerQueryVariables
      ) => ({
        data: {
          organizationMembers: {
            edges: [ACTIVE_USER, OTHER_USER]
              .filter(({ email }) => !searchTerm || email.includes(searchTerm))
              .map((node) => ({ node })),
          },
        },
        isSuccess: true,
        isPlaceholderData: false,
      })
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    {
      description: 'an organization',
      organizationId: ORGANIZATION_ID,
      expected: true,
    },
    {
      description: 'the personal space of the user',
      organizationId: PERSONAL_SPACE_ID,
      expected: false,
    },
  ])(
    'should load the members only when the trial belongs to $description',
    ({ organizationId, expected }) => {
      // When
      renderUseTrialUserOptions(organizationId);

      // Then
      expect(
        graphqlMocks.useOrganizationMembersForTrialPickerQuery.mock.lastCall
      ).toEqual([
        expect.anything(),
        { organizationId, first: 50, searchTerm: null, withStatus: false },
        expect.objectContaining({ enabled: expected }),
      ]);
    }
  );

  it.each([
    { capabilities: [], expected: false },
    { capabilities: [OrganizationCapability.ManageAccess], expected: true },
    {
      capabilities: [OrganizationCapability.AdministrateOrganization],
      expected: true,
    },
    {
      capabilities: [OrganizationCapability.ManagePlatformRegistration],
      expected: true,
    },
    // Not a capability that reads the status of a member
    {
      capabilities: [OrganizationCapability.ManageSubscription],
      expected: false,
    },
  ])(
    'should ask for the status of the members only when the caller holds one of the capabilities that read it ($capabilities)',
    ({ capabilities, expected }) => {
      // When
      renderUseTrialUserOptions(ORGANIZATION_ID, capabilities);

      // Then a refused status would fail the whole picker, so it is not asked without the capability
      const [, variables] =
        graphqlMocks.useOrganizationMembersForTrialPickerQuery.mock.lastCall!;
      expect(variables).toMatchObject({ withStatus: expected });
    }
  );

  it('should offer no member, without asking again, when the organization of the trial has no member list', () => {
    // Given
    graphqlMocks.useOrganizationMembersForTrialPickerQuery.mockReturnValue({
      data: undefined,
      error: ORGANIZATION_NOT_FOUND,
      isSuccess: false,
      isPlaceholderData: false,
    });

    // When
    const { result } = renderUseTrialUserOptions();

    // Then
    const [, , { retry }] =
      graphqlMocks.useOrganizationMembersForTrialPickerQuery.mock.lastCall!;
    expect(retry(0, ORGANIZATION_NOT_FOUND)).toBe(false);
    expect(result.current.usersOptions).toEqual([]);
  });

  it('should keep a selected user option when it leaves the search results', () => {
    // Given
    const { result } = renderUseTrialUserOptions();
    act(() => result.current.onUsersChange([ACTIVE_USER.id]));

    // When
    search(result.current.onUsersInputChange, OTHER_USER.email);

    // Then
    expect(result.current.usersOptions).toEqual([
      { label: OTHER_USER.email, value: OTHER_USER.id, status: null },
      { label: ACTIVE_USER.email, value: ACTIVE_USER.id, status: null },
    ]);
  });

  it('should keep a selected invite entry when the search changes', () => {
    // Given
    const { result } = renderUseTrialUserOptions();
    search(result.current.onUsersInputChange, NEW_EMAIL);
    act(() => result.current.onUsersChange([toNewEmailEntry(NEW_EMAIL)]));

    // When
    search(result.current.onUsersInputChange, OTHER_USER.email);

    // Then
    expect(result.current.usersOptions).toContainEqual(
      expect.objectContaining({ value: toNewEmailEntry(NEW_EMAIL) })
    );
  });
});
