import { mockMutationHook } from '@/utils/test/mock-mutation-hook';
import testRender from '@/utils/test/test-render';
import {
  FiligranProduct,
  useProductReleaseTeamsChannelsQuery,
  useShareProductReleaseSectionMutation,
} from '@graphql/generated';
import { productReleaseKeys } from '@graphql/product-release/product-release.keys';
import { epicKeys } from '@graphql/xtm-platform-roadmap/epic.keys';
import { QueryClient } from '@tanstack/react-query';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeSection } from './product-release.fixtures';
import { ProductReleaseSectionShare } from './ProductReleaseSectionShare';

const { showSnackbarMock } = vi.hoisted(() => ({ showSnackbarMock: vi.fn() }));

vi.mock('@/components/ui/snackbar/snackbar-store', () => ({
  showSnackbar: showSnackbarMock,
}));

vi.mock('@graphql/generated', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@graphql/generated')>();
  return {
    ...actual,
    useShareProductReleaseSectionMutation: vi.fn(),
    useProductReleaseTeamsChannelsQuery: vi.fn(),
  };
});

const SHARE = 'ProductRelease.Section.Share';
const SEE_ON_TEAMS = 'ProductRelease.Section.SeeOnTeams';
const DIALOG_TITLE = 'ProductRelease.Section.ShareDialogTitle';
const CONFIRM = 'ProductRelease.Section.ShareConfirm';
const CANCEL = 'Utils.Cancel';
const TEAMS_URL = 'https://teams.microsoft.com/l/channel/channel/channel';
const mockTeamsChannels = (url: string | null, isLoading = false) =>
  vi.mocked(useProductReleaseTeamsChannelsQuery).mockReturnValue({
    data: isLoading
      ? undefined
      : {
          productReleaseTeamsChannels: [
            {
              __typename: 'ProductReleaseTeamsChannel',
              product: FiligranProduct.Opencti,
              url,
            },
          ],
        },
    isLoading,
  } as ReturnType<typeof useProductReleaseTeamsChannelsQuery>);
const READY = {
  description: '<p>New attack scenarios</p>',
  epics: [{ id: 'epic-1', title: 'Attack paths' }],
};

const renderShare = ({
  overrides = {},
  editable = true,
  isUploadingImage = false,
  beforeShare = vi.fn().mockResolvedValue(true),
  queryClient,
}: {
  queryClient?: QueryClient;
  overrides?: Parameters<typeof makeSection>[1];
  editable?: boolean;
  isUploadingImage?: boolean;
  beforeShare?: () => Promise<boolean>;
} = {}) => {
  const section = makeSection(FiligranProduct.Opencti, overrides);
  return testRender(
    <ProductReleaseSectionShare
      section={section}
      editable={editable}
      description={section.description}
      epicCount={section.epics.length}
      isUploadingImage={isUploadingImage}
      beforeShare={beforeShare}
    />,
    { queryClient }
  );
};

describe('ProductReleaseSectionShare', () => {
  let share: ReturnType<typeof mockMutationHook>;

  beforeEach(() => {
    vi.clearAllMocks();
    share = mockMutationHook(
      vi.mocked(useShareProductReleaseSectionMutation),
      'success'
    );
    mockTeamsChannels(null);
  });

  it('should share the section once when the user confirms', async () => {
    // Given
    const user = userEvent.setup();
    renderShare({ overrides: READY });

    // When
    await user.click(screen.getByRole('button', { name: SHARE }));
    await user.click(screen.getByRole('button', { name: CONFIRM }));

    // Then
    expect(share).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledWith({ id: 'section-opencti' });
  });

  it('should not share the section when the user cancels', async () => {
    // Given
    const user = userEvent.setup();
    renderShare({ overrides: READY });

    // When
    await user.click(screen.getByRole('button', { name: SHARE }));
    await user.click(screen.getByRole('button', { name: CANCEL }));

    // Then
    expect(share).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.queryByText(DIALOG_TITLE)).not.toBeInTheDocument()
    );
  });

  it('should refresh the releases and the epics once the section is shared', async () => {
    // Given
    const user = userEvent.setup();
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    renderShare({ overrides: READY, queryClient });

    // When
    await user.click(screen.getByRole('button', { name: SHARE }));
    await user.click(screen.getByRole('button', { name: CONFIRM }));

    // Then
    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({
        queryKey: productReleaseKeys.unfinishedEpics(),
      })
    );
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: productReleaseKeys.draft(),
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: productReleaseKeys.all(),
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: epicKeys.all() });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: epicKeys.countPerTimeline(),
    });
  });

  it('should save the pending changes before sharing', async () => {
    // Given
    const user = userEvent.setup();
    const beforeShare = vi.fn().mockResolvedValue(true);
    renderShare({ overrides: READY, beforeShare });

    // When
    await user.click(screen.getByRole('button', { name: SHARE }));
    await user.click(screen.getByRole('button', { name: CONFIRM }));

    // Then
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(beforeShare.mock.invocationCallOrder[0]).toBeLessThan(
      share.mock.invocationCallOrder[0]
    );
  });

  it('should disable the share button while the pending changes are being saved', async () => {
    // Given
    const user = userEvent.setup();
    let finishSave: (saved: boolean) => void = () => undefined;
    const beforeShare = vi.fn(
      () => new Promise<boolean>((resolve) => (finishSave = resolve))
    );
    renderShare({ overrides: READY, beforeShare });

    // When
    await user.click(screen.getByRole('button', { name: SHARE }));
    await user.click(screen.getByRole('button', { name: CONFIRM }));

    // Then
    await waitFor(() =>
      expect(screen.getByRole('button', { name: SHARE })).toBeDisabled()
    );
    finishSave(false);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: SHARE })).toBeEnabled()
    );
  });

  it('should not share when saving the pending changes fails', async () => {
    // Given
    const user = userEvent.setup();
    const beforeShare = vi.fn().mockResolvedValue(false);
    renderShare({ overrides: READY, beforeShare });

    // When
    await user.click(screen.getByRole('button', { name: SHARE }));
    await user.click(screen.getByRole('button', { name: CONFIRM }));

    // Then
    await waitFor(() => expect(beforeShare).toHaveBeenCalledTimes(1));
    expect(share).not.toHaveBeenCalled();
  });

  it('should show the server error when sharing fails', async () => {
    // Given
    const user = userEvent.setup();
    mockMutationHook(
      vi.mocked(useShareProductReleaseSectionMutation),
      'error',
      {
        error: new Error('PRODUCT_RELEASE_SECTION_EPIC_REQUIRED'),
      }
    );
    renderShare({ overrides: READY });

    // When
    await user.click(screen.getByRole('button', { name: SHARE }));
    await user.click(screen.getByRole('button', { name: CONFIRM }));

    // Then
    await waitFor(() =>
      expect(showSnackbarMock).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'error',
          description: 'Error.Server.PRODUCT_RELEASE_SECTION_EPIC_REQUIRED',
        })
      )
    );
  });

  it.each([
    ['has no description', { ...READY, description: '' }, false],
    [
      'has a description made only of non-breaking spaces',
      { ...READY, description: '<p>&nbsp;</p>' },
      false,
    ],
    [
      'has an empty rich text description',
      { ...READY, description: '<p></p>' },
      false,
    ],
    ['has no epic', { ...READY, epics: [] }, false],
  ])(
    'should disable the share button when the section %s',
    (_case, overrides) => {
      // When
      renderShare({ overrides });

      // Then
      expect(screen.getByRole('button', { name: SHARE })).toBeDisabled();
    }
  );

  it('should disable the share button while an image is uploading', () => {
    // When
    renderShare({ overrides: READY, isUploadingImage: true });

    // Then
    expect(screen.getByRole('button', { name: SHARE })).toBeDisabled();
  });

  it('should not offer to share when the user cannot edit the section', () => {
    // When
    renderShare({ overrides: READY, editable: false });

    // Then
    expect(
      screen.queryByRole('button', { name: SHARE })
    ).not.toBeInTheDocument();
  });

  it('should link to the Teams channel in a new tab once the section is shared', () => {
    // Given
    mockTeamsChannels(TEAMS_URL);

    // When
    renderShare({
      overrides: {
        ...READY,
        shared_at: '2026-12-01T10:00:00.000Z',
      },
      editable: false,
    });

    // Then
    const link = screen.getByRole('link', { name: new RegExp(SEE_ON_TEAMS) });
    expect(link).toHaveAttribute('href', TEAMS_URL);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(
      screen.queryByRole('button', { name: SHARE })
    ).not.toBeInTheDocument();
  });

  it('should show a disabled See on Teams while the channel url is loading', () => {
    // Given
    mockTeamsChannels(null, true);

    // When
    renderShare({
      overrides: { ...READY, shared_at: '2026-12-01T10:00:00.000Z' },
      editable: false,
    });

    // Then
    expect(screen.getByRole('button', { name: SEE_ON_TEAMS })).toBeDisabled();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('should only fetch the channels for a shared section', () => {
    // When
    renderShare({ overrides: READY });

    // Then
    expect(useProductReleaseTeamsChannelsQuery).toHaveBeenCalledWith(
      expect.anything(),
      undefined,
      { enabled: false }
    );
  });

  it('should show a disabled See on Teams, not a link, when the section is shared without a channel url', async () => {
    const user = userEvent.setup();
    // When
    renderShare({
      overrides: { ...READY, shared_at: '2026-12-01T10:00:00.000Z' },
      editable: false,
    });

    // Then
    expect(screen.getByRole('button', { name: SEE_ON_TEAMS })).toBeDisabled();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    await user.hover(
      screen.getByRole('button', { name: SEE_ON_TEAMS }).parentElement!
    );
    expect(
      await screen.findAllByText(
        'ProductRelease.Section.TeamsChannelNotConfigured'
      )
    ).not.toHaveLength(0);
  });
});
