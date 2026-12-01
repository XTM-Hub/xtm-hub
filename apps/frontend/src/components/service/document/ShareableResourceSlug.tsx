import { ReactNode, useContext, useMemo } from 'react';

import {
  BreadcrumbNav,
  BreadcrumbNavLink,
} from '@/components/ui/BreadcrumbNav';
import { useTranslate } from '@/hooks/use-translate';
import {
  analyticsResource,
  toAnalyticsResourceData,
} from '@/lib/analytics/analytics.context';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { DownloadIcon } from '@filigran/icon';

import { DeployableResourceViewTracker } from '@/components/service/document/DeployableResourceViewTracker';
import OneClickDeploy from '@/components/service/document/one-click-deploy/OneClickDeploy';
import { ResourceViewTracker } from '@/components/service/document/ResourceViewTracker';
import ShareableResourceDetails from '@/components/service/document/ShareableResouceDetails';
import ShareableResourceDescription from '@/components/service/document/ShareableResourceDescription';
import ShareableResourceCarousel from '@/components/service/document/ui/ShareableResourceCarouselView';
import { getEntityTypes } from '@/components/service/document/ui/ShareableResourceEntityTypes';
import { SettingsContext } from '@/components/settings/EnvPortalContext';
import BadgeOverflowCounter, {
  BadgeOverflow,
} from '@/components/ui/BadgeOverflowCounter';
import { ShareLinkButton } from '@/components/ui/share-link/ShareLinkButton';
import useDecodedParams from '@/hooks/use-decoded-params';
import { useDocumentCounter } from '@/hooks/use-document-counter';
import { filterDocumentImages, findDocumentLogo } from '@/utils/documents';
import { getResourcePageFiligranWebsiteUtm } from '@/utils/filigran-website-utm';
import { PUBLIC_CYBERSECURITY_SOLUTIONS_PATH } from '@/utils/path/constant';
import { EntityTypeOrFiligranLogo } from '@/utils/shareable-resources/entity-type';
import {
  getDocumentEntityTypes,
  isResourceDeployable,
  isResourceDownloadable,
} from '@/utils/shareable-resources/utils/shareable-resources.client.utils';
import {
  Button,
  IconButton,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@filigran/design-system';
import {
  DocumentItemFragment,
  ServiceInstanceItemFragment,
} from '@graphql/generated';
import Image from 'next/image';

// Component interface
interface ShareableResourceSlugProps {
  documentData: DocumentItemFragment;
  serviceInstance: ServiceInstanceItemFragment;
  breadcrumbValue: BreadcrumbNavLink[];
  children?: ReactNode;
  updateActions?: ReactNode;
}

// Component
const ShareableResourceSlug = ({
  documentData,
  serviceInstance,
  breadcrumbValue,
  children,
  updateActions,
}: ShareableResourceSlugProps) => {
  const t = useTranslate();
  const { serviceInstanceId } = useDecodedParams();
  const { settings } = useContext(SettingsContext);

  const { count: downloadNumber, increment: incrementDownloadNumber } =
    useDocumentCounter(documentData.id, documentData.download_number);
  const { count: shareNumber, increment: incrementShareNumber } =
    useDocumentCounter(documentData.id, documentData.share_number);
  const downloadUrl = `/document/get/${serviceInstanceId}/${documentData.id}?attach=1`;

  const shouldShowOneClickDeployComponent = useMemo(
    () => isResourceDeployable(documentData),
    [documentData]
  );

  const carouselImages = useMemo(() => {
    return filterDocumentImages(documentData);
  }, [documentData]);

  const logo = useMemo(() => {
    return findDocumentLogo(documentData);
  }, [documentData]);

  const resource = toAnalyticsResourceData(documentData);

  return (
    <div
      className="contents"
      {...analyticsResource(resource)}>
      <BreadcrumbNav value={breadcrumbValue} />
      {shouldShowOneClickDeployComponent ? (
        <DeployableResourceViewTracker resource={documentData} />
      ) : (
        <ResourceViewTracker
          resource={documentData}
          deployEligibility="Resource not deployable"
        />
      )}
      <div className="flex gap-2 pb-4 flex-col md:flex-row">
        {logo ? (
          <div className="w-24 shrink-0 rounded overflow-hidden">
            <Image
              src={`/document/images/${serviceInstance.id}/${logo.id}`}
              alt={t('Accessibility.LogoAlt', {
                name: documentData.name ?? '',
              })}
              width={96}
              height={96}
              loading="lazy"
              className="w-full h-full object-contain rounded"
            />
          </div>
        ) : (
          <div className="w-24 p-3 shrink-0 flex items-center justify-center">
            <EntityTypeOrFiligranLogo
              entityTypes={getEntityTypes({
                entity_types: getDocumentEntityTypes(documentData),
              })}
            />
          </div>
        )}
        <div className="flex flex-col justify-center w-full">
          <div className="flex items-start ">
            <h1 className="whitespace-nowrap mb-2">{documentData.name}</h1>
            <div className="flex gap-2 ml-auto">
              <ShareLinkButton
                analyticsId="resource_share"
                documentId={documentData.id}
                onShare={incrementShareNumber}
                url={`${settings!.base_url_front}/${PUBLIC_CYBERSECURITY_SOLUTIONS_PATH}/${documentData?.service_instance?.slug}/${documentData?.slug}`}
              />
              {shouldShowOneClickDeployComponent ? (
                <>
                  {isResourceDownloadable(documentData) && (
                    <TooltipProvider>
                      <Tooltip
                        delayDuration={50}
                        disableHoverableContent={true}>
                        <TooltipTrigger asChild>
                          <IconButton
                            asChild
                            priority="tertiary"
                            className="z-[2]"
                            aria-label={t(
                              'Service.ShareableResources.Download'
                            )}
                            icon={<DownloadIcon className="h-4 w-4" />}>
                            <a
                              {...analyticsId('resource_download')}
                              href={downloadUrl}
                              onClick={incrementDownloadNumber}
                            />
                          </IconButton>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>{t('Service.ShareableResources.Download')}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )}
                  {updateActions}
                </>
              ) : (
                <>
                  {updateActions}
                  {isResourceDownloadable(documentData) && (
                    <Button asChild>
                      <a
                        {...analyticsId('resource_download')}
                        href={downloadUrl}
                        onClick={incrementDownloadNumber}>
                        {t('Utils.Download')}
                      </a>
                    </Button>
                  )}
                </>
              )}
              {shouldShowOneClickDeployComponent && (
                <OneClickDeploy documentData={documentData} />
              )}
            </div>
          </div>
          <div>
            <BadgeOverflowCounter
              formatLabel={false}
              badges={documentData.use_cases as BadgeOverflow[]}
            />
          </div>
        </div>
      </div>
      <ShareableResourceCarousel
        serviceInstance={serviceInstance}
        resource={resource}
        images={carouselImages}
      />
      {children}
      <div className="flex flex-col-reverse lg:flex-row w-full mt-4 gap-6">
        <ShareableResourceDescription
          shortDescription={documentData?.short_description ?? ''}
          longDescription={documentData?.description ?? ''}
          serviceDefinitionIdentifier={
            serviceInstance.service_definition?.identifier
          }
        />
        {documentData && (
          <ShareableResourceDetails
            documentData={documentData}
            downloadNumber={downloadNumber}
            shareNumber={shareNumber}
            filigranWebsiteUtm={getResourcePageFiligranWebsiteUtm(
              serviceInstance.service_definition?.identifier
            )}
          />
        )}
      </div>
    </div>
  );
};

// Component export
export default ShareableResourceSlug;
