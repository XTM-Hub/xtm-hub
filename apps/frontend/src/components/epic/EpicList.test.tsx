import { EpicList } from '@/components/epic/EpicList';
import { APP_PATH } from '@/utils/path/constant';
import { mockGraphqlQuery } from '@/utils/test/msw/graphql-api';
import { mswServer } from '@/utils/test/msw/server';
import testRender from '@/utils/test/test-render';
import {
  CurrentVotingRoundCalloutQuery,
  EditionType,
  EpicFieldsFragment,
  EpicType,
  FiligranProduct,
  OrganizationCapability,
  SeoServiceInstanceItemFragment,
  ServiceInstanceItemFragment,
  ServiceRestriction,
  Timeline,
} from '@graphql/generated';
import { mockEpic } from '@graphql/mocks';
import { screen } from '@testing-library/react';
import { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockUseServiceCapability, mockUseServiceCapabilityWithSubscriptionId } =
  vi.hoisted(() => ({
    mockUseServiceCapability: vi.fn(),
    mockUseServiceCapabilityWithSubscriptionId: vi.fn(),
  }));
const { mockUseAdminByPass } = vi.hoisted(() => ({
  mockUseAdminByPass: vi.fn(),
}));
const { mockCancelDebounce } = vi.hoisted(() => ({
  mockCancelDebounce: vi.fn(),
}));

vi.mock('@/hooks/use-service-capability', () => ({
  default: mockUseServiceCapability,
  useServiceCapabilityWithSubscriptionId:
    mockUseServiceCapabilityWithSubscriptionId,
}));
vi.mock('@/hooks/use-portal-capability', () => ({
  useAdminByPass: mockUseAdminByPass,
}));
vi.mock('usehooks-ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('usehooks-ts')>();
  return {
    ...actual,
    useDebounceCallback: (
      callback: (event: { target: { value: string } }) => void
    ) =>
      Object.assign((event: { target: { value: string } }) => callback(event), {
        cancel: mockCancelDebounce,
      }),
  };
});

const GQL_OPERATION_CALLOUT = 'CurrentVotingRoundCallout';
const SERVICE_INSTANCE_ID = 'service-instance-1';
const SUBSCRIPTION_ID = 'subscription-id-1';
const NOW_EPIC_TITLE = 'Now epic';
const NEXT_EPIC_TITLE = 'Next epic';
const DRAFT_EPIC_TITLE = 'Draft epic';
const FINISHED_EPIC_TITLE = 'Finished epic';

const mockCurrentRound = (
  currentVotingRound: CurrentVotingRoundCalloutQuery['currentVotingRound']
) =>
  mswServer.use(
    mockGraphqlQuery<CurrentVotingRoundCalloutQuery>({
      queryName: GQL_OPERATION_CALLOUT,
      data: { currentVotingRound },
    })
  );

const makeEpic = (
  overrides: Partial<EpicFieldsFragment> = {}
): EpicFieldsFragment =>
  mockEpic({
    id: 'epic-id',
    short_description: 'short description',
    description: 'description',
    problem_to_solve: 'problem to solve',
    proposed_solution: 'proposed solution',
    expected_value: 'expected value',
    title: NOW_EPIC_TITLE,
    timeline: Timeline.Now,
    edition_type: EditionType.CommunityEdition,
    products: [FiligranProduct.Opencti],
    slack_link: null,
    active: true,
    epic_type: EpicType.Other,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  });

const serviceInstance: ServiceInstanceItemFragment = {
  id: SERVICE_INSTANCE_ID,
  name: 'Service',
  description: null,
  slug: null,
  capabilities: [],
  service_definition: null,
};
const seoServiceInstance = {
  id: SERVICE_INSTANCE_ID,
} as SeoServiceInstanceItemFragment;

const renderEpicList = (
  propsOverrides: Partial<ComponentProps<typeof EpicList>> = {},
  organizationCapabilities: OrganizationCapability[] = []
) => {
  const defaultProps: ComponentProps<typeof EpicList> = {
    epics: [makeEpic()],
    serviceInstance,
    selectedProducts: [],
    onFilterChange: vi.fn(),
    onSearch: vi.fn(),
  };

  return {
    ...testRender(
      <EpicList
        {...defaultProps}
        {...propsOverrides}
      />,
      { me: { selected_org_capabilities: organizationCapabilities } }
    ),
    props: { ...defaultProps, ...propsOverrides },
  };
};

describe('EpicList', () => {
  beforeEach(() => {
    mockUseServiceCapability.mockReturnValue(false);
    mockUseServiceCapabilityWithSubscriptionId.mockReturnValue({
      hasCapability: false,
      subscriptionId: SUBSCRIPTION_ID,
    });
    mockUseAdminByPass.mockReturnValue(false);
    mockCurrentRound(null);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should render each epic as a direct list item of its timeline list', () => {
    // Given
    const epics = [
      makeEpic({
        id: 'now-epic',
        title: NOW_EPIC_TITLE,
        timeline: Timeline.Now,
      }),
    ];

    // When
    renderEpicList({ epics });

    // Then
    const items = screen.getAllByRole('listitem');
    expect(items.length).toBeGreaterThan(0);
    items.forEach((item) => expect(item.parentElement?.tagName).toBe('UL'));
  });

  it('should title each timeline as a second-level heading', () => {
    // Given
    const epics = [
      makeEpic({
        id: 'now-epic',
        title: NOW_EPIC_TITLE,
        timeline: Timeline.Now,
      }),
    ];

    // When
    renderEpicList({ epics });

    // Then
    expect(
      screen.getByRole('heading', { level: 2, name: 'Epic.Timeline.now' })
    ).toBeInTheDocument();
  });

  it('should hide draft timeline when user cannot update or delete epics', () => {
    // Given
    const epics = [
      makeEpic({
        id: 'draft-epic',
        title: DRAFT_EPIC_TITLE,
        active: false,
        timeline: Timeline.Now,
      }),
      makeEpic({
        id: 'now-epic',
        title: NOW_EPIC_TITLE,
        active: true,
        timeline: Timeline.Now,
      }),
    ];

    // When
    renderEpicList({ epics });

    // Then
    expect(screen.queryByText('Epic.Timeline.draft')).not.toBeInTheDocument();
  });

  it('should only render epics from selected product when a product filter is active', () => {
    // Given
    const epics = [
      makeEpic({
        id: 'opencti-epic',
        title: NOW_EPIC_TITLE,
        products: [FiligranProduct.Opencti],
      }),
      makeEpic({
        id: 'openaev-epic',
        title: NEXT_EPIC_TITLE,
        products: [FiligranProduct.Openaev],
      }),
    ];

    // When
    renderEpicList({
      epics,
      selectedProducts: [FiligranProduct.Opencti],
    });

    // Then
    expect(screen.queryByText(NEXT_EPIC_TITLE)).not.toBeInTheDocument();
  });

  it('should render epics from every selected product', () => {
    // Given
    const epics = [
      makeEpic({
        id: 'opencti-epic',
        title: NOW_EPIC_TITLE,
        products: [FiligranProduct.Opencti],
      }),
      makeEpic({
        id: 'openaev-epic',
        title: NEXT_EPIC_TITLE,
        products: [FiligranProduct.Openaev],
      }),
    ];

    // When
    renderEpicList({
      epics,
      selectedProducts: [FiligranProduct.Opencti, FiligranProduct.Openaev],
    });

    // Then
    expect(screen.getByText(NOW_EPIC_TITLE)).toBeInTheDocument();
    expect(screen.getByText(NEXT_EPIC_TITLE)).toBeInTheDocument();
  });

  it('should render an epic targeting several products under each of its products', () => {
    // Given
    const epics = [
      makeEpic({
        id: 'multi-product-epic',
        title: NOW_EPIC_TITLE,
        products: [FiligranProduct.Opencti, FiligranProduct.Openaev],
      }),
    ];

    // When
    renderEpicList({
      epics,
      selectedProducts: [FiligranProduct.Openaev],
    });

    // Then
    expect(screen.getByText(NOW_EPIC_TITLE)).toBeInTheDocument();
  });

  it('should remove every epic sharing a title when product filter changes to exclude them', () => {
    // Given
    const duplicatedTitle = 'Duplicated epic';
    const epics = [
      makeEpic({
        id: 'opencti-epic-1',
        title: duplicatedTitle,
        products: [FiligranProduct.Opencti],
      }),
      makeEpic({
        id: 'opencti-epic-2',
        title: duplicatedTitle,
        products: [FiligranProduct.Opencti],
      }),
      makeEpic({
        id: 'openaev-epic',
        title: NEXT_EPIC_TITLE,
        products: [FiligranProduct.Openaev],
      }),
    ];
    const { rerender, props } = renderEpicList({ epics });

    // When
    rerender(
      <EpicList
        {...props}
        selectedProducts={[FiligranProduct.Openaev]}
      />
    );

    // Then
    expect(screen.queryByText(duplicatedTitle)).not.toBeInTheDocument();
    expect(screen.getByText(NEXT_EPIC_TITLE)).toBeInTheDocument();
  });

  it('should show finished timeline when user enables finished epics display', async () => {
    // Given
    // Only Date is faked: finished epics show for 3 months after their last
    // update, but user-event still needs the real timers.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime('2026-09-01T00:00:00.000Z');
    const epics = [
      makeEpic({
        id: 'finished-epic',
        title: FINISHED_EPIC_TITLE,
        timeline: Timeline.Finished,
        updated_at: '2026-08-01T00:00:00.000Z',
      }),
    ];
    const { user } = renderEpicList({ epics });

    // When
    await user.click(screen.getByRole('switch'));

    // Then
    expect(screen.getByText('Epic.Timeline.finished')).toBeInTheDocument();
  });

  it('should call search callback when typing in search input', async () => {
    // Given
    const onSearch = vi.fn();
    const { user } = renderEpicList({ onSearch });

    // When
    await user.type(
      screen.getByPlaceholderText('GenericActions.Search'),
      'road'
    );

    // Then
    expect(onSearch).toHaveBeenLastCalledWith('road');
  });

  it('should call search callback with an empty value when clearing the search', async () => {
    // Given
    const onSearch = vi.fn();
    const { user } = renderEpicList({ onSearch });
    await user.type(
      screen.getByPlaceholderText('GenericActions.Search'),
      'road'
    );
    mockCancelDebounce.mockClear();

    // When
    await user.click(
      screen.getByRole('button', { name: 'DesignSystem.SearchField.Clear' })
    );

    // Then
    expect(mockCancelDebounce).toHaveBeenCalledOnce();
    expect(onSearch).toHaveBeenLastCalledWith('');
  });

  it('should pass detailed service instance to capability hooks when capabilities exist', () => {
    // Given
    const detailedServiceInstance: ServiceInstanceItemFragment = {
      id: SERVICE_INSTANCE_ID,
      name: 'Service',
      description: null,
      slug: null,
      capabilities: [ServiceRestriction.ManageAccess],
      service_definition: null,
    };

    // When
    renderEpicList({ serviceInstance: detailedServiceInstance });

    // Then
    expect(mockUseServiceCapability).toHaveBeenCalledWith(
      ServiceRestriction.Upsert,
      detailedServiceInstance
    );
    expect(mockUseServiceCapability).toHaveBeenCalledWith(
      ServiceRestriction.Delete,
      detailedServiceInstance
    );
    expect(mockUseServiceCapabilityWithSubscriptionId).toHaveBeenCalledWith(
      ServiceRestriction.ManageAccess,
      detailedServiceInstance
    );
  });

  it('should pass undefined to capability hooks when service instance has no capabilities', () => {
    // Given
    renderEpicList({ serviceInstance: seoServiceInstance });

    // Then
    expect(mockUseServiceCapability).toHaveBeenCalledWith(
      ServiceRestriction.Upsert,
      undefined
    );
    expect(mockUseServiceCapability).toHaveBeenCalledWith(
      ServiceRestriction.Delete,
      undefined
    );
    expect(mockUseServiceCapabilityWithSubscriptionId).toHaveBeenCalledWith(
      ServiceRestriction.ManageAccess,
      undefined
    );
  });

  it.each`
    hasUpsertServiceCapability | hasDeleteServiceCapability | hasManageAccessServiceCapability | shouldRender | description
    ${true}                    | ${false}                   | ${false}                         | ${true}      | ${'upsert capability allows create'}
    ${false}                   | ${false}                   | ${false}                         | ${false}     | ${'no service capabilities hides create'}
    ${false}                   | ${true}                    | ${false}                         | ${false}     | ${'delete capability alone does not allow create'}
    ${false}                   | ${false}                   | ${true}                          | ${false}     | ${'manage access capability alone does not allow create'}
  `(
    'should render create button when shouldRender=$shouldRender ($description)',
    ({
      hasUpsertServiceCapability,
      hasDeleteServiceCapability,
      hasManageAccessServiceCapability,
      shouldRender,
    }) => {
      // Given
      mockUseServiceCapability.mockImplementation(
        (capability: ServiceRestriction) => {
          if (capability === ServiceRestriction.Upsert) {
            return hasUpsertServiceCapability;
          }
          if (capability === ServiceRestriction.Delete) {
            return hasDeleteServiceCapability;
          }
          return false;
        }
      );
      mockUseServiceCapabilityWithSubscriptionId.mockReturnValue({
        hasCapability: hasManageAccessServiceCapability,
        subscriptionId: SUBSCRIPTION_ID,
      });

      // When
      const { queryByRole } = renderEpicList({ serviceInstance });

      // Then
      const createButton = queryByRole('button', { name: 'Utils.Create' });
      if (!shouldRender) {
        expect(createButton).toBeNull();
        return;
      }
      expect(createButton).toBeInTheDocument();
    }
  );

  it('should render draft epics when user has upsert service capability', () => {
    // Given
    const draftForUpdateTitle = 'Draft epic for update';
    const epics = [
      makeEpic({
        id: 'draft-for-update',
        title: draftForUpdateTitle,
        active: false,
        timeline: Timeline.Now,
      }),
    ];
    mockUseServiceCapability.mockImplementation(
      (capability: ServiceRestriction) =>
        capability === ServiceRestriction.Upsert
    );

    // When
    renderEpicList({ epics, serviceInstance });

    // Then
    expect(screen.getByText(draftForUpdateTitle)).toBeInTheDocument();
  });

  it.each`
    hasManageServiceCapability | organizationCapabilities                             | isBypass | shouldRender | description
    ${true}                    | ${[]}                                                | ${false} | ${true}      | ${'service-level capability allows access management'}
    ${false}                   | ${[OrganizationCapability.AdministrateOrganization]} | ${false} | ${true}      | ${'organization administration allows access management'}
    ${false}                   | ${[OrganizationCapability.ManageSubscription]}       | ${false} | ${true}      | ${'subscription management allows access management'}
    ${false}                   | ${[]}                                                | ${true}  | ${true}      | ${'admin bypass allows access management'}
    ${false}                   | ${[]}                                                | ${false} | ${false}     | ${'missing capabilities hides access management'}
  `(
    'should render manage access link when shouldRender=$shouldRender ($description)',
    ({
      hasManageServiceCapability,
      organizationCapabilities,
      isBypass,
      shouldRender,
    }) => {
      // Given
      mockUseServiceCapabilityWithSubscriptionId.mockReturnValue({
        hasCapability: hasManageServiceCapability,
        subscriptionId: SUBSCRIPTION_ID,
      });
      mockUseAdminByPass.mockReturnValue(isBypass);

      // When
      const { queryByRole } = renderEpicList({}, organizationCapabilities);

      // Then
      const manageAccessLink = queryByRole('link', {
        name: 'Service.Capabilities.ManageAccessName',
      });
      if (!shouldRender) {
        expect(manageAccessLink).toBeNull();
        return;
      }

      expect(manageAccessLink).toHaveAttribute(
        'href',
        `/${APP_PATH}/manage/service/${SERVICE_INSTANCE_ID}/subscription/${SUBSCRIPTION_ID}`
      );
    }
  );
});
