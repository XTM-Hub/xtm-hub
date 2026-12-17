import { mockMutationHook } from '@/utils/test/mock-mutation-hook';
import testRender from '@/utils/test/test-render';
import { Drawer } from '@filigran/design-system';
import {
  FiligranProduct,
  useActiveUnfinishedEpicsQuery,
  useUpdateProductReleaseSectionMutation,
} from '@graphql/generated';
import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeRelease, makeSection } from './product-release.fixtures';
import { ProductReleaseForm } from './ProductReleaseForm';

const { showSnackbarMock } = vi.hoisted(() => ({ showSnackbarMock: vi.fn() }));

vi.mock('@/components/ui/snackbar/snackbar-store', () => ({
  showSnackbar: showSnackbarMock,
}));

vi.mock('@graphql/generated', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@graphql/generated')>();
  return {
    ...actual,
    useUpdateProductReleaseSectionMutation: vi.fn(),
    useActiveUnfinishedEpicsQuery: Object.assign(vi.fn(), {
      getKey: actual.useActiveUnfinishedEpicsQuery.getKey,
    }),
  };
});

const DESCRIPTION = 'ProductRelease.Section.Description';
const SAVE_DRAFT = 'ProductRelease.Form.SaveDraft';
const OPENAEV_TAB = 'PlatformIdentifier.openaev';
const COMPLETED_EPICS = 'ProductRelease.Section.CompletedEpics';
const OPENAEV_DESCRIPTION = '<p>New attack scenarios</p>';
const EPIC = { id: 'epic-1', title: 'Attack paths' };
const SHARED_AT = '2026-12-01T10:00:00.000Z';
const SECTION_SHARED_ERROR = 'PRODUCT_RELEASE_SECTION_SHARED';
const SECTION_NOT_SAVED = 'ProductRelease.Form.SectionNotSaved';
const SECTIONS_SAVED = 'ProductRelease.Form.SectionsSaved';

const renderForm = (
  sections: Parameters<typeof makeRelease>[0],
  editableProducts: FiligranProduct[]
) =>
  testRender(
    <Drawer open>
      <ProductReleaseForm
        release={makeRelease(sections)}
        editableProducts={new Set(editableProducts)}
        onDirtyChange={vi.fn()}
      />
    </Drawer>
  );

describe('ProductReleaseForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockMutationHook(
      vi.mocked(useUpdateProductReleaseSectionMutation),
      'success'
    );
    vi.mocked(useActiveUnfinishedEpicsQuery).mockReturnValue({
      data: { activeUnfinishedEpics: [EPIC] },
      isLoading: false,
    } as ReturnType<typeof useActiveUnfinishedEpicsQuery>);
  });

  it('should let the user edit the tab when they manage its product and it is not shared', () => {
    // When
    renderForm(
      [makeSection(FiligranProduct.Opencti)],
      [FiligranProduct.Opencti]
    );

    // Then
    expect(
      screen.getByRole('textbox', { name: DESCRIPTION })
    ).not.toHaveAttribute('aria-readonly');
    expect(screen.getByRole('button', { name: SAVE_DRAFT })).toBeEnabled();
  });

  it.each([
    {
      context: 'the user manages another product only',
      section: makeSection(FiligranProduct.Opencti),
      editableProducts: [FiligranProduct.Openaev],
    },
    {
      context: 'the section is already shared',
      section: makeSection(FiligranProduct.Opencti, { shared_at: SHARED_AT }),
      editableProducts: [FiligranProduct.Opencti],
    },
  ])(
    'should show the tab read-only when $context',
    ({ section, editableProducts }) => {
      // When
      renderForm([section], editableProducts);

      // Then
      expect(
        screen.getByRole('textbox', { name: DESCRIPTION })
      ).toHaveAttribute('aria-readonly', 'true');
      expect(screen.getByRole('button', { name: SAVE_DRAFT })).toBeDisabled();
    }
  );

  it('should list the linked epics under the completed epics heading when the tab is read-only', () => {
    // When
    renderForm(
      [makeSection(FiligranProduct.Opencti, { epics: [EPIC] })],
      [FiligranProduct.Openaev]
    );

    // Then
    expect(
      screen.getByRole('list', { name: COMPLETED_EPICS })
    ).toHaveTextContent(EPIC.title);
  });

  it('should save the section of the active tab when no tab has unsaved changes', async () => {
    // Given
    const updateSection = mockMutationHook(
      vi.mocked(useUpdateProductReleaseSectionMutation),
      'success',
      {
        data: {
          updateProductReleaseSection: makeSection(FiligranProduct.Openaev),
        },
      }
    );
    const openaevSection = makeSection(FiligranProduct.Openaev, {
      description: OPENAEV_DESCRIPTION,
      epics: [EPIC],
    });
    const { user } = renderForm(
      [openaevSection, makeSection(FiligranProduct.Opencti)],
      [FiligranProduct.Opencti, FiligranProduct.Openaev]
    );
    await user.click(screen.getByRole('tab', { name: OPENAEV_TAB }));

    // When
    await user.click(screen.getByRole('button', { name: SAVE_DRAFT }));

    // Then
    expect(updateSection).toHaveBeenCalledWith({
      id: openaevSection.id,
      description: OPENAEV_DESCRIPTION,
      epicIds: [EPIC.id],
    });
  });

  it('should save only the tabs with unsaved changes when the user edited several tabs', async () => {
    // Given
    const updateSection = mockMutationHook(
      vi.mocked(useUpdateProductReleaseSectionMutation),
      'success',
      {
        data: {
          updateProductReleaseSection: makeSection(FiligranProduct.Opencti),
        },
      }
    );
    const openctiSection = makeSection(FiligranProduct.Opencti);
    const openaevSection = makeSection(FiligranProduct.Openaev);
    const { user } = renderForm(
      [openctiSection, openaevSection, makeSection(FiligranProduct.Xtmhub)],
      [FiligranProduct.Opencti, FiligranProduct.Openaev, FiligranProduct.Xtmhub]
    );
    await user.click(screen.getByRole('combobox', { name: COMPLETED_EPICS }));
    await user.click(screen.getByRole('option', { name: EPIC.title }));
    await user.click(screen.getByRole('tab', { name: OPENAEV_TAB }));
    await user.click(screen.getByRole('combobox', { name: COMPLETED_EPICS }));
    await user.click(screen.getByRole('option', { name: EPIC.title }));

    // When
    await user.click(screen.getByRole('button', { name: SAVE_DRAFT }));

    // Then
    expect(updateSection.mock.calls.map(([variables]) => variables.id)).toEqual(
      [openctiSection.id, openaevSection.id]
    );
  });

  it('should disable Save draft when the active tab is read-only and no other tab has unsaved changes', () => {
    // When
    renderForm(
      [
        makeSection(FiligranProduct.Opencti, { shared_at: SHARED_AT }),
        makeSection(FiligranProduct.Openaev),
      ],
      [FiligranProduct.Opencti, FiligranProduct.Openaev]
    );

    // Then
    expect(screen.getByRole('button', { name: SAVE_DRAFT })).toBeDisabled();
  });

  it('should show the server error under the product of the tab when saving it fails', async () => {
    // Given
    mockMutationHook(
      vi.mocked(useUpdateProductReleaseSectionMutation),
      'error',
      {
        error: new Error(SECTION_SHARED_ERROR),
      }
    );
    const { user } = renderForm(
      [makeSection(FiligranProduct.Opencti)],
      [FiligranProduct.Opencti]
    );

    // When
    await user.click(screen.getByRole('button', { name: SAVE_DRAFT }));

    // Then
    await vi.waitFor(() =>
      expect(showSnackbarMock).toHaveBeenCalledWith({
        severity: 'error',
        title: SECTION_NOT_SAVED,
        description: `Error.Server.${SECTION_SHARED_ERROR}`,
      })
    );
  });

  it('should name the failed tab and confirm the saved one when only one of two edited tabs is saved', async () => {
    // Given
    const openctiSection = makeSection(FiligranProduct.Opencti);
    const openaevSection = makeSection(FiligranProduct.Openaev);
    mockMutationHook<{ id: string }>(
      vi.mocked(useUpdateProductReleaseSectionMutation),
      ({ id }) => (id === openctiSection.id ? 'error' : 'success'),
      {
        error: new Error(SECTION_SHARED_ERROR),
        data: { updateProductReleaseSection: openaevSection },
      }
    );
    const { user } = renderForm(
      [openctiSection, openaevSection],
      [FiligranProduct.Opencti, FiligranProduct.Openaev]
    );
    await user.click(screen.getByRole('combobox', { name: COMPLETED_EPICS }));
    await user.click(screen.getByRole('option', { name: EPIC.title }));
    await user.click(screen.getByRole('tab', { name: OPENAEV_TAB }));
    await user.click(screen.getByRole('combobox', { name: COMPLETED_EPICS }));
    await user.click(screen.getByRole('option', { name: EPIC.title }));

    // When
    await user.click(screen.getByRole('button', { name: SAVE_DRAFT }));

    // Then
    await vi.waitFor(() =>
      expect(
        showSnackbarMock.mock.calls.map(([snackbar]) => snackbar.title)
      ).toEqual([SECTION_NOT_SAVED, SECTIONS_SAVED])
    );
  });
});
