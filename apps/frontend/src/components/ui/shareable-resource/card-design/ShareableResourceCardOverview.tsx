import { useTranslate } from '@/hooks/use-translate';
import {
  PublicDocumentData,
  SHAREABLE_RESOURCE_LIBRARY_LABEL_KEYS,
  SHAREABLE_RESOURCE_PRODUCT_MAPPING,
  ShareableResourceType,
} from '@/utils/shareable-resources/shareable-resources.types';
import { Text } from '@filigran/design-system';
import { DocumentItemFragment } from '@graphql/generated';

interface ShareableResourceCardOverviewProps {
  document: DocumentItemFragment | PublicDocumentData;
}

/**
 * Platform and library the resource belongs to (e.g. "OpenCTI - Integrations"),
 * shown above the title so a card is self-explanatory outside of its library
 * (home page). Inside a library the context is already known, so the card
 * leaves it out (see `showOverview` on `ShareableResourceCard`).
 */
export const ShareableResourceCardOverview = ({
  document,
}: ShareableResourceCardOverviewProps) => {
  const t = useTranslate();
  const resourceType = document.type as ShareableResourceType;
  // `type` is a plain string cast to the enum: an unknown value is possible at runtime.
  const libraryLabelKey: string | undefined =
    SHAREABLE_RESOURCE_LIBRARY_LABEL_KEYS[resourceType];

  if (!libraryLabelKey) {
    return null;
  }

  return (
    <Text
      as="p"
      variant="content-compact"
      className="truncate text-filigran-brand-primary">
      {`${SHAREABLE_RESOURCE_PRODUCT_MAPPING[resourceType]} - ${t(libraryLabelKey)}`}
    </Text>
  );
};
