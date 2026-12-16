'use client';

import { ConnectedPlatform } from '@/components/connected-products/useConnectedPlatforms';
import {
  PlatformMetadataMapping,
  ServiceDefinitionIdentifierToPlatformIdentifier,
} from '@/components/registration/PlatformIdentifierMapping';
import { DisabledActionTooltip } from '@/components/ui/DisabledActionTooltip';
import { NewTabHint } from '@/components/ui/NewTabHint';
import { UseTranslationsProps } from '@/i18n/config';
import { analyticsProduct } from '@/lib/analytics/analytics.context';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { registeredPlatformDetailPath } from '@/utils/path/registered-platform-detail-path';
import {
  Chip,
  Icon,
  MenuItem,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
} from '@filigran/design-system';
import { PlatformContract } from '@graphql/generated';
import Link from 'next/link';

interface ConnectedProductItemProps {
  platform: ConnectedPlatform;
  t: UseTranslationsProps;
}

export const ConnectedProductItem = ({
  platform,
  t,
}: ConnectedProductItemProps) => {
  const platformIdentifier =
    ServiceDefinitionIdentifierToPlatformIdentifier[platform.identifier];
  const platformMeta = platformIdentifier
    ? PlatformMetadataMapping[platformIdentifier]
    : undefined;
  const detailPath = registeredPlatformDetailPath({
    identifier: platform.identifier,
    deploymentRequest: platform.deployment_request,
    serviceInstanceId: platform.subscription?.service_instance?.id,
  });
  const isDisabled = !detailPath && !platform.url;

  const item = (
    <MenuSub>
      <MenuSubTrigger
        {...analyticsId('platform_connected_product_open')}
        {...(platformIdentifier && analyticsProduct(platformIdentifier))}
        disabled={isDisabled}>
        <span className="flex min-w-0 flex-col gap-1">
          <span className="flex items-center gap-2">
            {platformMeta?.Icon && (
              <platformMeta.Icon className="h-4 w-4 shrink-0" />
            )}
            {platform.contract === PlatformContract.Trial && (
              <Chip
                label={t('Header.ConnectedProducts.Trial')}
                disabled={isDisabled}
              />
            )}
            {platform.contract === PlatformContract.Ee && (
              <Chip
                label={t('Header.ConnectedProducts.EE')}
                severity="ee"
                size="sm"
                disabled={isDisabled}
              />
            )}
          </span>
          <span className={isDisabled ? undefined : 'text-input-placeholder'}>
            {platform.title ?? platformMeta?.name ?? platform.identifier}
          </span>
        </span>
      </MenuSubTrigger>
      <MenuSubContent className="layer-1">
        {detailPath && (
          <MenuItem
            asChild
            startIcon={
              <Icon
                name="file-text"
                size={16}
              />
            }>
            <Link
              {...analyticsId('platform_details_open')}
              href={detailPath}>
              {t('Header.ConnectedProducts.MonitoringPage')}
            </Link>
          </MenuItem>
        )}
        {platform.url && (
          <MenuItem
            asChild
            startIcon={
              <Icon
                name="external-link"
                size={16}
              />
            }>
            <a
              {...analyticsId('platform_instance_open')}
              href={platform.url}
              target="_blank"
              rel="noopener noreferrer">
              {t('Header.ConnectedProducts.GoToApp')}
              <NewTabHint />
            </a>
          </MenuItem>
        )}
      </MenuSubContent>
    </MenuSub>
  );

  return isDisabled ? (
    <DisabledActionTooltip
      reason={t('Header.ConnectedProducts.DisabledReason')}>
      {item}
    </DisabledActionTooltip>
  ) : (
    item
  );
};
