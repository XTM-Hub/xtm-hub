'use client';
import { showProductReleaseError } from '@/components/product-release/product-release-snackbar';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DisabledActionTooltip } from '@/components/ui/DisabledActionTooltip';
import { NewTabHint } from '@/components/ui/NewTabHint';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { portalGraphqlClient } from '@/lib/graphql-client';
import { Button, Icon } from '@filigran/design-system';
import {
  ProductReleaseSectionFieldsFragment,
  useProductReleaseTeamsChannelsQuery,
  useShareProductReleaseSectionMutation,
} from '@graphql/generated';
import { productReleaseKeys } from '@graphql/product-release/product-release.keys';
import { epicKeys } from '@graphql/xtm-platform-roadmap/epic.keys';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

interface ProductReleaseSectionShareProps {
  section: ProductReleaseSectionFieldsFragment;
  editable: boolean;
  description: string;
  epicCount: number;
  isUploadingImage: boolean;
  beforeShare: () => Promise<boolean>;
}

const hasContent = (description: string, epicCount: number) =>
  description
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .trim().length > 0 && epicCount > 0;

export const ProductReleaseSectionShare = ({
  section,
  editable,
  description,
  epicCount,
  isUploadingImage,
  beforeShare,
}: ProductReleaseSectionShareProps) => {
  const t = useTranslate();
  const queryClient = useQueryClient();
  const [isSaving, setIsSaving] = useState(false);
  const isShared = Boolean(section.shared_at);
  const { data: channelsData } = useProductReleaseTeamsChannelsQuery(
    portalGraphqlClient,
    undefined,
    { enabled: isShared }
  );
  const teamsChannelUrl = channelsData?.productReleaseTeamsChannels.find(
    (channel) => channel.product === section.product
  )?.url;
  const { mutate: share, isPending } = useShareProductReleaseSectionMutation(
    portalGraphqlClient,
    {
      onSuccess: () =>
        Promise.all([
          queryClient.invalidateQueries({
            queryKey: productReleaseKeys.draft(),
          }),
          queryClient.invalidateQueries({ queryKey: productReleaseKeys.all() }),
          queryClient.invalidateQueries({
            queryKey: productReleaseKeys.unfinishedEpics(),
          }),
          queryClient.invalidateQueries({ queryKey: epicKeys.all() }),
          queryClient.invalidateQueries({
            queryKey: epicKeys.countPerTimeline(),
          }),
        ]),
      onError: (error) => showProductReleaseError(t, error),
    }
  );

  if (isShared) {
    if (!teamsChannelUrl) {
      return (
        <DisabledActionTooltip
          reason={t('ProductRelease.Section.TeamsChannelNotConfigured')}>
          <Button
            type="button"
            priority="secondary"
            startIcon={
              <Icon
                name="external-link"
                size={16}
              />
            }
            disabled>
            {t('ProductRelease.Section.SeeOnTeams')}
          </Button>
        </DisabledActionTooltip>
      );
    }
    return (
      <Button
        asChild
        priority="secondary">
        <a
          {...analyticsId('release_teams_link_open')}
          href={teamsChannelUrl}
          target="_blank"
          rel="noopener noreferrer">
          <Icon
            name="external-link"
            size={16}
          />
          {t('ProductRelease.Section.SeeOnTeams')}
          <NewTabHint />
        </a>
      </Button>
    );
  }

  if (!editable) {
    return null;
  }

  const getShareDisabledReason = () => {
    if (!hasContent(description, epicCount)) {
      return t('ProductRelease.Section.ShareDisabledReason');
    }
    if (isUploadingImage) {
      return t('ProductRelease.Form.ImageUploading');
    }
    return undefined;
  };

  const shareButton = (
    <Button
      {...analyticsId('release_teams_share_open')}
      type="button"
      priority="secondary"
      startIcon={
        <Icon
          name="share-2"
          size={16}
        />
      }
      disabled={isPending || isSaving}>
      {t('ProductRelease.Section.Share')}
    </Button>
  );

  const disabledReason = getShareDisabledReason();
  if (disabledReason) {
    return (
      <DisabledActionTooltip reason={disabledReason}>
        <Button
          type="button"
          priority="secondary"
          startIcon={
            <Icon
              name="share-2"
              size={16}
            />
          }
          disabled>
          {t('ProductRelease.Section.Share')}
        </Button>
      </DisabledActionTooltip>
    );
  }

  return (
    <ConfirmDialog
      trigger={shareButton}
      title={t('ProductRelease.Section.ShareDialogTitle')}
      description={t('ProductRelease.Section.ShareDialogDescription')}
      confirmLabel={t('ProductRelease.Section.ShareConfirm')}
      confirmAnalyticsId="release_teams_share_confirm"
      onConfirm={async () => {
        setIsSaving(true);
        try {
          if (await beforeShare()) {
            share({ id: section.id });
          }
        } finally {
          setIsSaving(false);
        }
      }}
    />
  );
};
