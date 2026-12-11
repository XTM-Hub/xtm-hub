'use client';
import { ShareableResourceCardDescription } from '@/components/ui/shareable-resource/card-design/ShareableResourceCardDescription';
import { ShareableResourceCardFooterAuthor } from '@/components/ui/shareable-resource/card-design/ShareableResourceCardFooterAuthor';
import { ShareableResourceCardFooterVersion } from '@/components/ui/shareable-resource/card-design/ShareableResourceCardFooterVersions';
import { ShareableResourceCardHeader } from '@/components/ui/shareable-resource/card-design/ShareableResourceCardHeader';
import useScrollPosition from '@/hooks/use-scroll-position';
import {
  analyticsResource,
  toAnalyticsResourceData,
} from '@/lib/analytics/analytics.context';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import {
  PublicDocumentData,
  ShareableResourceType,
} from '@/utils/shareable-resources/shareable-resources.types';
import { docHasMetadata } from '@/utils/shareable-resources/utils/shareable-resources.client.utils';
import { Paper } from '@filigran/design-system';
import {
  DocumentItemFragment,
  DocumentMetadataKeyCode,
  IntegrationType,
  ServiceDefinitionIdentifier,
} from '@graphql/generated';
import Link from 'next/link';
import { ReactNode } from 'react';

interface ShareableServiceInstance {
  id: string;
  service_definition?: {
    identifier: ServiceDefinitionIdentifier;
  } | null;
}
interface ShareableResourceCardProps {
  document: DocumentItemFragment | PublicDocumentData;
  detailUrl: string;
  shareLinkUrl: string;
  extraContent?: ReactNode;
  serviceInstance: ShareableServiceInstance;
  publicPath?: boolean;
  /** Platform and library line above the title: for cards shown outside a library (home). */
  showOverview?: boolean;
  /** Heading level of the card title: `h2` by default, `h3` when the card sits under a section `h2` (home). */
  headingLevel?: 'h2' | 'h3';
}

const FOOTER_VERSIONS_INTEGRATION_TYPES: string[] = [IntegrationType.Connector];

const FOOTER_NO_AUTHOR_INTEGRATION_TYPES: string[] = [
  IntegrationType.ThirdPartyIntegration,
];

const ShareableResourceCard = ({
  document,
  detailUrl,
  shareLinkUrl,
  extraContent,
  serviceInstance,
  publicPath = false,
  showOverview = false,
  headingLevel = 'h2',
}: ShareableResourceCardProps) => {
  const { save } = useScrollPosition();
  const handleClick = () => {
    save();
  };
  const isConnector =
    docHasMetadata(document, DocumentMetadataKeyCode.IntegrationType) &&
    !!document.integration_type &&
    FOOTER_VERSIONS_INTEGRATION_TYPES.includes(document.integration_type);

  return (
    <Paper
      as="li"
      elevation={1}
      padding={0}
      {...analyticsResource(toAnalyticsResourceData(document))}
      className="overflow-hidden flex flex-col relative aria-disabled:opacity-60 hover:bg-elevation-hover h-[310px]">
      <Link
        {...analyticsId('resource_open')}
        className="flex flex-col flex-1 min-h-0 overflow-hidden gap-6 p-6"
        onClick={handleClick}
        href={detailUrl}
        prefetch={false}>
        <ShareableResourceCardHeader
          document={document}
          serviceInstanceId={serviceInstance.id}
          showOverview={showOverview}
          headingLevel={headingLevel}
        />
        <ShareableResourceCardDescription
          description={document.short_description}
        />
      </Link>
      <div className="flex items-center justify-between gap-1 px-6 py-4 mt-auto layer-2 bg-elevation-default border-t border-elevation-subtle-soft">
        {isConnector ? (
          <ShareableResourceCardFooterVersion
            document={document}
            publicPath={publicPath}
            shareLinkUrl={shareLinkUrl}
            extraContent={extraContent}
          />
        ) : (
          <ShareableResourceCardFooterAuthor
            shouldDisplayAuthor={
              (docHasMetadata(
                document,
                DocumentMetadataKeyCode.IntegrationType
              ) &&
                document.integration_type &&
                !FOOTER_NO_AUTHOR_INTEGRATION_TYPES.includes(
                  document.integration_type
                )) ||
              document.type !== ShareableResourceType.OPENCTI_INTEGRATION
            }
            document={document}
            shareLinkUrl={shareLinkUrl}
            extraContent={extraContent}
          />
        )}
      </div>
    </Paper>
  );
};

export default ShareableResourceCard;
