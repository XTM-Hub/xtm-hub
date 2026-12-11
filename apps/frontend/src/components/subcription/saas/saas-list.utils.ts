import {
  PlatformMetadata,
  PlatformMetadataMapping,
} from '@/components/registration/PlatformIdentifierMapping';
import { toFacetCountMap } from '@/components/service/components/header/filter/service-list-facet-counts';
import { type LogicalMultiSelectSelection } from '@/components/ui/shareable-resource/logical-multi-select/LogicalMultiSelectFormField';
import { daysUntil } from '@/utils/date';
import {
  APP_PATH,
  REGISTERED_PLATFORM_ORIGIN_CSM_BOARD,
  REGISTERED_PLATFORM_ORIGIN_PARAM,
} from '@/utils/path/constant';
import {
  PlatformIdentifier,
  type SaasManagerPlatformFacetsQuery,
  SaasPlatformContractEnd,
  type SaasPlatformContractEndRangeInput,
  SaasPlatformHealth,
  SaasPlatformHealthIssue,
  SaasPlatformHubConnection,
  SaasPlatformPlan,
  SaasPlatformQuickFilter,
  type SaasPlatformQuickFilterCountFragment,
  type SaasPlatformRowFragment,
  SaasProduct,
  ServiceDefinitionIdentifier,
} from '@graphql/generated';

export const STORAGE_PERCENT_FORMAT = {
  style: 'percent',
  maximumFractionDigits: 0,
} as const;

// The SaaS Manager names its products by a short code, normalised by the backend.
const PRODUCT_NAME_BY_SAAS_PRODUCT: Record<SaasProduct, string> = {
  [SaasProduct.Octi]: PlatformMetadataMapping[PlatformIdentifier.Opencti].name,
  [SaasProduct.Oaev]: PlatformMetadataMapping[PlatformIdentifier.Openaev].name,
  [SaasProduct.One]: PlatformMetadataMapping[PlatformIdentifier.Xtmone].name,
};

// The products to filter on, in the order the Hub lists them. Not ONE: the Hub does not store ONE instances from SaaS
// Manager.
export const SAAS_PRODUCTS = [SaasProduct.Octi, SaasProduct.Oaev];

export const getSaasProductName = (product: SaasProduct): string =>
  PRODUCT_NAME_BY_SAAS_PRODUCT[product];

// The platform whose logo a product shows: OpenAEV for an OpenAEV platform, OpenCTI for any other.
export const getSaasProductPlatformMetadata = (
  product: SaasProduct
): PlatformMetadata =>
  PlatformMetadataMapping[
    product === SaasProduct.Oaev
      ? PlatformIdentifier.Openaev
      : PlatformIdentifier.Opencti
  ];

// The plans to filter on, from the smallest to the largest.
export const SAAS_PLATFORM_PLANS = [
  SaasPlatformPlan.S,
  SaasPlatformPlan.M,
  SaasPlatformPlan.L,
  SaasPlatformPlan.Xl,
];

// The contract ends to filter on, from the nearest to the ended contracts.
export const SAAS_PLATFORM_CONTRACT_ENDS = [
  SaasPlatformContractEnd.Under_30Days,
  SaasPlatformContractEnd.Under_60Days,
  SaasPlatformContractEnd.Under_90Days,
  SaasPlatformContractEnd.Ended,
];

// The option of a contract end range the user picks; the facets count it under this value.
export const CUSTOM_CONTRACT_END = 'custom';

export type SaasContractEndOption =
  SaasPlatformContractEnd | typeof CUSTOM_CONTRACT_END;

export const SAAS_CONTRACT_END_OPTIONS: SaasContractEndOption[] = [
  ...SAAS_PLATFORM_CONTRACT_ENDS,
  CUSTOM_CONTRACT_END,
];

export const SAAS_CONTRACT_END_OPTION_LABEL_KEYS: Record<
  SaasContractEndOption,
  string
> = {
  [SaasPlatformContractEnd.Under_30Days]: 'CSMBoard.ContractEndUnder30Days',
  [SaasPlatformContractEnd.Under_60Days]: 'CSMBoard.ContractEndUnder60Days',
  [SaasPlatformContractEnd.Under_90Days]: 'CSMBoard.ContractEndUnder90Days',
  [SaasPlatformContractEnd.Ended]: 'CSMBoard.ContractEndEnded',
  [CUSTOM_CONTRACT_END]: 'CSMBoard.ContractEndCustom',
};

export const SAAS_PLATFORM_HUB_CONNECTIONS = [
  SaasPlatformHubConnection.Connected,
  SaasPlatformHubConnection.NotConnected,
];

// The words the trial already uses for a product connected to the Hub, or not.
export const SAAS_PLATFORM_HUB_CONNECTION_LABEL_KEYS: Record<
  SaasPlatformHubConnection,
  string
> = {
  [SaasPlatformHubConnection.Connected]:
    'XtmPlatformTrial.Products.StatusActive',
  [SaasPlatformHubConnection.NotConnected]:
    'XtmPlatformTrial.Products.StatusNotConnected',
};

// The issues of the health column, then the platforms with none.
export const SAAS_PLATFORM_HEALTHS = [
  SaasPlatformHealth.Availability,
  SaasPlatformHealth.Database,
  SaasPlatformHealth.FileStorage,
  SaasPlatformHealth.Healthy,
];

// The words of the health column.
export const SAAS_PLATFORM_HEALTH_LABEL_KEYS: Record<
  SaasPlatformHealth,
  string
> = {
  [SaasPlatformHealth.Availability]: 'CSMBoard.Sla',
  [SaasPlatformHealth.Database]: 'CSMBoard.Database',
  [SaasPlatformHealth.FileStorage]: 'CSMBoard.FileStorage',
  [SaasPlatformHealth.Healthy]: 'CSMBoard.Healthy',
};

// Both bounds are optional and inclusive.
export interface SaasContractEndRange {
  from: Date | null;
  to: Date | null;
}

// Nothing checked in a filter lists the platforms whatever that value.
export interface SaasListFilters {
  products: SaasProduct[];
  plans: SaasPlatformPlan[];
  contractEnds: SaasPlatformContractEnd[];
  // Null while the custom contract end is not checked.
  contractEndRange: SaasContractEndRange | null;
  hubConnections: SaasPlatformHubConnection[];
  health: SaasPlatformHealth[];
}

export const NO_SAAS_LIST_FILTERS: SaasListFilters = {
  products: [],
  plans: [],
  contractEnds: [],
  contractEndRange: null,
  hubConnections: [],
  health: [],
};

export const hasSaasListFilters = ({
  products,
  plans,
  contractEnds,
  contractEndRange,
  hubConnections,
  health,
}: SaasListFilters): boolean =>
  products.length > 0 ||
  plans.length > 0 ||
  contractEnds.length > 0 ||
  contractEndRange !== null ||
  hubConnections.length > 0 ||
  health.length > 0;

const padDatePart = (part: number) => String(part).padStart(2, '0');

// The day the user picked, as the API reads it: the picker holds the midnight of that day in the browser's zone.
export const toApiDate = (date: Date): string =>
  `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}-${padDatePart(date.getDate())}`;

export const isContractEndRangeInvalid = ({
  from,
  to,
}: SaasContractEndRange): boolean =>
  from !== null && to !== null && toApiDate(from) > toApiDate(to);

// The API refuses a range with no bound, or one that starts after it ends: such a range is not sent.
export const toContractEndRangeVariable = (
  range: SaasContractEndRange | null
): SaasPlatformContractEndRangeInput | null => {
  if (
    !range ||
    (range.from === null && range.to === null) ||
    isContractEndRangeInvalid(range)
  ) {
    return null;
  }
  return {
    from: range.from && toApiDate(range.from),
    to: range.to && toApiDate(range.to),
  };
};

// An empty filter is sent as null, so that no filter has a single query key.
export const toSaasListFilterVariables = ({
  products,
  plans,
  contractEnds,
  contractEndRange,
  hubConnections,
  health,
}: SaasListFilters) => ({
  products: products.length > 0 ? products : null,
  plans: plans.length > 0 ? plans : null,
  contractEnds: contractEnds.length > 0 ? contractEnds : null,
  contractEndRange: toContractEndRangeVariable(contractEndRange),
  hubConnections: hubConnections.length > 0 ? hubConnections : null,
  health: health.length > 0 ? health : null,
});

export const toContractEndOptions = ({
  contractEnds,
  contractEndRange,
}: Pick<
  SaasListFilters,
  'contractEnds' | 'contractEndRange'
>): SaasContractEndOption[] =>
  contractEndRange ? [...contractEnds, CUSTOM_CONTRACT_END] : contractEnds;

// Checking the custom contract end starts an empty range, unchecking it drops the range.
export const fromContractEndOptions = (
  options: SaasContractEndOption[],
  previousRange: SaasContractEndRange | null
): Pick<SaasListFilters, 'contractEnds' | 'contractEndRange'> => ({
  contractEnds: options.filter(
    (option): option is SaasPlatformContractEnd =>
      option !== CUSTOM_CONTRACT_END
  ),
  contractEndRange: options.includes(CUSTOM_CONTRACT_END)
    ? (previousRange ?? { from: null, to: null })
    : null,
});

export type SaasListFilterKey =
  'products' | 'plans' | 'contractEnds' | 'hubConnections' | 'health';

export type SaasListFacetCounts = Record<
  SaasListFilterKey,
  Record<string, number>
>;

export const toSaasListFacetCounts = ({
  products,
  plans,
  contract_ends,
  hub_connections,
  health,
}: SaasManagerPlatformFacetsQuery['saasManagerPlatformFacets']): SaasListFacetCounts => ({
  products: toFacetCountMap(products),
  plans: toFacetCountMap(plans),
  contractEnds: toFacetCountMap(contract_ends),
  hubConnections: toFacetCountMap(hub_connections),
  health: toFacetCountMap(health),
});

export interface SaasListQuickFilterDefinition {
  labelKey: string;
  hintKey: string;
  // The count is shown in the error colour.
  isUrgent: boolean;
}

// Typed on the enum: a quick filter without a tile fails check-ts.
const SAAS_PLATFORM_QUICK_FILTER_DEFINITIONS: Record<
  SaasPlatformQuickFilter,
  SaasListQuickFilterDefinition
> = {
  [SaasPlatformQuickFilter.NeedsAttention]: {
    labelKey: 'CSMBoard.QuickFilters.NeedsAttention.Label',
    hintKey: 'CSMBoard.QuickFilters.NeedsAttention.Hint',
    isUrgent: true,
  },
  [SaasPlatformQuickFilter.RenewalsUnder_90Days]: {
    labelKey: 'CSMBoard.QuickFilters.Renewals.Label',
    hintKey: 'CSMBoard.QuickFilters.Renewals.Hint',
    isUrgent: false,
  },
  [SaasPlatformQuickFilter.StorageOver_80Percent]: {
    labelKey: 'CSMBoard.QuickFilters.Storage.Label',
    hintKey: 'CSMBoard.QuickFilters.Storage.Hint',
    isUrgent: false,
  },
  [SaasPlatformQuickFilter.SlaBelowTarget]: {
    labelKey: 'CSMBoard.QuickFilters.Sla.Label',
    hintKey: 'CSMBoard.QuickFilters.Sla.Hint',
    isUrgent: true,
  },
  [SaasPlatformQuickFilter.NotConnectedToHub]: {
    labelKey: 'CSMBoard.QuickFilters.NotConnected.Label',
    hintKey: 'CSMBoard.QuickFilters.NotConnected.Hint',
    isUrgent: false,
  },
};

// The quick filter tiles, in the order of the board.
export const SAAS_PLATFORM_QUICK_FILTERS: (SaasListQuickFilterDefinition & {
  value: SaasPlatformQuickFilter;
})[] = [
  SaasPlatformQuickFilter.NeedsAttention,
  SaasPlatformQuickFilter.RenewalsUnder_90Days,
  SaasPlatformQuickFilter.StorageOver_80Percent,
  SaasPlatformQuickFilter.SlaBelowTarget,
  SaasPlatformQuickFilter.NotConnectedToHub,
].map((value) => ({ value, ...SAAS_PLATFORM_QUICK_FILTER_DEFINITIONS[value] }));

// A tile no platform matches is absent from the counts: it counts 0.
export const toSaasListQuickFilterCounts = (
  buckets: SaasPlatformQuickFilterCountFragment[]
): Record<SaasPlatformQuickFilter, number> => {
  const countByTile = toFacetCountMap(buckets);
  return Object.fromEntries(
    SAAS_PLATFORM_QUICK_FILTERS.map(({ value }) => [
      value,
      countByTile[value] ?? 0,
    ])
  ) as Record<SaasPlatformQuickFilter, number>;
};

// The checkbox list keys each checked value, with no child value.
export const toFilterSelection = (
  values: readonly string[]
): LogicalMultiSelectSelection =>
  Object.fromEntries(values.map((value) => [value, []]));

// In the order of the options, so the query key does not depend on the order the user checked them in.
export const fromFilterSelection = <Value extends string>(
  selection: LogicalMultiSelectSelection,
  options: readonly Value[]
): Value[] => options.filter((option) => option in selection);

// A platform with PostgreSQL stores its data there and only indexes it in Elasticsearch; one without stores it in Elasticsearch, as the backend rates its database.
export const getDatabaseUsagePercent = (
  storage: SaasPlatformRowFragment['storage']
): number | null | undefined =>
  (storage?.postgres_used_size ?? storage?.es_used_size)?.percent;

// The measure behind a health issue of a platform, as a ratio (1 is 100 %): the storages are sent as percentages.
export const getHealthIssueRatio = (
  { sla_cmtd, storage }: Pick<SaasPlatformRowFragment, 'sla_cmtd' | 'storage'>,
  issue: SaasPlatformHealthIssue
): number | null => {
  const percentToRatio = (percent: number | null | undefined) =>
    typeof percent === 'number' ? percent / 100 : null;
  switch (issue) {
    case SaasPlatformHealthIssue.Availability:
      return sla_cmtd;
    case SaasPlatformHealthIssue.Database:
      return percentToRatio(getDatabaseUsagePercent(storage));
    case SaasPlatformHealthIssue.FileStorage:
      return percentToRatio(storage?.s3_used_size?.percent);
  }
};

// Counted in started days, as the backend rates the contract status.
export const getContractDaysLeft = (endDate: Date | string): number =>
  daysUntil(new Date(endDate));

export const getSaasPlatformServicePath = ({
  identifier,
  service_instance_id,
}: {
  identifier: ServiceDefinitionIdentifier;
  service_instance_id: string;
}): string =>
  `/${APP_PATH}/service/${identifier}/${service_instance_id}?${REGISTERED_PLATFORM_ORIGIN_PARAM}=${REGISTERED_PLATFORM_ORIGIN_CSM_BOARD}`;
