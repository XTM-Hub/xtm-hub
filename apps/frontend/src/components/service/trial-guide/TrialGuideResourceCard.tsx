import { TrialGuideResourceCardContent } from '@/components/service/trial-guide/TrialGuide.content';
import { NewTabHint } from '@/components/ui/NewTabHint';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsLinkType } from '@/lib/analytics/analytics.context';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import {
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Icon,
  Thumbnail,
} from '@filigran/design-system';
import Link from 'next/link';

interface ResourceCardProps {
  resourceCard: TrialGuideResourceCardContent;
}

export const TrialGuideResourceCard = ({ resourceCard }: ResourceCardProps) => {
  const t = useTranslate();
  const {
    icon,
    titleKey,
    descriptionKey,
    url,
    analyticsId: elementId,
    linkType,
  } = resourceCard;

  return (
    <Card>
      <CardHeader
        className="items-center"
        icon={
          <Thumbnail elevation={2}>
            <Icon
              name={icon}
              size={24}
            />
          </Thumbnail>
        }>
        <CardTitle as="h2">{t(titleKey)}</CardTitle>
      </CardHeader>
      <div className="flex flex-col items-start">
        <CardDescription clamp={0}>{t(descriptionKey)}</CardDescription>
        {url && (
          <Button
            asChild
            priority="tertiary">
            <Link
              {...analyticsId(elementId)}
              {...analyticsLinkType(linkType)}
              href={url}
              target="_blank"
              rel="noopener noreferrer">
              {t('Service.TrialGuide.SeeMore')}
              <Icon
                name="external-link"
                size={16}
              />
              <NewTabHint />
            </Link>
          </Button>
        )}
      </div>
    </Card>
  );
};

export default TrialGuideResourceCard;
