import { mockMutationHook } from '@/utils/test/mock-mutation-hook';
import testRender from '@/utils/test/test-render';
import {
  type DraftProductReleaseQuery,
  FiligranProduct,
  ServiceRestriction,
  useActiveUnfinishedEpicsQuery,
  useCreateProductReleaseMutation,
  useDraftProductReleaseQuery,
  usePublishProductReleaseMutation,
  useServiceUserCapabilitiesQuery,
  useUpdateProductReleaseSectionMutation,
} from '@graphql/generated';
import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  makeRelease,
  makeSection,
  makeServiceCapabilities,
  PLATFORM_ADMIN,
  SERVICE_INSTANCE,
} from './product-release.fixtures';
import { ProductReleaseCreation } from './ProductReleaseCreation';

vi.mock('@graphql/generated', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@graphql/generated')>();
  return {
    ...actual,
    useServiceUserCapabilitiesQuery: vi.fn(),
    useDraftProductReleaseQuery: Object.assign(vi.fn(), {
      getKey: actual.useDraftProductReleaseQuery.getKey,
    }),
    useCreateProductReleaseMutation: vi.fn(),
    useUpdateProductReleaseSectionMutation: vi.fn(),
    usePublishProductReleaseMutation: vi.fn(),
    useActiveUnfinishedEpicsQuery: Object.assign(vi.fn(), {
      getKey: actual.useActiveUnfinishedEpicsQuery.getKey,
    }),
  };
});

const CREATE = 'Utils.Create';
const SHEET_TITLE = 'ProductRelease.Form.SheetTitle';
const DRAFT_EXISTS = 'ProductRelease.Create.DraftExists';
const MISSING_CAPABILITY = 'ProductRelease.Create.MissingCapability';
const CREATED_RELEASE = makeRelease([makeSection(FiligranProduct.Opencti)]);
const COMPLETED_EPICS = 'ProductRelease.Section.CompletedEpics';
const UNSAVED_CHANGES = 'DialogActions.PreventSheetTitle';
const EPIC = { id: 'epic-1', title: 'Attack paths' };
const PUBLISH = 'ProductRelease.Publish.Action';
const CONFIRM = 'Utils.Confirm';
const PUBLISHABLE_RELEASE = makeRelease(
  [
    makeSection(FiligranProduct.Opencti, {
      shared_at: '2026-12-01T10:00:00.000Z',
    }),
  ],
  {
    title: 'OpenCTI 6.8: automate your playbooks end to end',
    description: 'Playbooks now run from detection to response.',
  }
);

const givenServiceCapabilities = (restrictions: ServiceRestriction[]) =>
  vi.mocked(useServiceUserCapabilitiesQuery).mockReturnValue({
    data: makeServiceCapabilities(restrictions),
  } as ReturnType<typeof useServiceUserCapabilitiesQuery>);

const givenDraft = (draft: DraftProductReleaseQuery['draftProductRelease']) =>
  vi.mocked(useDraftProductReleaseQuery).mockReturnValue({
    data: { draftProductRelease: draft },
    isLoading: false,
  } as ReturnType<typeof useDraftProductReleaseQuery>);

const givenCreationSucceeds = (release = CREATED_RELEASE) => {
  const createRelease = mockMutationHook(
    vi.mocked(useCreateProductReleaseMutation),
    'success',
    { data: { createProductRelease: release } }
  );
  createRelease.mockImplementation(() => givenDraft(release));
  return createRelease;
};

const renderCreation = (options?: Parameters<typeof testRender>[1]) =>
  testRender(
    <ProductReleaseCreation serviceInstance={SERVICE_INSTANCE} />,
    options
  );

describe('ProductReleaseCreation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    givenServiceCapabilities([]);
    givenDraft(null);
    mockMutationHook(vi.mocked(useCreateProductReleaseMutation), 'success');
    mockMutationHook(
      vi.mocked(useUpdateProductReleaseSectionMutation),
      'success'
    );
    mockMutationHook(vi.mocked(usePublishProductReleaseMutation), 'success');
    vi.mocked(useActiveUnfinishedEpicsQuery).mockReturnValue({
      data: { activeUnfinishedEpics: [] },
      isLoading: false,
    } as unknown as ReturnType<typeof useActiveUnfinishedEpicsQuery>);
  });

  it.each([
    {
      role: 'manages a product',
      restrictions: [ServiceRestriction.ManageOpencti],
      me: {},
    },
    {
      role: 'is a platform admin',
      restrictions: [],
      me: PLATFORM_ADMIN,
    },
  ])(
    'should enable the creation when the user $role and no draft exists',
    ({ restrictions, me }) => {
      // Given
      givenServiceCapabilities(restrictions);

      // When
      renderCreation({ me });

      // Then
      expect(screen.getByRole('button', { name: CREATE })).toBeEnabled();
    }
  );

  it.each([
    {
      context: 'a draft already exists',
      restrictions: [ServiceRestriction.ManageOpencti],
      draft: CREATED_RELEASE,
      reason: DRAFT_EXISTS,
    },
    {
      context: 'the user manages the marketing only',
      restrictions: [ServiceRestriction.ManageMarketing],
      draft: null,
      reason: MISSING_CAPABILITY,
    },
  ])(
    'should disable the creation and say why when $context',
    async ({ restrictions, draft, reason }) => {
      // Given
      givenServiceCapabilities(restrictions);
      givenDraft(draft);
      const { user } = renderCreation();

      // When
      await user.tab();

      // Then
      expect(screen.getByRole('button', { name: CREATE })).toBeDisabled();
      expect(
        await screen.findByRole('tooltip', { name: reason })
      ).toBeInTheDocument();
    }
  );

  it('should create the release and open its drawer when a product manager creates it', async () => {
    // Given
    givenServiceCapabilities([ServiceRestriction.ManageOpencti]);
    const createRelease = givenCreationSucceeds();
    const { user } = renderCreation();

    // When
    await user.click(screen.getByRole('button', { name: CREATE }));

    // Then
    expect(createRelease).toHaveBeenCalledWith({});
    expect(
      await screen.findByRole('dialog', { name: SHEET_TITLE })
    ).toBeInTheDocument();
  });

  it('should ask before closing the drawer when the product section has unsaved changes', async () => {
    // Given
    givenServiceCapabilities([ServiceRestriction.ManageOpencti]);
    givenCreationSucceeds();
    vi.mocked(useActiveUnfinishedEpicsQuery).mockReturnValue({
      data: { activeUnfinishedEpics: [EPIC] },
      isLoading: false,
    } as ReturnType<typeof useActiveUnfinishedEpicsQuery>);
    const { user } = renderCreation();
    await user.click(screen.getByRole('button', { name: CREATE }));
    await user.click(
      await screen.findByRole('combobox', { name: COMPLETED_EPICS })
    );
    await user.click(screen.getByRole('option', { name: EPIC.title }));

    // When
    await user.keyboard('{Escape}{Escape}');

    // Then
    expect(
      await screen.findByRole('alertdialog', { name: UNSAVED_CHANGES })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('dialog', { name: SHEET_TITLE })
    ).toBeInTheDocument();
  });

  it('should close the drawer when the release is published', async () => {
    // Given
    givenServiceCapabilities([
      ServiceRestriction.ManageOpencti,
      ServiceRestriction.ManageMarketing,
    ]);
    givenCreationSucceeds(PUBLISHABLE_RELEASE);
    mockMutationHook(vi.mocked(usePublishProductReleaseMutation), 'success', {
      data: {
        publishProductRelease: {
          id: PUBLISHABLE_RELEASE.id,
          title: PUBLISHABLE_RELEASE.title,
          description: PUBLISHABLE_RELEASE.description,
        },
      },
    });
    const { user } = renderCreation();
    await user.click(screen.getByRole('button', { name: CREATE }));
    await user.click(await screen.findByRole('button', { name: PUBLISH }));

    // When
    await user.click(await screen.findByRole('button', { name: CONFIRM }));

    // Then
    await vi.waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: SHEET_TITLE })
      ).not.toBeInTheDocument()
    );
  });
});
