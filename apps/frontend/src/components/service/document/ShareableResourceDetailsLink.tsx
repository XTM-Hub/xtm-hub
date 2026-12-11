import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import {
  FiligranWebsiteUtm,
  withFiligranWebsiteUtm,
} from '@/utils/filigran-website-utm';
import {
  Link,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@filigran/design-system';

interface ShareableResourceDetailsLinkProps {
  url: string;
  // Tags the link when it points to filigran.io, the displayed url stays untouched
  filigranWebsiteUtm?: FiligranWebsiteUtm;
}

export const ShareableResourceDetailsLink = ({
  url,
  filigranWebsiteUtm,
}: ShareableResourceDetailsLinkProps) => {
  const t = useTranslate();

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Link
            {...analyticsId('resource_external_link_open')}
            size="compact"
            external
            externalLabel={t(
              'Service.ShareableResources.Details.OpensInNewTab'
            )}
            className="break-all"
            href={
              filigranWebsiteUtm
                ? withFiligranWebsiteUtm(url, filigranWebsiteUtm)
                : url
            }>
            {url}
          </Link>
        </TooltipTrigger>
        <TooltipContent>{url}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};
