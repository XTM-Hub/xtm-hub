import {
  getSaasProductName,
  getSaasProductPlatformMetadata,
} from '@/components/subcription/saas/saas-list.utils';
import { useTranslate } from '@/hooks/use-translate';
import { cn } from '@/lib/utils';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@filigran/design-system';
import { type SaasProduct } from '@graphql/generated';

// The logo alone: its name, and its version when the platform reports one, are in its label and its tooltip.
export const SaasProductLogo = ({
  product,
  version,
}: {
  product: SaasProduct;
  version: string | null | undefined;
}) => {
  const t = useTranslate();
  const productName = getSaasProductName(product);
  const platformMetadata = getSaasProductPlatformMetadata(product);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="img"
          aria-label={productName}
          tabIndex={0}
          className="inline-flex">
          <platformMetadata.Icon
            className={cn('size-5 shrink-0', platformMetadata.iconClassName)}
          />
        </span>
      </TooltipTrigger>
      <TooltipContent>
        <p>{productName}</p>
        {version && <p>{t('CSMBoard.ProductVersion', { version })}</p>}
      </TooltipContent>
    </Tooltip>
  );
};
