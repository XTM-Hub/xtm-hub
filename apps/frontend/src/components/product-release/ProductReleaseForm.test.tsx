import { mockMutationHook } from '@/utils/test/mock-mutation-hook';
import testRender from '@/utils/test/test-render';
import { Drawer } from '@filigran/design-system';
import {
  FiligranProduct,
  ProductReleaseFieldsFragment,
  useActiveUnfinishedEpicsQuery,
  useProductReleaseTeamsChannelsQuery,
  usePublishProductReleaseMutation,
  useShareProductReleaseSectionMutation,
  useUpdateProductReleaseMarketingMutation,
  useUpdateProductReleaseSectionMutation,
} from '@graphql/generated';
import { act, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ProductReleaseDescriptionMaxLength,
  ProductReleaseTitleMaxLength,
} from './product-release-form.schema';
import { makeRelease, makeSection } from './product-release.fixtures';
import { ProductReleaseForm } from './ProductReleaseForm';

const { showSnackbarMock } = vi.hoisted(() => ({ showSnackbarMock: vi.fn() }));

vi.mock('@/components/ui/snackbar/snackbar-store', () => ({
  showSnackbar: showSnackbarMock,
}));

const { uploadMarketingImageMock } = vi.hoisted(() => ({
  uploadMarketingImageMock:
    vi.fn<(id: string, file: File) => Promise<string>>(),
}));

vi.mock('./product-release-image-upload', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('./product-release-image-upload')>();
  return {
    ...actual,
    uploadProductReleaseMarketingImage: uploadMarketingImageMock,
  };
});

vi.mock('@graphql/generated', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@graphql/generated')>();
  return {
    ...actual,
    useProductReleaseTeamsChannelsQuery: vi.fn(),
    useUpdateProductReleaseSectionMutation: vi.fn(),
    useUpdateProductReleaseMarketingMutation: vi.fn(),
    usePublishProductReleaseMutation: vi.fn(),
    useShareProductReleaseSectionMutation: vi.fn(),
    useActiveUnfinishedEpicsQuery: Object.assign(vi.fn(), {
      getKey: actual.useActiveUnfinishedEpicsQuery.getKey,
      getRootKey: actual.useActiveUnfinishedEpicsQuery.getRootKey,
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
const SHARE_ON_TEAMS = 'ProductRelease.Section.Share';
const CONFIRM_SHARE = 'ProductRelease.Section.ShareConfirm';
const SECTIONS_SAVED = 'ProductRelease.Form.SectionsSaved';
const MARKETING_TITLE = 'ProductRelease.Form.Title';
const MARKETING_DESCRIPTION = 'ProductRelease.Description';
const PUBLISH = 'ProductRelease.Publish.Action';
const CONFIRM = 'Utils.Confirm';
const CLOSE = 'Utils.Close';
const RELEASE_TITLE = 'OpenCTI 6.8: automate your playbooks end to end';
const RELEASE_DESCRIPTION = 'Playbooks now run from detection to response.';
const NEW_RELEASE_TITLE = 'OpenCTI 6.9: faster investigations';
const MARKETING_SAVE_ERROR = 'PRODUCT_RELEASE_PUBLISHED';
const PUBLISH_ERROR = 'PRODUCT_RELEASE_SECTIONS_NOT_SHARED';
const SAVE_IN_PROGRESS_ERROR = 'PRODUCT_RELEASE_SAVE_IN_PROGRESS';
const IMAGE_REFUSED_ERROR = 'INVALID_IMAGE_FILE';
const SHARED_SECTIONS = [
  makeSection(FiligranProduct.Opencti, { shared_at: SHARED_AT }),
  makeSection(FiligranProduct.Openaev, { shared_at: SHARED_AT }),
];

const renderForm = (
  sections: Parameters<typeof makeRelease>[0],
  editableProducts: FiligranProduct[],
  {
    managesMarketing = false,
    marketing,
  }: {
    managesMarketing?: boolean;
    marketing?: Pick<ProductReleaseFieldsFragment, 'title' | 'description'>;
  } = {}
) =>
  testRender(
    <Drawer open>
      <ProductReleaseForm
        release={makeRelease(sections, marketing)}
        editableProducts={new Set(editableProducts)}
        managesMarketing={managesMarketing}
        onDirtyChange={vi.fn()}
        onPublished={vi.fn()}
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
    mockMutationHook(
      vi.mocked(useUpdateProductReleaseMarketingMutation),
      'success'
    );
    mockMutationHook(vi.mocked(usePublishProductReleaseMutation), 'success');
    mockMutationHook(
      vi.mocked(useShareProductReleaseSectionMutation),
      'success'
    );
    vi.mocked(useProductReleaseTeamsChannelsQuery).mockReturnValue({
      data: { productReleaseTeamsChannels: [] },
      isLoading: false,
    } as unknown as ReturnType<typeof useProductReleaseTeamsChannelsQuery>);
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

  it('should show the linked epics as chips of a disabled field when the tab is read-only', () => {
    // When
    renderForm(
      [makeSection(FiligranProduct.Opencti, { epics: [EPIC] })],
      [FiligranProduct.Openaev]
    );

    // Then
    expect(screen.getByText(EPIC.title)).toBeInTheDocument();
    expect(screen.getByRole('combobox')).toBeDisabled();
    expect(
      screen.queryByRole('textbox', {
        name: /ProductRelease.Section.LatestGithubRelease/,
      })
    ).not.toBeInTheDocument();
    expect(
      screen.getByText('ProductRelease.Section.LatestGithubReleaseOnShare')
    ).toBeInTheDocument();
  });

  it('should show the latest GitHub version of the product once the section is shared', () => {
    // When
    renderForm(
      [
        makeSection(FiligranProduct.Opencti, {
          epics: [EPIC],
          latestVersion: '7.1.0',
          shared_at: SHARED_AT,
        }),
      ],
      [FiligranProduct.Opencti]
    );

    // Then
    expect(
      screen.getByRole('textbox', {
        name: /ProductRelease.Section.LatestGithubRelease/,
      })
    ).toHaveValue('7.1.0');
    expect(
      screen.getByRole('textbox', {
        name: /ProductRelease.Section.LatestGithubRelease/,
      })
    ).toBeDisabled();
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

  it('should save the unsaved changes then share when the user confirms sharing on Teams', async () => {
    // Given
    const updateSection = mockMutationHook(
      vi.mocked(useUpdateProductReleaseSectionMutation),
      'success',
      {
        data: {
          updateProductReleaseSection: makeSection(FiligranProduct.Opencti, {
            description: OPENAEV_DESCRIPTION,
            epics: [EPIC],
          }),
        },
      }
    );
    const shareSection = mockMutationHook(
      vi.mocked(useShareProductReleaseSectionMutation),
      'success'
    );
    const section = makeSection(FiligranProduct.Opencti, {
      description: OPENAEV_DESCRIPTION,
    });
    const { user } = renderForm([section], [FiligranProduct.Opencti]);
    expect(screen.getByRole('button', { name: SHARE_ON_TEAMS })).toBeDisabled();
    await user.click(screen.getByRole('combobox', { name: COMPLETED_EPICS }));
    await user.click(screen.getByRole('option', { name: EPIC.title }));

    // When
    await user.click(screen.getByRole('button', { name: SHARE_ON_TEAMS }));
    await user.click(screen.getByRole('button', { name: CONFIRM_SHARE }));

    // Then
    await waitFor(() => expect(shareSection).toHaveBeenCalledTimes(1));
    expect(updateSection).toHaveBeenCalledWith({
      id: section.id,
      description: OPENAEV_DESCRIPTION,
      epicIds: [EPIC.id],
    });
    expect(updateSection.mock.invocationCallOrder[0]).toBeLessThan(
      shareSection.mock.invocationCallOrder[0]
    );
  });

  it('should not share when saving the unsaved changes fails', async () => {
    // Given
    mockMutationHook(
      vi.mocked(useUpdateProductReleaseSectionMutation),
      'error',
      { error: new Error(SECTION_SHARED_ERROR) }
    );
    const shareSection = mockMutationHook(
      vi.mocked(useShareProductReleaseSectionMutation),
      'success'
    );
    const { user } = renderForm(
      [
        makeSection(FiligranProduct.Opencti, {
          description: OPENAEV_DESCRIPTION,
        }),
      ],
      [FiligranProduct.Opencti]
    );
    await user.click(screen.getByRole('combobox', { name: COMPLETED_EPICS }));
    await user.click(screen.getByRole('option', { name: EPIC.title }));

    // When
    await user.click(screen.getByRole('button', { name: SHARE_ON_TEAMS }));
    await user.click(screen.getByRole('button', { name: CONFIRM_SHARE }));

    // Then
    await waitFor(() => expect(showSnackbarMock).toHaveBeenCalled());
    expect(shareSection).not.toHaveBeenCalled();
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

  it('should let the user edit the marketing part when they manage the marketing and every section is shared', () => {
    // When
    renderForm(SHARED_SECTIONS, [], { managesMarketing: true });

    // Then
    expect(
      screen.getByRole('textbox', { name: new RegExp(MARKETING_TITLE) })
    ).toBeEnabled();
  });

  it.each([
    {
      context: 'the user does not manage the marketing',
      sections: SHARED_SECTIONS,
      managesMarketing: false,
    },
    {
      context: 'a section is not shared yet',
      sections: [
        makeSection(FiligranProduct.Opencti, { shared_at: SHARED_AT }),
        makeSection(FiligranProduct.Openaev),
      ],
      managesMarketing: true,
    },
  ])(
    'should show the marketing part read-only when $context',
    ({ sections, managesMarketing }) => {
      // When
      renderForm(sections, [], { managesMarketing });

      // Then
      expect(
        screen.getByRole('textbox', { name: new RegExp(MARKETING_TITLE) })
      ).toBeDisabled();
      expect(
        screen.getByRole('textbox', {
          name: new RegExp(MARKETING_DESCRIPTION),
        })
      ).toBeDisabled();
    }
  );

  it('should save the marketing part when the user saves the draft of a release whose sections are all shared', async () => {
    // Given
    const updateMarketing = mockMutationHook(
      vi.mocked(useUpdateProductReleaseMarketingMutation),
      'success',
      {
        data: {
          updateProductReleaseMarketing: {
            id: makeRelease(SHARED_SECTIONS).id,
            title: RELEASE_TITLE,
            description: RELEASE_DESCRIPTION,
          },
        },
      }
    );
    const { user } = renderForm(SHARED_SECTIONS, [], {
      managesMarketing: true,
      marketing: { title: '', description: '' },
    });
    await user.click(
      screen.getByRole('textbox', { name: new RegExp(MARKETING_TITLE) })
    );
    await user.paste(RELEASE_TITLE);
    await user.click(
      screen.getByRole('textbox', { name: new RegExp(MARKETING_DESCRIPTION) })
    );
    await user.paste(RELEASE_DESCRIPTION);

    // When
    await user.click(screen.getByRole('button', { name: SAVE_DRAFT }));

    // Then
    expect(updateMarketing).toHaveBeenCalledWith({
      id: makeRelease(SHARED_SECTIONS).id,
      title: RELEASE_TITLE,
      description: RELEASE_DESCRIPTION,
    });
  });

  it('should save the draft when the marketing description is still empty', async () => {
    // Given
    const updateMarketing = mockMutationHook(
      vi.mocked(useUpdateProductReleaseMarketingMutation),
      'success',
      {
        data: {
          updateProductReleaseMarketing: {
            id: makeRelease(SHARED_SECTIONS).id,
            title: RELEASE_TITLE,
            description: '',
          },
        },
      }
    );
    const { user } = renderForm(SHARED_SECTIONS, [], {
      managesMarketing: true,
      marketing: { title: '', description: '' },
    });
    await user.click(
      screen.getByRole('textbox', { name: new RegExp(MARKETING_TITLE) })
    );
    await user.paste(RELEASE_TITLE);

    // When
    await user.click(screen.getByRole('button', { name: SAVE_DRAFT }));

    // Then
    expect(updateMarketing).toHaveBeenCalledWith({
      id: makeRelease(SHARED_SECTIONS).id,
      title: RELEASE_TITLE,
      description: '',
    });
  });

  it('should confirm the save when the marketing part is saved', async () => {
    // Given
    mockMutationHook(
      vi.mocked(useUpdateProductReleaseMarketingMutation),
      'success',
      {
        data: {
          updateProductReleaseMarketing: {
            id: makeRelease(SHARED_SECTIONS).id,
            title: RELEASE_TITLE,
            description: RELEASE_DESCRIPTION,
          },
        },
      }
    );
    const { user } = renderForm(SHARED_SECTIONS, [], {
      managesMarketing: true,
      marketing: { title: RELEASE_TITLE, description: RELEASE_DESCRIPTION },
    });

    // When
    await user.click(screen.getByRole('button', { name: SAVE_DRAFT }));

    // Then
    await vi.waitFor(() =>
      expect(showSnackbarMock).toHaveBeenCalledWith({
        severity: 'success',
        title: 'Utils.Success',
      })
    );
  });

  it('should show the server error when saving the marketing part fails', async () => {
    // Given
    mockMutationHook(
      vi.mocked(useUpdateProductReleaseMarketingMutation),
      'error',
      { error: new Error(MARKETING_SAVE_ERROR) }
    );
    const { user } = renderForm(SHARED_SECTIONS, [], {
      managesMarketing: true,
      marketing: { title: RELEASE_TITLE, description: RELEASE_DESCRIPTION },
    });

    // When
    await user.click(screen.getByRole('button', { name: SAVE_DRAFT }));

    // Then
    await vi.waitFor(() =>
      expect(showSnackbarMock).toHaveBeenCalledWith({
        severity: 'error',
        title: 'Utils.Error',
        description: `Error.Server.${MARKETING_SAVE_ERROR}`,
      })
    );
  });

  it.each([
    {
      field: 'title',
      label: MARKETING_TITLE,
      text: 'a'.repeat(ProductReleaseTitleMaxLength + 1),
      error: 'Error.Server.PRODUCT_RELEASE_TITLE_TOO_LONG',
    },
    {
      field: 'description',
      label: MARKETING_DESCRIPTION,
      text: 'a'.repeat(ProductReleaseDescriptionMaxLength + 1),
      error: 'Error.Server.PRODUCT_RELEASE_DESCRIPTION_TOO_LONG',
    },
  ])(
    'should refuse to save the draft and show $error when the marketing $field is too long',
    async ({ label, text, error }) => {
      // Given
      const updateMarketing = mockMutationHook(
        vi.mocked(useUpdateProductReleaseMarketingMutation),
        'success'
      );
      const { user } = renderForm(SHARED_SECTIONS, [], {
        managesMarketing: true,
        marketing: { title: '', description: '' },
      });
      await user.click(
        screen.getByRole('textbox', { name: new RegExp(label) })
      );
      await user.paste(text);

      // When
      await user.click(screen.getByRole('button', { name: SAVE_DRAFT }));

      // Then
      expect(await screen.findByText(error)).toBeInTheDocument();
      expect(updateMarketing).not.toHaveBeenCalled();
    }
  );

  it('should tell where the release will be published when the publication is possible', async () => {
    // Given
    const { user } = renderForm(SHARED_SECTIONS, [], {
      managesMarketing: true,
      marketing: { title: RELEASE_TITLE, description: RELEASE_DESCRIPTION },
    });

    // When
    await user.hover(screen.getByRole('button', { name: PUBLISH }));

    // Then
    expect(
      await screen.findByRole('tooltip', {
        name: 'ProductRelease.Publish.Destinations',
      })
    ).toBeInTheDocument();
  });

  it.each([
    {
      context: 'the user does not manage the marketing',
      sections: SHARED_SECTIONS,
      managesMarketing: false,
      marketing: { title: RELEASE_TITLE, description: RELEASE_DESCRIPTION },
      reason: 'ProductRelease.Publish.MissingCapability',
    },
    {
      context: 'a section is not shared yet',
      sections: [makeSection(FiligranProduct.Opencti)],
      managesMarketing: true,
      marketing: { title: RELEASE_TITLE, description: RELEASE_DESCRIPTION },
      reason: 'ProductRelease.Publish.SectionsNotShared',
    },
    {
      context: 'the title is blank',
      sections: SHARED_SECTIONS,
      managesMarketing: true,
      marketing: { title: '  ', description: RELEASE_DESCRIPTION },
      reason: 'ProductRelease.Publish.MarketingIncomplete',
    },
    {
      context: 'the description is empty',
      sections: SHARED_SECTIONS,
      managesMarketing: true,
      marketing: { title: RELEASE_TITLE, description: null },
      reason: 'ProductRelease.Publish.MarketingIncomplete',
    },
  ])(
    'should disable the publication and say why when $context',
    async ({ sections, managesMarketing, marketing, reason }) => {
      // Given
      const { user } = renderForm(sections, [], {
        managesMarketing,
        marketing,
      });

      // When
      await user.tab();
      await user.tab({ shift: true });

      // Then
      expect(screen.getByRole('button', { name: PUBLISH })).toBeDisabled();
      expect(
        await screen.findByRole('tooltip', { name: reason })
      ).toBeInTheDocument();
    }
  );

  it('should publish the release with the current marketing values when the user confirms the publication', async () => {
    // Given
    const publishRelease = mockMutationHook(
      vi.mocked(usePublishProductReleaseMutation),
      'success',
      {
        data: {
          publishProductRelease: {
            id: makeRelease(SHARED_SECTIONS).id,
            title: NEW_RELEASE_TITLE,
            description: RELEASE_DESCRIPTION,
          },
        },
      }
    );
    const { user } = renderForm(SHARED_SECTIONS, [], {
      managesMarketing: true,
      marketing: { title: RELEASE_TITLE, description: RELEASE_DESCRIPTION },
    });
    const titleField = screen.getByRole('textbox', {
      name: new RegExp(MARKETING_TITLE),
    });
    await user.clear(titleField);
    await user.click(titleField);
    await user.paste(NEW_RELEASE_TITLE);
    await user.click(screen.getByRole('button', { name: PUBLISH }));

    // When
    await user.click(await screen.findByRole('button', { name: CONFIRM }));

    // Then
    await vi.waitFor(() =>
      expect(publishRelease).toHaveBeenCalledWith({
        id: makeRelease(SHARED_SECTIONS).id,
        title: NEW_RELEASE_TITLE,
        description: RELEASE_DESCRIPTION,
      })
    );
  });

  it('should confirm the publication when the release is published', async () => {
    // Given
    mockMutationHook(vi.mocked(usePublishProductReleaseMutation), 'success', {
      data: {
        publishProductRelease: {
          id: makeRelease(SHARED_SECTIONS).id,
          title: RELEASE_TITLE,
          description: RELEASE_DESCRIPTION,
        },
      },
    });
    const { user } = renderForm(SHARED_SECTIONS, [], {
      managesMarketing: true,
      marketing: { title: RELEASE_TITLE, description: RELEASE_DESCRIPTION },
    });
    await user.click(screen.getByRole('button', { name: PUBLISH }));

    // When
    await user.click(await screen.findByRole('button', { name: CONFIRM }));

    // Then
    await vi.waitFor(() =>
      expect(showSnackbarMock).toHaveBeenCalledWith({
        severity: 'success',
        title: 'ProductRelease.Publish.Published',
      })
    );
  });

  it('should show the server error when the publication fails', async () => {
    // Given
    mockMutationHook(vi.mocked(usePublishProductReleaseMutation), 'error', {
      error: new Error(PUBLISH_ERROR),
    });
    const { user } = renderForm(SHARED_SECTIONS, [], {
      managesMarketing: true,
      marketing: { title: RELEASE_TITLE, description: RELEASE_DESCRIPTION },
    });
    await user.click(screen.getByRole('button', { name: PUBLISH }));

    // When
    await user.click(await screen.findByRole('button', { name: CONFIRM }));

    // Then
    await vi.waitFor(() =>
      expect(showSnackbarMock).toHaveBeenCalledWith({
        severity: 'error',
        title: 'Utils.Error',
        description: `Error.Server.${PUBLISH_ERROR}`,
      })
    );
  });

  describe('while an image is uploading', () => {
    const IMAGE_URL =
      '/productRelease/images/RG9jdW1lbnQ6N2IyZTNjNGQtNWU2Zi00YTcwLThjOGQtOWUwZjFhMmIzYzRk';

    const findImageInput = () => {
      const input =
        document.querySelector<HTMLInputElement>('input[type="file"]');
      if (!input) {
        throw new Error('The marketing field has no image input');
      }
      return input;
    };

    const givenPendingUpload = async () => {
      let resolveUpload: (url: string) => void = () => undefined;
      uploadMarketingImageMock.mockReturnValue(
        new Promise<string>((resolve) => {
          resolveUpload = resolve;
        })
      );
      const { user } = renderForm(SHARED_SECTIONS, [], {
        managesMarketing: true,
        marketing: { title: RELEASE_TITLE, description: RELEASE_DESCRIPTION },
      });
      await user.upload(
        findImageInput(),
        new File(['x'], 'diagram.png', { type: 'image/png' })
      );
      return { resolveUpload };
    };

    it('should disable Save draft and Publish when an image is uploading, until it is stored', async () => {
      // Given
      const { resolveUpload } = await givenPendingUpload();

      // Then
      await waitFor(() =>
        expect(screen.getByRole('button', { name: SAVE_DRAFT })).toBeDisabled()
      );
      expect(screen.getByRole('button', { name: PUBLISH })).toBeDisabled();

      // When
      await act(async () => resolveUpload(IMAGE_URL));

      // Then
      await waitFor(() =>
        expect(screen.getByRole('button', { name: SAVE_DRAFT })).toBeEnabled()
      );
      expect(screen.getByRole('button', { name: PUBLISH })).toBeEnabled();
      expect(uploadMarketingImageMock).toHaveBeenCalledExactlyOnceWith(
        'release-draft',
        expect.any(File)
      );
    });

    it('should lock the other product tabs when an image is uploading, until it is stored', async () => {
      // Given
      const { resolveUpload } = await givenPendingUpload();

      // Then
      await waitFor(() =>
        expect(screen.getByRole('tab', { name: OPENAEV_TAB })).toBeDisabled()
      );

      // When
      await act(async () => resolveUpload(IMAGE_URL));

      // Then
      await waitFor(() =>
        expect(screen.getByRole('tab', { name: OPENAEV_TAB })).toBeEnabled()
      );
    });

    it('should not start an upload when a save is running', async () => {
      // Given
      mockMutationHook(
        vi.mocked(useUpdateProductReleaseMarketingMutation),
        'success',
        { isPending: true }
      );
      const { user } = renderForm(SHARED_SECTIONS, [], {
        managesMarketing: true,
        marketing: { title: RELEASE_TITLE, description: RELEASE_DESCRIPTION },
      });

      // When
      await user.upload(
        findImageInput(),
        new File(['x'], 'diagram.png', { type: 'image/png' })
      );

      // Then
      expect(uploadMarketingImageMock).not.toHaveBeenCalled();
      await waitFor(() =>
        expect(showSnackbarMock).toHaveBeenCalledWith({
          severity: 'error',
          title: 'Utils.Error',
          description: `Error.Server.${SAVE_IN_PROGRESS_ERROR}`,
        })
      );
    });

    it('should keep the drawer open when an image is uploading, until it is stored', async () => {
      // Given
      const { resolveUpload } = await givenPendingUpload();

      // Then
      await waitFor(() =>
        expect(screen.getByRole('button', { name: CLOSE })).toBeDisabled()
      );

      // When
      await act(async () => resolveUpload(IMAGE_URL));

      // Then
      await waitFor(() =>
        expect(screen.getByRole('button', { name: CLOSE })).toBeEnabled()
      );
    });

    it('should show the reason the server refused the image when the upload fails', async () => {
      // Given
      uploadMarketingImageMock.mockRejectedValue(
        new Error(IMAGE_REFUSED_ERROR)
      );
      const { user } = renderForm(SHARED_SECTIONS, [], {
        managesMarketing: true,
        marketing: { title: RELEASE_TITLE, description: RELEASE_DESCRIPTION },
      });

      // When
      await user.upload(
        findImageInput(),
        new File(['x'], 'diagram.png', { type: 'image/png' })
      );

      // Then
      await waitFor(() =>
        expect(showSnackbarMock).toHaveBeenCalledWith({
          severity: 'error',
          title: 'Utils.Error',
          description: `Error.Server.${IMAGE_REFUSED_ERROR}`,
        })
      );
    });

    it('should enable Save draft again when the upload fails', async () => {
      // Given
      uploadMarketingImageMock.mockRejectedValue(new Error('UPLOAD_FAILED'));
      const { user } = renderForm(SHARED_SECTIONS, [], {
        managesMarketing: true,
        marketing: { title: RELEASE_TITLE, description: RELEASE_DESCRIPTION },
      });

      // When
      await user.upload(
        findImageInput(),
        new File(['x'], 'diagram.png', { type: 'image/png' })
      );

      // Then
      await waitFor(() =>
        expect(screen.getByRole('button', { name: SAVE_DRAFT })).toBeEnabled()
      );
    });
  });
});
