import { useTranslate } from '@/hooks/use-translate';
import { cn } from '@/lib/utils';
import {
  isIntegrationItem,
  PublicDocumentData,
  SHAREABLE_RESOURCE_LIBRARY_LABEL_KEYS,
  ShareableResourceType,
} from '@/utils/shareable-resources/shareable-resources.types';
import { Chip } from '@filigran/design-system';
import { DocumentItemFragment } from '@graphql/generated';

interface ShareableResourceTypeChipProps {
  document: DocumentItemFragment | PublicDocumentData;
  className?: string;
}

const getTypeLabelKey = (
  document: DocumentItemFragment | PublicDocumentData
) => {
  if (isIntegrationItem(document)) {
    return `Service.OpenctiIntegrations.Type.${document.integration_type}`;
  }
  return SHAREABLE_RESOURCE_LIBRARY_LABEL_KEYS[
    document.type as ShareableResourceType
  ] as string | undefined;
};

export const ShareableResourceTypeChip = ({
  document,
  className,
}: ShareableResourceTypeChipProps) => {
  const t = useTranslate();
  const typeLabelKey = getTypeLabelKey(document);

  if (!typeLabelKey) {
    return null;
  }

  const label = t(typeLabelKey);

  return (
    <Chip
      label={label}
      title={label}
      severity="info"
      className={cn('shrink-0', className)}
    />
  );
};
