import { mockMutationHook } from '@/utils/test/mock-mutation-hook';
import testRender from '@/utils/test/test-render';
import { Drawer } from '@filigran/design-system';
import {
  FiligranProduct,
  useProductReleaseEpicsQuery,
  useUpdateProductReleaseSectionMutation,
} from '@graphql/generated';
import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeRelease, makeSection } from './product-release.fixtures';
import { ProductReleaseForm } from './ProductReleaseForm';

vi.mock('@graphql/generated', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@graphql/generated')>();
  return {
    ...actual,
    useUpdateProductReleaseSectionMutation: vi.fn(),
    useProductReleaseEpicsQuery: Object.assign(vi.fn(), {
      getKey: actual.useProductReleaseEpicsQuery.getKey,
    }),
  };
});

const DESCRIPTION = 'ProductRelease.Section.Description';
const SAVE_DRAFT = 'ProductRelease.Form.SaveDraft';
const OPENAEV_TAB = 'PlatformIdentifier.openaev';
const OPENAEV_DESCRIPTION = '<p>New attack scenarios</p>';
const EPIC = { id: 'epic-1', title: 'Attack paths' };
const SHARED_AT = '2026-12-01T10:00:00.000Z';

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
    vi.mocked(useProductReleaseEpicsQuery).mockReturnValue({
      data: { productReleaseEpics: [EPIC] },
      isLoading: false,
    } as ReturnType<typeof useProductReleaseEpicsQuery>);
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

  it('should save the section of the active tab when the user saves the draft', async () => {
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
});
