import { RESOURCE_FILTER_ANALYTICS_IDS } from '@/components/service/components/header/filter/filter-analytics-ids';
import { useTranslate } from '@/hooks/use-translate';
import {
  type AnalyticsElementId,
  analyticsId,
} from '@/lib/analytics/analytics.ids';
import { Button } from '@filigran/design-system';

interface ClearAllFiltersButtonProps {
  onClick: () => void;
  analyticsElementId?: AnalyticsElementId;
}

export const ClearAllFiltersButton = ({
  onClick,
  analyticsElementId = RESOURCE_FILTER_ANALYTICS_IDS.filtersRemove,
}: ClearAllFiltersButtonProps) => {
  const t = useTranslate();

  return (
    <Button
      {...analyticsId(analyticsElementId)}
      priority="tertiary"
      size="sm"
      onClick={onClick}>
      {t('Service.List.ClearAllFilters')}
    </Button>
  );
};
