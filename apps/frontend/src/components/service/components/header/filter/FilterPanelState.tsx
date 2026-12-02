import {
  type FilterAnalyticsIds,
  RESOURCE_FILTER_ANALYTICS_IDS,
} from '@/components/service/components/header/filter/filter-analytics-ids';
import {
  type FiltersClearState,
  useServiceListFiltersClearState,
} from '@/components/service/components/header/filter/use-clear-all-filters';
import { type ReactNode } from 'react';

// What the filter sidebar and sheet need, once their defaults are applied.
export interface ResolvedFilterPanelState {
  clearState: FiltersClearState;
  analyticsIds: FilterAnalyticsIds;
}

export interface FilterPanelStateProps {
  /** The filters of a list that keeps them itself; by default, those of the service list storage. */
  clearState?: FiltersClearState;
  analyticsIds?: FilterAnalyticsIds;
  children: (state: ResolvedFilterPanelState) => ReactNode;
}

// A component of its own, as the service list storage is read through a hook: only a list that keeps no filters reads it.
const ServiceListFilterPanelState = ({
  analyticsIds,
  children,
}: Pick<ResolvedFilterPanelState, 'analyticsIds'> &
  Pick<FilterPanelStateProps, 'children'>) => {
  const clearState = useServiceListFiltersClearState();
  return <>{children({ clearState, analyticsIds })}</>;
};

// Hands the filter sidebar and sheet their clear state and analytics IDs, those of the document lists by default.
export const FilterPanelState = ({
  clearState,
  analyticsIds = RESOURCE_FILTER_ANALYTICS_IDS,
  children,
}: FilterPanelStateProps) =>
  clearState ? (
    <>{children({ clearState, analyticsIds })}</>
  ) : (
    <ServiceListFilterPanelState analyticsIds={analyticsIds}>
      {children}
    </ServiceListFilterPanelState>
  );
