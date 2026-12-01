import { ShareableResourceCardImage } from '@/components/ui/shareable-resource/card-design/ShareableResourceCardImage';
import { ShareableResourceCardOverview } from '@/components/ui/shareable-resource/card-design/ShareableResourceCardOverview';
import { ShareableResourceCardTags } from '@/components/ui/shareable-resource/card-design/ShareableResourceCardTags';
import { PublicDocumentData } from '@/utils/shareable-resources/shareable-resources.types';
import { Text } from '@filigran/design-system';
import { DocumentItemFragment } from '@graphql/generated';

interface ShareableResourceCardHeaderProps {
  document: DocumentItemFragment | PublicDocumentData;
  serviceInstanceId: string;
  showOverview?: boolean;
  /** Heading level of the title: `h2` under the page `h1` (libraries), `h3` under a section `h2` (home). */
  headingLevel?: 'h2' | 'h3';
}
export const ShareableResourceCardHeader = ({
  document,
  serviceInstanceId,
  showOverview = false,
  headingLevel = 'h2',
}: ShareableResourceCardHeaderProps) => {
  return (
    <div className="flex shrink-0 flex-col gap-4">
      <div className="flex items-start gap-4">
        <ShareableResourceCardImage
          document={document}
          serviceInstanceId={serviceInstanceId}
        />
        <div className="flex min-h-12 min-w-0 flex-1 flex-col justify-center">
          {showOverview && (
            <ShareableResourceCardOverview document={document} />
          )}
          <Text
            as={headingLevel}
            variant="title-sm"
            title={document.name ?? undefined}
            className="min-w-0 break-words line-clamp-2">
            {document.name}
          </Text>
        </div>
      </div>
      <ShareableResourceCardTags document={document} />
    </div>
  );
};
