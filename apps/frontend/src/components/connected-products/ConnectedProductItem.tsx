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
  MenuSeparator,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
} from '@filigran/design-system';
import { PlatformContract } from '@graphql/generated';
import Image from 'next/image';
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
  const title = platform.title ?? platformMeta?.name ?? platform.identifier;

  const item = (
    <MenuSub>
      <MenuSubTrigger
        {...analyticsId('platform_connected_product_open')}
        {...(platformIdentifier && analyticsProduct(platformIdentifier))}
        className="py-2"
        // The edition chip and the logo come first in the row, so the text
        // content no longer starts with the title Radix typeahead searches.
        textValue={title}
        disabled={isDisabled}>
        <span className="flex min-w-0 flex-col gap-1">
          <span className="flex items-center gap-2">
            {platformMeta && (
              <>
                <Image
                  src={platformMeta.darkTextLogo}
                  alt={platformMeta.name}
                  className="hidden h-4 w-auto shrink-0 dark:block"
                />
                <Image
                  src={platformMeta.lightTextLogo}
                  alt={platformMeta.name}
                  className="block h-4 w-auto shrink-0 dark:hidden"
                />
              </>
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
            {title}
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
        {detailPath && platform.url && <MenuSeparator />}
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
