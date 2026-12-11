import { SaasList } from '@/components/subcription/saas/SaasList';
import {
  getSaasListTourSteps,
  HIGHLIGHTED_ROW_COUNT,
} from '@/components/subcription/saas/tour/saas-list-tour';
import type { useTranslate } from '@/hooks/use-translate';
import testRender from '@/utils/test/test-render';
import {
  OrderingMode,
  PortalCapability,
  type SaasManagerPlatformFacetsQuery,
  type SaasManagerPlatformFacetsQueryVariables,
  SaasPlatformContractEnd,
  SaasPlatformContractStatus,
  SaasPlatformHealth,
  SaasPlatformHealthIssue,
  SaasPlatformHubConnection,
  SaasPlatformOrdering,
  SaasPlatformPlan,
  SaasPlatformQuickFilter,
  type SaasPlatformRowFragment,
  SaasProduct,
  ServiceDefinitionIdentifier,
} from '@graphql/generated';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';

const CUSTOMER = 'Filigran';
const PLAN = 'Enterprise';
const PRODUCT = SaasProduct.Octi;
const PRODUCT_NAME = 'OpenCTI';
const VERSION = '6.8.1';
const CONTRACT_END_DATE = '2027-03-15T12:00:00.000Z';
const DATABASE_USAGE_PERCENT = 57.4;
const FILE_STORAGE_USAGE_PERCENT = 93;
const AVAILABILITY = 0.9996;
const ALERT_PROGRESS_BAR_CLASS =
  '[&>[data-slot=progress-bar-indicator]]:bg-feedback-alert-primary';
const CELL_WIDTH = 120;
const SEARCH_TERM = 'filigran';
const SERVICE_INSTANCE_ID = 'service-instance-id';
const ORGANIZATION_NAME = 'Filigran organization';
const ADMINISTRATOR_EMAILS = ['admin@filigran.io', 'other.admin@filigran.io'];
const FIRST_PAGE_CURSOR = btoa('0');
const SECOND_PAGE_CURSOR = btoa('50');
const CLEAR_ALL_FILTERS_LABEL = 'Service.List.ClearAllFilters';

const mocks = vi.hoisted(() => ({
  useSaasManagerPlatformsListQuery: vi.fn(),
  useSaasManagerPlatformFacetsQuery: vi.fn(),
  useSaasManagerPlatformQuickFilterCountsQuery: vi.fn(),
}));

vi.mock('@graphql/generated', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@graphql/generated')>();
  return {
    ...actual,
    useSaasManagerPlatformsListQuery: Object.assign(
      mocks.useSaasManagerPlatformsListQuery,
      {
        getKey: actual.useSaasManagerPlatformsListQuery.getKey,
        getRootKey: actual.useSaasManagerPlatformsListQuery.getRootKey,
      }
    ),
    useSaasManagerPlatformFacetsQuery: Object.assign(
      mocks.useSaasManagerPlatformFacetsQuery,
      {
        getKey: actual.useSaasManagerPlatformFacetsQuery.getKey,
        getRootKey: actual.useSaasManagerPlatformFacetsQuery.getRootKey,
      }
    ),
    useSaasManagerPlatformQuickFilterCountsQuery: Object.assign(
      mocks.useSaasManagerPlatformQuickFilterCountsQuery,
      {
        getKey: actual.useSaasManagerPlatformQuickFilterCountsQuery.getKey,
        getRootKey:
          actual.useSaasManagerPlatformQuickFilterCountsQuery.getRootKey,
      }
    ),
  };
});

const renderWithCapabilities = (capabilities: PortalCapability[]) =>
  testRender(<SaasList />, {
    me: { capabilities: capabilities.map((name) => ({ name })) },
  });

const isQueryEnabled = () =>
  mocks.useSaasManagerPlatformsListQuery.mock.lastCall?.[2]?.enabled;

const lastQueryVariables = () =>
  mocks.useSaasManagerPlatformsListQuery.mock.lastCall?.[1];

const registeredPlatform: NonNullable<
  SaasPlatformRowFragment['registered_platform']
> = {
  id: SERVICE_INSTANCE_ID,
  service_instance_id: SERVICE_INSTANCE_ID,
  identifier: ServiceDefinitionIdentifier.OpenctiRegistration,
  version: VERSION,
  organization: {
    id: 'organization-id',
    name: ORGANIZATION_NAME,
    administrator_emails: ADMINISTRATOR_EMAILS,
  },
};

const registeredPlatformWithoutAdministrators: NonNullable<
  SaasPlatformRowFragment['registered_platform']
> = {
  ...registeredPlatform,
  organization: {
    id: 'organization-id',
    name: ORGANIZATION_NAME,
    administrator_emails: [],
  },
};

const buildSaasPlatform = (
  overrides: Partial<SaasPlatformRowFragment> = {}
): SaasPlatformRowFragment => ({
  id: 'platform-id',
  product: PRODUCT,
  customer: CUSTOMER,
  sla_cmtd: AVAILABILITY,
  storage: {
    es_used_size: { percent: DATABASE_USAGE_PERCENT },
    s3_used_size: { percent: FILE_STORAGE_USAGE_PERCENT },
  },
  health_issues: [
    SaasPlatformHealthIssue.Availability,
    SaasPlatformHealthIssue.FileStorage,
  ],
  contract_status: SaasPlatformContractStatus.Active,
  metadata: {
    plan: PLAN,
    end_date: CONTRACT_END_DATE,
  },
  registered_platform: registeredPlatform,
  ...overrides,
});

const mockSaasPlatforms = (nodes: SaasPlatformRowFragment[]) =>
  mocks.useSaasManagerPlatformsListQuery.mockReturnValue({
    data: {
      saasManagerPlatforms: {
        totalCount: nodes.length,
        edges: nodes.map((node) => ({ node })),
      },
    },
    isLoading: false,
  });

type User = ReturnType<typeof testRender>['user'];

const mockSeveralPages = () =>
  mocks.useSaasManagerPlatformsListQuery.mockReturnValue({
    data: {
      saasManagerPlatforms: {
        totalCount: 120,
        edges: [{ node: buildSaasPlatform() }],
      },
    },
    isLoading: false,
  });

const goToSecondPage = async (user: User) => {
  await user.click(
    screen.getByRole('button', { name: 'DesignSystem.DataTable.NextPage' })
  );
  expect(lastQueryVariables()).toMatchObject({ after: SECOND_PAGE_CURSOR });
};

// The first filter section of the sidebar is the only one expanded at first.
const expandFilterSection = async (user: User, sectionTitle: string) => {
  const collapsedSection = screen.queryByRole('button', {
    name: sectionTitle,
    expanded: false,
  });
  if (collapsedSection) {
    await user.click(collapsedSection);
  }
};

const checkFilter = async (
  user: User,
  sectionTitle: string,
  optionLabel: string
) => {
  await expandFilterSection(user, sectionTitle);
  await user.click(screen.getByRole('checkbox', { name: optionLabel }));
};

const CUSTOM_CONTRACT_END_LABEL = 'CSMBoard.ContractEndCustom';
const CONTRACT_END_FROM_LABEL = 'CSMBoard.ContractEndFrom';
const CONTRACT_END_TO_LABEL = 'CSMBoard.ContractEndTo';
const CONTRACT_END_RANGE_ERROR = 'CSMBoard.ContractEndRangeInvalid';

const checkCustomContractEnd = (user: User) =>
  checkFilter(user, 'CSMBoard.ContractEnd', CUSTOM_CONTRACT_END_LABEL);

// Typed in the English pattern of the picker, then committed by leaving the field.
const enterContractEndDate = async (
  user: User,
  fieldLabel: string,
  date: string
) => {
  await user.type(screen.getByRole('textbox', { name: fieldLabel }), date);
  await user.tab();
};

const lastFacetsCall = () =>
  mocks.useSaasManagerPlatformFacetsQuery.mock.lastCall;

const mockFacets = (
  facets: SaasManagerPlatformFacetsQuery['saasManagerPlatformFacets']
) =>
  mocks.useSaasManagerPlatformFacetsQuery.mockReturnValue({
    data: { saasManagerPlatformFacets: facets },
  });

// The row of a filter value: its label, then its count when the facets are loaded.
const getFilterValueRow = (optionLabel: string) =>
  screen.getByRole('checkbox', { name: optionLabel }).closest('label');

const getColumnHeader = (columnId: string) =>
  document.querySelector(`th[data-column-id="${columnId}"]`);

const hideColumn = async (
  user: ReturnType<typeof testRender>['user'],
  columnId: string
) => {
  await user.click(
    within(getColumnHeader(columnId) as HTMLElement).getByRole('button', {
      name: 'DesignSystem.DataTable.ColumnOptions',
    })
  );
  await user.click(
    await screen.findByRole('menuitem', {
      name: 'DesignSystem.DataTable.HideColumn',
    })
  );
  await waitFor(() => expect(getColumnHeader(columnId)).toBeNull());
};

describe('SaasList', () => {
  beforeEach(() => {
    localStorage.clear();
    mocks.useSaasManagerPlatformsListQuery.mockReset();
    mocks.useSaasManagerPlatformsListQuery.mockReturnValue({
      data: undefined,
      isLoading: false,
    });
    mocks.useSaasManagerPlatformFacetsQuery.mockReset();
    mocks.useSaasManagerPlatformFacetsQuery.mockReturnValue({
      data: undefined,
    });
    mocks.useSaasManagerPlatformQuickFilterCountsQuery.mockReset();
    mocks.useSaasManagerPlatformQuickFilterCountsQuery.mockReturnValue({
      data: undefined,
    });
  });

  describe('quick filters', () => {
    const NEEDS_ATTENTION_LABEL = 'CSMBoard.QuickFilters.NeedsAttention.Label';
    const RENEWALS_LABEL = 'CSMBoard.QuickFilters.Renewals.Label';
    const facetsVariablesOf = () =>
      mocks.useSaasManagerPlatformFacetsQuery.mock.lastCall?.[1];
    const tile = (labelKey: string) =>
      screen.getByRole('button', { name: new RegExp(labelKey) });

    it('should fetch the counts with no variable and one query key, whatever the search and the filters', async () => {
      // Given
      const { user } = renderWithCapabilities([
        PortalCapability.ReadSaasMetrics,
      ]);

      // When the user searches and checks a filter
      fireEvent.change(screen.getByLabelText('CSMBoard.SearchPlatform'), {
        target: { value: SEARCH_TERM },
      });
      await waitFor(() =>
        expect(lastQueryVariables()).toMatchObject({ searchTerm: SEARCH_TERM })
      );
      await checkFilter(user, 'CSMBoard.Products', 'OpenAEV');

      // Then every call of the counts query has no variable and the same key
      const calls =
        mocks.useSaasManagerPlatformQuickFilterCountsQuery.mock.calls;
      expect(calls.every(([, variables]) => variables === undefined)).toBe(
        true
      );
      expect(
        new Set(calls.map(([, , options]) => options.queryKey.join())).size
      ).toBe(1);
      expect(calls.every(([, , options]) => options.enabled === true)).toBe(
        true
      );
    });

    it('should not fetch the counts when the user cannot read saas metrics', () => {
      // Given / When
      renderWithCapabilities([PortalCapability.ReadTrials]);

      // Then
      expect(
        mocks.useSaasManagerPlatformQuickFilterCountsQuery.mock.lastCall?.[2]
          ?.enabled
      ).toBe(false);
    });

    it('should fetch the first page of the list and the facets of the tile, keep one tile active, then fetch without it when the user clicks the active tile again', async () => {
      // Given a list on its second page
      mockSeveralPages();
      const { user } = renderWithCapabilities([
        PortalCapability.ReadSaasMetrics,
      ]);
      await goToSecondPage(user);

      // When the user clicks a tile
      await user.click(tile(NEEDS_ATTENTION_LABEL));

      // Then
      expect(lastQueryVariables()).toMatchObject({
        quickFilter: SaasPlatformQuickFilter.NeedsAttention,
        after: FIRST_PAGE_CURSOR,
      });
      expect(facetsVariablesOf()).toMatchObject({
        quickFilter: SaasPlatformQuickFilter.NeedsAttention,
      });
      expect(tile(NEEDS_ATTENTION_LABEL)).toHaveAttribute(
        'aria-pressed',
        'true'
      );

      // When the user clicks another tile
      await user.click(tile(RENEWALS_LABEL));

      // Then only that tile is active
      expect(lastQueryVariables()).toMatchObject({
        quickFilter: SaasPlatformQuickFilter.RenewalsUnder_90Days,
      });
      expect(tile(NEEDS_ATTENTION_LABEL)).toHaveAttribute(
        'aria-pressed',
        'false'
      );
      expect(tile(RENEWALS_LABEL)).toHaveAttribute('aria-pressed', 'true');

      // When the user clicks it again
      await user.click(tile(RENEWALS_LABEL));

      // Then
      expect(lastQueryVariables()).toMatchObject({ quickFilter: null });
      expect(tile(RENEWALS_LABEL)).toHaveAttribute('aria-pressed', 'false');
    });

    it('should ignore a page change while the rows shown are those of the previous filters', async () => {
      // Given rows kept from the previous filters, with their total of 120
      mocks.useSaasManagerPlatformsListQuery.mockReturnValue({
        data: {
          saasManagerPlatforms: {
            totalCount: 120,
            edges: [{ node: buildSaasPlatform() }],
          },
        },
        isLoading: false,
        isPlaceholderData: true,
      });
      const { user } = renderWithCapabilities([
        PortalCapability.ReadSaasMetrics,
      ]);

      // When the user clicks the next page
      await user.click(
        screen.getByRole('button', { name: 'DesignSystem.DataTable.NextPage' })
      );

      // Then the first page is still the one asked for
      expect(lastQueryVariables()).toMatchObject({ after: FIRST_PAGE_CURSOR });
    });

    it('should keep the tile active and store nothing when the user clears all the filters', async () => {
      // Given an active tile and a checked filter
      const { user } = renderWithCapabilities([
        PortalCapability.ReadSaasMetrics,
      ]);
      await user.click(tile(NEEDS_ATTENTION_LABEL));
      await checkFilter(user, 'CSMBoard.Products', 'OpenAEV');

      // When
      await user.click(
        screen.getByRole('button', { name: CLEAR_ALL_FILTERS_LABEL })
      );

      // Then
      expect(tile(NEEDS_ATTENTION_LABEL)).toHaveAttribute(
        'aria-pressed',
        'true'
      );
      expect(localStorage.getItem('filtersSaasList') ?? '').not.toContain(
        'quickFilter'
      );
    });
  });

  it.each([[PortalCapability.Bypass], [PortalCapability.ReadSaasMetrics]])(
    'should fetch saas platforms when user has the %s capability',
    (capability) => {
      // Given a user granted to read saas metrics
      // When the list is rendered
      renderWithCapabilities([capability]);

      // Then the saas platforms query is enabled
      expect(isQueryEnabled()).toBe(true);
    }
  );

  it.each([[[]], [[PortalCapability.ReadTrials]]])(
    'should not fetch saas platforms when user capabilities are %j',
    (capabilities) => {
      // Given a user without the capability to read saas metrics
      // When the list is rendered
      renderWithCapabilities(capabilities);

      // Then the saas platforms query is disabled
      expect(isQueryEnabled()).toBe(false);
    }
  );

  it('should display an error message when the query fails', () => {
    // Given
    mocks.useSaasManagerPlatformsListQuery.mockReturnValue({
      data: undefined,
      isError: true,
      isLoading: false,
    });

    // When
    renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

    // Then
    expect(screen.getByText('Utils.Error')).toBeInTheDocument();
  });

  it('should fetch saas platforms with the ordering and page size stored in localStorage', () => {
    // Given a user who previously changed the list settings
    localStorage.setItem('countSaasList', '100');
    localStorage.setItem(
      'orderBySaasList',
      JSON.stringify(SaasPlatformOrdering.Plan)
    );
    localStorage.setItem(
      'orderModeSaasList',
      JSON.stringify(OrderingMode.Desc)
    );

    // When the list is rendered
    renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

    // Then the stored settings are used as query variables
    expect(lastQueryVariables()).toEqual({
      first: 100,
      after: btoa('0'),
      orderBy: SaasPlatformOrdering.Plan,
      orderMode: OrderingMode.Desc,
      searchTerm: null,
      quickFilter: null,
      products: null,
      plans: null,
      contractEnds: null,
      contractEndRange: null,
      hubConnections: null,
      health: null,
    });
  });

  it('should fetch saas platforms and their facets with the filters stored in localStorage', () => {
    // Given a user who previously filtered the list, with a custom contract end from a day
    localStorage.setItem(
      'filtersSaasList',
      JSON.stringify({
        products: [SaasProduct.Octi],
        plans: [SaasPlatformPlan.M],
        contractEnds: [SaasPlatformContractEnd.Ended],
        contractEndRange: { from: '2027-03-15', to: null },
        hubConnections: [SaasPlatformHubConnection.Connected],
        health: [SaasPlatformHealth.Database],
      })
    );

    // When the list is rendered
    renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

    // Then the list and its facets are fetched with the stored filters, and the filters show them checked
    const storedFilterVariables = {
      products: [SaasProduct.Octi],
      plans: [SaasPlatformPlan.M],
      contractEnds: [SaasPlatformContractEnd.Ended],
      contractEndRange: { from: '2027-03-15', to: null },
      hubConnections: [SaasPlatformHubConnection.Connected],
      health: [SaasPlatformHealth.Database],
    };
    expect(lastQueryVariables()).toMatchObject({
      ...storedFilterVariables,
      after: FIRST_PAGE_CURSOR,
    });
    expect(lastFacetsCall()?.[1]).toMatchObject(storedFilterVariables);
    expect(screen.getByRole('checkbox', { name: PRODUCT_NAME })).toBeChecked();
    expect(
      screen.getByRole('button', { name: CLEAR_ALL_FILTERS_LABEL })
    ).toBeInTheDocument();
  });

  it('should keep the filters the user checked when they come back to the list', async () => {
    // Given a user who filtered the list on a product and a custom contract end from a day
    const { user, unmount } = renderWithCapabilities([
      PortalCapability.ReadSaasMetrics,
    ]);
    await checkFilter(user, 'CSMBoard.Products', 'OpenAEV');
    await checkCustomContractEnd(user);
    await enterContractEndDate(user, CONTRACT_END_FROM_LABEL, '03/15/2027');
    unmount();

    // When the list is rendered again
    renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

    // Then it is fetched with the same filters, the range on the same day
    expect(lastQueryVariables()).toMatchObject({
      products: [SaasProduct.Oaev],
      contractEndRange: { from: '2027-03-15', to: null },
    });
  });

  it('should fetch the next page when the user goes to the next page', async () => {
    // Given a list of more saas platforms than a page holds
    mocks.useSaasManagerPlatformsListQuery.mockReturnValue({
      data: {
        saasManagerPlatforms: {
          totalCount: 120,
          edges: [{ node: buildSaasPlatform() }],
        },
      },
      isLoading: false,
    });
    const { user } = renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

    // When the user goes to the next page
    await user.click(
      screen.getByRole('button', { name: 'DesignSystem.DataTable.NextPage' })
    );

    // Then the second page is asked for
    expect(lastQueryVariables()).toMatchObject({
      first: 50,
      after: btoa('50'),
    });
  });

  it('should display the customer, the logo of the product and the plan of each saas platform', () => {
    // Given a saas platform listed by the SaaS Manager
    mockSaasPlatforms([buildSaasPlatform()]);

    // When the list is rendered
    renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

    // Then its row shows each of its fields, the product as its logo named after it
    const table = within(screen.getByRole('table'));
    for (const value of [CUSTOMER, PLAN]) {
      expect(table.getByText(value)).toBeInTheDocument();
    }
    expect(table.getByRole('img', { name: PRODUCT_NAME })).toBeInTheDocument();
  });

  it.each`
    field                                       | name                 | description           | width             | hasTooltip
    ${'customer'}                               | ${CUSTOMER}          | ${'is cut off'}       | ${CELL_WIDTH + 1} | ${true}
    ${'customer'}                               | ${CUSTOMER}          | ${'fits in its cell'} | ${CELL_WIDTH}     | ${false}
    ${'organization without any administrator'} | ${ORGANIZATION_NAME} | ${'is cut off'}       | ${CELL_WIDTH + 1} | ${true}
    ${'organization without any administrator'} | ${ORGANIZATION_NAME} | ${'fits in its cell'} | ${CELL_WIDTH}     | ${false}
  `(
    'should show the full $field name in a tooltip: $hasTooltip, when it $description',
    async ({ name, width, hasTooltip }) => {
      // Given a saas platform whose name is a known width in its cell
      mockSaasPlatforms([
        buildSaasPlatform({
          registered_platform: registeredPlatformWithoutAdministrators,
        }),
      ]);
      renderWithCapabilities([PortalCapability.ReadSaasMetrics]);
      const nameText = screen.getByText(name);
      Object.defineProperty(nameText, 'scrollWidth', { value: width });
      Object.defineProperty(nameText, 'clientWidth', { value: CELL_WIDTH });

      // When the user focuses the name
      fireEvent.focus(nameText);

      // Then only a cut off name is shown in full in a tooltip
      if (hasTooltip) {
        const tooltip = await screen.findByRole('tooltip');
        expect(within(tooltip).getByText(name)).toBeInTheDocument();
      } else {
        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
      }
    }
  );

  it('should list the organization administrators in a tooltip on the organization, even when its name fits', async () => {
    // Given a saas platform whose organization has several administrators and a name that fits in its cell
    mockSaasPlatforms([buildSaasPlatform()]);
    renderWithCapabilities([PortalCapability.ReadSaasMetrics]);
    const organizationName = screen.getByText(ORGANIZATION_NAME);
    Object.defineProperty(organizationName, 'scrollWidth', {
      value: CELL_WIDTH,
    });
    Object.defineProperty(organizationName, 'clientWidth', {
      value: CELL_WIDTH,
    });

    // When the user focuses the organization
    fireEvent.focus(organizationName);

    // Then a tooltip shows the organization name and each administrator email
    const tooltip = await screen.findByRole('tooltip');
    for (const text of [ORGANIZATION_NAME, ...ADMINISTRATOR_EMAILS]) {
      expect(within(tooltip).getByText(text)).toBeInTheDocument();
    }
  });

  it('should display the database and file storage usages with their bars, the storage with an issue in alert color', () => {
    // Given a saas platform whose file storage is rated nearly full by the Hub
    // (the database one is not)
    mockSaasPlatforms([buildSaasPlatform()]);

    // When the list is rendered
    renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

    // Then each usage shows its rounded percentage next to a bar, only the file storage ones in alert color
    const databaseBar = screen.getByRole('progressbar', {
      name: 'CSMBoard.Database',
    });
    const fileStorageBar = screen.getByRole('progressbar', {
      name: 'CSMBoard.FileStorage',
    });
    expect(databaseBar).toHaveAttribute(
      'aria-valuenow',
      String(DATABASE_USAGE_PERCENT)
    );
    expect(fileStorageBar).toHaveAttribute(
      'aria-valuenow',
      String(FILE_STORAGE_USAGE_PERCENT)
    );
    expect(databaseBar).not.toHaveClass(ALERT_PROGRESS_BAR_CLASS);
    expect(fileStorageBar).toHaveClass(ALERT_PROGRESS_BAR_CLASS);
    expect(screen.getByText('57%')).not.toHaveClass(
      'text-feedback-alert-primary'
    );
    expect(screen.getByText('93%')).toHaveClass('text-feedback-alert-primary');
  });

  it.each`
    availability | text         | health_issues                             | isMissed
    ${0.9996}    | ${'99.96%'}  | ${[SaasPlatformHealthIssue.Availability]} | ${true}
    ${0.9998}    | ${'99.98%'}  | ${[]}                                     | ${false}
    ${1}         | ${'100.00%'} | ${[]}                                     | ${false}
  `(
    'should display an availability of $text, in red: $isMissed',
    ({ availability, text, health_issues, isMissed }) => {
      // Given a saas platform with a known availability, rated by the Hub
      mockSaasPlatforms([
        buildSaasPlatform({ sla_cmtd: availability, health_issues }),
      ]);

      // When the list is rendered
      renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

      // Then its availability is shown, in red when the Hub rates the SLA missed
      const availabilityText = screen.getByText(text);
      if (isMissed) {
        expect(availabilityText).toHaveClass('text-feedback-error-primary');
      } else {
        expect(availabilityText).not.toHaveClass('text-feedback-error-primary');
      }
    }
  );

  it('should display no usage nor availability for a saas platform the SaaS Manager has no measure of', () => {
    // Given a saas platform without any storage usage nor availability
    mockSaasPlatforms([
      buildSaasPlatform({
        sla_cmtd: null,
        storage: { es_used_size: null, s3_used_size: { percent: null } },
        health_issues: null,
      }),
    ]);

    // When the list is rendered
    renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

    // Then no bar nor percentage is shown
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.queryByText(/%$/)).not.toBeInTheDocument();
  });

  it('should display no contract end date for a saas platform without one', () => {
    // Given a saas platform the SaaS Manager knows no contract end date of
    mockSaasPlatforms([
      buildSaasPlatform({
        metadata: {
          plan: PLAN,
          end_date: null,
        },
      }),
    ]);

    // When the list is rendered
    renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

    // Then its row shows no days left
    expect(screen.queryByText('CSMBoard.EndsIn')).not.toBeInTheDocument();
  });

  it('should display the organization of a saas platform registered in the Hub', () => {
    // Given a saas platform registered in the Hub by an organization
    mockSaasPlatforms([buildSaasPlatform()]);

    // When the list is rendered
    renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

    // Then its row shows the organization
    expect(screen.getByText(ORGANIZATION_NAME)).toBeInTheDocument();
  });

  it.each([
    ['is not registered in the Hub', null],
    [
      'has no organization in the Hub',
      { ...registeredPlatform, organization: null },
    ],
  ])(
    'should display no organization for a saas platform that %s',
    (_, registered_platform) => {
      // Given
      mockSaasPlatforms([buildSaasPlatform({ registered_platform })]);

      // When
      renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

      // Then
      expect(screen.queryByText(ORGANIZATION_NAME)).not.toBeInTheDocument();
    }
  );

  it('should display no metrics link for a saas platform that is not registered in the Hub', () => {
    // Given a saas platform the Hub does not know
    mockSaasPlatforms([buildSaasPlatform({ registered_platform: null })]);

    // When the list is rendered
    renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

    // Then its row has no metrics link
    expect(
      screen.queryByRole('link', { name: 'CSMBoard.ViewMetrics' })
    ).not.toBeInTheDocument();
  });

  it.each([
    [
      SaasProduct.Oaev,
      'https://docs.hub.filigran.io/latest/user/openaev-connection/',
    ],
    [
      SaasProduct.Octi,
      'https://docs.hub.filigran.io/latest/user/opencti-connection/',
    ],
  ])(
    'should link a %s saas platform that is not registered in the Hub to its connection documentation',
    (product, documentationUrl) => {
      // Given a saas platform of that product the Hub does not know
      mockSaasPlatforms([
        buildSaasPlatform({ product, registered_platform: null }),
      ]);

      // When the list is rendered
      renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

      // Then its row links to the connection documentation of its product
      expect(
        screen.getByRole('link', {
          name: 'CSMBoard.AskCustomer Accessibility.OpensInNewTab',
        })
      ).toHaveAttribute('href', documentationUrl);
    }
  );

  it.each([['CSMBoard.Health'], ['CSMBoard.Link']])(
    'should keep the ordering when the user clicks the %s column header',
    (header) => {
      // Given the list ordered by customer ascending by default
      renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

      // When the user clicks a column header that cannot be sorted
      fireEvent.click(within(screen.getByRole('table')).getByText(header));

      // Then the saas platforms are still fetched in the default order
      expect(lastQueryVariables()).toMatchObject({
        orderBy: SaasPlatformOrdering.CustomerName,
        orderMode: OrderingMode.Asc,
      });
    }
  );

  it('should fetch saas platforms ordered by customer descending and store the ordering when the user sorts the customer column', () => {
    // Given the list ordered by customer ascending by default
    mockSaasPlatforms([buildSaasPlatform()]);
    renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

    // When the user clicks the customer column header
    fireEvent.click(screen.getByText('CSMBoard.Customer'));

    // Then the saas platforms are fetched in descending order and the ordering is stored
    expect(lastQueryVariables()).toMatchObject({
      orderBy: SaasPlatformOrdering.CustomerName,
      orderMode: OrderingMode.Desc,
    });
    expect(localStorage.getItem('orderModeSaasList')).toBe(
      JSON.stringify(OrderingMode.Desc)
    );
  });

  it.each`
    header                    | orderBy
    ${'CSMBoard.Products'}    | ${SaasPlatformOrdering.Product}
    ${'CSMBoard.Plan'}        | ${SaasPlatformOrdering.Plan}
    ${'CSMBoard.ContractEnd'} | ${SaasPlatformOrdering.EndDate}
  `(
    'should fetch saas platforms ordered by $orderBy ascending when the user sorts the $header column',
    ({ header, orderBy }) => {
      // Given the list ordered by customer ascending by default
      mockSaasPlatforms([buildSaasPlatform()]);
      renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

      // When the user clicks another column header
      fireEvent.click(within(screen.getByRole('table')).getByText(header));

      // Then the saas platforms are fetched ordered by that column
      expect(lastQueryVariables()).toMatchObject({
        orderBy,
        orderMode: OrderingMode.Asc,
      });
    }
  );

  it.each`
    header                     | orderBy                              | firstOrderMode       | secondOrderMode
    ${'CSMBoard.Organization'} | ${SaasPlatformOrdering.Organization} | ${OrderingMode.Asc}  | ${OrderingMode.Desc}
    ${'CSMBoard.Database'}     | ${SaasPlatformOrdering.Database}     | ${OrderingMode.Desc} | ${OrderingMode.Asc}
    ${'CSMBoard.FileStorage'}  | ${SaasPlatformOrdering.FileStorage}  | ${OrderingMode.Desc} | ${OrderingMode.Asc}
    ${'CSMBoard.Availability'} | ${SaasPlatformOrdering.Availability} | ${OrderingMode.Asc}  | ${OrderingMode.Desc}
  `(
    'should fetch the first page ordered by $orderBy $firstOrderMode, then $secondOrderMode, when the user sorts the $header column twice',
    async ({ header, orderBy, firstOrderMode, secondOrderMode }) => {
      // Given a list on its second page
      mockSeveralPages();
      const { user } = renderWithCapabilities([
        PortalCapability.ReadSaasMetrics,
      ]);
      await goToSecondPage(user);
      const columnHeader = within(screen.getByRole('table')).getByText(header);

      // When the user clicks the column header
      fireEvent.click(columnHeader);

      // Then the first page is fetched ordered by that column, the most urgent platforms first
      expect(lastQueryVariables()).toMatchObject({
        orderBy,
        orderMode: firstOrderMode,
        after: FIRST_PAGE_CURSOR,
      });

      // When the user clicks it again
      fireEvent.click(columnHeader);

      // Then the order is reversed
      expect(lastQueryVariables()).toMatchObject({
        orderBy,
        orderMode: secondOrderMode,
      });
    }
  );

  it('should fetch saas platforms filtered on what the user searches for', async () => {
    // Given the list of saas platforms
    renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

    // When the user searches for a platform
    fireEvent.change(screen.getByLabelText('CSMBoard.SearchPlatform'), {
      target: { value: `  ${SEARCH_TERM}  ` },
    });

    // Then the saas platforms are fetched filtered on the trimmed search term
    await waitFor(() =>
      expect(lastQueryVariables()).toMatchObject({ searchTerm: SEARCH_TERM })
    );
  });

  it('should list the products to filter on', () => {
    // Given / When the list of saas platforms is rendered
    renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

    // Then every product the SaaS Manager can filter on is offered by its full name
    expect(
      within(
        screen.getByRole('region', { name: 'CSMBoard.Products' })
      ).getAllByRole('checkbox')
    ).toHaveLength(2);
    expect(
      screen.getByRole('checkbox', { name: 'OpenCTI' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('checkbox', { name: 'OpenAEV' })
    ).toBeInTheDocument();
  });

  it.each`
    sectionTitle              | optionLabel                          | variables
    ${'CSMBoard.Products'}    | ${'OpenAEV'}                         | ${{ products: [SaasProduct.Oaev] }}
    ${'CSMBoard.Plans'}       | ${SaasPlatformPlan.Xl}               | ${{ plans: [SaasPlatformPlan.Xl] }}
    ${'CSMBoard.ContractEnd'} | ${'CSMBoard.ContractEndUnder30Days'} | ${{ contractEnds: [SaasPlatformContractEnd.Under_30Days] }}
    ${'CSMBoard.ContractEnd'} | ${'CSMBoard.ContractEndUnder60Days'} | ${{ contractEnds: [SaasPlatformContractEnd.Under_60Days] }}
    ${'CSMBoard.ContractEnd'} | ${'CSMBoard.ContractEndUnder90Days'} | ${{ contractEnds: [SaasPlatformContractEnd.Under_90Days] }}
    ${'CSMBoard.ContractEnd'} | ${'CSMBoard.ContractEndEnded'}       | ${{ contractEnds: [SaasPlatformContractEnd.Ended] }}
  `(
    'should fetch the first page of the saas platforms filtered on $optionLabel when the user checks it in $sectionTitle',
    async ({ sectionTitle, optionLabel, variables }) => {
      // Given a list on its second page
      mockSeveralPages();
      const { user } = renderWithCapabilities([
        PortalCapability.ReadSaasMetrics,
      ]);
      await goToSecondPage(user);

      // When the user checks a filter value
      await checkFilter(user, sectionTitle, optionLabel);

      // Then the first page of the saas platforms filtered on that value is fetched
      expect(lastQueryVariables()).toMatchObject({
        ...variables,
        after: FIRST_PAGE_CURSOR,
      });
    }
  );

  it('should fetch the saas platforms of every plan the user checks, in the order of the plans', async () => {
    // Given the list of saas platforms
    const { user } = renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

    // When the user checks the XL plan, then the L plan
    await checkFilter(user, 'CSMBoard.Plans', SaasPlatformPlan.Xl);
    await checkFilter(user, 'CSMBoard.Plans', SaasPlatformPlan.L);

    // Then the saas platforms of both plans are fetched, the plans from the smallest
    expect(lastQueryVariables()).toMatchObject({
      plans: [SaasPlatformPlan.L, SaasPlatformPlan.Xl],
    });
  });

  it('should fetch the saas platforms of every plan again when the user unchecks every plan', async () => {
    // Given a list filtered on two plans
    const { user } = renderWithCapabilities([PortalCapability.ReadSaasMetrics]);
    await checkFilter(user, 'CSMBoard.Plans', SaasPlatformPlan.L);
    await checkFilter(user, 'CSMBoard.Plans', SaasPlatformPlan.Xl);

    // When the user unchecks both
    await user.click(
      screen.getByRole('checkbox', { name: SaasPlatformPlan.L })
    );
    await user.click(
      screen.getByRole('checkbox', { name: SaasPlatformPlan.Xl })
    );

    // Then the saas platforms are fetched without plan filter
    expect(lastQueryVariables()).toMatchObject({ plans: null });
  });

  it('should fetch the saas platforms matching every filter and the search together', async () => {
    // Given the list of saas platforms
    const { user } = renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

    // When the user searches and filters on a product, plans and contract ends
    fireEvent.change(screen.getByLabelText('CSMBoard.SearchPlatform'), {
      target: { value: SEARCH_TERM },
    });
    await checkFilter(user, 'CSMBoard.Products', 'OpenCTI');
    await checkFilter(user, 'CSMBoard.Plans', SaasPlatformPlan.L);
    await checkFilter(user, 'CSMBoard.Plans', SaasPlatformPlan.Xl);
    await checkFilter(
      user,
      'CSMBoard.ContractEnd',
      'CSMBoard.ContractEndUnder30Days'
    );
    await checkFilter(
      user,
      'CSMBoard.ContractEnd',
      'CSMBoard.ContractEndEnded'
    );

    // Then the saas platforms are fetched with each of them
    await waitFor(() =>
      expect(lastQueryVariables()).toMatchObject({
        searchTerm: SEARCH_TERM,
        products: [SaasProduct.Octi],
        plans: [SaasPlatformPlan.L, SaasPlatformPlan.Xl],
        contractEnds: [
          SaasPlatformContractEnd.Under_30Days,
          SaasPlatformContractEnd.Ended,
        ],
      })
    );
  });

  it('should not offer to clear the filters when none is checked', () => {
    // Given / When the list of saas platforms is rendered
    renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

    // Then
    expect(
      screen.queryByRole('button', { name: CLEAR_ALL_FILTERS_LABEL })
    ).not.toBeInTheDocument();
  });

  it('should fetch the first page of every saas platform again when the user clears all the filters', async () => {
    // Given a list filtered on a product and a plan, on its second page
    mockSeveralPages();
    const { user } = renderWithCapabilities([PortalCapability.ReadSaasMetrics]);
    await checkFilter(user, 'CSMBoard.Products', 'OpenAEV');
    await checkFilter(user, 'CSMBoard.Plans', SaasPlatformPlan.M);
    await goToSecondPage(user);

    // When the user clears all the filters
    await user.click(
      screen.getByRole('button', { name: CLEAR_ALL_FILTERS_LABEL })
    );

    // Then the first page of the saas platforms is fetched without filter
    expect(lastQueryVariables()).toMatchObject({
      products: null,
      plans: null,
      contractEnds: null,
      after: FIRST_PAGE_CURSOR,
    });
    expect(screen.getByRole('checkbox', { name: 'OpenAEV' })).not.toBeChecked();
  });

  it.each`
    capabilities                          | enabled
    ${[PortalCapability.ReadSaasMetrics]} | ${true}
    ${[PortalCapability.Bypass]}          | ${true}
    ${[PortalCapability.ReadTrials]}      | ${false}
  `(
    'should fetch the facets only when the user can read saas metrics: $enabled for $capabilities',
    ({ capabilities, enabled }) => {
      // Given / When
      renderWithCapabilities(capabilities);

      // Then
      expect(lastFacetsCall()?.[2]?.enabled).toBe(enabled);
    }
  );

  it('should fetch the facets of the search and the filters, whatever the page and the order', async () => {
    // Given a list on its second page
    mockSeveralPages();
    const { user } = renderWithCapabilities([PortalCapability.ReadSaasMetrics]);
    await goToSecondPage(user);

    // When the user searches and filters on a product, a plan and a contract end
    fireEvent.change(screen.getByLabelText('CSMBoard.SearchPlatform'), {
      target: { value: SEARCH_TERM },
    });
    await checkFilter(user, 'CSMBoard.Products', 'OpenAEV');
    await checkFilter(user, 'CSMBoard.Plans', SaasPlatformPlan.Xl);
    await checkFilter(
      user,
      'CSMBoard.ContractEnd',
      'CSMBoard.ContractEndEnded'
    );

    // Then the facets are fetched with the search and the filters only
    await waitFor(() =>
      expect(lastFacetsCall()?.[1]).toEqual({
        searchTerm: SEARCH_TERM,
        quickFilter: null,
        products: [SaasProduct.Oaev],
        plans: [SaasPlatformPlan.Xl],
        contractEnds: [SaasPlatformContractEnd.Ended],
        contractEndRange: null,
        hubConnections: null,
        health: null,
      })
    );
  });

  it('should show the count of each filter value next to it, a value with no platform at 0', async () => {
    // Given facets sorted by count, without the S plan nor the OpenAEV product, which no platform has
    mockFacets({
      products: [{ value: SaasProduct.Octi, count: 12 }],
      plans: [
        { value: SaasPlatformPlan.Xl, count: 7 },
        { value: SaasPlatformPlan.L, count: 4 },
        { value: SaasPlatformPlan.M, count: 1 },
      ],
      contract_ends: [
        { value: SaasPlatformContractEnd.Under_90Days, count: 5 },
        { value: SaasPlatformContractEnd.Under_30Days, count: 2 },
      ],
      hub_connections: [],
      health: [],
    });
    const { user } = renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

    // When the user opens every filter section
    await expandFilterSection(user, 'CSMBoard.Plans');
    await expandFilterSection(user, 'CSMBoard.ContractEnd');

    // Then each value shows the count of its own value
    expect(
      Object.fromEntries(
        [
          'OpenCTI',
          'OpenAEV',
          SaasPlatformPlan.S,
          SaasPlatformPlan.M,
          SaasPlatformPlan.L,
          SaasPlatformPlan.Xl,
          'CSMBoard.ContractEndUnder30Days',
          'CSMBoard.ContractEndUnder90Days',
          'CSMBoard.ContractEndEnded',
        ].map((optionLabel) => [
          optionLabel,
          getFilterValueRow(optionLabel)?.textContent,
        ])
      )
    ).toEqual({
      OpenCTI: 'OpenCTI12',
      OpenAEV: 'OpenAEV0',
      [SaasPlatformPlan.S]: 'S0',
      [SaasPlatformPlan.M]: 'M1',
      [SaasPlatformPlan.L]: 'L4',
      [SaasPlatformPlan.Xl]: 'XL7',
      'CSMBoard.ContractEndUnder30Days': 'CSMBoard.ContractEndUnder30Days2',
      'CSMBoard.ContractEndUnder90Days': 'CSMBoard.ContractEndUnder90Days5',
      'CSMBoard.ContractEndEnded': 'CSMBoard.ContractEndEnded0',
    });
  });

  it('should show no count while the facets are not loaded', () => {
    // Given / When the list is rendered before its facets
    renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

    // Then the filter values show their label only
    expect(getFilterValueRow('OpenCTI')?.textContent).toBe('OpenCTI');
    expect(getFilterValueRow('OpenAEV')?.textContent).toBe('OpenAEV');
  });

  it('should fetch the saas platforms of any contract end while the user picks no date of a custom contract end', async () => {
    // Given the list of saas platforms
    const { user } = renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

    // When the user checks the custom contract end
    await checkCustomContractEnd(user);

    // Then its dates show, and the list and its facets are fetched without contract end range
    expect(
      screen.getByRole('textbox', { name: CONTRACT_END_FROM_LABEL })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('textbox', { name: CONTRACT_END_TO_LABEL })
    ).toBeInTheDocument();
    expect(lastQueryVariables()).toMatchObject({ contractEndRange: null });
    expect(lastFacetsCall()?.[1]).toMatchObject({ contractEndRange: null });
  });

  it.each`
    from            | to              | contractEndRange
    ${'03/15/2027'} | ${''}           | ${{ from: '2027-03-15', to: null }}
    ${''}           | ${'06/30/2027'} | ${{ from: null, to: '2027-06-30' }}
    ${'03/15/2027'} | ${'06/30/2027'} | ${{ from: '2027-03-15', to: '2027-06-30' }}
    ${'03/15/2027'} | ${'03/15/2027'} | ${{ from: '2027-03-15', to: '2027-03-15' }}
  `(
    'should fetch the first page of the saas platforms and their facets with the contract end range $contractEndRange',
    async ({ from, to, contractEndRange }) => {
      // Given a list filtered on a custom contract end, on its second page
      mockSeveralPages();
      const { user } = renderWithCapabilities([
        PortalCapability.ReadSaasMetrics,
      ]);
      await checkCustomContractEnd(user);
      await goToSecondPage(user);

      // When the user enters the dates of the range
      if (from) {
        await enterContractEndDate(user, CONTRACT_END_FROM_LABEL, from);
      }
      if (to) {
        await enterContractEndDate(user, CONTRACT_END_TO_LABEL, to);
      }

      // Then the first page of the list and the facets are fetched with that range, as days
      expect(lastQueryVariables()).toMatchObject({
        contractEndRange,
        after: FIRST_PAGE_CURSOR,
      });
      expect(lastFacetsCall()?.[1]).toMatchObject({ contractEndRange });
      expect(
        screen.queryByText(CONTRACT_END_RANGE_ERROR)
      ).not.toBeInTheDocument();
    }
  );

  it('should show an error and fetch no contract end range while the range starts after it ends', async () => {
    // Given a list filtered on a custom contract end from a date
    const { user } = renderWithCapabilities([PortalCapability.ReadSaasMetrics]);
    await checkCustomContractEnd(user);
    await enterContractEndDate(user, CONTRACT_END_FROM_LABEL, '06/30/2027');

    // When the user ends the range before it starts
    await enterContractEndDate(user, CONTRACT_END_TO_LABEL, '03/15/2027');

    // Then the end date shows an error, and the list and its facets are fetched without the range
    expect(screen.getByText(CONTRACT_END_RANGE_ERROR)).toBeInTheDocument();
    expect(lastQueryVariables()).toMatchObject({ contractEndRange: null });
    expect(lastFacetsCall()?.[1]).toMatchObject({ contractEndRange: null });
  });

  it('should fetch the saas platforms without contract end range again when the user unchecks the custom contract end', async () => {
    // Given a list filtered on a custom contract end range
    const { user } = renderWithCapabilities([PortalCapability.ReadSaasMetrics]);
    await checkCustomContractEnd(user);
    await enterContractEndDate(user, CONTRACT_END_FROM_LABEL, '03/15/2027');

    // When the user unchecks the custom contract end
    await user.click(
      screen.getByRole('checkbox', { name: CUSTOM_CONTRACT_END_LABEL })
    );

    // Then its dates hide, and the list and its facets are fetched without the range
    expect(
      screen.queryByRole('textbox', { name: CONTRACT_END_FROM_LABEL })
    ).not.toBeInTheDocument();
    expect(lastQueryVariables()).toMatchObject({ contractEndRange: null });
    expect(lastFacetsCall()?.[1]).toMatchObject({ contractEndRange: null });
  });

  it('should show the count of the custom contract end the facets return for its range', async () => {
    // Given facets that count the custom contract end only when they are fetched with a range, as the API does
    mocks.useSaasManagerPlatformFacetsQuery.mockImplementation(
      (_client, variables: SaasManagerPlatformFacetsQueryVariables) => ({
        data: {
          saasManagerPlatformFacets: {
            products: [],
            plans: [],
            contract_ends: variables.contractEndRange
              ? [{ value: 'custom', count: 3 }]
              : [],
            hub_connections: [],
            health: [],
          },
        },
      })
    );
    const { user } = renderWithCapabilities([PortalCapability.ReadSaasMetrics]);
    await checkCustomContractEnd(user);
    const customRow = () => getFilterValueRow(CUSTOM_CONTRACT_END_LABEL);
    expect(customRow()?.textContent).toBe(`${CUSTOM_CONTRACT_END_LABEL}0`);

    // When the user enters a date of the range
    await enterContractEndDate(user, CONTRACT_END_TO_LABEL, '06/30/2027');

    // Then the custom contract end shows the count of its range
    expect(customRow()?.textContent).toBe(`${CUSTOM_CONTRACT_END_LABEL}3`);
  });

  it('should clear the custom contract end and its dates when the user clears all the filters', async () => {
    // Given a list filtered on a custom contract end range
    const { user } = renderWithCapabilities([PortalCapability.ReadSaasMetrics]);
    await checkCustomContractEnd(user);
    await enterContractEndDate(user, CONTRACT_END_FROM_LABEL, '03/15/2027');

    // When the user clears all the filters
    await user.click(
      screen.getByRole('button', { name: CLEAR_ALL_FILTERS_LABEL })
    );

    // Then the custom contract end is unchecked, its dates hidden, and the range not fetched
    expect(
      screen.getByRole('checkbox', { name: CUSTOM_CONTRACT_END_LABEL })
    ).not.toBeChecked();
    expect(
      screen.queryByRole('textbox', { name: CONTRACT_END_FROM_LABEL })
    ).not.toBeInTheDocument();
    expect(lastQueryVariables()).toMatchObject({ contractEndRange: null });
  });

  it.each`
    optionLabels                                                                                  | hubConnections
    ${['XtmPlatformTrial.Products.StatusActive']}                                                 | ${[SaasPlatformHubConnection.Connected]}
    ${['XtmPlatformTrial.Products.StatusNotConnected']}                                           | ${[SaasPlatformHubConnection.NotConnected]}
    ${['XtmPlatformTrial.Products.StatusNotConnected', 'XtmPlatformTrial.Products.StatusActive']} | ${[SaasPlatformHubConnection.Connected, SaasPlatformHubConnection.NotConnected]}
  `(
    'should fetch the first page of the saas platforms and their facets with the hub connections $hubConnections',
    async ({ optionLabels, hubConnections }) => {
      // Given a list on its second page
      mockSeveralPages();
      const { user } = renderWithCapabilities([
        PortalCapability.ReadSaasMetrics,
      ]);
      await goToSecondPage(user);

      // When the user checks hub connections
      for (const optionLabel of optionLabels) {
        await checkFilter(user, 'CSMBoard.HubConnection', optionLabel);
      }

      // Then the first page of the list and the facets are fetched with them, in the order of the options
      expect(lastQueryVariables()).toMatchObject({
        hubConnections,
        after: FIRST_PAGE_CURSOR,
      });
      expect(lastFacetsCall()?.[1]).toMatchObject({ hubConnections });
    }
  );

  it('should fetch the saas platforms of every hub connection again when the user unchecks it', async () => {
    // Given a list filtered on the connected platforms
    const { user } = renderWithCapabilities([PortalCapability.ReadSaasMetrics]);
    await checkFilter(
      user,
      'CSMBoard.HubConnection',
      'XtmPlatformTrial.Products.StatusActive'
    );

    // When the user unchecks it
    await user.click(
      screen.getByRole('checkbox', {
        name: 'XtmPlatformTrial.Products.StatusActive',
      })
    );

    // Then the list and its facets are fetched without hub connection filter
    expect(lastQueryVariables()).toMatchObject({ hubConnections: null });
    expect(lastFacetsCall()?.[1]).toMatchObject({ hubConnections: null });
  });

  it('should show the count of each hub connection, one with no platform at 0', async () => {
    // Given facets counting the connected platforms only
    mockFacets({
      products: [],
      plans: [],
      contract_ends: [],
      hub_connections: [
        { value: SaasPlatformHubConnection.Connected, count: 9 },
      ],
      health: [],
    });
    const { user } = renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

    // When the user opens the hub connection filter
    await expandFilterSection(user, 'CSMBoard.HubConnection');

    // Then each hub connection shows its count
    expect(
      getFilterValueRow('XtmPlatformTrial.Products.StatusActive')?.textContent
    ).toBe('XtmPlatformTrial.Products.StatusActive9');
    expect(
      getFilterValueRow('XtmPlatformTrial.Products.StatusNotConnected')
        ?.textContent
    ).toBe('XtmPlatformTrial.Products.StatusNotConnected0');
  });

  it('should clear the hub connections when the user clears all the filters', async () => {
    // Given a list filtered on the platforms not connected to the Hub
    const { user } = renderWithCapabilities([PortalCapability.ReadSaasMetrics]);
    await checkFilter(
      user,
      'CSMBoard.HubConnection',
      'XtmPlatformTrial.Products.StatusNotConnected'
    );

    // When the user clears all the filters
    await user.click(
      screen.getByRole('button', { name: CLEAR_ALL_FILTERS_LABEL })
    );

    // Then the list is fetched without hub connection filter
    expect(lastQueryVariables()).toMatchObject({ hubConnections: null });
    expect(
      screen.getByRole('checkbox', {
        name: 'XtmPlatformTrial.Products.StatusNotConnected',
      })
    ).not.toBeChecked();
  });

  it.each`
    optionLabels                                | health
    ${['CSMBoard.Sla']}                         | ${[SaasPlatformHealth.Availability]}
    ${['CSMBoard.Database']}                    | ${[SaasPlatformHealth.Database]}
    ${['CSMBoard.FileStorage']}                 | ${[SaasPlatformHealth.FileStorage]}
    ${['CSMBoard.Healthy']}                     | ${[SaasPlatformHealth.Healthy]}
    ${['CSMBoard.FileStorage', 'CSMBoard.Sla']} | ${[SaasPlatformHealth.Availability, SaasPlatformHealth.FileStorage]}
  `(
    'should fetch the first page of the saas platforms and their facets with the health $health',
    async ({ optionLabels, health }) => {
      // Given a list on its second page
      mockSeveralPages();
      const { user } = renderWithCapabilities([
        PortalCapability.ReadSaasMetrics,
      ]);
      await goToSecondPage(user);

      // When the user checks health values
      for (const optionLabel of optionLabels) {
        await checkFilter(user, 'CSMBoard.Health', optionLabel);
      }

      // Then the first page of the list and the facets are fetched with them, in the order of the options
      expect(lastQueryVariables()).toMatchObject({
        health,
        after: FIRST_PAGE_CURSOR,
      });
      expect(lastFacetsCall()?.[1]).toMatchObject({ health });
    }
  );

  it('should fetch the saas platforms of any health again when the user unchecks it', async () => {
    // Given a list filtered on the healthy platforms
    const { user } = renderWithCapabilities([PortalCapability.ReadSaasMetrics]);
    await checkFilter(user, 'CSMBoard.Health', 'CSMBoard.Healthy');

    // When the user unchecks it
    await user.click(
      screen.getByRole('checkbox', { name: 'CSMBoard.Healthy' })
    );

    // Then the list and its facets are fetched without health filter
    expect(lastQueryVariables()).toMatchObject({ health: null });
    expect(lastFacetsCall()?.[1]).toMatchObject({ health: null });
  });

  it('should show the count of each health value, one with no platform at 0', async () => {
    // Given overlapping facets sorted by count, with no platform over its file storage
    mockFacets({
      products: [],
      plans: [],
      contract_ends: [],
      hub_connections: [],
      health: [
        { value: SaasPlatformHealth.Healthy, count: 40 },
        { value: SaasPlatformHealth.Availability, count: 5 },
        { value: SaasPlatformHealth.Database, count: 3 },
      ],
    });
    const { user } = renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

    // When the user opens the health filter
    await expandFilterSection(user, 'CSMBoard.Health');

    // Then each health value shows its own count
    expect(
      [
        'CSMBoard.Sla',
        'CSMBoard.Database',
        'CSMBoard.FileStorage',
        'CSMBoard.Healthy',
      ].map((optionLabel) => getFilterValueRow(optionLabel)?.textContent)
    ).toEqual([
      'CSMBoard.Sla5',
      'CSMBoard.Database3',
      'CSMBoard.FileStorage0',
      'CSMBoard.Healthy40',
    ]);
  });

  it('should clear the health when the user clears all the filters', async () => {
    // Given a list filtered on the platforms that miss their SLA
    const { user } = renderWithCapabilities([PortalCapability.ReadSaasMetrics]);
    await checkFilter(user, 'CSMBoard.Health', 'CSMBoard.Sla');

    // When the user clears all the filters
    await user.click(
      screen.getByRole('button', { name: CLEAR_ALL_FILTERS_LABEL })
    );

    // Then the list is fetched without health filter
    expect(lastQueryVariables()).toMatchObject({ health: null });
    expect(
      screen.getByRole('checkbox', { name: 'CSMBoard.Sla' })
    ).not.toBeChecked();
  });

  it('should fetch every saas platform again when the user clears the search', async () => {
    // Given a list filtered on a search term
    renderWithCapabilities([PortalCapability.ReadSaasMetrics]);
    fireEvent.change(screen.getByLabelText('CSMBoard.SearchPlatform'), {
      target: { value: SEARCH_TERM },
    });
    await waitFor(() =>
      expect(lastQueryVariables()).toMatchObject({ searchTerm: SEARCH_TERM })
    );

    // When the user clears the search
    fireEvent.click(
      screen.getByRole('button', { name: 'CSMBoard.ClearSearch' })
    );

    // Then the saas platforms are fetched without search term
    expect(lastQueryVariables()).toMatchObject({ searchTerm: null });
  });

  it('should start the tour on its first step when the user opens the documentation', async () => {
    // Given the list of saas platforms
    const { user } = renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

    // When the user opens the documentation
    await user.click(screen.getByRole('button', { name: 'Tour.GuidedTour' }));

    // Then the tour shows its first step
    expect(await screen.findByText('CSMBoard.Tour.Table')).toBeVisible();
  });

  it('should translate the navigation controls of the tour', async () => {
    // Given the list of saas platforms
    const { user } = renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

    // When the user opens the documentation
    await user.click(screen.getByRole('button', { name: 'Tour.GuidedTour' }));

    // Then the previous, next and step buttons of the tour are labelled in the user's language
    expect(
      await screen.findByRole('button', { name: 'Tour.PreviousStep' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Tour.NextStep' })
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: 'Tour.GoToStep' })
    ).toHaveLength(
      getSaasListTourSteps(
        ((key: string) => key) as unknown as ReturnType<typeof useTranslate>
      ).length
    );
    expect(
      screen.queryByRole('button', { name: /^Go to/ })
    ).not.toBeInTheDocument();
  });

  it.each([
    [
      'the columns of the Hub',
      4,
      'CSMBoard.Tour.HubColumns',
      [SaasPlatformOrdering.Product, SaasPlatformOrdering.Plan],
    ],
    [
      'the columns with more information on hover',
      5,
      'CSMBoard.Tour.HoverDetails',
      [SaasPlatformOrdering.CustomerName, SaasPlatformOrdering.Plan, 'link'],
    ],
  ])(
    'should dim the columns in between on the step about %s',
    async (_, nextStepCount, stepContent, dimmedColumnIds) => {
      // Given the tour opened on the list of saas platforms
      mockSaasPlatforms([buildSaasPlatform()]);
      const { user, container } = renderWithCapabilities([
        PortalCapability.ReadSaasMetrics,
      ]);
      await user.click(screen.getByRole('button', { name: 'Tour.GuidedTour' }));

      // When the user goes to the step
      for (let step = 0; step < nextStepCount; step++) {
        await user.click(screen.getByRole('button', { name: 'Tour.NextStep' }));
      }
      await screen.findByText(stepContent);

      // Then the header and cell of each column in between are dimmed
      const list = container.querySelector('[data-tour="saas-list"]');
      // The `_` of a column id is escaped in the class: Tailwind would read it as a space
      expect(list).toHaveClass(
        ...dimmedColumnIds.map(
          (columnId) =>
            `[&_[data-column-id=${columnId.replaceAll('_', String.raw`\_`)}]]:opacity-30`
        )
      );
      expect(
        list?.querySelectorAll(
          dimmedColumnIds
            .map((columnId) => `[data-column-id="${columnId}"]`)
            .join(', ')
        )
      ).toHaveLength(dimmedColumnIds.length * 2);
    }
  );

  it('should end the tour on the full documentation of the metrics', async () => {
    // Given the tour opened on the list of saas platforms
    mockSaasPlatforms([buildSaasPlatform()]);
    const { user } = renderWithCapabilities([PortalCapability.ReadSaasMetrics]);
    await user.click(screen.getByRole('button', { name: 'Tour.GuidedTour' }));

    // When the user goes to the last step
    const stepCount = getSaasListTourSteps(
      ((key: string) => key) as unknown as ReturnType<typeof useTranslate>
    ).length;
    for (let step = 1; step < stepCount; step++) {
      await user.click(screen.getByRole('button', { name: 'Tour.NextStep' }));
    }

    // Then the tour points to the full documentation
    expect(
      await screen.findByText('CSMBoard.Tour.FullDocumentation')
    ).toBeVisible();
  });

  it('should keep a column hidden when the user comes back to the list', async () => {
    // Given a user who hid the customer column
    mockSaasPlatforms([buildSaasPlatform()]);
    const { user, unmount } = renderWithCapabilities([
      PortalCapability.ReadSaasMetrics,
    ]);
    await hideColumn(user, SaasPlatformOrdering.CustomerName);
    unmount();

    // When the list is rendered again
    renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

    // Then the customer column is still hidden
    expect(getColumnHeader(SaasPlatformOrdering.CustomerName)).toBeNull();
  });

  it('should show the hidden columns the tour points at when the user opens the documentation', async () => {
    // Given a list whose customer column is hidden
    mockSaasPlatforms([buildSaasPlatform()]);
    const { user } = renderWithCapabilities([PortalCapability.ReadSaasMetrics]);
    await hideColumn(user, SaasPlatformOrdering.CustomerName);

    // When the user opens the documentation
    await user.click(screen.getByRole('button', { name: 'Tour.GuidedTour' }));

    // Then the customer column is shown
    expect(getColumnHeader(SaasPlatformOrdering.CustomerName)).toBeVisible();
  });

  it('should hide again the columns the user had hidden when the tour closes', async () => {
    // Given the tour opened on a list whose customer column is hidden, which the tour shows
    mockSaasPlatforms([buildSaasPlatform()]);
    const { user } = renderWithCapabilities([PortalCapability.ReadSaasMetrics]);
    await hideColumn(user, SaasPlatformOrdering.CustomerName);
    await user.click(screen.getByRole('button', { name: 'Tour.GuidedTour' }));
    expect(getColumnHeader(SaasPlatformOrdering.CustomerName)).toBeVisible();

    // When the user closes the tour
    await user.click(await screen.findByRole('button', { name: 'Tour.Close' }));

    // Then the customer column is hidden again
    await waitFor(() =>
      expect(getColumnHeader(SaasPlatformOrdering.CustomerName)).toBeNull()
    );
  });

  it('should find every element the tour points at in the list', () => {
    // Given a list with as many saas platforms as the tour highlights rows
    mockSaasPlatforms(
      Array.from({ length: HIGHLIGHTED_ROW_COUNT }, (_, index) =>
        buildSaasPlatform({ id: `platform-${index}` })
      )
    );
    renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

    // When the tour looks for the elements of its steps
    const steps = getSaasListTourSteps(
      ((key: string) => key) as unknown as ReturnType<typeof useTranslate>
    );
    const selectors = steps.flatMap((step) => [
      step.selector as string,
      ...(step.highlightedSelectors ?? []),
    ]);

    // Then each of them is in the list
    expect(
      selectors.filter((selector) => !document.querySelector(selector))
    ).toEqual([]);
  });

  it('should lay the search with the table toolbar, then the table side by side with the filters', () => {
    // Given / When the list of saas platforms is rendered
    renderWithCapabilities([PortalCapability.ReadSaasMetrics]);

    // Then the toolbar, with the search and the tour, and the table are the first two items of the column next to the
    // filters, which the grid places in two rows so that the filters start at the top of the table
    const table = screen.getByRole('table');
    const tableColumn = table.closest('.contents');
    expect(tableColumn?.children[0]).toContainElement(
      screen.getByLabelText('CSMBoard.SearchPlatform')
    );
    expect(tableColumn?.children[0]).toContainElement(
      screen.getByRole('button', { name: 'Tour.GuidedTour' })
    );
    expect(tableColumn?.children[1]).toContainElement(table);
    expect(tableColumn?.previousElementSibling).toContainElement(
      screen.getByRole('heading', { name: 'Service.List.Filters' })
    );
  });
});
