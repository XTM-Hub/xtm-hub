'use client';
import { PortalContext } from '@/components/me/AppPortalContext';
import { ProductReleaseCreation } from '@/components/product-release/ProductReleaseCreation';
import { ProductReleaseLibrary } from '@/components/product-release/ProductReleaseLibrary';
import { useProductReleaseCapabilities } from '@/components/product-release/use-product-release-capabilities';
import { BreadcrumbNav } from '@/components/ui/BreadcrumbNav';
import { useServiceCapabilityWithSubscriptionId } from '@/hooks/use-service-capability';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { APP_PATH } from '@/utils/path/constant';
import { Button } from '@filigran/design-system';
import {
  OrganizationCapability,
  ServiceInstanceItemFragment,
  ServiceRestriction,
} from '@graphql/generated';
import Link from 'next/link';
import { useContext, useState } from 'react';

const RELEASES_TITLE_KEY = 'Service.Cards.xtm-platform-releases.Name';

interface PageLoaderProps {
  serviceInstance: ServiceInstanceItemFragment;
}

const PageLoader = ({ serviceInstance }: PageLoaderProps) => {
  const t = useTranslate();
  const { canReadReleases, isProductManager } =
    useProductReleaseCapabilities(serviceInstance);
  const [isDraftOpen, setIsDraftOpen] = useState(false);
  const { hasOrganizationCapability } = useContext(PortalContext);
  const { hasCapability, subscriptionId } =
    useServiceCapabilityWithSubscriptionId(
      ServiceRestriction.ManageAccess,
      serviceInstance
    );

  const canManageAccess =
    hasCapability ||
    hasOrganizationCapability?.(
      OrganizationCapability.AdministrateOrganization
    ) ||
    hasOrganizationCapability?.(OrganizationCapability.ManageSubscription);

  return (
    <>
      <BreadcrumbNav
        value={[
          { label: 'MenuLinks.Home', href: `/${APP_PATH}` },
          { label: RELEASES_TITLE_KEY },
        ]}
      />
      <div className="flex items-center justify-between gap-2">
        <h1>{t(RELEASES_TITLE_KEY)}</h1>
        <div className="flex items-center gap-2">
          {canManageAccess && subscriptionId && (
            <Button
              asChild
              priority="secondary">
              <Link
                {...analyticsId('subscription_access_open')}
                href={`/${APP_PATH}/manage/service/${serviceInstance.id}/subscription/${subscriptionId}`}>
                {t('Service.Capabilities.ManageAccessName')}
              </Link>
            </Button>
          )}
          <ProductReleaseCreation
            serviceInstance={serviceInstance}
            open={isDraftOpen}
            onOpenChange={setIsDraftOpen}
          />
        </div>
      </div>
      <ProductReleaseLibrary
        showDraft={canReadReleases}
        onUpdateDraft={
          isProductManager ? () => setIsDraftOpen(true) : undefined
        }
      />
    </>
  );
};

export default PageLoader;
