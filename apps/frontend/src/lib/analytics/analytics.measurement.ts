import {
  CLARITY_PROJECT_ID,
  GA_MEASUREMENT_ID,
  PRODUCTION_HOST,
} from '@/lib/analytics/analytics.consts';

export const getProductionGaMeasurementId = (
  host: string | null
): string | undefined =>
  host === PRODUCTION_HOST ? GA_MEASUREMENT_ID : undefined;

export const getClarityProjectId = (host: string | null): string | undefined =>
  host === PRODUCTION_HOST ? CLARITY_PROJECT_ID : undefined;
