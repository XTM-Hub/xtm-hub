import type * as Types from './generated';

import type { GraphQLClient, RequestOptions } from "graphql-request";
type GraphQLClientRequestHeaders = RequestOptions["requestHeaders"];
import { DocumentTypeDecoration } from '@graphql-typed-document-node/core';
import { useMutation, useQuery, useInfiniteQuery, UseMutationOptions, UseQueryOptions, UseInfiniteQueryOptions, InfiniteData } from '@tanstack/react-query';
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;

function fetcher<TData, TVariables extends { [key: string]: any }>(client: GraphQLClient, query: TypedDocumentString<unknown, unknown>, variables?: TVariables, requestHeaders?: RequestInit['headers']) {
  return async (): Promise<TData> => client.request<TData, TVariables>({
    document: query as TypedDocumentString<TData, TVariables>,
    variables,
    requestHeaders
  } as unknown as RequestOptions<TVariables, TData>);
}
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
  /** A Relay global ID for ApiToken, extracted to a branded ApiTokenId string */
  ApiTokenId: { input: any; output: any; }
  /** A Relay global ID for Competitor, extracted to a branded CompetitorId string */
  CompetitorId: { input: any; output: any; }
  Date: { input: any; output: any; }
  /** A Relay global ID for DeploymentRequest, extracted to a branded DeploymentRequestId string */
  DeploymentRequestId: { input: any; output: any; }
  /** A Relay global ID for Document, extracted to a branded DocumentId string */
  DocumentId: { input: any; output: any; }
  JSON: { input: any; output: any; }
  /** A Relay global ID for NewsFeedItem, extracted to a branded NewsFeedItemId string */
  NewsFeedItemId: { input: any; output: any; }
  /** A Relay global ID for Organization, extracted to a branded OrganizationId string */
  OrganizationId: { input: any; output: any; }
  /** A Relay global ID for ServiceGroup, extracted to a branded ServiceGroupId string */
  ServiceGroupId: { input: any; output: any; }
  /** A Relay global ID for ServiceInstance, extracted to a branded ServiceInstanceId string */
  ServiceInstanceId: { input: any; output: any; }
  /** A Relay global ID for Service_Capability, extracted to a branded Service_CapabilityId string */
  Service_CapabilityId: { input: any; output: any; }
  /** A Relay global ID for SolutionCategory, extracted to a branded SolutionCategoryId string */
  SolutionCategoryId: { input: any; output: any; }
  /** A Relay global ID for Subscription, extracted to a branded SubscriptionId string */
  SubscriptionId: { input: any; output: any; }
  Upload: { input: any; output: any; }
  /** A Relay global ID for UseCase, extracted to a branded UseCaseId string */
  UseCaseId: { input: any; output: any; }
  /** A Relay global ID for User, extracted to a branded UserId string */
  UserId: { input: any; output: any; }
  /** A Relay global ID for User_Service, extracted to a branded User_ServiceId string */
  User_ServiceId: { input: any; output: any; }
  /** A Relay global ID for VotableFeature, extracted to a branded VotableFeatureId string */
  VotableFeatureId: { input: any; output: any; }
  /** A Relay global ID for VotingRound, extracted to a branded VotingRoundId string */
  VotingRoundId: { input: any; output: any; }
};

export type AddRolePortalInput = {
  capabilities: Array<PortalCapability>;
  name: Scalars['String']['input'];
};

export type AddSsoGroupRolePortalInput = {
  rolePortal: Scalars['String']['input'];
  ssoGroup: Scalars['String']['input'];
};

export type AddServiceInput = {
  fee_type: InputMaybe<Scalars['String']['input']>;
  organization_id: InputMaybe<Scalars['String']['input']>;
  price: InputMaybe<Scalars['Int']['input']>;
  service_instance_description: InputMaybe<Scalars['String']['input']>;
  service_instance_name: InputMaybe<Scalars['String']['input']>;
  url: InputMaybe<Scalars['String']['input']>;
};

export type AddSolutionCategoryInput = {
  name: Scalars['String']['input'];
  product: InputMaybe<Array<FiligranProduct>>;
};

export type AddSubscriptionCapabilityInput = {
  capabilitiesId: Array<Scalars['Service_CapabilityId']['input']>;
  subscriptionsId: Array<Scalars['SubscriptionId']['input']>;
};

export type AddUseCaseInput = {
  color: Scalars['String']['input'];
  name: Scalars['String']['input'];
  product: InputMaybe<Array<FiligranProduct>>;
};

export type AddUserInput = {
  capabilities: InputMaybe<Array<Scalars['String']['input']>>;
  email: Scalars['String']['input'];
  password: InputMaybe<Scalars['String']['input']>;
};

export type AddUsersToBundleGroupsInput = {
  emails: InputMaybe<Array<Scalars['String']['input']>>;
  roles: Array<BundleUserRoleAssignmentInput>;
  userIds: Array<Scalars['UserId']['input']>;
};

export type AdminAddUserInput = {
  email: Scalars['String']['input'];
  first_name: InputMaybe<Scalars['String']['input']>;
  last_name: InputMaybe<Scalars['String']['input']>;
  organization_capabilities: InputMaybe<Array<OrganizationCapabilitiesInput>>;
  password: InputMaybe<Scalars['String']['input']>;
};

export type AdminEditUserInput = {
  disabled: InputMaybe<Scalars['Boolean']['input']>;
  email: InputMaybe<Scalars['String']['input']>;
  first_name: InputMaybe<Scalars['String']['input']>;
  last_name: InputMaybe<Scalars['String']['input']>;
  organization_capabilities: InputMaybe<Array<OrganizationCapabilitiesInput>>;
  /**
   * Sets the password of a local account. Platform administrators only, in development environments only.
   * An empty or null value leaves the password unchanged.
   */
  password: InputMaybe<Scalars['String']['input']>;
};

export type AdminRegisteredPlatform = {
  __typename?: 'AdminRegisteredPlatform';
  commercial_model: CommercialModel;
  contract: PlatformContract;
  credential: RegisteredPlatformCredential;
  identifier: PlatformIdentifier;
  /** A trial: its contract is trial, or a trial deployment request is linked to it. An admin cannot unregister it. */
  is_trial: Scalars['Boolean']['output'];
  last_connectivity_check: Maybe<Scalars['Date']['output']>;
  /** The organization owning the registration: the one of its newest subscription. */
  organization: Maybe<AdminRegisteredPlatformOrganization>;
  platform_id: Scalars['String']['output'];
  registerer: Maybe<AdminRegisteredPlatformRegisterer>;
  service_instance_id: Scalars['ServiceInstanceId']['output'];
  status: PlatformConfigurationStatus;
  tenant_id: Maybe<Scalars['String']['output']>;
  tenant_name: Maybe<Scalars['String']['output']>;
  title: Scalars['String']['output'];
  url: Scalars['String']['output'];
  version: Maybe<Scalars['String']['output']>;
};

export type AdminRegisteredPlatformConnection = {
  __typename?: 'AdminRegisteredPlatformConnection';
  edges: Array<AdminRegisteredPlatformEdge>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export type AdminRegisteredPlatformEdge = {
  __typename?: 'AdminRegisteredPlatformEdge';
  cursor: Scalars['String']['output'];
  node: AdminRegisteredPlatform;
};

export enum AdminRegisteredPlatformOrdering {
  LastConnectivityCheck = 'last_connectivity_check',
  OrganizationName = 'organization_name',
  Title = 'title'
}

export type AdminRegisteredPlatformOrganization = {
  __typename?: 'AdminRegisteredPlatformOrganization';
  id: Scalars['OrganizationId']['output'];
  name: Scalars['String']['output'];
};

export type AdminRegisteredPlatformRegisterer = {
  __typename?: 'AdminRegisteredPlatformRegisterer';
  email: Scalars['String']['output'];
  first_name: Maybe<Scalars['String']['output']>;
  id: Scalars['UserId']['output'];
  last_name: Maybe<Scalars['String']['output']>;
};

export type AdminRegisteredPlatformsFilter = {
  identifier: InputMaybe<PlatformIdentifier>;
  organizationId: InputMaybe<Scalars['OrganizationId']['input']>;
  status: InputMaybe<PlatformConfigurationStatus>;
};

export type ApiToken = Node & {
  __typename?: 'ApiToken';
  created_at: Scalars['Date']['output'];
  expires_at: Scalars['Date']['output'];
  id: Scalars['ID']['output'];
  last_used_at: Maybe<Scalars['Date']['output']>;
  name: Scalars['String']['output'];
  organization_id: Scalars['ID']['output'];
  organization_name: Scalars['String']['output'];
  revoked_at: Maybe<Scalars['Date']['output']>;
  scope: ApiTokenScope;
  /** The first characters of the token, to tell tokens apart */
  token_prefix: Scalars['String']['output'];
  user_email: Scalars['String']['output'];
};

/**
 * What a personal API token may do. read: queries only. read_write: queries and mutations, without the organization
 * administration and without any portal capability. admin: the user's organization and portal capabilities, BYPASS
 * excepted. A token never exceeds its user's live rights.
 */
export enum ApiTokenScope {
  Admin = 'admin',
  Read = 'read',
  ReadWrite = 'read_write'
}

export type AutoRegisterPlatformInput = {
  existing_users_count: InputMaybe<Scalars['Int']['input']>;
  platform: PlatformInput;
  /**
   * The public key of the trial platform. With it, the registration holds this key and no token, and the platform token
   * of the deployment request can no longer be used. Without it, the registration keeps that token.
   */
  publicKey: InputMaybe<PlatformPublicKeyInput>;
};

export type BulkPendingUserFromOrganizationInput = {
  excludedIds: InputMaybe<Array<Scalars['UserId']['input']>>;
  filters: InputMaybe<Array<Filter>>;
  ids: InputMaybe<Array<Scalars['UserId']['input']>>;
  searchTerm: InputMaybe<Scalars['String']['input']>;
};

export type BundleUserRoleAssignmentInput = {
  product: PlatformIdentifier;
  role: ServiceGroupName;
};

export type BundleUserServiceGroup = {
  __typename?: 'BundleUserServiceGroup';
  groups: Array<UserPlatformGroup>;
  user: User;
};

export type CanUnregisterPlatformInput = {
  platformId: Scalars['String']['input'];
  tenantId: InputMaybe<Scalars['String']['input']>;
};

export type CanUnregisterResponse = {
  __typename?: 'CanUnregisterResponse';
  isAllowed: Maybe<Scalars['Boolean']['output']>;
  isInOrganization: Maybe<Scalars['Boolean']['output']>;
  isPlatformRegistered: Scalars['Boolean']['output'];
  organizationId: Maybe<Scalars['OrganizationId']['output']>;
  organizationName: Maybe<Scalars['String']['output']>;
};

export type Capability = Node & {
  __typename?: 'Capability';
  id: Scalars['ID']['output'];
  name: PortalCapability;
};

export enum CommercialModel {
  Other = 'OTHER',
  Saas = 'SAAS'
}

export type Competitor = Node & {
  __typename?: 'Competitor';
  domain: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  tier: CompetitorTier;
};

export type CompetitorConnection = {
  __typename?: 'CompetitorConnection';
  edges: Array<CompetitorEdge>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export type CompetitorEdge = {
  __typename?: 'CompetitorEdge';
  cursor: Scalars['String']['output'];
  node: Competitor;
};

export enum CompetitorOrdering {
  Domain = 'domain',
  Name = 'name',
  Tier = 'tier'
}

export enum CompetitorTier {
  Tier1 = 'tier1',
  Tier2 = 'tier2',
  Tier3 = 'tier3'
}

export type Connector = Document & Integration & Node & {
  __typename?: 'Connector';
  blogpost_url: Maybe<Scalars['String']['output']>;
  children_documents: Maybe<Array<ShareableResource>>;
  contact: Maybe<Scalars['String']['output']>;
  container_image: Maybe<Scalars['String']['output']>;
  created_at: Scalars['Date']['output'];
  datasheet_url: Maybe<Scalars['String']['output']>;
  demo_url: Maybe<Scalars['String']['output']>;
  description: Maybe<Scalars['String']['output']>;
  download_number: Maybe<Scalars['Int']['output']>;
  file_name: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  integration_type: IntegrationType;
  license_type: Maybe<LicenseType>;
  manager_supported: Scalars['Boolean']['output'];
  meta_description: Maybe<Scalars['String']['output']>;
  minimum_deployable_version: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  playbook_supported: Scalars['Boolean']['output'];
  product_version: Maybe<Scalars['String']['output']>;
  remover_id: Maybe<Scalars['ID']['output']>;
  service_instance: Maybe<ServiceInstance>;
  service_instance_id: Maybe<Scalars['ServiceInstanceId']['output']>;
  share_number: Maybe<Scalars['Int']['output']>;
  short_description: Maybe<Scalars['String']['output']>;
  slug: Scalars['String']['output'];
  solution_categories: Maybe<Array<SolutionCategory>>;
  source_code: Maybe<Scalars['String']['output']>;
  status: DocumentStatus;
  subscription: Maybe<SubscriptionModel>;
  subscription_link: Maybe<Scalars['String']['output']>;
  type: Scalars['String']['output'];
  updated_at: Maybe<Scalars['Date']['output']>;
  updater_id: Maybe<Scalars['String']['output']>;
  uploader: Maybe<DocumentUploader>;
  uploader_organization: Maybe<DocumentUploaderOrganization>;
  use_cases: Maybe<Array<UseCase>>;
  verified: Scalars['Boolean']['output'];
};

export type ConsumeProvisionedNewsFeedItemsResponse = {
  __typename?: 'ConsumeProvisionedNewsFeedItemsResponse';
  available_news_feed_types: Array<NewsFeedItemType>;
  news_feed_items: Array<ProvisionedNewsFeedItem>;
};

export type ContentTranslationEntry = {
  __typename?: 'ContentTranslationEntry';
  key: Scalars['String']['output'];
  locale: Locale;
  updated_at: Scalars['Date']['output'];
  updater_id: Maybe<Scalars['UserId']['output']>;
  value: Scalars['String']['output'];
};

export type ContentTranslationValueInput = {
  locale: Locale;
  value: Scalars['String']['input'];
};

export type CreateApiTokenInput = {
  expires_at: Scalars['Date']['input'];
  name: Scalars['String']['input'];
  organization_id: Scalars['OrganizationId']['input'];
  scope: ApiTokenScope;
};

export type CreateCompetitorInput = {
  domain: Scalars['String']['input'];
  name: Scalars['String']['input'];
  tier: CompetitorTier;
};

export type CreateDeploymentRequestInput = {
  activity_sector: InputMaybe<DeploymentRequestActivitySector>;
  job_title: InputMaybe<DeploymentRequestJobTitle>;
  region: DeploymentRequestPlatformRegion;
  source: DeploymentRequestSource;
  use_cases_by_product: InputMaybe<Array<ProductUseCaseInput>>;
};

export type CreateDocumentInput = {
  description: Scalars['String']['input'];
  entity_types: InputMaybe<Array<Scalars['String']['input']>>;
  license_type: InputMaybe<LicenseType>;
  meta_description: Scalars['String']['input'];
  name: Scalars['String']['input'];
  short_description: Scalars['String']['input'];
  slug: Scalars['String']['input'];
  solution_categories: Array<Scalars['SolutionCategoryId']['input']>;
  status: DocumentStatus;
  uploader_id: Scalars['UserId']['input'];
  use_cases: Array<Scalars['UseCaseId']['input']>;
};

export type CreateEpicInput = {
  active: InputMaybe<Scalars['Boolean']['input']>;
  description: Scalars['String']['input'];
  edition_type: EditionType;
  expected_value: Scalars['String']['input'];
  is_integration: InputMaybe<Scalars['Boolean']['input']>;
  problem_to_solve: Scalars['String']['input'];
  products: Array<FiligranProduct>;
  proposed_solution: Scalars['String']['input'];
  short_description: Scalars['String']['input'];
  slack_link: InputMaybe<Scalars['String']['input']>;
  timeline: Timeline;
  title: Scalars['String']['input'];
};

export type CreateSubscriptionsInput = {
  capability_ids: InputMaybe<Array<Scalars['Service_CapabilityId']['input']>>;
  end_date: InputMaybe<Scalars['Date']['input']>;
  organization_id: Array<Scalars['OrganizationId']['input']>;
  service_instance_id: Scalars['ServiceInstanceId']['input'];
  start_date: Scalars['Date']['input'];
};

export type CreateVotableFeatureInput = {
  active: InputMaybe<Scalars['Boolean']['input']>;
  description: Scalars['String']['input'];
  position: InputMaybe<Scalars['Int']['input']>;
  product: FiligranProduct;
  short_description: Scalars['String']['input'];
  title: Scalars['String']['input'];
  use_case_ids: InputMaybe<Array<Scalars['UseCaseId']['input']>>;
  voting_round_id: Scalars['VotingRoundId']['input'];
};

export type CreateVotingRoundInput = {
  copy_features_from_round_id: InputMaybe<Scalars['VotingRoundId']['input']>;
  description: InputMaybe<Scalars['String']['input']>;
  name: Scalars['String']['input'];
  service_instance_id: Scalars['ServiceInstanceId']['input'];
  theme: InputMaybe<VotingRoundTheme>;
};

/** The token is shown here once: only its hash is kept */
export type CreatedApiToken = {
  __typename?: 'CreatedApiToken';
  api_token: ApiToken;
  token: Scalars['String']['output'];
};

export type CsvFeed = Document & Integration & Node & {
  __typename?: 'CsvFeed';
  blogpost_url: Maybe<Scalars['String']['output']>;
  children_documents: Maybe<Array<ShareableResource>>;
  created_at: Scalars['Date']['output'];
  datasheet_url: Maybe<Scalars['String']['output']>;
  demo_url: Maybe<Scalars['String']['output']>;
  description: Maybe<Scalars['String']['output']>;
  download_number: Maybe<Scalars['Int']['output']>;
  feed_url: Maybe<Scalars['String']['output']>;
  file_name: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  integration_type: IntegrationType;
  license_type: Maybe<LicenseType>;
  meta_description: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  remover_id: Maybe<Scalars['ID']['output']>;
  service_instance: Maybe<ServiceInstance>;
  service_instance_id: Maybe<Scalars['ServiceInstanceId']['output']>;
  share_number: Maybe<Scalars['Int']['output']>;
  short_description: Maybe<Scalars['String']['output']>;
  slug: Scalars['String']['output'];
  solution_categories: Maybe<Array<SolutionCategory>>;
  status: DocumentStatus;
  subscription: Maybe<SubscriptionModel>;
  type: Scalars['String']['output'];
  updated_at: Maybe<Scalars['Date']['output']>;
  updater_id: Maybe<Scalars['String']['output']>;
  uploader: Maybe<DocumentUploader>;
  uploader_organization: Maybe<DocumentUploaderOrganization>;
  use_cases: Maybe<Array<UseCase>>;
};

/** The token that authenticates the current request */
export type CurrentApiToken = {
  __typename?: 'CurrentApiToken';
  expires_at: Scalars['Date']['output'];
  id: Scalars['ID']['output'];
  last_used_at: Maybe<Scalars['Date']['output']>;
  name: Scalars['String']['output'];
  organization_id: Scalars['ID']['output'];
  organization_name: Scalars['String']['output'];
  scope: ApiTokenScope;
};

export type CustomDashboard = Document & Node & {
  __typename?: 'CustomDashboard';
  children_documents: Maybe<Array<ShareableResource>>;
  created_at: Scalars['Date']['output'];
  description: Maybe<Scalars['String']['output']>;
  download_number: Maybe<Scalars['Int']['output']>;
  file_name: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  meta_description: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  product_version: Maybe<Scalars['String']['output']>;
  service_instance: Maybe<ServiceInstance>;
  service_instance_id: Maybe<Scalars['ServiceInstanceId']['output']>;
  share_number: Maybe<Scalars['Int']['output']>;
  short_description: Maybe<Scalars['String']['output']>;
  slug: Scalars['String']['output'];
  status: DocumentStatus;
  subscription: Maybe<SubscriptionModel>;
  type: Scalars['String']['output'];
  updated_at: Maybe<Scalars['Date']['output']>;
  updater_id: Maybe<Scalars['String']['output']>;
  uploader: Maybe<DocumentUploader>;
  uploader_organization: Maybe<DocumentUploaderOrganization>;
  use_cases: Maybe<Array<UseCase>>;
};

export type CustomView = Document & Node & {
  __typename?: 'CustomView';
  children_documents: Maybe<Array<ShareableResource>>;
  created_at: Scalars['Date']['output'];
  description: Maybe<Scalars['String']['output']>;
  download_number: Maybe<Scalars['Int']['output']>;
  entity_types: Maybe<Array<Scalars['String']['output']>>;
  file_name: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  meta_description: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  product_version: Maybe<Scalars['String']['output']>;
  service_instance: Maybe<ServiceInstance>;
  service_instance_id: Maybe<Scalars['ServiceInstanceId']['output']>;
  share_number: Maybe<Scalars['Int']['output']>;
  short_description: Maybe<Scalars['String']['output']>;
  slug: Scalars['String']['output'];
  status: DocumentStatus;
  subscription: Maybe<SubscriptionModel>;
  type: Scalars['String']['output'];
  updated_at: Maybe<Scalars['Date']['output']>;
  updater_id: Maybe<Scalars['String']['output']>;
  uploader: Maybe<DocumentUploader>;
  uploader_organization: Maybe<DocumentUploaderOrganization>;
  use_cases: Maybe<Array<UseCase>>;
};

/**
 * /!\ WARNING Do not use this type.
 * It exists only to cover cases where we failed to map to a specific Document.
 */
export type DefaultDocument = Document & Node & {
  __typename?: 'DefaultDocument';
  children_documents: Maybe<Array<ShareableResource>>;
  created_at: Scalars['Date']['output'];
  description: Maybe<Scalars['String']['output']>;
  download_number: Maybe<Scalars['Int']['output']>;
  file_name: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  meta_description: Maybe<Scalars['String']['output']>;
  name: Maybe<Scalars['String']['output']>;
  service_instance: Maybe<ServiceInstance>;
  service_instance_id: Maybe<Scalars['ServiceInstanceId']['output']>;
  share_number: Maybe<Scalars['Int']['output']>;
  short_description: Maybe<Scalars['String']['output']>;
  slug: Maybe<Scalars['String']['output']>;
  status: DocumentStatus;
  subscription: Maybe<SubscriptionModel>;
  type: Scalars['String']['output'];
  updated_at: Maybe<Scalars['Date']['output']>;
  updater_id: Maybe<Scalars['String']['output']>;
  uploader: Maybe<DocumentUploader>;
  uploader_organization: Maybe<DocumentUploaderOrganization>;
  use_cases: Maybe<Array<UseCase>>;
};

export type DeleteSsoGroupRolePortalInput = {
  rolePortal: Scalars['String']['input'];
  ssoGroup: Scalars['String']['input'];
};

export type DeployedResource = {
  __typename?: 'DeployedResource';
  deployedAt: Scalars['Date']['output'];
  deployedBy: Maybe<User>;
  document: Document;
};

export type DeploymentAvailability = {
  __typename?: 'DeploymentAvailability';
  availableCount: Scalars['Int']['output'];
  capacity: Scalars['Int']['output'];
  id: Scalars['ID']['output'];
  region: DeploymentRequestPlatformRegion;
};

export type DeploymentRequest = Node & {
  __typename?: 'DeploymentRequest';
  activity_sector: Maybe<DeploymentRequestActivitySector>;
  cancellation_date: Maybe<Scalars['Date']['output']>;
  cancellation_reason: Maybe<Scalars['String']['output']>;
  cancellation_user_email: Maybe<Scalars['String']['output']>;
  children: Maybe<Array<DeploymentRequest>>;
  counts_in_orga_quota: Scalars['Boolean']['output'];
  end_date: Maybe<Scalars['Date']['output']>;
  hub_status: DeploymentRequestHubStatus;
  id: Scalars['ID']['output'];
  job_title: Maybe<DeploymentRequestJobTitle>;
  ordering: Scalars['Int']['output'];
  organization_name: Maybe<Scalars['String']['output']>;
  organization_requester_id: Scalars['OrganizationId']['output'];
  parent_id: Maybe<Scalars['DeploymentRequestId']['output']>;
  platform_id: Maybe<Scalars['String']['output']>;
  platform_identifier: Maybe<PlatformIdentifier>;
  platform_url: Maybe<Scalars['String']['output']>;
  region: DeploymentRequestPlatformRegion;
  registered_platform: Maybe<RegisteredPlatform>;
  request_date: Scalars['Date']['output'];
  requester_email: Maybe<Scalars['String']['output']>;
  service_instance: Maybe<ServiceInstance>;
  service_instance_id: Scalars['ServiceInstanceId']['output'];
  start_date: Maybe<Scalars['Date']['output']>;
  type: DeploymentRequestDeploymentType;
  url: Maybe<Scalars['String']['output']>;
  use_case: Maybe<DeploymentRequestUseCase>;
};

export enum DeploymentRequestActivitySector {
  ComputerGames = 'computer_games',
  ComputerNetworkSecurity = 'computer_network_security',
  ComputerSoftware = 'computer_software',
  DefenseSpace = 'defense_space',
  Entertainment = 'entertainment',
  FinancialServices = 'financial_services',
  GovernmentAdministration = 'government_administration',
  GovernmentRelations = 'government_relations',
  HigherEducation = 'higher_education',
  HospitalHealthCare = 'hospital_health_care',
  Hospitality = 'hospitality',
  InformationTechnology = 'information_technology',
  Insurance = 'insurance',
  LegalServices = 'legal_services',
  LuxuryGoodsJewelry = 'luxury_goods_jewelry',
  ManagementConsulting = 'management_consulting',
  MarketingAdvertising = 'marketing_advertising',
  Military = 'military',
  NonProfit = 'non_profit',
  OilEnergy = 'oil_energy',
  Pharmaceuticals = 'pharmaceuticals',
  Photography = 'photography',
  Retail = 'retail',
  SecurityInvestigations = 'security_investigations',
  Semiconductors = 'semiconductors',
  Telecommunications = 'telecommunications',
  Transportation = 'transportation',
  Utilities = 'utilities',
  Wireless = 'wireless'
}

export type DeploymentRequestConnection = {
  __typename?: 'DeploymentRequestConnection';
  edges: Array<DeploymentRequestEdge>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export enum DeploymentRequestDeploymentType {
  Bundle = 'bundle',
  Trial = 'trial'
}

export type DeploymentRequestEdge = {
  __typename?: 'DeploymentRequestEdge';
  cursor: Scalars['String']['output'];
  node: DeploymentRequest;
};

export type DeploymentRequestFilter = {
  key: InputMaybe<DeploymentRequestFilterKey>;
  value: Array<Scalars['String']['input']>;
};

export enum DeploymentRequestFilterKey {
  ActualState = 'actual_state',
  HubStatus = 'hub_status',
  ParentId = 'parent_id',
  PlatformIdentifier = 'platform_identifier',
  Region = 'region',
  TargetState = 'target_state',
  Type = 'type'
}

export enum DeploymentRequestHubStatus {
  Active = 'active',
  Cancelled = 'cancelled',
  Expired = 'expired',
  Failed = 'failed',
  Pending = 'pending',
  Provisioning = 'provisioning',
  Queued = 'queued'
}

export enum DeploymentRequestJobTitle {
  ApplicationSecuritySpecialist = 'application_security_specialist',
  CLevel = 'c_level',
  Ceo = 'ceo',
  CisoCsoCio = 'ciso_cso_cio',
  CloudSecuritySpecialist = 'cloud_security_specialist',
  Consultant = 'consultant',
  CybersecurityArchitect = 'cybersecurity_architect',
  CybersecurityEngineer = 'cybersecurity_engineer',
  CybersecurityTeamLead = 'cybersecurity_team_lead',
  DfirSpecialist = 'dfir_specialist',
  DirectorHeadCybersecurity = 'director_head_cybersecurity',
  GeneralManagerVp = 'general_manager_vp',
  GrcSpecialist = 'grc_specialist',
  IamSpecialist = 'iam_specialist',
  Other = 'other',
  PenetrationTester = 'penetration_tester',
  SocAnalyst = 'soc_analyst',
  ThreatIntelligenceAnalyst = 'threat_intelligence_analyst',
  VulnerabilityAnalyst = 'vulnerability_analyst'
}

export enum DeploymentRequestOrdering {
  CancellationDate = 'cancellation_date',
  CancellationReason = 'cancellation_reason',
  CancellationUserEmail = 'cancellation_user_email',
  EndDate = 'end_date',
  HubStatus = 'hub_status',
  Ordering = 'ordering',
  OrganizationName = 'organization_name',
  Region = 'region',
  RequestDate = 'request_date',
  RequesterEmail = 'requester_email',
  StartDate = 'start_date'
}

export enum DeploymentRequestPlatformRegion {
  ApacAu = 'apac_au',
  ApacSg = 'apac_sg',
  EuWest = 'eu_west',
  UsEast = 'us_east'
}

export enum DeploymentRequestPlatformState {
  Active = 'active',
  Provisioning = 'provisioning',
  Removed = 'removed',
  Removing = 'removing',
  Unprovisioned = 'unprovisioned'
}

export enum DeploymentRequestSource {
  OpenaevDemo = 'openaev_demo',
  OpenctiDemo = 'opencti_demo',
  Xtmhub = 'xtmhub'
}

export enum DeploymentRequestUseCase {
  AttackSimulation = 'attack_simulation',
  CentralizingKnowledge = 'centralizing_knowledge',
  CrisisSimulation = 'crisis_simulation',
  DetectionEngineering = 'detection_engineering',
  HostingThreatCommunity = 'hosting_threat_community',
  IncidentResponse = 'incident_response',
  OaevAtomicTesting = 'oaev_atomic_testing',
  OaevAttackSimulation = 'oaev_attack_simulation',
  OaevCtemFramework = 'oaev_ctem_framework',
  OaevOpenctiCoverage = 'oaev_opencti_coverage',
  OaevPenetrationTesting = 'oaev_penetration_testing',
  OaevPlatformValidation = 'oaev_platform_validation',
  OaevPurpleTeam = 'oaev_purple_team',
  OaevTabletopExercise = 'oaev_tabletop_exercise',
  SecurityStack = 'security_stack',
  SharingKnowledge = 'sharing_knowledge',
  StrategicReporting = 'strategic_reporting',
  TechnicalReporting = 'technical_reporting',
  ThreatHunting = 'threat_hunting',
  ThreatProfilingCti = 'threat_profiling_cti',
  ThreatProfilingFaml = 'threat_profiling_faml',
  ThreatProfilingFimi = 'threat_profiling_fimi',
  ThreatProfilingLeo = 'threat_profiling_leo',
  VulnerabilityManagement = 'vulnerability_management'
}

export type Document = {
  children_documents: Maybe<Array<ShareableResource>>;
  created_at: Scalars['Date']['output'];
  description: Maybe<Scalars['String']['output']>;
  download_number: Maybe<Scalars['Int']['output']>;
  file_name: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  meta_description: Maybe<Scalars['String']['output']>;
  name: Maybe<Scalars['String']['output']>;
  service_instance: Maybe<ServiceInstance>;
  service_instance_id: Maybe<Scalars['ServiceInstanceId']['output']>;
  share_number: Maybe<Scalars['Int']['output']>;
  short_description: Maybe<Scalars['String']['output']>;
  slug: Maybe<Scalars['String']['output']>;
  status: DocumentStatus;
  subscription: Maybe<SubscriptionModel>;
  type: Scalars['String']['output'];
  updated_at: Maybe<Scalars['Date']['output']>;
  updater_id: Maybe<Scalars['String']['output']>;
  uploader: Maybe<DocumentUploader>;
  uploader_organization: Maybe<DocumentUploaderOrganization>;
  use_cases: Maybe<Array<UseCase>>;
};

export type DocumentConnection = {
  __typename?: 'DocumentConnection';
  edges: Array<DocumentEdge>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export type DocumentEdge = {
  __typename?: 'DocumentEdge';
  cursor: Scalars['String']['output'];
  node: Document;
};

export enum DocumentImageType {
  Image = 'image',
  Logo = 'logo'
}

export type DocumentMetadata = {
  key: DocumentMetadataKeyCode;
  value: Scalars['String']['input'];
};

export enum DocumentMetadataKeyCode {
  AdditionalProperties = 'additional_properties',
  BlogpostUrl = 'blogpost_url',
  ConfigSchema = 'config_schema',
  Contact = 'contact',
  ContainerImage = 'container_image',
  DatasheetUrl = 'datasheet_url',
  DemoUrl = 'demo_url',
  EntityTypes = 'entity_types',
  FeedUrl = 'feed_url',
  GithubUrl = 'github_url',
  ImageName = 'image_name',
  ImageType = 'image_type',
  IntegrationType = 'integration_type',
  LastVerifiedDate = 'last_verified_date',
  LicenseType = 'license_type',
  ManagerSupported = 'manager_supported',
  ManifestFragmentId = 'manifest_fragment_id',
  MinimumDeployableVersion = 'minimum_deployable_version',
  MinimumDeployableVersionPadded = 'minimum_deployable_version_padded',
  PlaybookSupported = 'playbook_supported',
  ProductVersion = 'product_version',
  SolutionCategories = 'solution_categories',
  SourceCode = 'source_code',
  SubscriptionLink = 'subscription_link',
  VendorUrl = 'vendor_url',
  Verified = 'verified',
  VersionPadded = 'version_padded'
}

export enum DocumentOrdering {
  CreatedAt = 'created_at',
  Description = 'description',
  FileName = 'file_name',
  Name = 'name',
  UpdatedAt = 'updated_at'
}

export enum DocumentSourceType {
  External = 'external',
  Internal = 'internal'
}

export enum DocumentStatus {
  Draft = 'draft',
  InValidation = 'in_validation',
  Published = 'published'
}

/** The publisher of a document, with the details the catalog displays. */
export type DocumentUploader = Node & {
  __typename?: 'DocumentUploader';
  /** Label of the author selector: set for a caller who can edit the document, null otherwise. */
  email: Maybe<Scalars['String']['output']>;
  first_name: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  last_name: Maybe<Scalars['String']['output']>;
  picture: Maybe<Scalars['String']['output']>;
};

/** The organization that publishes a document, with the details the catalog displays. */
export type DocumentUploaderOrganization = Node & {
  __typename?: 'DocumentUploaderOrganization';
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  personal_space: Scalars['Boolean']['output'];
};

export type EditMeUserInput = {
  country: InputMaybe<Scalars['String']['input']>;
  first_name: InputMaybe<Scalars['String']['input']>;
  last_name: InputMaybe<Scalars['String']['input']>;
  selected_language: InputMaybe<Scalars['String']['input']>;
};

export type EditSeoServiceInstanceInput = {
  meta_description: Scalars['String']['input'];
  meta_title: Scalars['String']['input'];
};

export type EditSolutionCategoryInput = {
  name: InputMaybe<Scalars['String']['input']>;
  product: InputMaybe<Array<FiligranProduct>>;
};

export type EditUseCaseInput = {
  color: InputMaybe<Scalars['String']['input']>;
  name: InputMaybe<Scalars['String']['input']>;
  product: InputMaybe<Array<FiligranProduct>>;
};

export type EditUserCapabilitiesInput = {
  capabilities: InputMaybe<Array<Scalars['String']['input']>>;
};

export enum EditionType {
  CommunityEdition = 'community_edition',
  EnterpriseEdition = 'enterprise_edition',
  PartialEe = 'partial_ee'
}

/**
 * Either publicKey (OpenCTI, XTM One: the key of the whole instance, sent with the platform token headers and an
 * assertion signed with that key in the XTM-Hub-Platform-Assertion header), or tenants (OpenAEV: one key per tenant,
 * each with its own token and proof). platformId defaults to the XTM-Hub-Platform-Id header.
 */
export type EnrollPlatformKeyInput = {
  platformId: InputMaybe<Scalars['String']['input']>;
  publicKey: InputMaybe<PlatformPublicKeyInput>;
  tenants: InputMaybe<Array<EnrollPlatformKeyTenantInput>>;
};

/** status answers an enrollment of publicKey, tenants an enrollment of tenants, in the order sent. */
export type EnrollPlatformKeyResponse = {
  __typename?: 'EnrollPlatformKeyResponse';
  status: Maybe<PlatformKeyEnrollmentStatus>;
  tenants: Maybe<Array<TenantKeyEnrollment>>;
};

/**
 * The key of one OpenAEV tenant, with the token of its registration and a proof of possession: an assertion signed with
 * that key, whose tenant_id is the tenant.
 */
export type EnrollPlatformKeyTenantInput = {
  assertion: Scalars['String']['input'];
  publicKey: PlatformPublicKeyInput;
  tenantId: Scalars['String']['input'];
  token: Scalars['String']['input'];
};

export type Epic = Node & {
  __typename?: 'Epic';
  active: Scalars['Boolean']['output'];
  created_at: Scalars['Date']['output'];
  description: Scalars['String']['output'];
  edition_type: EditionType;
  epic_type: EpicType;
  expected_value: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  problem_to_solve: Scalars['String']['output'];
  products: Array<FiligranProduct>;
  proposed_solution: Scalars['String']['output'];
  short_description: Scalars['String']['output'];
  slack_link: Maybe<Scalars['String']['output']>;
  timeline: Timeline;
  title: Scalars['String']['output'];
  updated_at: Maybe<Scalars['Date']['output']>;
};

export type EpicConnection = {
  __typename?: 'EpicConnection';
  edges: Array<EpicEdge>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export type EpicCountPerTimeline = {
  __typename?: 'EpicCountPerTimeline';
  count: Scalars['Int']['output'];
  timeline: Timeline;
};

export type EpicEdge = {
  __typename?: 'EpicEdge';
  cursor: Scalars['String']['output'];
  node: Epic;
};

export enum EpicOrdering {
  Title = 'title'
}

export enum EpicType {
  Integration = 'integration',
  Other = 'other'
}

export type Facet = {
  __typename?: 'Facet';
  entity_type: Array<FacetBucket>;
  integration_type: Array<FacetBucket>;
  license_type: Array<FacetBucket>;
  manager_supported: Array<FacetBucket>;
  product_version: Array<FacetBucket>;
  solution_category: Array<FacetBucket>;
  use_case: Array<FacetBucket>;
  verified: Array<FacetBucket>;
};

export type FacetBucket = {
  __typename?: 'FacetBucket';
  count: Scalars['Int']['output'];
  value: Scalars['String']['output'];
};

export enum FeatureFlag {
  DecouplingConnectors = 'DECOUPLING_CONNECTORS',
  Dummy = 'DUMMY',
  ProductRelease = 'PRODUCT_RELEASE'
}

export enum FiligranProduct {
  Openaev = 'openaev',
  Opencrq = 'opencrq',
  Opencti = 'opencti',
  Xtmhub = 'xtmhub',
  Xtmone = 'xtmone'
}

export type Filter = {
  key: FilterKey;
  value: Array<Scalars['String']['input']>;
};

export enum FilterKey {
  EntityType = 'entity_type',
  FeedUrl = 'feed_url',
  IntegrationType = 'integration_type',
  Label = 'label',
  LicenseType = 'license_type',
  ManagerSupported = 'manager_supported',
  OrganizationId = 'organization_id',
  PersonalSpace = 'personal_space',
  ProductVersion = 'product_version',
  Slug = 'slug',
  SolutionCategory = 'solution_category',
  Verified = 'verified'
}

export type GenericServiceCapability = Node & {
  __typename?: 'GenericServiceCapability';
  id: Scalars['ID']['output'];
  name: Maybe<Scalars['String']['output']>;
};

export type GiveDeploymentFeedbackInput = {
  answer: HasRepliedSatisfaction;
  deploymentRequestId: Scalars['DeploymentRequestId']['input'];
  justification: InputMaybe<Scalars['String']['input']>;
};

export enum HasRepliedSatisfaction {
  Closed = 'closed',
  No = 'no',
  Yes = 'yes'
}

export type Integration = {
  blogpost_url: Maybe<Scalars['String']['output']>;
  children_documents: Maybe<Array<ShareableResource>>;
  created_at: Scalars['Date']['output'];
  datasheet_url: Maybe<Scalars['String']['output']>;
  demo_url: Maybe<Scalars['String']['output']>;
  description: Maybe<Scalars['String']['output']>;
  download_number: Maybe<Scalars['Int']['output']>;
  file_name: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  integration_type: IntegrationType;
  license_type: Maybe<LicenseType>;
  meta_description: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  remover_id: Maybe<Scalars['ID']['output']>;
  service_instance: Maybe<ServiceInstance>;
  service_instance_id: Maybe<Scalars['ServiceInstanceId']['output']>;
  share_number: Maybe<Scalars['Int']['output']>;
  short_description: Maybe<Scalars['String']['output']>;
  slug: Scalars['String']['output'];
  solution_categories: Maybe<Array<SolutionCategory>>;
  status: DocumentStatus;
  subscription: Maybe<SubscriptionModel>;
  type: Scalars['String']['output'];
  updated_at: Maybe<Scalars['Date']['output']>;
  updater_id: Maybe<Scalars['String']['output']>;
  uploader: Maybe<DocumentUploader>;
  uploader_organization: Maybe<DocumentUploaderOrganization>;
  use_cases: Maybe<Array<UseCase>>;
};

export type IntegrationHack = Document & Integration & Node & {
  __typename?: 'IntegrationHack';
  blogpost_url: Maybe<Scalars['String']['output']>;
  children_documents: Maybe<Array<ShareableResource>>;
  created_at: Scalars['Date']['output'];
  datasheet_url: Maybe<Scalars['String']['output']>;
  demo_url: Maybe<Scalars['String']['output']>;
  description: Maybe<Scalars['String']['output']>;
  download_number: Maybe<Scalars['Int']['output']>;
  file_name: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  integration_type: IntegrationType;
  license_type: Maybe<LicenseType>;
  meta_description: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  remover_id: Maybe<Scalars['ID']['output']>;
  service_instance: Maybe<ServiceInstance>;
  service_instance_id: Maybe<Scalars['ServiceInstanceId']['output']>;
  share_number: Maybe<Scalars['Int']['output']>;
  short_description: Maybe<Scalars['String']['output']>;
  slug: Scalars['String']['output'];
  solution_categories: Maybe<Array<SolutionCategory>>;
  status: DocumentStatus;
  subscription: Maybe<SubscriptionModel>;
  type: Scalars['String']['output'];
  updated_at: Maybe<Scalars['Date']['output']>;
  updater_id: Maybe<Scalars['String']['output']>;
  uploader: Maybe<DocumentUploader>;
  uploader_organization: Maybe<DocumentUploaderOrganization>;
  use_cases: Maybe<Array<UseCase>>;
};

export enum IntegrationType {
  Connector = 'connector',
  CsvFeed = 'csv_feed',
  RssFeed = 'rss_feed',
  Stream = 'stream',
  TaxiiFeed = 'taxii_feed',
  ThirdPartyIntegration = 'third_party_integration'
}

export type IsPlatformRegisteredInput = {
  platformId: Scalars['String']['input'];
  tenantId: InputMaybe<Scalars['String']['input']>;
};

export type IsPlatformRegisteredOrganization = Node & {
  __typename?: 'IsPlatformRegisteredOrganization';
  id: Scalars['ID']['output'];
};

export type IsPlatformRegisteredResponse = {
  __typename?: 'IsPlatformRegisteredResponse';
  organization: Maybe<IsPlatformRegisteredOrganization>;
  platformTitle: Maybe<Scalars['String']['output']>;
  status: PlatformRegistrationStatus;
};

export type LastDeployedOverview = {
  __typename?: 'LastDeployedOverview';
  resources: Array<DeployedResource>;
};

export enum LicenseType {
  Commercial = 'Commercial',
  Free = 'Free'
}

export type LoadDocumentFacetInput = {
  documentType: InputMaybe<Scalars['String']['input']>;
  logicalFilters: InputMaybe<LogicalFilterInput>;
  restrictToPublishedDocuments: InputMaybe<Scalars['Boolean']['input']>;
  searchTerm: InputMaybe<Scalars['String']['input']>;
  serviceInstanceId: Scalars['ServiceInstanceId']['input'];
};

export enum Locale {
  En = 'en',
  Fr = 'fr',
  Ja = 'ja'
}

export type LogicalFilterInput = {
  children: InputMaybe<Array<LogicalFilterInput>>;
  leaf: InputMaybe<Filter>;
  operator: InputMaybe<LogicalOperator>;
};

export enum LogicalOperator {
  And = 'AND',
  Or = 'OR'
}

export type ManifestFragmentInput = {
  additional_properties: Scalars['JSON']['input'];
  config_schema: Scalars['JSON']['input'];
  contact: InputMaybe<Scalars['String']['input']>;
  description: Scalars['String']['input'];
  id: Scalars['String']['input'];
  image_name: Scalars['String']['input'];
  image_type: Scalars['String']['input'];
  integration_type: Scalars['String']['input'];
  last_verified_date: InputMaybe<Scalars['String']['input']>;
  license_type: InputMaybe<LicenseType>;
  logo: Scalars['String']['input'];
  manager_supported: Scalars['Boolean']['input'];
  min_version: Scalars['String']['input'];
  platform: Scalars['String']['input'];
  short_description: Scalars['String']['input'];
  slug: Scalars['String']['input'];
  solution_categories: Array<Scalars['String']['input']>;
  source_code: Scalars['String']['input'];
  subscription_link: InputMaybe<Scalars['String']['input']>;
  title: Scalars['String']['input'];
  use_cases: Array<Scalars['String']['input']>;
  verified: InputMaybe<Scalars['Boolean']['input']>;
  version: Scalars['String']['input'];
};

export enum ManifestType {
  Connector = 'connector'
}

export type MeUserSubscription = {
  __typename?: 'MeUserSubscription';
  delete: Maybe<User>;
  edit: Maybe<User>;
};

export type MergeEvent = Node & {
  __typename?: 'MergeEvent';
  from: Scalars['ID']['output'];
  id: Scalars['ID']['output'];
  target: Scalars['ID']['output'];
};

export enum MetricType {
  EsUsedSize = 'es_used_size',
  PostgresUsedSize = 'postgres_used_size',
  S3UsedSize = 's3_used_size',
  SlaAvailability = 'sla_availability',
  SlaResponseTime = 'sla_response_time'
}

export type Mutation = {
  __typename?: 'Mutation';
  acceptPendingUserInOrganization: Maybe<User>;
  addCapabilitiesToUserServices: Maybe<Array<Maybe<UserService>>>;
  addOrganization: Maybe<Organization>;
  addRolePortal: RolePortal;
  addSSOGroupRolePortal: SsoGroupRolePortal;
  addServicePicture: Maybe<ServiceInstance>;
  addSolutionCategory: SolutionCategory;
  addSubscriptionCapability: Array<SubscriptionModel>;
  addUseCase: UseCase;
  addUser: Maybe<User>;
  addUserService: Maybe<Array<Maybe<UserService>>>;
  addUsersToBundleGroups: Array<BundleUserServiceGroup>;
  adminAddUser: Maybe<User>;
  adminCancelDeploymentRequest: Maybe<DeploymentRequest>;
  adminEditUser: User;
  /** Unregisters a platform without being a member of its organization. Does nothing on an inactive registration. */
  adminUnregisterPlatform: Success;
  autoRegisterPlatform: Success;
  bulkAcceptPendingUserInOrganization: Maybe<Success>;
  bulkRemovePendingUserFromOrganization: Maybe<Success>;
  cancelDeploymentRequest: Maybe<DeploymentRequest>;
  changeSelectedOrganization: Maybe<User>;
  consumeProvisionedNewsFeedItems: ConsumeProvisionedNewsFeedItemsResponse;
  contactUs: Success;
  createApiToken: CreatedApiToken;
  createCompetitor: Competitor;
  createDeploymentRequest: DeploymentRequest;
  createDocument: Document;
  createEpic: Epic;
  createProductRelease: ProductRelease;
  createSubscriptions: Array<SubscriptionModel>;
  createVotableFeature: VotableFeature;
  createVotingRound: VotingRound;
  deleteCompetitor: Competitor;
  deleteDocument: Document;
  deleteEpic: Maybe<Epic>;
  deleteNewsFeedItem: Scalars['Boolean']['output'];
  deleteOrganization: Maybe<Organization>;
  deleteRolePortal: RolePortal;
  deleteSSOGroupRolePortal: SsoGroupRolePortal;
  deleteSolutionCategory: SolutionCategory;
  deleteSubscriptions: Array<SubscriptionModel>;
  deleteUseCase: UseCase;
  deleteUser: User;
  deleteUserServices: Maybe<Array<Maybe<UserService>>>;
  deleteVotableFeature: VotableFeature;
  deleteVotingRound: VotingRound;
  discardContentTranslationDrafts: Scalars['Int']['output'];
  editMeUser: User;
  editOrganization: Maybe<Organization>;
  editSeoServiceInstance: SeoServiceInstanceMetadata;
  editSolutionCategory: SolutionCategory;
  editUseCase: UseCase;
  editUserCapabilities: User;
  editUserService: Maybe<UserService>;
  /** Trades the platform token of a registration for the public key the platform proves it holds. Safe to repeat. */
  enrollPlatformKey: EnrollPlatformKeyResponse;
  frontendErrorLog: Maybe<Scalars['Boolean']['output']>;
  generateManifest: Success;
  giveDeploymentFeedback: Success;
  incrementShareNumberDocument: Document;
  ingestManifestFragments: Success;
  login: Maybe<User>;
  logout: Scalars['ID']['output'];
  newProductVersion: Success;
  publishContentTranslationDrafts: Array<ContentTranslationEntry>;
  publishProductRelease: ProductRelease;
  purgeSaasManagerInstances: SaasManagerSyncResult;
  refreshPlatformRegistrationConnectivityStatus: RefreshPlatformRegistrationConnectivityStatusResponse;
  refreshPlatformRegistrationConnectivityStatusAllTenants: RefreshPlatformRegistrationConnectivityStatusAllTenantsResponse;
  refreshPlatformRegistrationConnectivityStatusSingleTenant: RefreshPlatformRegistrationConnectivityStatusResponse;
  refreshUserPlatformToken: RefreshUserPlatformTokenResponse;
  registerPlatform: RegistrationResponse;
  removePendingUserFromOrganization: Maybe<User>;
  removeUserFromOrganization: Maybe<User>;
  removeUsersFromBundleGroups: Array<Scalars['UserId']['output']>;
  reorderDeploymentRequestInQueue: Success;
  requestTransferPersonalSpace: Success;
  resetPassword: Success;
  /** The owner, or an administrator of the token's organization, revokes it */
  revokeApiToken: ApiToken;
  saveContentTranslationDraft: Array<ContentTranslationEntry>;
  sendTelemetryEvent: Maybe<SendTelemetryMutation>;
  setVotingRoundStatus: Array<VotingRound>;
  shareProductReleaseSection: ProductReleaseSection;
  transferPersonalSpace: Success;
  unregisterPlatform: Success;
  updateBundleUserGroups: Array<BundleUserServiceGroup>;
  updateCompetitor: Competitor;
  updateDeploymentQuotaCapacity: Success;
  updateDeploymentRequest: PlatformDeploymentRequest;
  updateDocument: Document;
  updateEpic: Epic;
  updatePlatformServiceMetadata: Maybe<RegisteredPlatform>;
  updateProductReleaseMarketing: ProductRelease;
  updateProductReleaseSection: ProductReleaseSection;
  updateRolePortal: RolePortal;
  updateSSOGroupRolePortal: SsoGroupRolePortal;
  updateServiceGroups: Array<ServiceGroup>;
  updateSubscription: Maybe<SubscriptionModel>;
  updateVotableFeature: VotableFeature;
  updateVotingRound: VotingRound;
  uploadProductReleaseMarketingImage: Scalars['String']['output'];
  uploadProductReleaseSectionImage: Scalars['String']['output'];
  uploadUserPicture: User;
  upsertSaasManagerInstances: SaasManagerSyncResult;
  voteForFeature: Array<VotableFeature>;
};


export type MutationAcceptPendingUserInOrganizationArgs = {
  organization_id: Scalars['OrganizationId']['input'];
  user_id: Scalars['UserId']['input'];
};


export type MutationAddCapabilitiesToUserServicesArgs = {
  input: UserServicesAddCapabilitiesInput;
  service_instance_id: Scalars['ServiceInstanceId']['input'];
};


export type MutationAddOrganizationArgs = {
  input: OrganizationInput;
};


export type MutationAddRolePortalArgs = {
  input: AddRolePortalInput;
};


export type MutationAddSsoGroupRolePortalArgs = {
  input: AddSsoGroupRolePortalInput;
};


export type MutationAddServicePictureArgs = {
  document: InputMaybe<Scalars['Upload']['input']>;
  isLogo: Scalars['Boolean']['input'];
  serviceInstanceId: Scalars['ServiceInstanceId']['input'];
};


export type MutationAddSolutionCategoryArgs = {
  input: AddSolutionCategoryInput;
};


export type MutationAddSubscriptionCapabilityArgs = {
  input: AddSubscriptionCapabilityInput;
};


export type MutationAddUseCaseArgs = {
  input: AddUseCaseInput;
};


export type MutationAddUserArgs = {
  input: AddUserInput;
};


export type MutationAddUserServiceArgs = {
  input: UserServiceAddInput;
  service_instance_id: Scalars['ServiceInstanceId']['input'];
};


export type MutationAddUsersToBundleGroupsArgs = {
  input: AddUsersToBundleGroupsInput;
  serviceInstanceId: Scalars['ServiceInstanceId']['input'];
};


export type MutationAdminAddUserArgs = {
  input: AdminAddUserInput;
};


export type MutationAdminCancelDeploymentRequestArgs = {
  deploymentRequestId: Scalars['DeploymentRequestId']['input'];
};


export type MutationAdminEditUserArgs = {
  id: Scalars['ID']['input'];
  input: AdminEditUserInput;
};


export type MutationAdminUnregisterPlatformArgs = {
  serviceInstanceId: Scalars['ServiceInstanceId']['input'];
};


export type MutationAutoRegisterPlatformArgs = {
  input: InputMaybe<AutoRegisterPlatformInput>;
  platform: InputMaybe<PlatformInput>;
};


export type MutationBulkAcceptPendingUserInOrganizationArgs = {
  input: BulkPendingUserFromOrganizationInput;
};


export type MutationBulkRemovePendingUserFromOrganizationArgs = {
  input: BulkPendingUserFromOrganizationInput;
};


export type MutationCancelDeploymentRequestArgs = {
  cancellationReason: InputMaybe<Scalars['String']['input']>;
  deploymentRequestId: Scalars['DeploymentRequestId']['input'];
};


export type MutationChangeSelectedOrganizationArgs = {
  organization_id: Scalars['OrganizationId']['input'];
};


export type MutationContactUsArgs = {
  deploymentRequestType: InputMaybe<DeploymentRequestDeploymentType>;
  message: InputMaybe<Scalars['String']['input']>;
  platformId: InputMaybe<Scalars['ID']['input']>;
  platformIdentifier: InputMaybe<PlatformIdentifier>;
};


export type MutationCreateApiTokenArgs = {
  input: CreateApiTokenInput;
};


export type MutationCreateCompetitorArgs = {
  input: CreateCompetitorInput;
};


export type MutationCreateDeploymentRequestArgs = {
  input: CreateDeploymentRequestInput;
};


export type MutationCreateDocumentArgs = {
  images: InputMaybe<Array<Scalars['Upload']['input']>>;
  input: CreateDocumentInput;
  logo: InputMaybe<Scalars['Upload']['input']>;
  metadata: Array<DocumentMetadata>;
  serviceInstanceId: Scalars['ServiceInstanceId']['input'];
  sourceDocument: InputMaybe<Scalars['Upload']['input']>;
};


export type MutationCreateEpicArgs = {
  input: CreateEpicInput;
};


export type MutationCreateSubscriptionsArgs = {
  input: CreateSubscriptionsInput;
};


export type MutationCreateVotableFeatureArgs = {
  document: InputMaybe<Array<Scalars['Upload']['input']>>;
  input: CreateVotableFeatureInput;
};


export type MutationCreateVotingRoundArgs = {
  input: CreateVotingRoundInput;
};


export type MutationDeleteCompetitorArgs = {
  id: Scalars['CompetitorId']['input'];
};


export type MutationDeleteDocumentArgs = {
  documentId: Scalars['DocumentId']['input'];
  service_instance_id: Scalars['ServiceInstanceId']['input'];
};


export type MutationDeleteEpicArgs = {
  id: Scalars['ID']['input'];
};


export type MutationDeleteNewsFeedItemArgs = {
  id: Scalars['NewsFeedItemId']['input'];
};


export type MutationDeleteOrganizationArgs = {
  id: Scalars['ID']['input'];
};


export type MutationDeleteRolePortalArgs = {
  name: Scalars['String']['input'];
};


export type MutationDeleteSsoGroupRolePortalArgs = {
  input: DeleteSsoGroupRolePortalInput;
};


export type MutationDeleteSolutionCategoryArgs = {
  id: Scalars['ID']['input'];
};


export type MutationDeleteSubscriptionsArgs = {
  subscription_ids: Array<Scalars['SubscriptionId']['input']>;
};


export type MutationDeleteUseCaseArgs = {
  id: Scalars['ID']['input'];
};


export type MutationDeleteUserArgs = {
  id: Scalars['ID']['input'];
};


export type MutationDeleteUserServicesArgs = {
  input: UserServicesDeleteInput;
  service_instance_id: Scalars['ServiceInstanceId']['input'];
};


export type MutationDeleteVotableFeatureArgs = {
  id: Scalars['VotableFeatureId']['input'];
};


export type MutationDeleteVotingRoundArgs = {
  id: Scalars['VotingRoundId']['input'];
};


export type MutationEditMeUserArgs = {
  input: EditMeUserInput;
};


export type MutationEditOrganizationArgs = {
  id: Scalars['ID']['input'];
  input: OrganizationInput;
};


export type MutationEditSeoServiceInstanceArgs = {
  input: EditSeoServiceInstanceInput;
  language: Locale;
  service_instance_id: Scalars['ServiceInstanceId']['input'];
};


export type MutationEditSolutionCategoryArgs = {
  id: Scalars['ID']['input'];
  input: EditSolutionCategoryInput;
};


export type MutationEditUseCaseArgs = {
  id: Scalars['ID']['input'];
  input: EditUseCaseInput;
};


export type MutationEditUserCapabilitiesArgs = {
  id: Scalars['ID']['input'];
  input: EditUserCapabilitiesInput;
};


export type MutationEditUserServiceArgs = {
  input: UserServiceEditInput;
  service_instance_id: Scalars['ServiceInstanceId']['input'];
};


export type MutationEnrollPlatformKeyArgs = {
  input: EnrollPlatformKeyInput;
};


export type MutationFrontendErrorLogArgs = {
  codeStack: InputMaybe<Scalars['String']['input']>;
  componentStack: InputMaybe<Scalars['String']['input']>;
  message: Scalars['String']['input'];
};


export type MutationGenerateManifestArgs = {
  product: PlatformIdentifier;
  type: ManifestType;
  version: Scalars['String']['input'];
};


export type MutationGiveDeploymentFeedbackArgs = {
  input: GiveDeploymentFeedbackInput;
};


export type MutationIncrementShareNumberDocumentArgs = {
  documentId: Scalars['DocumentId']['input'];
};


export type MutationIngestManifestFragmentsArgs = {
  manifestFragments: Array<ManifestFragmentInput>;
};


export type MutationLoginArgs = {
  email: Scalars['String']['input'];
  password: InputMaybe<Scalars['String']['input']>;
};


export type MutationNewProductVersionArgs = {
  product: FiligranProduct;
  releasedAt: InputMaybe<Scalars['Date']['input']>;
  version: Scalars['String']['input'];
};


export type MutationPublishProductReleaseArgs = {
  description: Scalars['String']['input'];
  id: Scalars['ID']['input'];
  title: Scalars['String']['input'];
};


export type MutationPurgeSaasManagerInstancesArgs = {
  before: Scalars['Date']['input'];
};


export type MutationRefreshPlatformRegistrationConnectivityStatusArgs = {
  input: RefreshPlatformRegistrationConnectivityStatusInput;
};


export type MutationRefreshPlatformRegistrationConnectivityStatusAllTenantsArgs = {
  input: RefreshPlatformRegistrationConnectivityStatusAllTenantsInput;
};


export type MutationRefreshPlatformRegistrationConnectivityStatusSingleTenantArgs = {
  input: RefreshPlatformRegistrationConnectivityStatusSingleTenantInput;
};


export type MutationRegisterPlatformArgs = {
  input: RegisterPlatformInput;
};


export type MutationRemovePendingUserFromOrganizationArgs = {
  organization_id: Scalars['OrganizationId']['input'];
  user_id: Scalars['UserId']['input'];
};


export type MutationRemoveUserFromOrganizationArgs = {
  organization_id: Scalars['OrganizationId']['input'];
  user_id: Scalars['UserId']['input'];
};


export type MutationRemoveUsersFromBundleGroupsArgs = {
  serviceInstanceId: Scalars['ServiceInstanceId']['input'];
  userIds: Array<Scalars['UserId']['input']>;
};


export type MutationReorderDeploymentRequestInQueueArgs = {
  input: ReorderDeploymentRequestInQueueInput;
};


export type MutationRequestTransferPersonalSpaceArgs = {
  new_email: Scalars['String']['input'];
};


export type MutationRevokeApiTokenArgs = {
  id: Scalars['ApiTokenId']['input'];
};


export type MutationSaveContentTranslationDraftArgs = {
  input: UpsertContentTranslationInput;
};


export type MutationSetVotingRoundStatusArgs = {
  id: Scalars['VotingRoundId']['input'];
  status: VotingRoundStatus;
};


export type MutationShareProductReleaseSectionArgs = {
  id: Scalars['ID']['input'];
};


export type MutationTransferPersonalSpaceArgs = {
  requestId: Scalars['ID']['input'];
};


export type MutationUnregisterPlatformArgs = {
  input: UnregisterPlatformInput;
};


export type MutationUpdateBundleUserGroupsArgs = {
  input: UpdateBundleUserGroupsInput;
  serviceInstanceId: Scalars['ServiceInstanceId']['input'];
};


export type MutationUpdateCompetitorArgs = {
  input: UpdateCompetitorInput;
};


export type MutationUpdateDeploymentQuotaCapacityArgs = {
  input: UpdateDeploymentQuotaCapacityInput;
};


export type MutationUpdateDeploymentRequestArgs = {
  input: UpdateDeploymentRequestInput;
};


export type MutationUpdateDocumentArgs = {
  documentId: Scalars['DocumentId']['input'];
  existingImageIds: InputMaybe<Array<Scalars['DocumentId']['input']>>;
  images: InputMaybe<Array<Scalars['Upload']['input']>>;
  input: UpdateDocumentInput;
  logo: InputMaybe<Scalars['Upload']['input']>;
  metadata: Array<DocumentMetadata>;
  serviceInstanceId: Scalars['ServiceInstanceId']['input'];
  sourceDocument: InputMaybe<Scalars['Upload']['input']>;
};


export type MutationUpdateEpicArgs = {
  id: Scalars['ID']['input'];
  input: UpdateEpicInput;
};


export type MutationUpdatePlatformServiceMetadataArgs = {
  input: UpdatePlatformServiceMetadataInput;
};


export type MutationUpdateProductReleaseMarketingArgs = {
  description: Scalars['String']['input'];
  id: Scalars['ID']['input'];
  title: Scalars['String']['input'];
};


export type MutationUpdateProductReleaseSectionArgs = {
  description: Scalars['String']['input'];
  epicIds: Array<Scalars['ID']['input']>;
  id: Scalars['ID']['input'];
};


export type MutationUpdateRolePortalArgs = {
  input: UpdateRolePortalInput;
  name: Scalars['String']['input'];
};


export type MutationUpdateSsoGroupRolePortalArgs = {
  input: UpdateSsoGroupRolePortalInput;
  rolePortal: Scalars['String']['input'];
  ssoGroup: Scalars['String']['input'];
};


export type MutationUpdateServiceGroupsArgs = {
  input: UpdateServiceGroupsInput;
};


export type MutationUpdateSubscriptionArgs = {
  input: UpdateSubscriptionInput;
  subscription_id: Scalars['SubscriptionId']['input'];
};


export type MutationUpdateVotableFeatureArgs = {
  document: InputMaybe<Array<Scalars['Upload']['input']>>;
  id: Scalars['VotableFeatureId']['input'];
  input: UpdateVotableFeatureInput;
};


export type MutationUpdateVotingRoundArgs = {
  id: Scalars['VotingRoundId']['input'];
  input: UpdateVotingRoundInput;
};


export type MutationUploadProductReleaseMarketingImageArgs = {
  document: Scalars['Upload']['input'];
  id: Scalars['ID']['input'];
};


export type MutationUploadProductReleaseSectionImageArgs = {
  document: Scalars['Upload']['input'];
  id: Scalars['ID']['input'];
};


export type MutationUploadUserPictureArgs = {
  document: Scalars['Upload']['input'];
};


export type MutationUpsertSaasManagerInstancesArgs = {
  generatedAt: Scalars['Date']['input'];
  instances: Array<SaasManagerInstanceInput>;
};


export type MutationVoteForFeatureArgs = {
  feature_id: Scalars['VotableFeatureId']['input'];
};

export type NewsFeedItem = Node & {
  __typename?: 'NewsFeedItem';
  creation_date: Scalars['Date']['output'];
  id: Scalars['ID']['output'];
  is_deleted: Scalars['Boolean']['output'];
  metadata: Array<NewsFeedItemMetadata>;
  tags: Array<Scalars['String']['output']>;
  title: Scalars['String']['output'];
  type: NewsFeedItemType;
};

export type NewsFeedItemConnection = {
  __typename?: 'NewsFeedItemConnection';
  edges: Array<NewsFeedItemEdge>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export type NewsFeedItemEdge = {
  __typename?: 'NewsFeedItemEdge';
  cursor: Scalars['String']['output'];
  node: NewsFeedItem;
};

export type NewsFeedItemMetadata = {
  __typename?: 'NewsFeedItemMetadata';
  key: NewsFeedItemMetadataKey;
  value: Maybe<Scalars['String']['output']>;
};

export enum NewsFeedItemMetadataKey {
  AuthorNames = 'author_names',
  BlogPostSlug = 'blog_post_slug',
  Description = 'description',
  DocumentId = 'document_id',
  ImageAlt = 'image_alt',
  ImageUrl = 'image_url',
  ProductReleaseId = 'product_release_id',
  ProductVersion = 'product_version',
  ProductVersions = 'product_versions',
  ReadMinutes = 'read_minutes',
  UrlPath = 'url_path'
}

export enum NewsFeedItemType {
  BlogPost = 'BLOG_POST',
  GithubRelease = 'GITHUB_RELEASE',
  ProductRelease = 'PRODUCT_RELEASE',
  ResourceCustomDashboard = 'RESOURCE_CUSTOM_DASHBOARD',
  ResourceCustomView = 'RESOURCE_CUSTOM_VIEW',
  ResourceIntegration = 'RESOURCE_INTEGRATION',
  ResourcePlaybook = 'RESOURCE_PLAYBOOK',
  ResourceScenario = 'RESOURCE_SCENARIO'
}

export type NewsFeedRedirectInput = {
  platform_id: InputMaybe<Scalars['String']['input']>;
  platform_identifier: InputMaybe<PlatformIdentifier>;
  resource_id: InputMaybe<Scalars['DocumentId']['input']>;
  service_identifier: ServiceDefinitionIdentifier;
  utm_content: InputMaybe<NewsFeedUtmContent>;
};

export enum NewsFeedUtmContent {
  BlogPosts = 'blog_posts',
  CustomDashboard = 'custom_dashboard',
  CustomView = 'custom_view',
  Integration = 'integration',
  Other = 'other',
  Playbook = 'playbook',
  ProductRelease = 'product_release',
  Scenario = 'scenario'
}

export enum NewsFeedUtmMedium {
  Newsfeed = 'newsfeed'
}

export type Node = {
  id: Scalars['ID']['output'];
};

export type OneClickDeployInput = {
  platform_identifier: PlatformIdentifier;
  platform_service_instance_id: Scalars['ID']['input'];
  resource_id: Scalars['DocumentId']['input'];
  /** @deprecated Ignored: the title is read from the document */
  resource_title: InputMaybe<Scalars['String']['input']>;
  service_instance_id: Scalars['ServiceInstanceId']['input'];
};

export type OpenAevScenario = Document & Node & {
  __typename?: 'OpenAEVScenario';
  children_documents: Maybe<Array<ShareableResource>>;
  created_at: Scalars['Date']['output'];
  description: Maybe<Scalars['String']['output']>;
  download_number: Maybe<Scalars['Int']['output']>;
  file_name: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  meta_description: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  product_version: Maybe<Scalars['String']['output']>;
  service_instance: Maybe<ServiceInstance>;
  service_instance_id: Maybe<Scalars['ServiceInstanceId']['output']>;
  share_number: Maybe<Scalars['Int']['output']>;
  short_description: Maybe<Scalars['String']['output']>;
  slug: Scalars['String']['output'];
  status: DocumentStatus;
  subscription: Maybe<SubscriptionModel>;
  type: Scalars['String']['output'];
  updated_at: Maybe<Scalars['Date']['output']>;
  updater_id: Maybe<Scalars['String']['output']>;
  uploader: Maybe<DocumentUploader>;
  uploader_organization: Maybe<DocumentUploaderOrganization>;
  use_cases: Maybe<Array<UseCase>>;
};

export type OpenCtiPlatformRegistrationStatusInput = {
  platformId: Scalars['String']['input'];
  token: Scalars['String']['input'];
};

export type OpenCtiPlatformRegistrationStatusResponse = {
  __typename?: 'OpenCTIPlatformRegistrationStatusResponse';
  status: PlatformRegistrationConnectivityStatus;
};

export type OpenCtiPlaybook = Document & Node & {
  __typename?: 'OpenCTIPlaybook';
  children_documents: Maybe<Array<ShareableResource>>;
  created_at: Scalars['Date']['output'];
  description: Maybe<Scalars['String']['output']>;
  download_number: Maybe<Scalars['Int']['output']>;
  file_name: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  meta_description: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  product_version: Maybe<Scalars['String']['output']>;
  service_instance: Maybe<ServiceInstance>;
  service_instance_id: Maybe<Scalars['ServiceInstanceId']['output']>;
  share_number: Maybe<Scalars['Int']['output']>;
  short_description: Maybe<Scalars['String']['output']>;
  slug: Scalars['String']['output'];
  status: DocumentStatus;
  subscription: Maybe<SubscriptionModel>;
  type: Scalars['String']['output'];
  updated_at: Maybe<Scalars['Date']['output']>;
  updater_id: Maybe<Scalars['String']['output']>;
  uploader: Maybe<DocumentUploader>;
  uploader_organization: Maybe<DocumentUploaderOrganization>;
  use_cases: Maybe<Array<UseCase>>;
};

export enum OrderingMode {
  Asc = 'asc',
  Desc = 'desc'
}

export type Organization = Node & {
  __typename?: 'Organization';
  administrator_emails: Maybe<Array<Scalars['String']['output']>>;
  capabilityUser: Maybe<Array<Maybe<Capability>>>;
  domains: Maybe<Array<Scalars['String']['output']>>;
  id: Scalars['ID']['output'];
  /**
   * Members of the organization, invited and disabled users included, pending requests excluded.
   * Nullable: a refused read answers null without failing the whole query.
   */
  members_count: Maybe<Scalars['Int']['output']>;
  name: Scalars['String']['output'];
  personal_space: Scalars['Boolean']['output'];
};

export type OrganizationCapabilities = Node & {
  __typename?: 'OrganizationCapabilities';
  capabilities: Maybe<Array<OrganizationCapability>>;
  id: Scalars['ID']['output'];
  organization: Organization;
};

export type OrganizationCapabilitiesInput = {
  capabilities: InputMaybe<Array<Scalars['String']['input']>>;
  organization_id: Scalars['OrganizationId']['input'];
};

export enum OrganizationCapability {
  AdministrateOrganization = 'ADMINISTRATE_ORGANIZATION',
  ManageAccess = 'MANAGE_ACCESS',
  ManagePlatformRegistration = 'MANAGE_PLATFORM_REGISTRATION',
  ManageSubscription = 'MANAGE_SUBSCRIPTION'
}

export type OrganizationConnection = {
  __typename?: 'OrganizationConnection';
  edges: Array<OrganizationEdge>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export type OrganizationEdge = {
  __typename?: 'OrganizationEdge';
  cursor: Scalars['String']['output'];
  node: Organization;
};

export type OrganizationInput = {
  domains: InputMaybe<Array<Scalars['String']['input']>>;
  name: Scalars['String']['input'];
};

/** A member of an organization, whatever their status: invited, expired, waiting for validation or disabled. */
export type OrganizationMember = {
  __typename?: 'OrganizationMember';
  capabilities: Array<OrganizationCapability>;
  email: Scalars['String']['output'];
  first_name: Maybe<Scalars['String']['output']>;
  id: Scalars['UserId']['output'];
  last_name: Maybe<Scalars['String']['output']>;
  /**
   * Requires ADMINISTRATE_ORGANIZATION, MANAGE_ACCESS or MANAGE_PLATFORM_REGISTRATION on the listed organization, or
   * BYPASS. A refused read answers null and adds a ForbiddenAccess error, without failing the whole query.
   */
  status: Maybe<UserAccountStatus>;
};

export type OrganizationMemberConnection = {
  __typename?: 'OrganizationMemberConnection';
  edges: Array<OrganizationMemberEdge>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export type OrganizationMemberContact = {
  __typename?: 'OrganizationMemberContact';
  email: Scalars['String']['output'];
  first_name: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  last_name: Maybe<Scalars['String']['output']>;
};

export type OrganizationMemberEdge = {
  __typename?: 'OrganizationMemberEdge';
  cursor: Scalars['String']['output'];
  node: OrganizationMember;
};

export enum OrganizationOrdering {
  Name = 'name'
}

export type OrganizationRef = Node & {
  __typename?: 'OrganizationRef';
  id: Scalars['ID']['output'];
};

export type PageInfo = {
  __typename?: 'PageInfo';
  endCursor: Maybe<Scalars['String']['output']>;
  hasNextPage: Scalars['Boolean']['output'];
  hasPreviousPage: Scalars['Boolean']['output'];
  startCursor: Maybe<Scalars['String']['output']>;
};

export enum PlatformConfigurationStatus {
  Active = 'active',
  Inactive = 'inactive'
}

export enum PlatformContract {
  Ce = 'CE',
  Ee = 'EE',
  Trial = 'trial'
}

export type PlatformDeploymentRequest = {
  __typename?: 'PlatformDeploymentRequest';
  activity_sector: Maybe<DeploymentRequestActivitySector>;
  actual_state: Maybe<DeploymentRequestPlatformState>;
  end_date: Maybe<Scalars['Date']['output']>;
  failure_reason: Maybe<Scalars['String']['output']>;
  hub_status: DeploymentRequestHubStatus;
  id: Scalars['ID']['output'];
  job_title: Maybe<DeploymentRequestJobTitle>;
  ordering: Scalars['Int']['output'];
  organization_domains: Maybe<Array<Scalars['String']['output']>>;
  organization_name: Scalars['String']['output'];
  parent_id: Maybe<Scalars['String']['output']>;
  platform_id: Maybe<Scalars['String']['output']>;
  platform_identifier: Maybe<PlatformIdentifier>;
  platform_token: Scalars['String']['output'];
  platform_url: Maybe<Scalars['String']['output']>;
  region: DeploymentRequestPlatformRegion;
  requester_email: Scalars['String']['output'];
  requester_first_name: Maybe<Scalars['String']['output']>;
  requester_last_name: Maybe<Scalars['String']['output']>;
  start_date: Maybe<Scalars['Date']['output']>;
  target_state: Maybe<DeploymentRequestPlatformState>;
  type: DeploymentRequestDeploymentType;
  url: Maybe<Scalars['String']['output']>;
  use_case: Maybe<DeploymentRequestUseCase>;
};

export type PlatformDeploymentRequestConnection = {
  __typename?: 'PlatformDeploymentRequestConnection';
  edges: Array<PlatformDeploymentRequestEdge>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export type PlatformDeploymentRequestEdge = {
  __typename?: 'PlatformDeploymentRequestEdge';
  cursor: Scalars['String']['output'];
  node: PlatformDeploymentRequest;
};

export enum PlatformIdentifier {
  Openaev = 'openaev',
  Opencti = 'opencti',
  Xtmone = 'xtmone'
}

export type PlatformInput = {
  contract: PlatformContract;
  id: Scalars['ID']['input'];
  tenantId: InputMaybe<Scalars['String']['input']>;
  tenantName: InputMaybe<Scalars['String']['input']>;
  title: Scalars['String']['input'];
  url: Scalars['String']['input'];
  version: InputMaybe<Scalars['String']['input']>;
};

/**
 * What a key enrollment answers, per registration: enrolled (the key is stored, by this call or an earlier one, so the
 * platform may forget its token), conflict (the registration holds another key) or not_found (no active registration
 * matches the token).
 */
export enum PlatformKeyEnrollmentStatus {
  Conflict = 'conflict',
  Enrolled = 'enrolled',
  NotFound = 'not_found'
}

export type PlatformProvider = {
  __typename?: 'PlatformProvider';
  name: Scalars['String']['output'];
  provider: Scalars['String']['output'];
  type: Scalars['String']['output'];
};

/** The public Ed25519 key of a platform, as a JWK (kty OKP, crv Ed25519). Never a private key. */
export type PlatformPublicKeyInput = {
  alg: InputMaybe<Scalars['String']['input']>;
  crv: Scalars['String']['input'];
  kid: Scalars['String']['input'];
  kty: Scalars['String']['input'];
  use: InputMaybe<Scalars['String']['input']>;
  x: Scalars['String']['input'];
};

export enum PlatformRegistrationConnectivityStatus {
  Active = 'active',
  Inactive = 'inactive',
  NotFound = 'not_found'
}

export enum PlatformRegistrationStatus {
  NeverRegistered = 'never_registered',
  Registered = 'registered',
  Unregistered = 'unregistered'
}

export type PlatformTrialStatus = {
  __typename?: 'PlatformTrialStatus';
  deploymentRequestId: Maybe<Scalars['DeploymentRequestId']['output']>;
  end_date: Maybe<Scalars['Date']['output']>;
  hub_status: Maybe<DeploymentRequestHubStatus>;
  isBlacklisted: Scalars['Boolean']['output'];
};

export enum PortalCapability {
  Bypass = 'BYPASS',
  GenerateManifest = 'GENERATE_MANIFEST',
  ManageConnectorsIngestions = 'MANAGE_CONNECTORS_INGESTIONS',
  ManageDeployment = 'MANAGE_DEPLOYMENT',
  ManageManifestIngestions = 'MANAGE_MANIFEST_INGESTIONS',
  ManageSaasManagerInstances = 'MANAGE_SAAS_MANAGER_INSTANCES',
  ModifyCompetitors = 'MODIFY_COMPETITORS',
  ModifyServiceMetadata = 'MODIFY_SERVICE_METADATA',
  ModifyTrials = 'MODIFY_TRIALS',
  ModifyTrialsQuota = 'MODIFY_TRIALS_QUOTA',
  ReadOrganizationMembers = 'READ_ORGANIZATION_MEMBERS',
  ReadProductReleaseImages = 'READ_PRODUCT_RELEASE_IMAGES',
  ReadSaasMetrics = 'READ_SAAS_METRICS',
  ReadTrials = 'READ_TRIALS'
}

export type ProductRelease = Node & {
  __typename?: 'ProductRelease';
  date: Scalars['Date']['output'];
  description: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  sections: Array<ProductReleaseSection>;
  title: Maybe<Scalars['String']['output']>;
};

export type ProductReleaseConnection = {
  __typename?: 'ProductReleaseConnection';
  edges: Array<ProductReleaseEdge>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export type ProductReleaseEdge = {
  __typename?: 'ProductReleaseEdge';
  cursor: Scalars['String']['output'];
  node: ProductRelease;
};

export type ProductReleaseSection = Node & {
  __typename?: 'ProductReleaseSection';
  description: Scalars['String']['output'];
  epics: Array<Epic>;
  id: Scalars['ID']['output'];
  latestVersion: Maybe<Scalars['String']['output']>;
  product: FiligranProduct;
  shared_at: Maybe<Scalars['Date']['output']>;
};

export enum ProductReleaseStatus {
  Draft = 'draft',
  Published = 'published'
}

export type ProductReleaseTeamsChannel = {
  __typename?: 'ProductReleaseTeamsChannel';
  product: FiligranProduct;
  url: Maybe<Scalars['String']['output']>;
};

export type ProductUseCaseInput = {
  platform_identifier: PlatformIdentifier;
  use_case: DeploymentRequestUseCase;
};

export type ProvisionedNewsFeedItem = Node & {
  __typename?: 'ProvisionedNewsFeedItem';
  creation_date: Scalars['Date']['output'];
  id: Scalars['ID']['output'];
  is_deleted: Scalars['Boolean']['output'];
  metadata: Array<NewsFeedItemMetadata>;
  tags: Array<Scalars['String']['output']>;
  title: Scalars['String']['output'];
  type: NewsFeedItemType;
};

export type PublicDocumentSlugInfo = {
  __typename?: 'PublicDocumentSlugInfo';
  created_at: Scalars['Date']['output'];
  slug: Maybe<Scalars['String']['output']>;
  updated_at: Maybe<Scalars['Date']['output']>;
};

export type Query = {
  __typename?: 'Query';
  activeUnfinishedEpics: Array<Epic>;
  /** Every platform registration, whatever its organization. searchTerm matches the title, URL, ids, tenant, organization and registerer. */
  adminRegisteredPlatforms: AdminRegisteredPlatformConnection;
  /** The current user's API tokens, revoked and expired ones included */
  apiTokens: Array<ApiToken>;
  bundleProducts: Array<PlatformIdentifier>;
  bundleUserServiceGroups: Array<BundleUserServiceGroup>;
  canUnregisterPlatform: CanUnregisterResponse;
  competitors: CompetitorConnection;
  contentTranslationDrafts: Array<ContentTranslationEntry>;
  contentTranslations: Array<ContentTranslationEntry>;
  countEpicsPerTimeline: Array<EpicCountPerTimeline>;
  /** The token of the current request, null for a session */
  currentApiToken: Maybe<CurrentApiToken>;
  /**
   * The round currently collecting votes on a service instance, if any.
   * Publicly readable, like the roadmap the round belongs to.
   */
  currentVotingRound: Maybe<VotingRound>;
  deploymentRequests: PlatformDeploymentRequestConnection;
  deploymentRequestsAvailable: Array<DeploymentAvailability>;
  deploymentRequestsList: DeploymentRequestConnection;
  document: Maybe<Document>;
  documentFacets: Maybe<Facet>;
  documents: DocumentConnection;
  draftProductRelease: Maybe<ProductRelease>;
  epics: Maybe<EpicConnection>;
  isPlatformRegistered: IsPlatformRegisteredResponse;
  lastDeployedOverview: LastDeployedOverview;
  me: Maybe<User>;
  mostDeployedDocuments: Array<Document>;
  newestDocuments: Array<Document>;
  newsFeedItems: NewsFeedItemConnection;
  /** @deprecated Use `refreshPlatformRegistrationConnectivityStatus` instead. This field is no longer used in the OpenCTI platform due to refactoring and the addition of a version value in the endpoint. */
  openCTIPlatformRegistrationStatus: OpenCtiPlatformRegistrationStatusResponse;
  organization: Maybe<Organization>;
  /** The API tokens of the selected organization, for its administrators */
  organizationApiTokens: Array<ApiToken>;
  /**
   * The members of an organization, administrators first, then by email.
   * NOT_FOUND to a malformed id or a non-member without BYPASS or READ_ORGANIZATION_MEMBERS, else ORGANIZATION_NOT_FOUND.
   */
  organizationMembers: OrganizationMemberConnection;
  organizations: OrganizationConnection;
  pendingUsers: UserConnection;
  platformAssociatedOrganization: Maybe<Organization>;
  platformTrialStatus: PlatformTrialStatus;
  productReleaseTeamsChannels: Array<ProductReleaseTeamsChannel>;
  productReleases: ProductReleaseConnection;
  publicDocumentBySlug: Maybe<Document>;
  publicDocumentSlugsByServiceSlug: Array<PublicDocumentSlugInfo>;
  publicDocuments: DocumentConnection;
  publicDocumentsByServiceSlug: Array<Document>;
  registeredPlatform: Maybe<RegisteredPlatform>;
  registeredPlatformByPlatformId: Maybe<RegisteredPlatform>;
  registeredPlatforms: Array<RegisteredPlatform>;
  /**
   * Returns at most the 5 latest registered versions for the given product,
   * most recent first. When `search` is provided, only versions whose string
   * contains it (case-insensitive) are considered.
   */
  registeredProductVersions: Array<RegisteredProductVersion>;
  registeredSaasPlatformData: Maybe<SaasPlatformData>;
  rolePortals: Array<RolePortal>;
  saasManagerPlatformFacets: SaasManagerInstanceFacets;
  saasManagerPlatformQuickFilterCounts: Array<FacetBucket>;
  saasManagerPlatforms: SaasPlatformConnection;
  seoServiceInstance: SeoServiceInstance;
  seoServiceInstanceMetadata: Array<SeoServiceInstanceMetadata>;
  seoServiceInstances: Array<SeoServiceInstance>;
  serviceGroups: Array<ServiceGroup>;
  serviceInstanceById: Maybe<ServiceInstance>;
  serviceInstanceLinksByTags: Array<SeoServiceInstance>;
  serviceInstances: ServiceConnection;
  settings: Settings;
  solutionCategories: Maybe<SolutionCategoryConnection>;
  ssoGroupRolePortals: Array<SsoGroupRolePortal>;
  subscriptionById: Maybe<SubscriptionModel>;
  subscriptions: SubscriptionConnection;
  updateOpenCTIManifest: Success;
  useCases: Maybe<UseCaseConnection>;
  userOrganizations: Array<Organization>;
  userServiceCapabilities: UserServiceCapabilitiesResponse;
  userServiceFromSubscription: Maybe<UserServiceConnection>;
  /**
   * The users of the selected organization, of every organization for the platform administrator role. Requires
   * ADMINISTRATE_ORGANIZATION or MANAGE_ACCESS on the selected organization, or BYPASS.
   */
  users: UserConnection;
  usersWithCapabilitiesInOrganization: Array<OrganizationMemberContact>;
  votingRound: Maybe<VotingRound>;
  votingRoundResults: VotingRoundResults;
  votingRounds: Array<VotingRound>;
  xtmPlatformBundle: Maybe<DeploymentRequest>;
  xtmonePlatformIntegrationStatus: Maybe<XtmoneIntegrationStatus>;
};


export type QueryActiveUnfinishedEpicsArgs = {
  product: FiligranProduct;
};


export type QueryAdminRegisteredPlatformsArgs = {
  after: InputMaybe<Scalars['ID']['input']>;
  filter: InputMaybe<AdminRegisteredPlatformsFilter>;
  first: Scalars['Int']['input'];
  orderBy: InputMaybe<AdminRegisteredPlatformOrdering>;
  orderMode: InputMaybe<OrderingMode>;
  searchTerm: InputMaybe<Scalars['String']['input']>;
};


export type QueryBundleProductsArgs = {
  serviceInstanceId: Scalars['ServiceInstanceId']['input'];
};


export type QueryBundleUserServiceGroupsArgs = {
  serviceInstanceId: Scalars['ServiceInstanceId']['input'];
};


export type QueryCanUnregisterPlatformArgs = {
  input: CanUnregisterPlatformInput;
};


export type QueryCompetitorsArgs = {
  after: InputMaybe<Scalars['ID']['input']>;
  first: Scalars['Int']['input'];
  orderBy: CompetitorOrdering;
  orderMode: OrderingMode;
};


export type QueryContentTranslationDraftsArgs = {
  keys: InputMaybe<Array<Scalars['String']['input']>>;
};


export type QueryContentTranslationsArgs = {
  keys: InputMaybe<Array<Scalars['String']['input']>>;
  locale: InputMaybe<Locale>;
};


export type QueryCurrentVotingRoundArgs = {
  service_instance_id: Scalars['ServiceInstanceId']['input'];
};


export type QueryDeploymentRequestsArgs = {
  after: InputMaybe<Scalars['ID']['input']>;
  filters: InputMaybe<Array<DeploymentRequestFilter>>;
  first: Scalars['Int']['input'];
};


export type QueryDeploymentRequestsListArgs = {
  after: InputMaybe<Scalars['ID']['input']>;
  filters: InputMaybe<Array<DeploymentRequestFilter>>;
  first: Scalars['Int']['input'];
  orderBy: DeploymentRequestOrdering;
  orderMode: OrderingMode;
  searchRegions: InputMaybe<Array<DeploymentRequestPlatformRegion>>;
  searchTerm: InputMaybe<Scalars['String']['input']>;
};


export type QueryDocumentArgs = {
  documentId: Scalars['DocumentId']['input'];
  serviceInstanceId: Scalars['ServiceInstanceId']['input'];
};


export type QueryDocumentFacetsArgs = {
  input: LoadDocumentFacetInput;
};


export type QueryDocumentsArgs = {
  after: InputMaybe<Scalars['ID']['input']>;
  first: Scalars['Int']['input'];
  logicalFilters: InputMaybe<LogicalFilterInput>;
  orderBy: DocumentOrdering;
  orderMode: OrderingMode;
  parentsOnly: InputMaybe<Scalars['Boolean']['input']>;
  searchTerm: InputMaybe<Scalars['String']['input']>;
  serviceInstanceId: Scalars['ServiceInstanceId']['input'];
};


export type QueryEpicsArgs = {
  after: InputMaybe<Scalars['ID']['input']>;
  first: Scalars['Int']['input'];
  orderBy: EpicOrdering;
  orderMode: OrderingMode;
  searchTerm: InputMaybe<Scalars['String']['input']>;
};


export type QueryIsPlatformRegisteredArgs = {
  input: IsPlatformRegisteredInput;
};


export type QueryLastDeployedOverviewArgs = {
  limit: Scalars['Int']['input'];
  serviceInstanceId: Scalars['ServiceInstanceId']['input'];
};


export type QueryMostDeployedDocumentsArgs = {
  limit: Scalars['Int']['input'];
  platformIdentifiers: InputMaybe<Array<PlatformIdentifier>>;
};


export type QueryNewestDocumentsArgs = {
  limit: Scalars['Int']['input'];
  platformIdentifiers: InputMaybe<Array<PlatformIdentifier>>;
};


export type QueryNewsFeedItemsArgs = {
  after: InputMaybe<Scalars['ID']['input']>;
  first: Scalars['Int']['input'];
};


export type QueryOpenCtiPlatformRegistrationStatusArgs = {
  input: OpenCtiPlatformRegistrationStatusInput;
};


export type QueryOrganizationArgs = {
  id: Scalars['ID']['input'];
};


export type QueryOrganizationMembersArgs = {
  after: InputMaybe<Scalars['ID']['input']>;
  first: Scalars['Int']['input'];
  organizationId: Scalars['OrganizationId']['input'];
  searchTerm: InputMaybe<Scalars['String']['input']>;
};


export type QueryOrganizationsArgs = {
  after: InputMaybe<Scalars['ID']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  orderBy: OrganizationOrdering;
  orderMode: OrderingMode;
  searchTerm: InputMaybe<Scalars['String']['input']>;
};


export type QueryPendingUsersArgs = {
  after: InputMaybe<Scalars['ID']['input']>;
  filters: InputMaybe<Array<Filter>>;
  first: Scalars['Int']['input'];
  orderBy: UserOrdering;
  orderMode: OrderingMode;
  searchTerm: InputMaybe<Scalars['String']['input']>;
};


export type QueryPlatformAssociatedOrganizationArgs = {
  platformId: Scalars['String']['input'];
  tenantId: InputMaybe<Scalars['String']['input']>;
};


export type QueryPlatformTrialStatusArgs = {
  organizationId: Scalars['OrganizationId']['input'];
};


export type QueryProductReleasesArgs = {
  after: InputMaybe<Scalars['ID']['input']>;
  first: Scalars['Int']['input'];
  searchTerm: InputMaybe<Scalars['String']['input']>;
};


export type QueryPublicDocumentBySlugArgs = {
  serviceInstanceId: Scalars['ServiceInstanceId']['input'];
  slug: Scalars['String']['input'];
};


export type QueryPublicDocumentSlugsByServiceSlugArgs = {
  serviceInstanceSlug: Scalars['String']['input'];
};


export type QueryPublicDocumentsArgs = {
  after: InputMaybe<Scalars['ID']['input']>;
  first: Scalars['Int']['input'];
  logicalFilters: InputMaybe<LogicalFilterInput>;
  orderBy: DocumentOrdering;
  orderMode: OrderingMode;
  searchTerm: InputMaybe<Scalars['String']['input']>;
  serviceInstanceId: Scalars['ServiceInstanceId']['input'];
  slug: Scalars['String']['input'];
};


export type QueryPublicDocumentsByServiceSlugArgs = {
  serviceInstanceSlug: Scalars['String']['input'];
};


export type QueryRegisteredPlatformArgs = {
  input: RegisteredPlatformInput;
};


export type QueryRegisteredPlatformByPlatformIdArgs = {
  input: RegisteredPlatformByPlatformIdInput;
};


export type QueryRegisteredPlatformsArgs = {
  input: RegisteredPlatformsInput;
};


export type QueryRegisteredProductVersionsArgs = {
  product: PlatformIdentifier;
  search: InputMaybe<Scalars['String']['input']>;
};


export type QueryRegisteredSaasPlatformDataArgs = {
  input: RegisteredSaasPlatformDataInput;
};


export type QuerySaasManagerPlatformFacetsArgs = {
  contractEndRange: InputMaybe<SaasPlatformContractEndRangeInput>;
  contractEnds: InputMaybe<Array<SaasPlatformContractEnd>>;
  health: InputMaybe<Array<SaasPlatformHealth>>;
  hubConnections: InputMaybe<Array<SaasPlatformHubConnection>>;
  plans: InputMaybe<Array<SaasPlatformPlan>>;
  products: InputMaybe<Array<SaasProduct>>;
  quickFilter: InputMaybe<SaasPlatformQuickFilter>;
  searchTerm: InputMaybe<Scalars['String']['input']>;
};


export type QuerySaasManagerPlatformsArgs = {
  after: InputMaybe<Scalars['ID']['input']>;
  contractEndRange: InputMaybe<SaasPlatformContractEndRangeInput>;
  contractEnds: InputMaybe<Array<SaasPlatformContractEnd>>;
  first: Scalars['Int']['input'];
  health: InputMaybe<Array<SaasPlatformHealth>>;
  hubConnections: InputMaybe<Array<SaasPlatformHubConnection>>;
  orderBy: SaasPlatformOrdering;
  orderMode: OrderingMode;
  plans: InputMaybe<Array<SaasPlatformPlan>>;
  products: InputMaybe<Array<SaasProduct>>;
  quickFilter: InputMaybe<SaasPlatformQuickFilter>;
  searchTerm: InputMaybe<Scalars['String']['input']>;
};


export type QuerySeoServiceInstanceArgs = {
  slug: Scalars['String']['input'];
};


export type QuerySeoServiceInstanceMetadataArgs = {
  language: InputMaybe<Locale>;
  service_instance_id: Scalars['ServiceInstanceId']['input'];
};


export type QueryServiceGroupsArgs = {
  serviceInstanceId: Scalars['ServiceInstanceId']['input'];
};


export type QueryServiceInstanceByIdArgs = {
  service_instance_id: Scalars['ServiceInstanceId']['input'];
};


export type QueryServiceInstanceLinksByTagsArgs = {
  tags: Array<ServiceInstanceTag>;
};


export type QueryServiceInstancesArgs = {
  after: InputMaybe<Scalars['ID']['input']>;
  filters: InputMaybe<Array<ServiceInstanceFilter>>;
  first: Scalars['Int']['input'];
  includeInaccessible: InputMaybe<Scalars['Boolean']['input']>;
  orderBy: ServiceInstanceOrdering;
  orderMode: OrderingMode;
  searchTerm: InputMaybe<Scalars['String']['input']>;
};


export type QuerySolutionCategoriesArgs = {
  after: InputMaybe<Scalars['ID']['input']>;
  first: Scalars['Int']['input'];
  orderBy: SolutionCategoryOrdering;
  orderMode: OrderingMode;
  product: InputMaybe<FiligranProduct>;
  searchTerm: InputMaybe<Scalars['String']['input']>;
};


export type QuerySubscriptionByIdArgs = {
  subscription_id: InputMaybe<Scalars['SubscriptionId']['input']>;
};


export type QuerySubscriptionsArgs = {
  after: InputMaybe<Scalars['ID']['input']>;
  filters: InputMaybe<Array<SubscriptionFilter>>;
  first: Scalars['Int']['input'];
  orderBy: SubscriptionOrdering;
  orderMode: OrderingMode;
  searchTerm: InputMaybe<Scalars['String']['input']>;
};


export type QueryUpdateOpenCtiManifestArgs = {
  tag: Scalars['String']['input'];
};


export type QueryUseCasesArgs = {
  after: InputMaybe<Scalars['ID']['input']>;
  documentType: InputMaybe<Scalars['String']['input']>;
  first: Scalars['Int']['input'];
  orderBy: UseCaseOrdering;
  orderMode: OrderingMode;
  product: InputMaybe<FiligranProduct>;
  searchTerm: InputMaybe<Scalars['String']['input']>;
};


export type QueryUserServiceCapabilitiesArgs = {
  service_instance_id: Scalars['ServiceInstanceId']['input'];
};


export type QueryUserServiceFromSubscriptionArgs = {
  after: InputMaybe<Scalars['ID']['input']>;
  first: Scalars['Int']['input'];
  orderBy: UserServiceOrdering;
  orderMode: OrderingMode;
  subscription_id: Scalars['SubscriptionId']['input'];
};


export type QueryUsersArgs = {
  after: InputMaybe<Scalars['ID']['input']>;
  filters: InputMaybe<Array<Filter>>;
  first: Scalars['Int']['input'];
  orderBy: UserOrdering;
  orderMode: OrderingMode;
  searchTerm: InputMaybe<Scalars['String']['input']>;
};


export type QueryUsersWithCapabilitiesInOrganizationArgs = {
  input: UsersWithCapabilitiesInOrganizationInput;
};


export type QueryVotingRoundArgs = {
  id: Scalars['VotingRoundId']['input'];
};


export type QueryVotingRoundResultsArgs = {
  id: Scalars['VotingRoundId']['input'];
};


export type QueryVotingRoundsArgs = {
  service_instance_id: InputMaybe<Scalars['ServiceInstanceId']['input']>;
};


export type QueryXtmonePlatformIntegrationStatusArgs = {
  serviceInstanceId: Scalars['ServiceInstanceId']['input'];
};

export type RefreshPlatformRegistrationConnectivityStatusAllTenantsInput = {
  platformContract: InputMaybe<PlatformContract>;
  platformId: Scalars['String']['input'];
  platformIdentifier: PlatformIdentifier;
  platformVersion: Scalars['String']['input'];
  tenants: Array<TenantDetails>;
};

export type RefreshPlatformRegistrationConnectivityStatusAllTenantsResponse = {
  __typename?: 'RefreshPlatformRegistrationConnectivityStatusAllTenantsResponse';
  statuses: Array<TenantStatus>;
};

export type RefreshPlatformRegistrationConnectivityStatusInput = {
  platformContract: InputMaybe<PlatformContract>;
  platformId: Scalars['String']['input'];
  platformIdentifier: InputMaybe<PlatformIdentifier>;
  platformVersion: Scalars['String']['input'];
  /** @deprecated Sign the call with the XTM-Hub-Platform-Assertion header instead. A platform that enrolled its key has no token. */
  token: InputMaybe<Scalars['String']['input']>;
};

export type RefreshPlatformRegistrationConnectivityStatusResponse = {
  __typename?: 'RefreshPlatformRegistrationConnectivityStatusResponse';
  commercialModel: Maybe<CommercialModel>;
  organizationName: Maybe<Scalars['String']['output']>;
  status: PlatformRegistrationConnectivityStatus;
};

export type RefreshPlatformRegistrationConnectivityStatusSingleTenantInput = {
  platformContract: InputMaybe<PlatformContract>;
  platformId: Scalars['String']['input'];
  platformIdentifier: PlatformIdentifier;
  platformVersion: Scalars['String']['input'];
  tenantId: Scalars['String']['input'];
  tenantName: Scalars['String']['input'];
  /** @deprecated Sign the call with the XTM-Hub-Platform-Assertion header instead. A platform that enrolled its key has no token. */
  token: InputMaybe<Scalars['String']['input']>;
  url: Scalars['String']['input'];
};

export type RefreshUserPlatformTokenResponse = {
  __typename?: 'RefreshUserPlatformTokenResponse';
  token: Scalars['String']['output'];
};

export type RegisterPlatformInput = {
  identifier: PlatformIdentifier;
  organizationId: Scalars['ID']['input'];
  platform: PlatformInput;
  /**
   * The public key of the platform, from its register link. With it, the registration holds this key and no token.
   * A registration that was not unregistered is never replaced: it is refused with PLATFORM_ALREADY_REGISTERED. An
   * unregistered one takes this key in place of the key or the token it held. Without it, the registration gets a new
   * token.
   */
  publicKey: InputMaybe<PlatformPublicKeyInput>;
};

export type RegisteredPlatform = Node & {
  __typename?: 'RegisteredPlatform';
  commercial_model: Maybe<CommercialModel>;
  contract: PlatformContract;
  deployment_request: Maybe<DeploymentRequest>;
  id: Scalars['ID']['output'];
  identifier: ServiceDefinitionIdentifier;
  illustration_document_id: Maybe<Scalars['DocumentId']['output']>;
  last_connectivity_check: Maybe<Scalars['Date']['output']>;
  myGroups: Maybe<Array<ServiceGroup>>;
  organization: Maybe<Organization>;
  platform_id: Scalars['String']['output'];
  service_instance_id: Scalars['ServiceInstanceId']['output'];
  status: Maybe<PlatformConfigurationStatus>;
  subscription: Maybe<SubscriptionModel>;
  tenant_id: Maybe<Scalars['String']['output']>;
  tenant_name: Maybe<Scalars['String']['output']>;
  title: Scalars['String']['output'];
  url: Scalars['String']['output'];
  version: Maybe<Scalars['String']['output']>;
};

export type RegisteredPlatformByPlatformIdInput = {
  identifier: PlatformIdentifier;
  platformId: Scalars['String']['input'];
  tenantId: InputMaybe<Scalars['String']['input']>;
};

/** The current credential of a registration. It says which credential exists, never its value. */
export type RegisteredPlatformCredential = {
  __typename?: 'RegisteredPlatformCredential';
  kind: RegisteredPlatformCredentialKind;
};

/** How a registration authenticates to the Hub. More kinds are expected, so a client must accept a value it does not know. */
export enum RegisteredPlatformCredentialKind {
  None = 'none',
  Token = 'token'
}

export type RegisteredPlatformInput = {
  service_instance_id: Scalars['ServiceInstanceId']['input'];
};

export type RegisteredPlatformsInput = {
  hasDeployedResources: InputMaybe<Scalars['Boolean']['input']>;
  identifier: InputMaybe<PlatformIdentifier>;
  onlyActive: InputMaybe<Scalars['Boolean']['input']>;
  onlyTrial: InputMaybe<Scalars['Boolean']['input']>;
};

export type RegisteredProductVersion = {
  __typename?: 'RegisteredProductVersion';
  created_at: Scalars['Date']['output'];
  product: FiligranProduct;
  version: Scalars['String']['output'];
};

export type RegisteredSaasPlatformDataInput = {
  metrics_period: SaasPlatformMetricsPeriod;
  service_instance_id: Scalars['ServiceInstanceId']['input'];
};

export type RegistrationResponse = {
  __typename?: 'RegistrationResponse';
  organizationName: Maybe<Scalars['String']['output']>;
  /**
   * The token of a registration without public key, null when the platform registered with its public key.
   * @deprecated Register with publicKey instead: a registration with a public key gets no token.
   */
  token: Maybe<Scalars['String']['output']>;
};

export enum ReorderDeploymentRequestInQueueDirection {
  Top = 'top',
  Up = 'up'
}

export type ReorderDeploymentRequestInQueueInput = {
  direction: ReorderDeploymentRequestInQueueDirection;
  id: Scalars['DeploymentRequestId']['input'];
};

export type RolePortal = Node & {
  __typename?: 'RolePortal';
  capabilities: Maybe<Array<Maybe<Capability>>>;
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
};

export type RssFeed = Document & Integration & Node & {
  __typename?: 'RssFeed';
  blogpost_url: Maybe<Scalars['String']['output']>;
  children_documents: Maybe<Array<ShareableResource>>;
  created_at: Scalars['Date']['output'];
  datasheet_url: Maybe<Scalars['String']['output']>;
  demo_url: Maybe<Scalars['String']['output']>;
  description: Maybe<Scalars['String']['output']>;
  download_number: Maybe<Scalars['Int']['output']>;
  feed_url: Maybe<Scalars['String']['output']>;
  file_name: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  integration_type: IntegrationType;
  license_type: Maybe<LicenseType>;
  meta_description: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  remover_id: Maybe<Scalars['ID']['output']>;
  service_instance: Maybe<ServiceInstance>;
  service_instance_id: Maybe<Scalars['ServiceInstanceId']['output']>;
  share_number: Maybe<Scalars['Int']['output']>;
  short_description: Maybe<Scalars['String']['output']>;
  slug: Scalars['String']['output'];
  solution_categories: Maybe<Array<SolutionCategory>>;
  status: DocumentStatus;
  subscription: Maybe<SubscriptionModel>;
  type: Scalars['String']['output'];
  updated_at: Maybe<Scalars['Date']['output']>;
  updater_id: Maybe<Scalars['String']['output']>;
  uploader: Maybe<DocumentUploader>;
  uploader_organization: Maybe<DocumentUploaderOrganization>;
  use_cases: Maybe<Array<UseCase>>;
};

export type SsoGroupRolePortal = {
  __typename?: 'SSOGroupRolePortal';
  rolePortal: RolePortal;
  ssoGroup: Scalars['String']['output'];
};

export type SaasManagerInstanceFacets = {
  __typename?: 'SaasManagerInstanceFacets';
  contract_ends: Array<FacetBucket>;
  health: Array<FacetBucket>;
  hub_connections: Array<FacetBucket>;
  plans: Array<FacetBucket>;
  products: Array<FacetBucket>;
};

export type SaasManagerInstanceIndexInput = {
  customer_name: Scalars['String']['input'];
  customer_techname: InputMaybe<Scalars['String']['input']>;
  /** @deprecated Ignored, the list orders on data.plan */
  plan_code: InputMaybe<Scalars['String']['input']>;
  status_family: InputMaybe<Scalars['String']['input']>;
  upgrade_group: InputMaybe<Scalars['String']['input']>;
};

export type SaasManagerInstanceInput = {
  data: Scalars['JSON']['input'];
  index: SaasManagerInstanceIndexInput;
  metrics: InputMaybe<Scalars['JSON']['input']>;
};

export type SaasManagerSyncResult = {
  __typename?: 'SaasManagerSyncResult';
  applied: Scalars['Int']['output'];
  removed: Scalars['Int']['output'];
  skipped: Scalars['Int']['output'];
};

export type SaasPlatform = {
  __typename?: 'SaasPlatform';
  commercial_model: Maybe<Scalars['String']['output']>;
  contract_status: Maybe<SaasPlatformContractStatus>;
  customer: Maybe<Scalars['String']['output']>;
  health_issues: Maybe<Array<SaasPlatformHealthIssue>>;
  id: Scalars['String']['output'];
  metadata: SaasPlatformMetadata;
  product: Maybe<SaasProduct>;
  registered_platform: Maybe<RegisteredPlatform>;
  sla_cmtd: Maybe<Scalars['Float']['output']>;
  status: Maybe<Scalars['String']['output']>;
  storage: Maybe<SaasPlatformStorage>;
};

export type SaasPlatformConnection = {
  __typename?: 'SaasPlatformConnection';
  edges: Array<SaasPlatformEdge>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export enum SaasPlatformContractEnd {
  Ended = 'ended',
  Under_30Days = 'under_30_days',
  Under_60Days = 'under_60_days',
  Under_90Days = 'under_90_days'
}

export type SaasPlatformContractEndRangeInput = {
  from: InputMaybe<Scalars['Date']['input']>;
  to: InputMaybe<Scalars['Date']['input']>;
};

export enum SaasPlatformContractStatus {
  Active = 'active',
  Ended = 'ended',
  EndingSoon = 'ending_soon'
}

export type SaasPlatformDailySla = {
  __typename?: 'SaasPlatformDailySla';
  availability: Maybe<Scalars['Float']['output']>;
  day: Scalars['Date']['output'];
};

export type SaasPlatformData = {
  __typename?: 'SaasPlatformData';
  metadata: SaasPlatformMetadata;
  metrics: Maybe<SaasPlatformMetrics>;
  sla: Maybe<SaasPlatformSla>;
  storage: Maybe<SaasPlatformStorage>;
};

export type SaasPlatformEdge = {
  __typename?: 'SaasPlatformEdge';
  cursor: Scalars['String']['output'];
  node: SaasPlatform;
};

export enum SaasPlatformHealth {
  Availability = 'availability',
  Database = 'database',
  FileStorage = 'file_storage',
  Healthy = 'healthy'
}

export enum SaasPlatformHealthIssue {
  Availability = 'availability',
  Database = 'database',
  FileStorage = 'file_storage'
}

export enum SaasPlatformHubConnection {
  Connected = 'connected',
  NotConnected = 'not_connected'
}

export type SaasPlatformMetadata = {
  __typename?: 'SaasPlatformMetadata';
  end_date: Maybe<Scalars['Date']['output']>;
  hostname: Maybe<Scalars['String']['output']>;
  plan: Maybe<Scalars['String']['output']>;
  region: Maybe<Scalars['String']['output']>;
  start_date: Maybe<Scalars['Date']['output']>;
};

export type SaasPlatformMetricPoint = {
  __typename?: 'SaasPlatformMetricPoint';
  timestamp: Scalars['Date']['output'];
  value: Maybe<Scalars['Float']['output']>;
};

export type SaasPlatformMetricSeries = {
  __typename?: 'SaasPlatformMetricSeries';
  metric_type: MetricType;
  points: Array<SaasPlatformMetricPoint>;
};

export type SaasPlatformMetrics = {
  __typename?: 'SaasPlatformMetrics';
  end: Scalars['Date']['output'];
  resolution: SaasPlatformResolution;
  series: Array<SaasPlatformMetricSeries>;
  start: Scalars['Date']['output'];
};

export enum SaasPlatformMetricsPeriod {
  Last_30Days = 'last_30_days',
  Last_90Days = 'last_90_days',
  Last_180Days = 'last_180_days'
}

export type SaasPlatformMonthlySla = {
  __typename?: 'SaasPlatformMonthlySla';
  availability: Maybe<Scalars['Float']['output']>;
  days: Array<SaasPlatformDailySla>;
  month: Scalars['Date']['output'];
};

export enum SaasPlatformOrdering {
  Availability = 'availability',
  CustomerName = 'customer_name',
  Database = 'database',
  EndDate = 'end_date',
  FileStorage = 'file_storage',
  Organization = 'organization',
  Plan = 'plan',
  Product = 'product'
}

export enum SaasPlatformPlan {
  L = 'L',
  M = 'M',
  S = 'S',
  Xl = 'XL'
}

export enum SaasPlatformQuickFilter {
  NeedsAttention = 'needs_attention',
  NotConnectedToHub = 'not_connected_to_hub',
  RenewalsUnder_90Days = 'renewals_under_90_days',
  SlaBelowTarget = 'sla_below_target',
  StorageOver_80Percent = 'storage_over_80_percent'
}

export enum SaasPlatformResolution {
  Day = 'day',
  Hour = 'hour'
}

export type SaasPlatformSla = {
  __typename?: 'SaasPlatformSla';
  months: Array<SaasPlatformMonthlySla>;
  target: Scalars['Float']['output'];
};

export type SaasPlatformStorage = {
  __typename?: 'SaasPlatformStorage';
  es_used_size: Maybe<SaasPlatformStorageUsage>;
  postgres_used_size: Maybe<SaasPlatformStorageUsage>;
  s3_used_size: Maybe<SaasPlatformStorageUsage>;
};

export type SaasPlatformStorageUsage = {
  __typename?: 'SaasPlatformStorageUsage';
  limit: Maybe<Scalars['Float']['output']>;
  percent: Maybe<Scalars['Float']['output']>;
  used: Maybe<Scalars['Float']['output']>;
};

export enum SaasProduct {
  Oaev = 'OAEV',
  Octi = 'OCTI',
  One = 'ONE'
}

export type SendTelemetryMutation = {
  __typename?: 'SendTelemetryMutation';
  newsFeedRedirect: Maybe<TelemetryResponse>;
  oneClickDeploy: Maybe<TelemetryResponse>;
};


export type SendTelemetryMutationNewsFeedRedirectArgs = {
  input: NewsFeedRedirectInput;
};


export type SendTelemetryMutationOneClickDeployArgs = {
  input: OneClickDeployInput;
};

export type SeoServiceInstance = Node & {
  __typename?: 'SeoServiceInstance';
  description: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  illustration_document_id: Maybe<Scalars['DocumentId']['output']>;
  links: Maybe<Array<Maybe<ServiceLink>>>;
  logo_document_id: Maybe<Scalars['DocumentId']['output']>;
  name: Scalars['String']['output'];
  service_definition: ServiceDefinition;
  slug: Maybe<Scalars['String']['output']>;
  tags: Maybe<Array<ServiceInstanceTag>>;
};

export type SeoServiceInstanceMetadata = {
  __typename?: 'SeoServiceInstanceMetadata';
  language: Locale;
  meta_description: Scalars['String']['output'];
  meta_title: Scalars['String']['output'];
  service_instance_id: Scalars['ServiceInstanceId']['output'];
};

export type ServiceCapability = Node & {
  __typename?: 'ServiceCapability';
  description: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  name: Maybe<Scalars['String']['output']>;
  service_definition_id: Maybe<Scalars['ID']['output']>;
};

export type ServiceConnection = {
  __typename?: 'ServiceConnection';
  edges: Array<ServiceInstanceEdge>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export type ServiceDefinition = Node & {
  __typename?: 'ServiceDefinition';
  description: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  identifier: ServiceDefinitionIdentifier;
  name: Scalars['String']['output'];
  public: Maybe<Scalars['Boolean']['output']>;
  service_capability: Maybe<Array<Maybe<ServiceCapability>>>;
};

export enum ServiceDefinitionIdentifier {
  Link = 'link',
  OpenaevRegistration = 'openaev_registration',
  OpenaevScenarios = 'openaev_scenarios',
  OpenctiCustomDashboards = 'opencti_custom_dashboards',
  OpenctiCustomViews = 'opencti_custom_views',
  OpenctiIntegrations = 'opencti_integrations',
  OpenctiPlaybooks = 'opencti_playbooks',
  OpenctiRegistration = 'opencti_registration',
  XtmPlatformBundle = 'xtm_platform_bundle',
  XtmPlatformReleases = 'xtm_platform_releases',
  XtmPlatformRoadmap = 'xtm_platform_roadmap',
  XtmoneRegistration = 'xtmone_registration'
}

export type ServiceGroup = Node & {
  __typename?: 'ServiceGroup';
  id: Scalars['ID']['output'];
  name: ServiceGroupName;
  users: Maybe<Array<User>>;
};

export enum ServiceGroupName {
  Admin = 'Admin',
  Analyst = 'Analyst',
  Manager = 'Manager',
  Observer = 'Observer',
  Reader = 'Reader',
  User = 'User'
}

export type ServiceInstance = Node & {
  __typename?: 'ServiceInstance';
  capabilities: Array<Maybe<Scalars['String']['output']>>;
  creation_status: Maybe<ServiceInstanceCreationStatus>;
  description: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  illustration_document_id: Maybe<Scalars['DocumentId']['output']>;
  links: Maybe<Array<Maybe<ServiceLink>>>;
  logo_document_id: Maybe<Scalars['DocumentId']['output']>;
  name: Scalars['String']['output'];
  ordering: Scalars['Int']['output'];
  organization: Maybe<Array<Maybe<Organization>>>;
  organization_subscribed: Maybe<Scalars['Boolean']['output']>;
  public: Maybe<Scalars['Boolean']['output']>;
  service_definition: Maybe<ServiceDefinition>;
  slug: Maybe<Scalars['String']['output']>;
  subscriptions: Maybe<Array<Maybe<SubscriptionModel>>>;
  tags: Maybe<Array<ServiceInstanceTag>>;
  user_joined: Maybe<Scalars['Boolean']['output']>;
};

export enum ServiceInstanceCreationStatus {
  Created = 'CREATED',
  Disabled = 'DISABLED',
  Pending = 'PENDING',
  Ready = 'READY'
}

export type ServiceInstanceEdge = {
  __typename?: 'ServiceInstanceEdge';
  cursor: Scalars['String']['output'];
  node: Maybe<ServiceInstance>;
};

export type ServiceInstanceFilter = {
  key: InputMaybe<ServiceInstanceFilterKey>;
  value: Array<Scalars['String']['input']>;
};

export enum ServiceInstanceFilterKey {
  Id = 'id',
  Public = 'public',
  ServiceDefinitionIdentifier = 'service_definition_identifier',
  Tags = 'tags'
}

export enum ServiceInstanceOrdering {
  Description = 'description',
  Name = 'name',
  Ordering = 'ordering'
}

export enum ServiceInstanceTag {
  OpenAev = 'openAEV',
  OpenCti = 'openCTI',
  Others = 'others',
  Trial = 'trial',
  XtmOne = 'xtmOne'
}

export type ServiceLink = Node & {
  __typename?: 'ServiceLink';
  id: Scalars['ID']['output'];
  name: Maybe<Scalars['String']['output']>;
  service_instance_id: Maybe<Scalars['ID']['output']>;
  url: Maybe<Scalars['String']['output']>;
};

export enum ServiceRestriction {
  Access = 'ACCESS',
  AccessUser = 'ACCESS_USER',
  Delete = 'DELETE',
  ManageAccess = 'MANAGE_ACCESS',
  ManageMarketing = 'MANAGE_MARKETING',
  ManageOpenaev = 'MANAGE_OPENAEV',
  ManageOpencti = 'MANAGE_OPENCTI',
  ManageXtmhub = 'MANAGE_XTMHUB',
  ManageXtmone = 'MANAGE_XTMONE',
  Upload = 'UPLOAD',
  Upsert = 'UPSERT'
}

export type Settings = {
  __typename?: 'Settings';
  base_url_front: Scalars['String']['output'];
  capabilities: Array<SettingsCapability>;
  environment: Scalars['String']['output'];
  platform_feature_flags: Array<FeatureFlag>;
  platform_providers: Array<PlatformProvider>;
};

/** What this Hub accepts, for API clients that detect a feature before using it */
export enum SettingsCapability {
  ApiTokens = 'API_TOKENS'
}

export type ShareableResource = {
  __typename?: 'ShareableResource';
  created_at: Scalars['Date']['output'];
  description: Maybe<Scalars['String']['output']>;
  download_number: Maybe<Scalars['Int']['output']>;
  file_name: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  image_type: Maybe<DocumentImageType>;
  name: Maybe<Scalars['String']['output']>;
  source_type: DocumentSourceType;
  status: DocumentStatus;
};

export type SolutionCategory = Node & {
  __typename?: 'SolutionCategory';
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  product: Array<FiligranProduct>;
};

export type SolutionCategoryConnection = {
  __typename?: 'SolutionCategoryConnection';
  edges: Array<SolutionCategoryEdge>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export type SolutionCategoryEdge = {
  __typename?: 'SolutionCategoryEdge';
  cursor: Scalars['String']['output'];
  node: SolutionCategory;
};

export enum SolutionCategoryOrdering {
  Name = 'name'
}

export type Stream = Document & Integration & Node & {
  __typename?: 'Stream';
  blogpost_url: Maybe<Scalars['String']['output']>;
  children_documents: Maybe<Array<ShareableResource>>;
  created_at: Scalars['Date']['output'];
  datasheet_url: Maybe<Scalars['String']['output']>;
  demo_url: Maybe<Scalars['String']['output']>;
  description: Maybe<Scalars['String']['output']>;
  download_number: Maybe<Scalars['Int']['output']>;
  feed_url: Maybe<Scalars['String']['output']>;
  file_name: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  integration_type: IntegrationType;
  license_type: Maybe<LicenseType>;
  meta_description: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  remover_id: Maybe<Scalars['ID']['output']>;
  service_instance: Maybe<ServiceInstance>;
  service_instance_id: Maybe<Scalars['ServiceInstanceId']['output']>;
  share_number: Maybe<Scalars['Int']['output']>;
  short_description: Maybe<Scalars['String']['output']>;
  slug: Scalars['String']['output'];
  solution_categories: Maybe<Array<SolutionCategory>>;
  status: DocumentStatus;
  subscription: Maybe<SubscriptionModel>;
  type: Scalars['String']['output'];
  updated_at: Maybe<Scalars['Date']['output']>;
  updater_id: Maybe<Scalars['String']['output']>;
  uploader: Maybe<DocumentUploader>;
  uploader_organization: Maybe<DocumentUploaderOrganization>;
  use_cases: Maybe<Array<UseCase>>;
};

export type SubscribedServiceInstanceConfiguration = {
  __typename?: 'SubscribedServiceInstanceConfiguration';
  platform_contract: PlatformContract;
  platform_id: Scalars['String']['output'];
  platform_title: Scalars['String']['output'];
  platform_url: Scalars['String']['output'];
  registerer_id: Scalars['String']['output'];
  token: Scalars['String']['output'];
};

export type Subscription = {
  __typename?: 'Subscription';
  AdminUser: Maybe<UserSubscription>;
  MeUser: Maybe<MeUserSubscription>;
  User: Maybe<UserSubscription>;
  UserPending: Maybe<UserPendingSubscription>;
};


export type SubscriptionUserArgs = {
  organizationId: Scalars['ID']['input'];
};


export type SubscriptionUserPendingArgs = {
  organizationId: Scalars['ID']['input'];
};

export type SubscriptionCapability = Node & {
  __typename?: 'SubscriptionCapability';
  id: Scalars['ID']['output'];
  service_capability: Maybe<ServiceCapability>;
};

export type SubscriptionConnection = {
  __typename?: 'SubscriptionConnection';
  edges: Array<SubscriptionEdge>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export type SubscriptionEdge = {
  __typename?: 'SubscriptionEdge';
  cursor: Scalars['String']['output'];
  node: SubscriptionModel;
};

export type SubscriptionFilter = {
  key: SubscriptionFilterKey;
  value: Array<Scalars['String']['input']>;
};

export enum SubscriptionFilterKey {
  OrganizationId = 'organization_id',
  ServiceInstanceId = 'service_instance_id'
}

export type SubscriptionModel = Node & {
  __typename?: 'SubscriptionModel';
  end_date: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  organization: Organization;
  organization_id: Scalars['OrganizationId']['output'];
  service_instance: ServiceInstance;
  service_instance_id: Scalars['ServiceInstanceId']['output'];
  start_date: Maybe<Scalars['Date']['output']>;
  subscription_capability: Maybe<Array<Maybe<SubscriptionCapability>>>;
  user_service: Array<Maybe<UserService>>;
};

export enum SubscriptionOrdering {
  EndDate = 'end_date',
  OrganizationName = 'organization_name',
  ServiceDescription = 'service_description',
  ServiceName = 'service_name',
  ServiceProvider = 'service_provider',
  ServiceType = 'service_type',
  StartDate = 'start_date'
}

export type Success = {
  __typename?: 'Success';
  success: Scalars['Boolean']['output'];
};

export type TaxiiFeed = Document & Integration & Node & {
  __typename?: 'TaxiiFeed';
  blogpost_url: Maybe<Scalars['String']['output']>;
  children_documents: Maybe<Array<ShareableResource>>;
  created_at: Scalars['Date']['output'];
  datasheet_url: Maybe<Scalars['String']['output']>;
  demo_url: Maybe<Scalars['String']['output']>;
  description: Maybe<Scalars['String']['output']>;
  download_number: Maybe<Scalars['Int']['output']>;
  feed_url: Maybe<Scalars['String']['output']>;
  file_name: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  integration_type: IntegrationType;
  license_type: Maybe<LicenseType>;
  meta_description: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  remover_id: Maybe<Scalars['ID']['output']>;
  service_instance: Maybe<ServiceInstance>;
  service_instance_id: Maybe<Scalars['ServiceInstanceId']['output']>;
  share_number: Maybe<Scalars['Int']['output']>;
  short_description: Maybe<Scalars['String']['output']>;
  slug: Scalars['String']['output'];
  solution_categories: Maybe<Array<SolutionCategory>>;
  status: DocumentStatus;
  subscription: Maybe<SubscriptionModel>;
  type: Scalars['String']['output'];
  updated_at: Maybe<Scalars['Date']['output']>;
  updater_id: Maybe<Scalars['String']['output']>;
  uploader: Maybe<DocumentUploader>;
  uploader_organization: Maybe<DocumentUploaderOrganization>;
  use_cases: Maybe<Array<UseCase>>;
};

export type TelemetryResponse = {
  __typename?: 'TelemetryResponse';
  message: Maybe<Scalars['String']['output']>;
  result: Scalars['Boolean']['output'];
};

export type TenantDetails = {
  tenantId: Scalars['String']['input'];
  tenantName: Scalars['String']['input'];
  /** @deprecated Sign the call with the XTM-Hub-Platform-Assertion header instead. A platform that enrolled its key has no token. */
  token: InputMaybe<Scalars['String']['input']>;
  url: Scalars['String']['input'];
};

export type TenantKeyEnrollment = {
  __typename?: 'TenantKeyEnrollment';
  status: PlatformKeyEnrollmentStatus;
  tenantId: Scalars['String']['output'];
};

export type TenantStatus = {
  __typename?: 'TenantStatus';
  commercialModel: Maybe<CommercialModel>;
  organizationName: Maybe<Scalars['String']['output']>;
  status: PlatformRegistrationConnectivityStatus;
  tenantId: Scalars['String']['output'];
};

export type ThirdPartyIntegration = Document & Integration & Node & {
  __typename?: 'ThirdPartyIntegration';
  blogpost_url: Maybe<Scalars['String']['output']>;
  children_documents: Maybe<Array<ShareableResource>>;
  created_at: Scalars['Date']['output'];
  datasheet_url: Maybe<Scalars['String']['output']>;
  demo_url: Maybe<Scalars['String']['output']>;
  description: Maybe<Scalars['String']['output']>;
  download_number: Maybe<Scalars['Int']['output']>;
  file_name: Maybe<Scalars['String']['output']>;
  github_url: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  integration_type: IntegrationType;
  license_type: Maybe<LicenseType>;
  meta_description: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  product_version: Maybe<Scalars['String']['output']>;
  remover_id: Maybe<Scalars['ID']['output']>;
  service_instance: Maybe<ServiceInstance>;
  service_instance_id: Maybe<Scalars['ServiceInstanceId']['output']>;
  share_number: Maybe<Scalars['Int']['output']>;
  short_description: Maybe<Scalars['String']['output']>;
  slug: Scalars['String']['output'];
  solution_categories: Maybe<Array<SolutionCategory>>;
  status: DocumentStatus;
  subscription: Maybe<SubscriptionModel>;
  type: Scalars['String']['output'];
  updated_at: Maybe<Scalars['Date']['output']>;
  updater_id: Maybe<Scalars['String']['output']>;
  uploader: Maybe<DocumentUploader>;
  uploader_organization: Maybe<DocumentUploaderOrganization>;
  use_cases: Maybe<Array<UseCase>>;
  vendor_url: Scalars['String']['output'];
};

export enum Timeline {
  Finished = 'finished',
  Next = 'next',
  Now = 'now',
  UnderConsideration = 'under_consideration'
}

export type UnregisterPlatformInput = {
  identifier: PlatformIdentifier;
  platformId: Scalars['String']['input'];
  tenantId: InputMaybe<Scalars['String']['input']>;
};

export type UpdateBundleUserGroupsInput = {
  roles: Array<UpdateBundleUserGroupsRoleInput>;
  userIds: Array<Scalars['UserId']['input']>;
};

export type UpdateBundleUserGroupsRoleInput = {
  product: PlatformIdentifier;
  role: InputMaybe<ServiceGroupName>;
};

export type UpdateCompetitorInput = {
  domain: InputMaybe<Scalars['String']['input']>;
  id: Scalars['CompetitorId']['input'];
  name: InputMaybe<Scalars['String']['input']>;
  tier: InputMaybe<CompetitorTier>;
};

export type UpdateDeploymentQuotaCapacityInput = {
  newCapacity: Scalars['Int']['input'];
  region: DeploymentRequestPlatformRegion;
};

export type UpdateDeploymentRequestInput = {
  actual_state: InputMaybe<DeploymentRequestPlatformState>;
  end_date: InputMaybe<Scalars['Date']['input']>;
  failure_reason: InputMaybe<Scalars['String']['input']>;
  id: Scalars['DeploymentRequestId']['input'];
  ordering: InputMaybe<Scalars['Int']['input']>;
  platform_id: InputMaybe<Scalars['String']['input']>;
  start_date: InputMaybe<Scalars['Date']['input']>;
  url: InputMaybe<Scalars['String']['input']>;
};

export type UpdateDocumentInput = {
  description: InputMaybe<Scalars['String']['input']>;
  entity_types: InputMaybe<Array<Scalars['String']['input']>>;
  license_type: InputMaybe<LicenseType>;
  meta_description: InputMaybe<Scalars['String']['input']>;
  name: InputMaybe<Scalars['String']['input']>;
  short_description: InputMaybe<Scalars['String']['input']>;
  solution_categories: InputMaybe<Array<Scalars['SolutionCategoryId']['input']>>;
  status: InputMaybe<DocumentStatus>;
  uploader_id: InputMaybe<Scalars['UserId']['input']>;
  uploader_organization_id: InputMaybe<Scalars['OrganizationId']['input']>;
  use_cases: InputMaybe<Array<Scalars['UseCaseId']['input']>>;
};

export type UpdateEpicInput = {
  active: InputMaybe<Scalars['Boolean']['input']>;
  description: InputMaybe<Scalars['String']['input']>;
  edition_type: EditionType;
  expected_value: InputMaybe<Scalars['String']['input']>;
  is_integration: InputMaybe<Scalars['Boolean']['input']>;
  problem_to_solve: InputMaybe<Scalars['String']['input']>;
  products: InputMaybe<Array<FiligranProduct>>;
  proposed_solution: InputMaybe<Scalars['String']['input']>;
  short_description: InputMaybe<Scalars['String']['input']>;
  slack_link: InputMaybe<Scalars['String']['input']>;
  timeline: InputMaybe<Timeline>;
  title: InputMaybe<Scalars['String']['input']>;
};

export type UpdatePlatformServiceMetadataInput = {
  name: InputMaybe<Scalars['String']['input']>;
  serviceInstanceId: Scalars['ServiceInstanceId']['input'];
};

export type UpdateRolePortalInput = {
  capabilities: Array<PortalCapability>;
  name: Scalars['String']['input'];
};

export type UpdateSsoGroupRolePortalInput = {
  rolePortal: Scalars['String']['input'];
  ssoGroup: Scalars['String']['input'];
};

export type UpdateServiceGroupsInput = {
  groups: Array<UpdateServiceGroupsInputGroup>;
};

export type UpdateServiceGroupsInputGroup = {
  id: Scalars['ServiceGroupId']['input'];
  userIds: Array<Scalars['UserId']['input']>;
};

export type UpdateSubscriptionInput = {
  capability_ids: InputMaybe<Array<Scalars['Service_CapabilityId']['input']>>;
  end_date: InputMaybe<Scalars['Date']['input']>;
  start_date: InputMaybe<Scalars['Date']['input']>;
};

export type UpdateVotableFeatureInput = {
  active: InputMaybe<Scalars['Boolean']['input']>;
  description: InputMaybe<Scalars['String']['input']>;
  /** Send null to remove the current illustration. */
  illustration_document_id: InputMaybe<Scalars['DocumentId']['input']>;
  position: InputMaybe<Scalars['Int']['input']>;
  product: InputMaybe<FiligranProduct>;
  short_description: InputMaybe<Scalars['String']['input']>;
  title: InputMaybe<Scalars['String']['input']>;
  use_case_ids: InputMaybe<Array<Scalars['UseCaseId']['input']>>;
};

export type UpdateVotingRoundInput = {
  description: InputMaybe<Scalars['String']['input']>;
  name: InputMaybe<Scalars['String']['input']>;
  theme: InputMaybe<VotingRoundTheme>;
};

export type UpsertContentTranslationInput = {
  key: Scalars['String']['input'];
  values: Array<ContentTranslationValueInput>;
};

export type UseCase = Node & {
  __typename?: 'UseCase';
  color: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  product: Array<FiligranProduct>;
};

export type UseCaseConnection = {
  __typename?: 'UseCaseConnection';
  edges: Array<UseCaseEdge>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export type UseCaseEdge = {
  __typename?: 'UseCaseEdge';
  cursor: Scalars['String']['output'];
  node: UseCase;
};

export enum UseCaseOrdering {
  Color = 'color',
  Name = 'name'
}

export type User = Node & {
  __typename?: 'User';
  /** Same access rule as User.country. */
  capabilities: Maybe<Array<Capability>>;
  /**
   * Visible to the user themselves, to a reader with BYPASS, or to one with ADMINISTRATE_ORGANIZATION or MANAGE_ACCESS
   * on their selected organization when the user is a member of it.
   * A refused read answers null and adds a ForbiddenAccess error, without failing the whole query.
   */
  country: Maybe<Scalars['String']['output']>;
  /** Same access rule as User.country, except that reading one's own account gives no access by itself. */
  disabled: Maybe<Scalars['Boolean']['output']>;
  email: Scalars['String']['output'];
  first_name: Maybe<Scalars['String']['output']>;
  /** Same access rule as User.country. */
  has_replied_satisfaction: Maybe<HasRepliedSatisfaction>;
  id: Scalars['ID']['output'];
  /** Same access rule as User.disabled. */
  invitation_date: Maybe<Scalars['Date']['output']>;
  /** Same access rule as User.disabled. */
  last_login: Maybe<Scalars['Date']['output']>;
  last_name: Maybe<Scalars['String']['output']>;
  /** Same access rule as User.country. */
  organization_capabilities: Maybe<Array<OrganizationCapabilities>>;
  /** Same access rule as User.country. */
  organizations: Maybe<Array<Organization>>;
  /** Same access rule as User.country. */
  pending_organization_id: Maybe<Scalars['OrganizationId']['output']>;
  picture: Maybe<Scalars['String']['output']>;
  /** Same access rule as User.country. */
  roles_portal: Maybe<Array<RolePortal>>;
  selected_language: Maybe<Scalars['String']['output']>;
  /** Same access rule as User.country. */
  selected_org_capabilities: Maybe<Array<OrganizationCapability>>;
  /** Same access rule as User.country. */
  selected_organization_id: Maybe<Scalars['OrganizationId']['output']>;
  /** Same access rule as User.disabled. */
  status: Maybe<UserAccountStatus>;
};

export enum UserAccountStatus {
  Expired = 'expired',
  Invited = 'invited',
  Waiting = 'waiting'
}

export type UserConnection = {
  __typename?: 'UserConnection';
  edges: Array<UserEdge>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export type UserEdge = {
  __typename?: 'UserEdge';
  cursor: Scalars['String']['output'];
  node: User;
};

export enum UserOrdering {
  Country = 'country',
  Disabled = 'disabled',
  Email = 'email',
  FirstName = 'first_name',
  InvitationDate = 'invitation_date',
  LastLogin = 'last_login',
  LastName = 'last_name'
}

export type UserPendingSubscription = {
  __typename?: 'UserPendingSubscription';
  delete: Maybe<User>;
  invalidate: Maybe<OrganizationRef>;
};

export type UserPlatformGroup = {
  __typename?: 'UserPlatformGroup';
  name: ServiceGroupName;
  platformIdentifier: PlatformIdentifier;
};

export type UserService = Node & {
  __typename?: 'UserService';
  id: Scalars['ID']['output'];
  ordering: Maybe<Scalars['Int']['output']>;
  subscription: Maybe<SubscriptionModel>;
  subscription_id: Scalars['ID']['output'];
  user: Maybe<User>;
  user_id: Scalars['ID']['output'];
  user_service_capability: Maybe<Array<Maybe<UserServiceCapability>>>;
};

export type UserServiceAddInput = {
  capabilities: InputMaybe<Array<Scalars['String']['input']>>;
  email: Array<Scalars['String']['input']>;
  subscription_id: Scalars['SubscriptionId']['input'];
};

export type UserServiceAddYourselfInput = {
  email: Array<Scalars['String']['input']>;
  serviceInstanceId: InputMaybe<Scalars['ServiceInstanceId']['input']>;
};

export type UserServiceCapabilitiesResponse = {
  __typename?: 'UserServiceCapabilitiesResponse';
  subscription_id: Maybe<Scalars['SubscriptionId']['output']>;
  userServiceCapabilities: Array<UserServiceCapability>;
};

export type UserServiceCapability = Node & {
  __typename?: 'UserServiceCapability';
  generic_service_capability: Maybe<GenericServiceCapability>;
  id: Scalars['ID']['output'];
  subscription_capability: Maybe<SubscriptionCapability>;
  user_service_id: Scalars['ID']['output'];
};

export type UserServiceConnection = {
  __typename?: 'UserServiceConnection';
  edges: Array<UserServiceEdge>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export type UserServiceDeleted = Node & {
  __typename?: 'UserServiceDeleted';
  id: Scalars['ID']['output'];
  subscription_id: Scalars['ID']['output'];
  user_id: Scalars['ID']['output'];
};

export type UserServiceEdge = {
  __typename?: 'UserServiceEdge';
  cursor: Scalars['String']['output'];
  node: Maybe<UserService>;
};

export type UserServiceEditInput = {
  capabilities: Array<Scalars['String']['input']>;
  userServiceId: Scalars['User_ServiceId']['input'];
};

export enum UserServiceOrdering {
  Email = 'email',
  FirstName = 'first_name',
  LastName = 'last_name'
}

export type UserServicesAddCapabilitiesInput = {
  capabilities: Array<Scalars['String']['input']>;
  userServiceIds: Array<Scalars['User_ServiceId']['input']>;
};

export type UserServicesDeleteInput = {
  userServiceIds: Array<Scalars['User_ServiceId']['input']>;
};

export type UserSubscription = {
  __typename?: 'UserSubscription';
  add: Maybe<User>;
  delete: Maybe<User>;
  edit: Maybe<User>;
  merge: Maybe<MergeEvent>;
};

export type UsersWithCapabilitiesInOrganizationInput = {
  capabilities: Array<OrganizationCapability>;
  organizationId: Scalars['OrganizationId']['input'];
};

export type VotableFeature = Node & {
  __typename?: 'VotableFeature';
  active: Scalars['Boolean']['output'];
  created_at: Scalars['Date']['output'];
  description: Scalars['String']['output'];
  has_my_vote: Scalars['Boolean']['output'];
  id: Scalars['ID']['output'];
  illustration_document: Maybe<Document>;
  illustration_document_id: Maybe<Scalars['DocumentId']['output']>;
  position: Scalars['Int']['output'];
  product: FiligranProduct;
  short_description: Scalars['String']['output'];
  title: Scalars['String']['output'];
  updated_at: Maybe<Scalars['Date']['output']>;
  use_cases: Array<UseCase>;
  voting_round_id: Scalars['VotingRoundId']['output'];
};

export type VotableFeatureResult = {
  __typename?: 'VotableFeatureResult';
  feature: VotableFeature;
  vote_count: Scalars['Int']['output'];
};

export type VotingRound = Node & {
  __typename?: 'VotingRound';
  closed_at: Maybe<Scalars['Date']['output']>;
  created_at: Scalars['Date']['output'];
  description: Maybe<Scalars['String']['output']>;
  feature_count: Scalars['Int']['output'];
  features: Array<VotableFeature>;
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  opened_at: Maybe<Scalars['Date']['output']>;
  service_instance_id: Scalars['ServiceInstanceId']['output'];
  status: VotingRoundStatus;
  theme: VotingRoundTheme;
  updated_at: Maybe<Scalars['Date']['output']>;
};

export type VotingRoundResults = {
  __typename?: 'VotingRoundResults';
  results: Array<VotableFeatureResult>;
  round: VotingRound;
  total_voters: Scalars['Int']['output'];
};

export enum VotingRoundStatus {
  Closed = 'closed',
  Draft = 'draft',
  Open = 'open'
}

/** Visual identity applied to the public banner and voting page of a round. */
export enum VotingRoundTheme {
  Default = 'default',
  Thread = 'thread'
}

export type XtmoneIntegrationStatus = {
  __typename?: 'XtmoneIntegrationStatus';
  last_checked_at: Maybe<Scalars['String']['output']>;
  linked: Scalars['Boolean']['output'];
  openaev: XtmoneIntegrationStatusEntry;
  opencti: XtmoneIntegrationStatusEntry;
};

export type XtmoneIntegrationStatusEntry = {
  __typename?: 'XtmoneIntegrationStatusEntry';
  connected: Scalars['Boolean']['output'];
  last_checked_at: Maybe<Scalars['String']['output']>;
  status: Scalars['String']['output'];
};

/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
export type AdminUnregisterPlatformMutationVariables = Exact<{
  serviceInstanceId: any;
}>;


export type AdminUnregisterPlatformMutation = { adminUnregisterPlatform: { success: boolean } };

export type AdminRegisteredPlatformRowFragment = { service_instance_id: any, platform_id: string, title: string, url: string, identifier: Types.PlatformIdentifier, version: string | null, contract: Types.PlatformContract, commercial_model: Types.CommercialModel, tenant_id: string | null, tenant_name: string | null, status: Types.PlatformConfigurationStatus, last_connectivity_check: any, is_trial: boolean, organization: { id: any, name: string } | null, registerer: { id: any, email: string, first_name: string | null, last_name: string | null } | null, credential: { kind: Types.RegisteredPlatformCredentialKind } };

export type AdminRegisteredPlatformsQueryVariables = Exact<{
  first: number;
  after: string | null | undefined;
  orderBy: Types.AdminRegisteredPlatformOrdering;
  orderMode: Types.OrderingMode;
  searchTerm: string | null | undefined;
  filter: Types.AdminRegisteredPlatformsFilter | null | undefined;
}>;


export type AdminRegisteredPlatformsQuery = { adminRegisteredPlatforms: { totalCount: number, edges: Array<{ node: { service_instance_id: any, platform_id: string, title: string, url: string, identifier: Types.PlatformIdentifier, version: string | null, contract: Types.PlatformContract, commercial_model: Types.CommercialModel, tenant_id: string | null, tenant_name: string | null, status: Types.PlatformConfigurationStatus, last_connectivity_check: any, is_trial: boolean, organization: { id: any, name: string } | null, registerer: { id: any, email: string, first_name: string | null, last_name: string | null } | null, credential: { kind: Types.RegisteredPlatformCredentialKind } } }> } };

export type ApiTokenCreateMutationVariables = Exact<{
  input: Types.CreateApiTokenInput;
}>;


export type ApiTokenCreateMutation = { createApiToken: { token: string, api_token: { id: string, name: string, token_prefix: string, scope: Types.ApiTokenScope, organization_id: string, organization_name: string, expires_at: any, last_used_at: any, created_at: any, revoked_at: any } } };

export type ApiTokenRevokeMutationVariables = Exact<{
  id: any;
}>;


export type ApiTokenRevokeMutation = { revokeApiToken: { id: string, name: string, token_prefix: string, scope: Types.ApiTokenScope, organization_id: string, organization_name: string, expires_at: any, last_used_at: any, created_at: any, revoked_at: any } };

export type ApiTokenRowFragment = { id: string, name: string, token_prefix: string, scope: Types.ApiTokenScope, organization_id: string, organization_name: string, expires_at: any, last_used_at: any, created_at: any, revoked_at: any };

export type ApiTokensQueryVariables = Exact<{ [key: string]: never; }>;


export type ApiTokensQuery = { apiTokens: Array<{ id: string, name: string, token_prefix: string, scope: Types.ApiTokenScope, organization_id: string, organization_name: string, expires_at: any, last_used_at: any, created_at: any, revoked_at: any }> };

export type LoginMutationVariables = Exact<{
  email: string;
  password: string;
}>;


export type LoginMutation = { login: { id: string } | null };

export type LogoutMutationVariables = Exact<{ [key: string]: never; }>;


export type LogoutMutation = { logout: string };

export type CompetitorAddMutationVariables = Exact<{
  input: Types.CreateCompetitorInput;
}>;


export type CompetitorAddMutation = { createCompetitor: { id: string, name: string, domain: string, tier: Types.CompetitorTier } };

export type CompetitorEditMutationVariables = Exact<{
  input: Types.UpdateCompetitorInput;
}>;


export type CompetitorEditMutation = { updateCompetitor: { id: string, name: string, domain: string, tier: Types.CompetitorTier } };

export type CompetitorDeleteMutationVariables = Exact<{
  id: any;
}>;


export type CompetitorDeleteMutation = { deleteCompetitor: { id: string } };

export type CompetitorRowFragment = { id: string, name: string, domain: string, tier: Types.CompetitorTier };

export type CompetitorsListQueryVariables = Exact<{
  count: number;
  cursor: string | null | undefined;
  orderBy: Types.CompetitorOrdering;
  orderMode: Types.OrderingMode;
}>;


export type CompetitorsListQuery = { competitors: { totalCount: number, edges: Array<{ node: { id: string, name: string, domain: string, tier: Types.CompetitorTier } }> } };

export type SaveContentTranslationDraftMutationVariables = Exact<{
  input: Types.UpsertContentTranslationInput;
}>;


export type SaveContentTranslationDraftMutation = { saveContentTranslationDraft: Array<{ key: string, locale: Types.Locale, value: string }> };

export type PublishContentTranslationDraftsMutationVariables = Exact<{ [key: string]: never; }>;


export type PublishContentTranslationDraftsMutation = { publishContentTranslationDrafts: Array<{ key: string, locale: Types.Locale }> };

export type DiscardContentTranslationDraftsMutationVariables = Exact<{ [key: string]: never; }>;


export type DiscardContentTranslationDraftsMutation = { discardContentTranslationDrafts: number };

export type ContentTranslationsByLocaleQueryVariables = Exact<{
  locale: Types.Locale | null | undefined;
}>;


export type ContentTranslationsByLocaleQuery = { contentTranslations: Array<{ key: string, value: string }> };

export type ContentTranslationKeysQueryVariables = Exact<{ [key: string]: never; }>;


export type ContentTranslationKeysQuery = { contentTranslations: Array<{ key: string }> };

export type ContentTranslationForKeyQueryVariables = Exact<{
  keys: Array<string> | string | null | undefined;
}>;


export type ContentTranslationForKeyQuery = { contentTranslations: Array<{ key: string, locale: Types.Locale, value: string }>, contentTranslationDrafts: Array<{ key: string, locale: Types.Locale, value: string }> };

export type ContentTranslationDraftsQueryVariables = Exact<{ [key: string]: never; }>;


export type ContentTranslationDraftsQuery = { contentTranslationDrafts: Array<{ key: string, locale: Types.Locale, value: string }> };

export type TrialsAdminCancelDeploymentRequestMutationVariables = Exact<{
  deploymentRequestId: any;
}>;


export type TrialsAdminCancelDeploymentRequestMutation = { adminCancelDeploymentRequest: { id: string } | null };

export type TrialsCancelDeploymentRequestMutationVariables = Exact<{
  deploymentRequestId: any;
  cancellationReason: string | null | undefined;
}>;


export type TrialsCancelDeploymentRequestMutation = { cancelDeploymentRequest: { id: string, region: Types.DeploymentRequestPlatformRegion, type: Types.DeploymentRequestDeploymentType, platform_identifier: Types.PlatformIdentifier | null, hub_status: Types.DeploymentRequestHubStatus, counts_in_orga_quota: boolean } | null };

export type TrialsReorderDeploymentRequestInQueueMutationVariables = Exact<{
  input: Types.ReorderDeploymentRequestInQueueInput;
}>;


export type TrialsReorderDeploymentRequestInQueueMutation = { reorderDeploymentRequestInQueue: { success: boolean } };

export type TrialsUpdateDeploymentQuotaCapacityMutationVariables = Exact<{
  input: Types.UpdateDeploymentQuotaCapacityInput;
}>;


export type TrialsUpdateDeploymentQuotaCapacityMutation = { updateDeploymentQuotaCapacity: { success: boolean } };

export type TrialsProductFragment = { id: string, platform_identifier: Types.PlatformIdentifier | null, hub_status: Types.DeploymentRequestHubStatus, platform_id: string | null, platform_url: string | null, url: string | null };

export type TrialsRowFragment = { id: string, service_instance_id: any, ordering: number, hub_status: Types.DeploymentRequestHubStatus, requester_email: string | null, organization_name: string | null, region: Types.DeploymentRequestPlatformRegion, request_date: any, start_date: any, end_date: any, cancellation_date: any, cancellation_user_email: string | null, cancellation_reason: string | null, children: Array<{ id: string, platform_identifier: Types.PlatformIdentifier | null, hub_status: Types.DeploymentRequestHubStatus, platform_id: string | null, platform_url: string | null, url: string | null }> | null };

export type TrialsQuotaFragment = { id: string, region: Types.DeploymentRequestPlatformRegion, availableCount: number, capacity: number };

export type TrialsListQueryVariables = Exact<{
  count: number;
  cursor: string | null | undefined;
  orderBy: Types.DeploymentRequestOrdering;
  orderMode: Types.OrderingMode;
  filters: Array<Types.DeploymentRequestFilter> | Types.DeploymentRequestFilter | null | undefined;
  searchTerm: string | null | undefined;
  searchRegions: Array<Types.DeploymentRequestPlatformRegion> | Types.DeploymentRequestPlatformRegion | null | undefined;
}>;


export type TrialsListQuery = { deploymentRequestsList: { totalCount: number, edges: Array<{ node: { id: string, service_instance_id: any, ordering: number, hub_status: Types.DeploymentRequestHubStatus, requester_email: string | null, organization_name: string | null, region: Types.DeploymentRequestPlatformRegion, request_date: any, start_date: any, end_date: any, cancellation_date: any, cancellation_user_email: string | null, cancellation_reason: string | null, children: Array<{ id: string, platform_identifier: Types.PlatformIdentifier | null, hub_status: Types.DeploymentRequestHubStatus, platform_id: string | null, platform_url: string | null, url: string | null }> | null } }> } };

export type TrialsQuotasQueryVariables = Exact<{ [key: string]: never; }>;


export type TrialsQuotasQuery = { deploymentRequestsAvailable: Array<{ id: string, region: Types.DeploymentRequestPlatformRegion, availableCount: number, capacity: number }> };

export type XtmPlatformBundleProductFragment = { platform_identifier: Types.PlatformIdentifier | null, service_instance_id: any, url: string | null, service_instance: { name: string } | null, registered_platform: { status: Types.PlatformConfigurationStatus | null, last_connectivity_check: any, url: string, myGroups: Array<{ id: string, name: Types.ServiceGroupName }> | null } | null };

export type XtmPlatformBundleDetailsFragment = { id: string, service_instance_id: any, organization_name: string | null, start_date: any, end_date: any, hub_status: Types.DeploymentRequestHubStatus, requester_email: string | null, request_date: any, cancellation_date: any, children: Array<{ platform_identifier: Types.PlatformIdentifier | null, service_instance_id: any, url: string | null, service_instance: { name: string } | null, registered_platform: { status: Types.PlatformConfigurationStatus | null, last_connectivity_check: any, url: string, myGroups: Array<{ id: string, name: Types.ServiceGroupName }> | null } | null }> | null };

export type XtmPlatformBundleQueryVariables = Exact<{ [key: string]: never; }>;


export type XtmPlatformBundleQuery = { xtmPlatformBundle: { id: string, service_instance_id: any, organization_name: string | null, start_date: any, end_date: any, hub_status: Types.DeploymentRequestHubStatus, requester_email: string | null, request_date: any, cancellation_date: any, children: Array<{ platform_identifier: Types.PlatformIdentifier | null, service_instance_id: any, url: string | null, service_instance: { name: string } | null, registered_platform: { status: Types.PlatformConfigurationStatus | null, last_connectivity_check: any, url: string, myGroups: Array<{ id: string, name: Types.ServiceGroupName }> | null } | null }> | null } | null };

export type XtmoneIntegrationStatusEntryFragment = { status: string, connected: boolean, last_checked_at: string | null };

export type XtmoneIntegrationStatusFragment = { linked: boolean, last_checked_at: string | null, opencti: { status: string, connected: boolean, last_checked_at: string | null }, openaev: { status: string, connected: boolean, last_checked_at: string | null } };

export type XtmonePlatformIntegrationStatusQueryVariables = Exact<{
  serviceInstanceId: any;
}>;


export type XtmonePlatformIntegrationStatusQuery = { xtmonePlatformIntegrationStatus: { linked: boolean, last_checked_at: string | null, opencti: { status: string, connected: boolean, last_checked_at: string | null }, openaev: { status: string, connected: boolean, last_checked_at: string | null } } | null };

export type DocumentFacetsQueryVariables = Exact<{
  input: Types.LoadDocumentFacetInput;
}>;


export type DocumentFacetsQuery = { documentFacets: { integration_type: Array<{ value: string, count: number }>, license_type: Array<{ value: string, count: number }>, manager_supported: Array<{ value: string, count: number }>, verified: Array<{ value: string, count: number }>, solution_category: Array<{ value: string, count: number }>, use_case: Array<{ value: string, count: number }>, entity_type: Array<{ value: string, count: number }> } | null };

export type IncrementShareNumberDocumentMutationVariables = Exact<{
  documentId: any;
}>;


export type IncrementShareNumberDocumentMutation = { incrementShareNumberDocument: { share_number: number | null } };

export type DocumentCreateMutationVariables = Exact<{
  input: Types.CreateDocumentInput;
  metadata: Array<Types.DocumentMetadata> | Types.DocumentMetadata;
  serviceInstanceId: any;
  sourceDocument: any;
  logo: any;
  images: Array<any> | any | null | undefined;
}>;


export type DocumentCreateMutation = { createDocument:
    | { __typename: 'Connector', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, product_version: string | null, container_image: string | null, verified: boolean, source_code: string | null, subscription_link: string | null, manager_supported: boolean, playbook_supported: boolean, minimum_deployable_version: string | null, contact: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'CsvFeed', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'CustomDashboard', product_version: string | null, id: string, type: string, file_name: string, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'CustomView', product_version: string | null, entity_types: Array<string> | null, id: string, type: string, file_name: string, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'DefaultDocument', id: string, type: string, file_name: string | null, created_at: any, name: string | null, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'IntegrationHack', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'OpenAEVScenario', product_version: string | null, id: string, type: string, file_name: string, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'OpenCTIPlaybook', product_version: string | null, id: string, type: string, file_name: string, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'RssFeed', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'Stream', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'TaxiiFeed', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'ThirdPartyIntegration', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, product_version: string | null, vendor_url: string, github_url: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
   };

export type DocumentUpdateMutationVariables = Exact<{
  documentId: any;
  input: Types.UpdateDocumentInput;
  metadata: Array<Types.DocumentMetadata> | Types.DocumentMetadata;
  serviceInstanceId: any;
  sourceDocument: any;
  logo: any;
  images: Array<any> | any | null | undefined;
  existingImageIds: Array<any> | any | null | undefined;
}>;


export type DocumentUpdateMutation = { updateDocument:
    | { __typename: 'Connector', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, product_version: string | null, container_image: string | null, verified: boolean, source_code: string | null, subscription_link: string | null, manager_supported: boolean, playbook_supported: boolean, minimum_deployable_version: string | null, contact: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'CsvFeed', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'CustomDashboard', product_version: string | null, id: string, type: string, file_name: string, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'CustomView', product_version: string | null, entity_types: Array<string> | null, id: string, type: string, file_name: string, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'DefaultDocument', id: string, type: string, file_name: string | null, created_at: any, name: string | null, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'IntegrationHack', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'OpenAEVScenario', product_version: string | null, id: string, type: string, file_name: string, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'OpenCTIPlaybook', product_version: string | null, id: string, type: string, file_name: string, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'RssFeed', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'Stream', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'TaxiiFeed', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'ThirdPartyIntegration', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, product_version: string | null, vendor_url: string, github_url: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
   };

export type DocumentDeleteMutationVariables = Exact<{
  documentId: any;
  serviceInstanceId: any;
}>;


export type DocumentDeleteMutation = { deleteDocument: { id: string } };

export type OneClickDeployMutationVariables = Exact<{
  input: Types.OneClickDeployInput;
}>;


export type OneClickDeployMutation = { sendTelemetryEvent: { oneClickDeploy: { result: boolean, message: string | null } | null } | null };

type DocumentItem_Connector_Fragment = { __typename: 'Connector', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, product_version: string | null, container_image: string | null, verified: boolean, source_code: string | null, subscription_link: string | null, manager_supported: boolean, playbook_supported: boolean, minimum_deployable_version: string | null, contact: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null };

type DocumentItem_CsvFeed_Fragment = { __typename: 'CsvFeed', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null };

type DocumentItem_CustomDashboard_Fragment = { __typename: 'CustomDashboard', product_version: string | null, id: string, type: string, file_name: string, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null };

type DocumentItem_CustomView_Fragment = { __typename: 'CustomView', product_version: string | null, entity_types: Array<string> | null, id: string, type: string, file_name: string, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null };

type DocumentItem_DefaultDocument_Fragment = { __typename: 'DefaultDocument', id: string, type: string, file_name: string | null, created_at: any, name: string | null, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null };

type DocumentItem_IntegrationHack_Fragment = { __typename: 'IntegrationHack', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null };

type DocumentItem_OpenAevScenario_Fragment = { __typename: 'OpenAEVScenario', product_version: string | null, id: string, type: string, file_name: string, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null };

type DocumentItem_OpenCtiPlaybook_Fragment = { __typename: 'OpenCTIPlaybook', product_version: string | null, id: string, type: string, file_name: string, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null };

type DocumentItem_RssFeed_Fragment = { __typename: 'RssFeed', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null };

type DocumentItem_Stream_Fragment = { __typename: 'Stream', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null };

type DocumentItem_TaxiiFeed_Fragment = { __typename: 'TaxiiFeed', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null };

type DocumentItem_ThirdPartyIntegration_Fragment = { __typename: 'ThirdPartyIntegration', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, product_version: string | null, vendor_url: string, github_url: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null };

export type DocumentItemFragment =
  | DocumentItem_Connector_Fragment
  | DocumentItem_CsvFeed_Fragment
  | DocumentItem_CustomDashboard_Fragment
  | DocumentItem_CustomView_Fragment
  | DocumentItem_DefaultDocument_Fragment
  | DocumentItem_IntegrationHack_Fragment
  | DocumentItem_OpenAevScenario_Fragment
  | DocumentItem_OpenCtiPlaybook_Fragment
  | DocumentItem_RssFeed_Fragment
  | DocumentItem_Stream_Fragment
  | DocumentItem_TaxiiFeed_Fragment
  | DocumentItem_ThirdPartyIntegration_Fragment
;

type HomepageResourceDocument_Connector_Fragment = { __typename: 'Connector', service_instance_id: any, integration_type: Types.IntegrationType, product_version: string | null, verified: boolean, manager_supported: boolean, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null };

type HomepageResourceDocument_CsvFeed_Fragment = { __typename: 'CsvFeed', service_instance_id: any, integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null };

type HomepageResourceDocument_CustomDashboard_Fragment = { __typename: 'CustomDashboard', service_instance_id: any, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null };

type HomepageResourceDocument_CustomView_Fragment = { __typename: 'CustomView', service_instance_id: any, entity_types: Array<string> | null, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null };

type HomepageResourceDocument_DefaultDocument_Fragment = { __typename: 'DefaultDocument', service_instance_id: any, id: string, name: string | null, short_description: string | null, slug: string | null, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null };

type HomepageResourceDocument_IntegrationHack_Fragment = { __typename: 'IntegrationHack', service_instance_id: any, integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null };

type HomepageResourceDocument_OpenAevScenario_Fragment = { __typename: 'OpenAEVScenario', service_instance_id: any, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null };

type HomepageResourceDocument_OpenCtiPlaybook_Fragment = { __typename: 'OpenCTIPlaybook', service_instance_id: any, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null };

type HomepageResourceDocument_RssFeed_Fragment = { __typename: 'RssFeed', service_instance_id: any, integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null };

type HomepageResourceDocument_Stream_Fragment = { __typename: 'Stream', service_instance_id: any, integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null };

type HomepageResourceDocument_TaxiiFeed_Fragment = { __typename: 'TaxiiFeed', service_instance_id: any, integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null };

type HomepageResourceDocument_ThirdPartyIntegration_Fragment = { __typename: 'ThirdPartyIntegration', service_instance_id: any, integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null };

export type HomepageResourceDocumentFragment =
  | HomepageResourceDocument_Connector_Fragment
  | HomepageResourceDocument_CsvFeed_Fragment
  | HomepageResourceDocument_CustomDashboard_Fragment
  | HomepageResourceDocument_CustomView_Fragment
  | HomepageResourceDocument_DefaultDocument_Fragment
  | HomepageResourceDocument_IntegrationHack_Fragment
  | HomepageResourceDocument_OpenAevScenario_Fragment
  | HomepageResourceDocument_OpenCtiPlaybook_Fragment
  | HomepageResourceDocument_RssFeed_Fragment
  | HomepageResourceDocument_Stream_Fragment
  | HomepageResourceDocument_TaxiiFeed_Fragment
  | HomepageResourceDocument_ThirdPartyIntegration_Fragment
;

type HomepageDocument_Connector_Fragment = { verified: boolean, manager_supported: boolean, id: string, name: string, short_description: string | null, type: string, status: Types.DocumentStatus, slug: string, service_instance_id: any, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string }> | null };

type HomepageDocument_CsvFeed_Fragment = { id: string, name: string, short_description: string | null, type: string, status: Types.DocumentStatus, slug: string, service_instance_id: any, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string }> | null };

type HomepageDocument_CustomDashboard_Fragment = { id: string, name: string, short_description: string | null, type: string, status: Types.DocumentStatus, slug: string, service_instance_id: any, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string }> | null };

type HomepageDocument_CustomView_Fragment = { id: string, name: string, short_description: string | null, type: string, status: Types.DocumentStatus, slug: string, service_instance_id: any, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string }> | null };

type HomepageDocument_DefaultDocument_Fragment = { id: string, name: string | null, short_description: string | null, type: string, status: Types.DocumentStatus, slug: string | null, service_instance_id: any, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string }> | null };

type HomepageDocument_IntegrationHack_Fragment = { id: string, name: string, short_description: string | null, type: string, status: Types.DocumentStatus, slug: string, service_instance_id: any, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string }> | null };

type HomepageDocument_OpenAevScenario_Fragment = { id: string, name: string, short_description: string | null, type: string, status: Types.DocumentStatus, slug: string, service_instance_id: any, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string }> | null };

type HomepageDocument_OpenCtiPlaybook_Fragment = { id: string, name: string, short_description: string | null, type: string, status: Types.DocumentStatus, slug: string, service_instance_id: any, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string }> | null };

type HomepageDocument_RssFeed_Fragment = { id: string, name: string, short_description: string | null, type: string, status: Types.DocumentStatus, slug: string, service_instance_id: any, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string }> | null };

type HomepageDocument_Stream_Fragment = { id: string, name: string, short_description: string | null, type: string, status: Types.DocumentStatus, slug: string, service_instance_id: any, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string }> | null };

type HomepageDocument_TaxiiFeed_Fragment = { id: string, name: string, short_description: string | null, type: string, status: Types.DocumentStatus, slug: string, service_instance_id: any, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string }> | null };

type HomepageDocument_ThirdPartyIntegration_Fragment = { id: string, name: string, short_description: string | null, type: string, status: Types.DocumentStatus, slug: string, service_instance_id: any, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string }> | null };

export type HomepageDocumentFragment =
  | HomepageDocument_Connector_Fragment
  | HomepageDocument_CsvFeed_Fragment
  | HomepageDocument_CustomDashboard_Fragment
  | HomepageDocument_CustomView_Fragment
  | HomepageDocument_DefaultDocument_Fragment
  | HomepageDocument_IntegrationHack_Fragment
  | HomepageDocument_OpenAevScenario_Fragment
  | HomepageDocument_OpenCtiPlaybook_Fragment
  | HomepageDocument_RssFeed_Fragment
  | HomepageDocument_Stream_Fragment
  | HomepageDocument_TaxiiFeed_Fragment
  | HomepageDocument_ThirdPartyIntegration_Fragment
;

export type MostDeployedDocumentsQueryQueryVariables = Exact<{
  limit: number;
  platformIdentifiers: Array<Types.PlatformIdentifier> | Types.PlatformIdentifier | null | undefined;
}>;


export type MostDeployedDocumentsQueryQuery = { mostDeployedDocuments: Array<
    | { __typename: 'Connector', service_instance_id: any, integration_type: Types.IntegrationType, product_version: string | null, verified: boolean, manager_supported: boolean, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
    | { __typename: 'CsvFeed', service_instance_id: any, integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
    | { __typename: 'CustomDashboard', service_instance_id: any, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
    | { __typename: 'CustomView', service_instance_id: any, entity_types: Array<string> | null, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
    | { __typename: 'DefaultDocument', service_instance_id: any, id: string, name: string | null, short_description: string | null, slug: string | null, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
    | { __typename: 'IntegrationHack', service_instance_id: any, integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
    | { __typename: 'OpenAEVScenario', service_instance_id: any, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
    | { __typename: 'OpenCTIPlaybook', service_instance_id: any, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
    | { __typename: 'RssFeed', service_instance_id: any, integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
    | { __typename: 'Stream', service_instance_id: any, integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
    | { __typename: 'TaxiiFeed', service_instance_id: any, integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
    | { __typename: 'ThirdPartyIntegration', service_instance_id: any, integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
  > };

export type NewestDocumentsQueryQueryVariables = Exact<{
  limit: number;
  platformIdentifiers: Array<Types.PlatformIdentifier> | Types.PlatformIdentifier | null | undefined;
}>;


export type NewestDocumentsQueryQuery = { newestDocuments: Array<
    | { __typename: 'Connector', service_instance_id: any, integration_type: Types.IntegrationType, product_version: string | null, verified: boolean, manager_supported: boolean, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
    | { __typename: 'CsvFeed', service_instance_id: any, integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
    | { __typename: 'CustomDashboard', service_instance_id: any, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
    | { __typename: 'CustomView', service_instance_id: any, entity_types: Array<string> | null, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
    | { __typename: 'DefaultDocument', service_instance_id: any, id: string, name: string | null, short_description: string | null, slug: string | null, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
    | { __typename: 'IntegrationHack', service_instance_id: any, integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
    | { __typename: 'OpenAEVScenario', service_instance_id: any, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
    | { __typename: 'OpenCTIPlaybook', service_instance_id: any, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
    | { __typename: 'RssFeed', service_instance_id: any, integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
    | { __typename: 'Stream', service_instance_id: any, integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
    | { __typename: 'TaxiiFeed', service_instance_id: any, integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
    | { __typename: 'ThirdPartyIntegration', service_instance_id: any, integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
  > };

export type LastDeployedOverviewQueryQueryVariables = Exact<{
  limit: number;
  serviceInstanceId: any;
}>;


export type LastDeployedOverviewQueryQuery = { lastDeployedOverview: { resources: Array<{ deployedAt: any, document:
        | { verified: boolean, manager_supported: boolean, id: string, name: string, short_description: string | null, type: string, status: Types.DocumentStatus, slug: string, service_instance_id: any, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string }> | null }
        | { id: string, name: string, short_description: string | null, type: string, status: Types.DocumentStatus, slug: string, service_instance_id: any, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string }> | null }
        | { id: string, name: string | null, short_description: string | null, type: string, status: Types.DocumentStatus, slug: string | null, service_instance_id: any, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string }> | null }
      , deployedBy: { id: string, first_name: string | null, last_name: string | null, email: string, picture: string | null } | null }> } };

export type DocumentsListQueryVariables = Exact<{
  count: number;
  cursor: string | null | undefined;
  orderBy: Types.DocumentOrdering;
  orderMode: Types.OrderingMode;
  logicalFilters: Types.LogicalFilterInput | null | undefined;
  searchTerm: string | null | undefined;
  serviceInstanceId: any;
  parentsOnly: boolean | null | undefined;
}>;


export type DocumentsListQuery = { documents: { totalCount: number, edges: Array<{ node:
        | { __typename: 'Connector', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, product_version: string | null, container_image: string | null, verified: boolean, source_code: string | null, subscription_link: string | null, manager_supported: boolean, playbook_supported: boolean, minimum_deployable_version: string | null, contact: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
        | { __typename: 'CsvFeed', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
        | { __typename: 'CustomDashboard', product_version: string | null, id: string, type: string, file_name: string, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
        | { __typename: 'CustomView', product_version: string | null, entity_types: Array<string> | null, id: string, type: string, file_name: string, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
        | { __typename: 'DefaultDocument', id: string, type: string, file_name: string | null, created_at: any, name: string | null, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
        | { __typename: 'IntegrationHack', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
        | { __typename: 'OpenAEVScenario', product_version: string | null, id: string, type: string, file_name: string, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
        | { __typename: 'OpenCTIPlaybook', product_version: string | null, id: string, type: string, file_name: string, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
        | { __typename: 'RssFeed', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
        | { __typename: 'Stream', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
        | { __typename: 'TaxiiFeed', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
        | { __typename: 'ThirdPartyIntegration', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, product_version: string | null, vendor_url: string, github_url: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
       }> } };

export type DocumentDetailQueryVariables = Exact<{
  documentId: any;
  serviceInstanceId: any;
}>;


export type DocumentDetailQuery = { document:
    | { __typename: 'Connector', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, product_version: string | null, container_image: string | null, verified: boolean, source_code: string | null, subscription_link: string | null, manager_supported: boolean, playbook_supported: boolean, minimum_deployable_version: string | null, contact: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'CsvFeed', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'CustomDashboard', product_version: string | null, id: string, type: string, file_name: string, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'CustomView', product_version: string | null, entity_types: Array<string> | null, id: string, type: string, file_name: string, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'DefaultDocument', id: string, type: string, file_name: string | null, created_at: any, name: string | null, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'IntegrationHack', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'OpenAEVScenario', product_version: string | null, id: string, type: string, file_name: string, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'OpenCTIPlaybook', product_version: string | null, id: string, type: string, file_name: string, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'RssFeed', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'Stream', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'TaxiiFeed', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
    | { __typename: 'ThirdPartyIntegration', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, product_version: string | null, vendor_url: string, github_url: string | null, id: string, type: string, file_name: string | null, created_at: any, name: string, short_description: string | null, meta_description: string | null, description: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, updated_at: any, slug: string, solution_categories: Array<{ id: string, name: string }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, email: string | null, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, name: string, personal_space: boolean } | null, children_documents: Array<{ id: string, file_name: string, created_at: any, name: string | null, description: string | null, download_number: number | null, status: Types.DocumentStatus, source_type: Types.DocumentSourceType, image_type: Types.DocumentImageType | null }> | null, service_instance: { id: string, slug: string | null } | null, subscription: { id: string } | null }
   | null };

type PublicDocumentListItem_Connector_Fragment = { __typename: 'Connector', integration_type: Types.IntegrationType, product_version: string | null, verified: boolean, manager_supported: boolean, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null };

type PublicDocumentListItem_CsvFeed_Fragment = { __typename: 'CsvFeed', integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null };

type PublicDocumentListItem_CustomDashboard_Fragment = { __typename: 'CustomDashboard', id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null };

type PublicDocumentListItem_CustomView_Fragment = { __typename: 'CustomView', entity_types: Array<string> | null, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null };

type PublicDocumentListItem_DefaultDocument_Fragment = { __typename: 'DefaultDocument', id: string, name: string | null, short_description: string | null, slug: string | null, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null };

type PublicDocumentListItem_IntegrationHack_Fragment = { __typename: 'IntegrationHack', integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null };

type PublicDocumentListItem_OpenAevScenario_Fragment = { __typename: 'OpenAEVScenario', id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null };

type PublicDocumentListItem_OpenCtiPlaybook_Fragment = { __typename: 'OpenCTIPlaybook', id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null };

type PublicDocumentListItem_RssFeed_Fragment = { __typename: 'RssFeed', integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null };

type PublicDocumentListItem_Stream_Fragment = { __typename: 'Stream', integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null };

type PublicDocumentListItem_TaxiiFeed_Fragment = { __typename: 'TaxiiFeed', integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null };

type PublicDocumentListItem_ThirdPartyIntegration_Fragment = { __typename: 'ThirdPartyIntegration', integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null };

export type PublicDocumentListItemFragment =
  | PublicDocumentListItem_Connector_Fragment
  | PublicDocumentListItem_CsvFeed_Fragment
  | PublicDocumentListItem_CustomDashboard_Fragment
  | PublicDocumentListItem_CustomView_Fragment
  | PublicDocumentListItem_DefaultDocument_Fragment
  | PublicDocumentListItem_IntegrationHack_Fragment
  | PublicDocumentListItem_OpenAevScenario_Fragment
  | PublicDocumentListItem_OpenCtiPlaybook_Fragment
  | PublicDocumentListItem_RssFeed_Fragment
  | PublicDocumentListItem_Stream_Fragment
  | PublicDocumentListItem_TaxiiFeed_Fragment
  | PublicDocumentListItem_ThirdPartyIntegration_Fragment
;

type PublicDocumentByServiceSlugItem_Connector_Fragment = { __typename: 'Connector', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, product_version: string | null, container_image: string | null, verified: boolean, source_code: string | null, subscription_link: string | null, manager_supported: boolean, playbook_supported: boolean, minimum_deployable_version: string | null, contact: string | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, solution_categories: Array<{ id: string, name: string }> | null, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null };

type PublicDocumentByServiceSlugItem_CsvFeed_Fragment = { __typename: 'CsvFeed', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, solution_categories: Array<{ id: string, name: string }> | null, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null };

type PublicDocumentByServiceSlugItem_CustomDashboard_Fragment = { __typename: 'CustomDashboard', product_version: string | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null };

type PublicDocumentByServiceSlugItem_CustomView_Fragment = { __typename: 'CustomView', product_version: string | null, entity_types: Array<string> | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null };

type PublicDocumentByServiceSlugItem_DefaultDocument_Fragment = { __typename: 'DefaultDocument', id: string, name: string | null, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null };

type PublicDocumentByServiceSlugItem_IntegrationHack_Fragment = { __typename: 'IntegrationHack', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, solution_categories: Array<{ id: string, name: string }> | null, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null };

type PublicDocumentByServiceSlugItem_OpenAevScenario_Fragment = { __typename: 'OpenAEVScenario', product_version: string | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null };

type PublicDocumentByServiceSlugItem_OpenCtiPlaybook_Fragment = { __typename: 'OpenCTIPlaybook', id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null };

type PublicDocumentByServiceSlugItem_RssFeed_Fragment = { __typename: 'RssFeed', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, solution_categories: Array<{ id: string, name: string }> | null, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null };

type PublicDocumentByServiceSlugItem_Stream_Fragment = { __typename: 'Stream', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, solution_categories: Array<{ id: string, name: string }> | null, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null };

type PublicDocumentByServiceSlugItem_TaxiiFeed_Fragment = { __typename: 'TaxiiFeed', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, solution_categories: Array<{ id: string, name: string }> | null, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null };

type PublicDocumentByServiceSlugItem_ThirdPartyIntegration_Fragment = { __typename: 'ThirdPartyIntegration', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, product_version: string | null, vendor_url: string, github_url: string | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, solution_categories: Array<{ id: string, name: string }> | null, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null };

export type PublicDocumentByServiceSlugItemFragment =
  | PublicDocumentByServiceSlugItem_Connector_Fragment
  | PublicDocumentByServiceSlugItem_CsvFeed_Fragment
  | PublicDocumentByServiceSlugItem_CustomDashboard_Fragment
  | PublicDocumentByServiceSlugItem_CustomView_Fragment
  | PublicDocumentByServiceSlugItem_DefaultDocument_Fragment
  | PublicDocumentByServiceSlugItem_IntegrationHack_Fragment
  | PublicDocumentByServiceSlugItem_OpenAevScenario_Fragment
  | PublicDocumentByServiceSlugItem_OpenCtiPlaybook_Fragment
  | PublicDocumentByServiceSlugItem_RssFeed_Fragment
  | PublicDocumentByServiceSlugItem_Stream_Fragment
  | PublicDocumentByServiceSlugItem_TaxiiFeed_Fragment
  | PublicDocumentByServiceSlugItem_ThirdPartyIntegration_Fragment
;

export type PublicDocumentsByServiceSlugQueryQueryVariables = Exact<{
  serviceInstanceSlug: string;
}>;


export type PublicDocumentsByServiceSlugQueryQuery = { publicDocumentsByServiceSlug: Array<
    | { __typename: 'Connector', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, product_version: string | null, container_image: string | null, verified: boolean, source_code: string | null, subscription_link: string | null, manager_supported: boolean, playbook_supported: boolean, minimum_deployable_version: string | null, contact: string | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, solution_categories: Array<{ id: string, name: string }> | null, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null }
    | { __typename: 'CsvFeed', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, solution_categories: Array<{ id: string, name: string }> | null, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null }
    | { __typename: 'CustomDashboard', product_version: string | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null }
    | { __typename: 'CustomView', product_version: string | null, entity_types: Array<string> | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null }
    | { __typename: 'DefaultDocument', id: string, name: string | null, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null }
    | { __typename: 'IntegrationHack', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, solution_categories: Array<{ id: string, name: string }> | null, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null }
    | { __typename: 'OpenAEVScenario', product_version: string | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null }
    | { __typename: 'OpenCTIPlaybook', id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null }
    | { __typename: 'RssFeed', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, solution_categories: Array<{ id: string, name: string }> | null, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null }
    | { __typename: 'Stream', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, solution_categories: Array<{ id: string, name: string }> | null, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null }
    | { __typename: 'TaxiiFeed', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, solution_categories: Array<{ id: string, name: string }> | null, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null }
    | { __typename: 'ThirdPartyIntegration', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, product_version: string | null, vendor_url: string, github_url: string | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, solution_categories: Array<{ id: string, name: string }> | null, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null }
  > };

export type PublicDocumentsByServiceSlugSitemapQueryQueryVariables = Exact<{
  serviceInstanceSlug: string;
}>;


export type PublicDocumentsByServiceSlugSitemapQueryQuery = { publicDocumentSlugsByServiceSlug: Array<{ slug: string | null, created_at: any, updated_at: any }> };

export type PublicDocumentsQueryVariables = Exact<{
  slug: string;
  count: number;
  cursor: string | null | undefined;
  orderBy: Types.DocumentOrdering;
  orderMode: Types.OrderingMode;
  logicalFilters: Types.LogicalFilterInput | null | undefined;
  searchTerm: string | null | undefined;
  serviceInstanceId: any;
}>;


export type PublicDocumentsQuery = { publicDocuments: { totalCount: number, edges: Array<{ node:
        | { __typename: 'Connector', integration_type: Types.IntegrationType, product_version: string | null, verified: boolean, manager_supported: boolean, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
        | { __typename: 'CsvFeed', integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
        | { __typename: 'CustomDashboard', id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
        | { __typename: 'CustomView', entity_types: Array<string> | null, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
        | { __typename: 'DefaultDocument', id: string, name: string | null, short_description: string | null, slug: string | null, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
        | { __typename: 'IntegrationHack', integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
        | { __typename: 'OpenAEVScenario', id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
        | { __typename: 'OpenCTIPlaybook', id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
        | { __typename: 'RssFeed', integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
        | { __typename: 'Stream', integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
        | { __typename: 'TaxiiFeed', integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
        | { __typename: 'ThirdPartyIntegration', integration_type: Types.IntegrationType, id: string, name: string, short_description: string | null, slug: string, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { first_name: string | null, last_name: string | null, picture: string | null } | null }
       }> } };

export type PublicDocumentBySlugQueryVariables = Exact<{
  serviceInstanceId: any;
  slug: string;
}>;


export type PublicDocumentBySlugQuery = { publicDocumentBySlug:
    | { __typename: 'Connector', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, product_version: string | null, container_image: string | null, verified: boolean, source_code: string | null, subscription_link: string | null, manager_supported: boolean, playbook_supported: boolean, minimum_deployable_version: string | null, contact: string | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, solution_categories: Array<{ id: string, name: string }> | null, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null }
    | { __typename: 'CsvFeed', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, solution_categories: Array<{ id: string, name: string }> | null, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null }
    | { __typename: 'CustomDashboard', product_version: string | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null }
    | { __typename: 'CustomView', product_version: string | null, entity_types: Array<string> | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null }
    | { __typename: 'DefaultDocument', id: string, name: string | null, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string | null, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null }
    | { __typename: 'IntegrationHack', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, solution_categories: Array<{ id: string, name: string }> | null, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null }
    | { __typename: 'OpenAEVScenario', product_version: string | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null }
    | { __typename: 'OpenCTIPlaybook', id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null }
    | { __typename: 'RssFeed', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, solution_categories: Array<{ id: string, name: string }> | null, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null }
    | { __typename: 'Stream', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, solution_categories: Array<{ id: string, name: string }> | null, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null }
    | { __typename: 'TaxiiFeed', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, feed_url: string | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, solution_categories: Array<{ id: string, name: string }> | null, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null }
    | { __typename: 'ThirdPartyIntegration', integration_type: Types.IntegrationType, datasheet_url: string | null, blogpost_url: string | null, demo_url: string | null, license_type: Types.LicenseType | null, product_version: string | null, vendor_url: string, github_url: string | null, id: string, name: string, description: string | null, short_description: string | null, meta_description: string | null, created_at: any, updated_at: any, slug: string, download_number: number | null, share_number: number | null, status: Types.DocumentStatus, type: string, solution_categories: Array<{ id: string, name: string }> | null, children_documents: Array<{ id: string, image_type: Types.DocumentImageType | null, source_type: Types.DocumentSourceType }> | null, use_cases: Array<{ id: string, name: string, color: string }> | null, uploader: { id: string, first_name: string | null, last_name: string | null, picture: string | null } | null, uploader_organization: { id: string, personal_space: boolean, name: string } | null }
   | null };

export type FeatureVoteMutationVariables = Exact<{
  feature_id: any;
}>;


export type FeatureVoteMutation = { voteForFeature: Array<{ id: string, has_my_vote: boolean }> };

export type VotableFeaturePublicFragment = { id: string, title: string, short_description: string, description: string, product: Types.FiligranProduct, illustration_document_id: any, position: number, has_my_vote: boolean, use_cases: Array<{ id: string, name: string, color: string }> };

export type CurrentVotingRoundQueryVariables = Exact<{
  service_instance_id: any;
}>;


export type CurrentVotingRoundQuery = { me: { id: string } | null, currentVotingRound: { id: string, service_instance_id: any, name: string, description: string | null, features: Array<{ id: string, title: string, short_description: string, description: string, product: Types.FiligranProduct, illustration_document_id: any, position: number, has_my_vote: boolean, use_cases: Array<{ id: string, name: string, color: string }> }> } | null };

export type CurrentVotingRoundCalloutQueryVariables = Exact<{
  service_instance_id: any;
}>;


export type CurrentVotingRoundCalloutQuery = { currentVotingRound: { id: string, name: string, description: string | null, theme: Types.VotingRoundTheme } | null };

export type FrontendErrorLogMutationVariables = Exact<{
  message: string;
  codeStack: string | null | undefined;
  componentStack: string | null | undefined;
}>;


export type FrontendErrorLogMutation = { frontendErrorLog: boolean | null };

export type IntegrationProductVersionFilterQueryVariables = Exact<{
  product: Types.PlatformIdentifier;
  search: string | null | undefined;
}>;


export type IntegrationProductVersionFilterQuery = { registeredProductVersions: Array<{ version: string }> };

export type MeProfileEditMutationVariables = Exact<{
  first_name: string | null | undefined;
  last_name: string | null | undefined;
  country: string | null | undefined;
}>;


export type MeProfileEditMutation = { editMeUser: { id: string, email: string, first_name: string | null, last_name: string | null, country: string | null, picture: string | null, selected_organization_id: any, selected_org_capabilities: Array<Types.OrganizationCapability> | null, has_replied_satisfaction: Types.HasRepliedSatisfaction | null, capabilities: Array<{ name: Types.PortalCapability }> | null, organizations: Array<{ id: string, name: string, personal_space: boolean }> | null } };

export type MeLanguageEditMutationVariables = Exact<{
  selected_language: string;
}>;


export type MeLanguageEditMutation = { editMeUser: { id: string, email: string, first_name: string | null, last_name: string | null, country: string | null, picture: string | null, selected_organization_id: any, selected_org_capabilities: Array<Types.OrganizationCapability> | null, has_replied_satisfaction: Types.HasRepliedSatisfaction | null, capabilities: Array<{ name: Types.PortalCapability }> | null, organizations: Array<{ id: string, name: string, personal_space: boolean }> | null } };

export type MePictureUploadMutationVariables = Exact<{
  document: any;
}>;


export type MePictureUploadMutation = { uploadUserPicture: { id: string, email: string, first_name: string | null, last_name: string | null, country: string | null, picture: string | null, selected_organization_id: any, selected_org_capabilities: Array<Types.OrganizationCapability> | null, has_replied_satisfaction: Types.HasRepliedSatisfaction | null, capabilities: Array<{ name: Types.PortalCapability }> | null, organizations: Array<{ id: string, name: string, personal_space: boolean }> | null } };

export type MePasswordResetMutationVariables = Exact<{ [key: string]: never; }>;


export type MePasswordResetMutation = { resetPassword: { success: boolean } };

export type MePersonalSpaceTransferRequestMutationVariables = Exact<{
  new_email: string;
}>;


export type MePersonalSpaceTransferRequestMutation = { requestTransferPersonalSpace: { success: boolean } };

export type MePersonalSpaceTransferMutationVariables = Exact<{
  requestId: string;
}>;


export type MePersonalSpaceTransferMutation = { transferPersonalSpace: { success: boolean } };

export type CurrentUserFragment = { id: string, email: string, first_name: string | null, last_name: string | null, country: string | null, picture: string | null, selected_organization_id: any, selected_org_capabilities: Array<Types.OrganizationCapability> | null, has_replied_satisfaction: Types.HasRepliedSatisfaction | null, capabilities: Array<{ name: Types.PortalCapability }> | null, organizations: Array<{ id: string, name: string, personal_space: boolean }> | null };

export type MeCheckQueryVariables = Exact<{ [key: string]: never; }>;


export type MeCheckQuery = { me: { id: string } | null };

export type MeFirstNameQueryVariables = Exact<{ [key: string]: never; }>;


export type MeFirstNameQuery = { me: { first_name: string | null } | null };

export type MeOrganizationDomainsQueryVariables = Exact<{ [key: string]: never; }>;


export type MeOrganizationDomainsQuery = { me: { organizations: Array<{ id: string, domains: Array<string> | null }> | null } | null };

export type MeOrganizationsQueryVariables = Exact<{ [key: string]: never; }>;


export type MeOrganizationsQuery = { me: { id: string, selected_organization_id: any, organizations: Array<{ id: string, name: string, personal_space: boolean }> | null } | null };

export type MeAnalyticsQueryVariables = Exact<{ [key: string]: never; }>;


export type MeAnalyticsQuery = { me: { email: string, selected_organization_id: any, selected_org_capabilities: Array<Types.OrganizationCapability> | null, organizations: Array<{ id: string, personal_space: boolean }> | null, capabilities: Array<{ name: Types.PortalCapability }> | null } | null };

export type MeQueryVariables = Exact<{ [key: string]: never; }>;


export type MeQuery = { me: { id: string, email: string, first_name: string | null, last_name: string | null, country: string | null, picture: string | null, selected_organization_id: any, selected_org_capabilities: Array<Types.OrganizationCapability> | null, has_replied_satisfaction: Types.HasRepliedSatisfaction | null, capabilities: Array<{ name: Types.PortalCapability }> | null, organizations: Array<{ id: string, name: string, personal_space: boolean }> | null } | null };

export type MeUserEventsSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type MeUserEventsSubscription = { MeUser: { delete: { id: string } | null, edit: { id: string, email: string, first_name: string | null, last_name: string | null, country: string | null, picture: string | null, selected_organization_id: any, selected_org_capabilities: Array<Types.OrganizationCapability> | null, has_replied_satisfaction: Types.HasRepliedSatisfaction | null, capabilities: Array<{ name: Types.PortalCapability }> | null, organizations: Array<{ id: string, name: string, personal_space: boolean }> | null } | null } | null };

export type NewsFeedDeleteItemMutationVariables = Exact<{
  id: any;
}>;


export type NewsFeedDeleteItemMutation = { deleteNewsFeedItem: boolean };

export type SendNewsFeedRedirectTelemetryMutationVariables = Exact<{
  input: Types.NewsFeedRedirectInput;
}>;


export type SendNewsFeedRedirectTelemetryMutation = { sendTelemetryEvent: { newsFeedRedirect: { result: boolean, message: string | null } | null } | null };

export type NewsFeedItemRowFragment = { id: string, title: string, type: Types.NewsFeedItemType, creation_date: any, tags: Array<string>, is_deleted: boolean, metadata: Array<{ key: Types.NewsFeedItemMetadataKey, value: string | null }> };

export type NewsFeedListQueryVariables = Exact<{
  count: number;
  cursor: string | null | undefined;
}>;


export type NewsFeedListQuery = { newsFeedItems: { totalCount: number, edges: Array<{ node: { id: string, title: string, type: Types.NewsFeedItemType, creation_date: any, tags: Array<string>, is_deleted: boolean, metadata: Array<{ key: Types.NewsFeedItemMetadataKey, value: string | null }> } }> } };

export type OrganizationSubscribedServicesBreadcrumbQueryVariables = Exact<{
  id: string;
}>;


export type OrganizationSubscribedServicesBreadcrumbQuery = { organization: { id: string, name: string } | null };

export type OrganizationSubscribedServiceRowFragment = { id: string, start_date: any, service_instance: { id: string, name: string, creation_status: Types.ServiceInstanceCreationStatus | null, tags: Array<Types.ServiceInstanceTag> | null, service_definition: { id: string, name: string, identifier: Types.ServiceDefinitionIdentifier } | null } };

export type OrganizationSubscribedServicesListQueryVariables = Exact<{
  count: number;
  after: string | null | undefined;
  orderBy: Types.SubscriptionOrdering;
  orderMode: Types.OrderingMode;
  searchTerm: string | null | undefined;
  filters: Array<Types.SubscriptionFilter> | Types.SubscriptionFilter | null | undefined;
}>;


export type OrganizationSubscribedServicesListQuery = { subscriptions: { totalCount: number, edges: Array<{ node: { id: string, start_date: any, service_instance: { id: string, name: string, creation_status: Types.ServiceInstanceCreationStatus | null, tags: Array<Types.ServiceInstanceTag> | null, service_definition: { id: string, name: string, identifier: Types.ServiceDefinitionIdentifier } | null } } }>, pageInfo: { hasNextPage: boolean, hasPreviousPage: boolean, startCursor: string | null, endCursor: string | null } } };

export type OrganizationCreateMutationVariables = Exact<{
  input: Types.OrganizationInput;
}>;


export type OrganizationCreateMutation = { addOrganization: { id: string, name: string, domains: Array<string> | null, personal_space: boolean } | null };

export type OrganizationEditMutationVariables = Exact<{
  id: string;
  input: Types.OrganizationInput;
}>;


export type OrganizationEditMutation = { editOrganization: { id: string, name: string, domains: Array<string> | null, personal_space: boolean } | null };

export type OrganizationDeleteMutationVariables = Exact<{
  id: string;
}>;


export type OrganizationDeleteMutation = { deleteOrganization: { id: string } | null };

export type OrganizationItemFragment = { id: string, name: string, domains: Array<string> | null, personal_space: boolean };

export type OrganizationsListQueryVariables = Exact<{
  count: number | null | undefined;
  cursor: string | null | undefined;
  orderBy: Types.OrganizationOrdering;
  orderMode: Types.OrderingMode;
  searchTerm: string | null | undefined;
}>;


export type OrganizationsListQuery = { organizations: { totalCount: number, edges: Array<{ node: { id: string, name: string, domains: Array<string> | null, personal_space: boolean } }> } };

export type OrganizationsAdminListQueryVariables = Exact<{
  count: number | null | undefined;
  cursor: string | null | undefined;
  orderBy: Types.OrganizationOrdering;
  orderMode: Types.OrderingMode;
  searchTerm: string | null | undefined;
}>;


export type OrganizationsAdminListQuery = { organizations: { totalCount: number, edges: Array<{ node: { administrator_emails: Array<string> | null, members_count: number | null, id: string, name: string, domains: Array<string> | null, personal_space: boolean } }> } };

export type UserOrganizationsQueryVariables = Exact<{ [key: string]: never; }>;


export type UserOrganizationsQuery = { userOrganizations: Array<{ id: string, name: string, personal_space: boolean }> };

export type OrganizationMembersQueryVariables = Exact<{
  organizationId: any;
  first: number;
  after: string | null | undefined;
  searchTerm: string | null | undefined;
}>;


export type OrganizationMembersQuery = { organizationMembers: { totalCount: number, edges: Array<{ node: { id: any, email: string, first_name: string | null, last_name: string | null, capabilities: Array<Types.OrganizationCapability> } }> } };

export type OrganizationMembersForPickerQueryVariables = Exact<{
  organizationId: any;
  first: number;
  searchTerm: string | null | undefined;
}>;


export type OrganizationMembersForPickerQuery = { organizationMembers: { edges: Array<{ node: { id: any, email: string } }> } };

export type OrganizationMembersForTrialPickerQueryVariables = Exact<{
  organizationId: any;
  first: number;
  searchTerm: string | null | undefined;
  withStatus: boolean;
}>;


export type OrganizationMembersForTrialPickerQuery = { organizationMembers: { edges: Array<{ node: { id: any, email: string, status?: Types.UserAccountStatus | null } }> } };

export type RegisteredSaasPlatformDataQueryVariables = Exact<{
  input: Types.RegisteredSaasPlatformDataInput;
}>;


export type RegisteredSaasPlatformDataQuery = { registeredSaasPlatformData: { metadata: { hostname: string | null, plan: string | null, start_date: any, end_date: any, region: string | null }, metrics: { start: any, end: any, resolution: Types.SaasPlatformResolution, series: Array<{ metric_type: Types.MetricType, points: Array<{ timestamp: any, value: number | null }> }> } | null, storage: { es_used_size: { percent: number | null, used: number | null, limit: number | null } | null, s3_used_size: { percent: number | null, used: number | null, limit: number | null } | null, postgres_used_size: { percent: number | null, used: number | null, limit: number | null } | null } | null, sla: { target: number, months: Array<{ month: any, availability: number | null, days: Array<{ day: any, availability: number | null }> }> } | null } | null };

export type CreateProductReleaseMutationVariables = Exact<{ [key: string]: never; }>;


export type CreateProductReleaseMutation = { createProductRelease: { id: string, title: string | null, description: string | null, date: any, sections: Array<{ id: string, product: Types.FiligranProduct, description: string, shared_at: any, latestVersion: string | null, epics: Array<{ id: string, title: string }> }> } };

export type UpdateProductReleaseSectionMutationVariables = Exact<{
  id: string;
  description: string;
  epicIds: Array<string> | string;
}>;


export type UpdateProductReleaseSectionMutation = { updateProductReleaseSection: { id: string, product: Types.FiligranProduct, description: string, shared_at: any, latestVersion: string | null, epics: Array<{ id: string, title: string }> } };

export type UpdateProductReleaseMarketingMutationVariables = Exact<{
  id: string;
  title: string;
  description: string;
}>;


export type UpdateProductReleaseMarketingMutation = { updateProductReleaseMarketing: { id: string, title: string | null, description: string | null } };

export type PublishProductReleaseMutationVariables = Exact<{
  id: string;
  title: string;
  description: string;
}>;


export type PublishProductReleaseMutation = { publishProductRelease: { id: string, title: string | null, description: string | null } };

export type UploadProductReleaseSectionImageMutationVariables = Exact<{
  id: string;
  document: any;
}>;


export type UploadProductReleaseSectionImageMutation = { uploadProductReleaseSectionImage: string };

export type UploadProductReleaseMarketingImageMutationVariables = Exact<{
  id: string;
  document: any;
}>;


export type UploadProductReleaseMarketingImageMutation = { uploadProductReleaseMarketingImage: string };

export type ShareProductReleaseSectionMutationVariables = Exact<{
  id: string;
}>;


export type ShareProductReleaseSectionMutation = { shareProductReleaseSection: { id: string, product: Types.FiligranProduct, description: string, shared_at: any, latestVersion: string | null, epics: Array<{ id: string, title: string }> } };

export type ProductReleaseEpicFieldsFragment = { id: string, title: string };

export type ProductReleaseSectionFieldsFragment = { id: string, product: Types.FiligranProduct, description: string, shared_at: any, latestVersion: string | null, epics: Array<{ id: string, title: string }> };

export type ProductReleaseFieldsFragment = { id: string, title: string | null, description: string | null, date: any, sections: Array<{ id: string, product: Types.FiligranProduct, description: string, shared_at: any, latestVersion: string | null, epics: Array<{ id: string, title: string }> }> };

export type ProductReleaseListFieldsFragment = { id: string, title: string | null, description: string | null, date: any, sections: Array<{ id: string, product: Types.FiligranProduct, shared_at: any, latestVersion: string | null }> };

export type DraftProductReleaseQueryVariables = Exact<{ [key: string]: never; }>;


export type DraftProductReleaseQuery = { draftProductRelease: { id: string, title: string | null, description: string | null, date: any, sections: Array<{ id: string, product: Types.FiligranProduct, description: string, shared_at: any, latestVersion: string | null, epics: Array<{ id: string, title: string }> }> } | null };

export type ProductReleasesQueryVariables = Exact<{
  first: number;
  after: string | null | undefined;
  searchTerm: string | null | undefined;
}>;


export type ProductReleasesQuery = { productReleases: { totalCount: number, edges: Array<{ cursor: string, node: { id: string, title: string | null, description: string | null, date: any, sections: Array<{ id: string, product: Types.FiligranProduct, shared_at: any, latestVersion: string | null }> } }>, pageInfo: { endCursor: string | null, hasNextPage: boolean } } };

export type ActiveUnfinishedEpicsQueryVariables = Exact<{
  product: Types.FiligranProduct;
}>;


export type ActiveUnfinishedEpicsQuery = { activeUnfinishedEpics: Array<{ id: string, title: string }> };

export type ProductReleaseTeamsChannelsQueryVariables = Exact<{ [key: string]: never; }>;


export type ProductReleaseTeamsChannelsQuery = { productReleaseTeamsChannels: Array<{ product: Types.FiligranProduct, url: string | null }> };

export type RegisteredPlatformsListQueryVariables = Exact<{
  input: Types.RegisteredPlatformsInput;
}>;


export type RegisteredPlatformsListQuery = { registeredPlatforms: Array<{ id: string, platform_id: string, title: string, url: string, contract: Types.PlatformContract, version: string | null, identifier: Types.ServiceDefinitionIdentifier, deployment_request: { parent_id: any } | null, subscription: { end_date: any, start_date: any, service_instance: { id: string, name: string } } | null }> };

export type RefreshUserPlatformTokenMutationVariables = Exact<{ [key: string]: never; }>;


export type RefreshUserPlatformTokenMutation = { refreshUserPlatformToken: { token: string } };

export type UnregisterPlatformMutationVariables = Exact<{
  input: Types.UnregisterPlatformInput;
}>;


export type UnregisterPlatformMutation = { unregisterPlatform: { success: boolean } };

export type RegisterPlatformMutationVariables = Exact<{
  input: Types.RegisterPlatformInput;
}>;


export type RegisterPlatformMutation = { registerPlatform: { token: string | null, organizationName: string | null } };

export type RegisteredPlatformsQueryVariables = Exact<{
  input: Types.RegisteredPlatformsInput;
}>;


export type RegisteredPlatformsQuery = { registeredPlatforms: Array<{ id: string, identifier: Types.ServiceDefinitionIdentifier, title: string, contract: Types.PlatformContract, deployment_request: { parent_id: any } | null, subscription: { start_date: any, end_date: any, service_instance_id: any } | null }> };

export type PlatformAssociatedOrganizationQueryVariables = Exact<{
  platformId: string;
  tenantId: string | null | undefined;
}>;


export type PlatformAssociatedOrganizationQuery = { platformAssociatedOrganization: { id: string } | null };

export type RegisteredPlatformRedirectTargetQueryVariables = Exact<{
  input: Types.RegisteredPlatformByPlatformIdInput;
}>;


export type RegisteredPlatformRedirectTargetQuery = { registeredPlatformByPlatformId: { service_instance_id: any, identifier: Types.ServiceDefinitionIdentifier, deployment_request: { parent_id: any } | null } | null };

export type RegisteredPlatformDetailsFragment = { id: string, service_instance_id: any, platform_id: string, last_connectivity_check: any, commercial_model: Types.CommercialModel | null, tenant_id: string | null, title: string, contract: Types.PlatformContract, url: string, version: string | null, identifier: Types.ServiceDefinitionIdentifier, subscription: { start_date: any, end_date: any, service_instance: { id: string }, organization: { id: string } } | null, organization: { name: string } | null, deployment_request: { id: string, hub_status: Types.DeploymentRequestHubStatus, region: Types.DeploymentRequestPlatformRegion, counts_in_orga_quota: boolean, platform_identifier: Types.PlatformIdentifier | null, requester_email: string | null } | null, myGroups: Array<{ name: Types.ServiceGroupName }> | null };

export type RegisteredPlatformByServiceInstanceQueryVariables = Exact<{
  input: Types.RegisteredPlatformInput;
}>;


export type RegisteredPlatformByServiceInstanceQuery = { registeredPlatform: { id: string, service_instance_id: any, platform_id: string, last_connectivity_check: any, commercial_model: Types.CommercialModel | null, tenant_id: string | null, title: string, contract: Types.PlatformContract, url: string, version: string | null, identifier: Types.ServiceDefinitionIdentifier, subscription: { start_date: any, end_date: any, service_instance: { id: string }, organization: { id: string } } | null, organization: { name: string } | null, deployment_request: { id: string, hub_status: Types.DeploymentRequestHubStatus, region: Types.DeploymentRequestPlatformRegion, counts_in_orga_quota: boolean, platform_identifier: Types.PlatformIdentifier | null, requester_email: string | null } | null, myGroups: Array<{ name: Types.ServiceGroupName }> | null } | null };

export type IsPlatformRegisteredQueryVariables = Exact<{
  input: Types.IsPlatformRegisteredInput;
}>;


export type IsPlatformRegisteredQuery = { isPlatformRegistered: { status: Types.PlatformRegistrationStatus, platformTitle: string | null, organization: { id: string } | null } };

export type CanUnregisterPlatformQueryVariables = Exact<{
  input: Types.CanUnregisterPlatformInput;
}>;


export type CanUnregisterPlatformQuery = { canUnregisterPlatform: { isPlatformRegistered: boolean, isAllowed: boolean | null, isInOrganization: boolean | null, organizationId: any, organizationName: string | null } };

export type AddRolePortalMutationVariables = Exact<{
  input: Types.AddRolePortalInput;
}>;


export type AddRolePortalMutation = { addRolePortal: { id: string, name: string, capabilities: Array<{ id: string, name: Types.PortalCapability } | null> | null } };

export type UpdateRolePortalMutationVariables = Exact<{
  name: string;
  input: Types.UpdateRolePortalInput;
}>;


export type UpdateRolePortalMutation = { updateRolePortal: { id: string, name: string, capabilities: Array<{ id: string, name: Types.PortalCapability } | null> | null } };

export type DeleteRolePortalMutationVariables = Exact<{
  name: string;
}>;


export type DeleteRolePortalMutation = { deleteRolePortal: { id: string, name: string } };

export type AddSsoGroupRolePortalMutationVariables = Exact<{
  input: Types.AddSsoGroupRolePortalInput;
}>;


export type AddSsoGroupRolePortalMutation = { addSSOGroupRolePortal: { ssoGroup: string, rolePortal: { id: string, name: string } } };

export type UpdateSsoGroupRolePortalMutationVariables = Exact<{
  ssoGroup: string;
  rolePortal: string;
  input: Types.UpdateSsoGroupRolePortalInput;
}>;


export type UpdateSsoGroupRolePortalMutation = { updateSSOGroupRolePortal: { ssoGroup: string, rolePortal: { id: string, name: string } } };

export type DeleteSsoGroupRolePortalMutationVariables = Exact<{
  input: Types.DeleteSsoGroupRolePortalInput;
}>;


export type DeleteSsoGroupRolePortalMutation = { deleteSSOGroupRolePortal: { ssoGroup: string, rolePortal: { id: string, name: string } } };

export type RolePortalsQueryVariables = Exact<{ [key: string]: never; }>;


export type RolePortalsQuery = { rolePortals: Array<{ id: string, name: string, capabilities: Array<{ id: string, name: Types.PortalCapability } | null> | null }> };

export type SsoGroupRolePortalsQueryVariables = Exact<{ [key: string]: never; }>;


export type SsoGroupRolePortalsQuery = { ssoGroupRolePortals: Array<{ ssoGroup: string, rolePortal: { id: string, name: string } }> };

export type SaasPlatformRowFragment = { id: string, product: Types.SaasProduct | null, customer: string | null, sla_cmtd: number | null, health_issues: Array<Types.SaasPlatformHealthIssue> | null, contract_status: Types.SaasPlatformContractStatus | null, metadata: { plan: string | null, end_date: any }, storage: { es_used_size: { percent: number | null } | null, s3_used_size: { percent: number | null } | null, postgres_used_size: { percent: number | null } | null } | null, registered_platform: { id: string, service_instance_id: any, identifier: Types.ServiceDefinitionIdentifier, version: string | null, organization: { id: string, name: string, administrator_emails: Array<string> | null } | null } | null };

export type SaasManagerPlatformsListQueryVariables = Exact<{
  first: number;
  after: string | null | undefined;
  orderBy: Types.SaasPlatformOrdering;
  orderMode: Types.OrderingMode;
  searchTerm: string | null | undefined;
  products: Array<Types.SaasProduct> | Types.SaasProduct | null | undefined;
  plans: Array<Types.SaasPlatformPlan> | Types.SaasPlatformPlan | null | undefined;
  contractEnds: Array<Types.SaasPlatformContractEnd> | Types.SaasPlatformContractEnd | null | undefined;
  contractEndRange: Types.SaasPlatformContractEndRangeInput | null | undefined;
  hubConnections: Array<Types.SaasPlatformHubConnection> | Types.SaasPlatformHubConnection | null | undefined;
  health: Array<Types.SaasPlatformHealth> | Types.SaasPlatformHealth | null | undefined;
  quickFilter: Types.SaasPlatformQuickFilter | null | undefined;
}>;


export type SaasManagerPlatformsListQuery = { saasManagerPlatforms: { totalCount: number, edges: Array<{ node: { id: string, product: Types.SaasProduct | null, customer: string | null, sla_cmtd: number | null, health_issues: Array<Types.SaasPlatformHealthIssue> | null, contract_status: Types.SaasPlatformContractStatus | null, metadata: { plan: string | null, end_date: any }, storage: { es_used_size: { percent: number | null } | null, s3_used_size: { percent: number | null } | null, postgres_used_size: { percent: number | null } | null } | null, registered_platform: { id: string, service_instance_id: any, identifier: Types.ServiceDefinitionIdentifier, version: string | null, organization: { id: string, name: string, administrator_emails: Array<string> | null } | null } | null } }> } };

export type SaasManagerPlatformFacetsQueryVariables = Exact<{
  searchTerm: string | null | undefined;
  products: Array<Types.SaasProduct> | Types.SaasProduct | null | undefined;
  plans: Array<Types.SaasPlatformPlan> | Types.SaasPlatformPlan | null | undefined;
  contractEnds: Array<Types.SaasPlatformContractEnd> | Types.SaasPlatformContractEnd | null | undefined;
  contractEndRange: Types.SaasPlatformContractEndRangeInput | null | undefined;
  hubConnections: Array<Types.SaasPlatformHubConnection> | Types.SaasPlatformHubConnection | null | undefined;
  health: Array<Types.SaasPlatformHealth> | Types.SaasPlatformHealth | null | undefined;
  quickFilter: Types.SaasPlatformQuickFilter | null | undefined;
}>;


export type SaasManagerPlatformFacetsQuery = { saasManagerPlatformFacets: { products: Array<{ value: string, count: number }>, plans: Array<{ value: string, count: number }>, contract_ends: Array<{ value: string, count: number }>, hub_connections: Array<{ value: string, count: number }>, health: Array<{ value: string, count: number }> } };

export type SaasPlatformQuickFilterCountFragment = { value: string, count: number };

export type SaasManagerPlatformQuickFilterCountsQueryVariables = Exact<{ [key: string]: never; }>;


export type SaasManagerPlatformQuickFilterCountsQuery = { saasManagerPlatformQuickFilterCounts: Array<{ value: string, count: number }> };

export type AddUsersToBundleGroupsMutationVariables = Exact<{
  serviceInstanceId: any;
  input: Types.AddUsersToBundleGroupsInput;
}>;


export type AddUsersToBundleGroupsMutation = { addUsersToBundleGroups: Array<{ user: { id: string, email: string }, groups: Array<{ platformIdentifier: Types.PlatformIdentifier, name: Types.ServiceGroupName }> }> };

export type RemoveUsersFromBundleGroupsMutationVariables = Exact<{
  serviceInstanceId: any;
  userIds: Array<any> | any;
}>;


export type RemoveUsersFromBundleGroupsMutation = { removeUsersFromBundleGroups: Array<any> };

export type UpdateBundleUserGroupsMutationVariables = Exact<{
  serviceInstanceId: any;
  input: Types.UpdateBundleUserGroupsInput;
}>;


export type UpdateBundleUserGroupsMutation = { updateBundleUserGroups: Array<{ user: { id: string, email: string }, groups: Array<{ platformIdentifier: Types.PlatformIdentifier, name: Types.ServiceGroupName }> }> };

export type UpdateServiceGroupsMutationVariables = Exact<{
  input: Types.UpdateServiceGroupsInput;
}>;


export type UpdateServiceGroupsMutation = { updateServiceGroups: Array<{ id: string }> };

export type BundleUserServiceGroupsQueryVariables = Exact<{
  serviceInstanceId: any;
}>;


export type BundleUserServiceGroupsQuery = { bundleUserServiceGroups: Array<{ user: { id: string, email: string }, groups: Array<{ platformIdentifier: Types.PlatformIdentifier, name: Types.ServiceGroupName }> }> };

export type BundleProductsQueryVariables = Exact<{
  serviceInstanceId: any;
}>;


export type BundleProductsQuery = { bundleProducts: Array<Types.PlatformIdentifier> };

export type ServiceGroupsQueryVariables = Exact<{
  serviceInstanceId: any;
}>;


export type ServiceGroupsQuery = { serviceGroups: Array<{ id: string, name: Types.ServiceGroupName, users: Array<{ id: string, email: string }> | null }> };

export type ServiceInstancesListQueryVariables = Exact<{
  count: number;
  orderBy: Types.ServiceInstanceOrdering;
  orderMode: Types.OrderingMode;
  filters: Array<Types.ServiceInstanceFilter> | Types.ServiceInstanceFilter | null | undefined;
  searchTerm: string | null | undefined;
}>;


export type ServiceInstancesListQuery = { serviceInstances: { edges: Array<{ node: { id: string, name: string, service_definition: { identifier: Types.ServiceDefinitionIdentifier } | null } | null }> } };

export type SeoServiceInstanceItemFragment = { id: string, name: string, slug: string | null, description: string | null, logo_document_id: any, illustration_document_id: any, tags: Array<Types.ServiceInstanceTag> | null, service_definition: { identifier: Types.ServiceDefinitionIdentifier }, links: Array<{ url: string | null, name: string | null } | null> | null };

export type SeoServiceInstancesQueryVariables = Exact<{ [key: string]: never; }>;


export type SeoServiceInstancesQuery = { seoServiceInstances: Array<{ id: string, name: string, slug: string | null, description: string | null, logo_document_id: any, illustration_document_id: any, tags: Array<Types.ServiceInstanceTag> | null, service_definition: { identifier: Types.ServiceDefinitionIdentifier }, links: Array<{ url: string | null, name: string | null } | null> | null }> };

export type SeoServiceInstanceBySlugQueryVariables = Exact<{
  slug: string;
}>;


export type SeoServiceInstanceBySlugQuery = { seoServiceInstance: { id: string, name: string, slug: string | null, description: string | null, logo_document_id: any, illustration_document_id: any, tags: Array<Types.ServiceInstanceTag> | null, service_definition: { identifier: Types.ServiceDefinitionIdentifier }, links: Array<{ url: string | null, name: string | null } | null> | null } };

export type ServiceInstanceLinksByTagsQueryVariables = Exact<{
  tags: Array<Types.ServiceInstanceTag> | Types.ServiceInstanceTag;
}>;


export type ServiceInstanceLinksByTagsQuery = { serviceInstanceLinksByTags: Array<{ id: string, name: string, slug: string | null, description: string | null, logo_document_id: any, illustration_document_id: any, tags: Array<Types.ServiceInstanceTag> | null, service_definition: { identifier: Types.ServiceDefinitionIdentifier }, links: Array<{ url: string | null, name: string | null } | null> | null }> };

export type SeoServiceInstanceMetadataItemFragment = { service_instance_id: any, language: Types.Locale, meta_title: string, meta_description: string };

export type ServiceInstanceSeoMetadataByIdQueryVariables = Exact<{
  service_instance_id: any;
}>;


export type ServiceInstanceSeoMetadataByIdQuery = { seoServiceInstanceMetadata: Array<{ service_instance_id: any, language: Types.Locale, meta_title: string, meta_description: string }> };

export type ServiceInstanceItemFragment = { id: string, name: string, description: string | null, slug: string | null, capabilities: Array<string | null>, service_definition: { identifier: Types.ServiceDefinitionIdentifier } | null };

export type ServiceInstanceByIdQueryVariables = Exact<{
  service_instance_id: any;
}>;


export type ServiceInstanceByIdQuery = { serviceInstanceById: { id: string, name: string, description: string | null, slug: string | null, capabilities: Array<string | null>, service_definition: { identifier: Types.ServiceDefinitionIdentifier } | null } | null };

export type ServiceInstanceWithCapabilitiesItemFragment = { id: string, name: string, description: string | null, tags: Array<Types.ServiceInstanceTag> | null, service_definition: { service_capability: Array<{ id: string, description: string | null, name: string | null } | null> | null } | null };

export type ServiceInstanceWithCapabilitiesByIdQueryVariables = Exact<{
  service_instance_id: any;
}>;


export type ServiceInstanceWithCapabilitiesByIdQuery = { serviceInstanceById: { id: string, name: string, description: string | null, tags: Array<Types.ServiceInstanceTag> | null, service_definition: { service_capability: Array<{ id: string, description: string | null, name: string | null } | null> | null } | null } | null };

export type AdminServiceInstanceItemFragment = { id: string, name: string, description: string | null, creation_status: Types.ServiceInstanceCreationStatus | null, capabilities: Array<string | null>, public: boolean | null, tags: Array<Types.ServiceInstanceTag> | null, logo_document_id: any, illustration_document_id: any, slug: string | null, ordering: number, links: Array<{ name: string | null, url: string | null } | null> | null, service_definition: { id: string, name: string, identifier: Types.ServiceDefinitionIdentifier } | null };

export type AdminServiceInstancesListQueryVariables = Exact<{
  count: number;
  orderBy: Types.ServiceInstanceOrdering;
  orderMode: Types.OrderingMode;
  filters: Array<Types.ServiceInstanceFilter> | Types.ServiceInstanceFilter | null | undefined;
  searchTerm: string | null | undefined;
  includeInaccessible: boolean | null | undefined;
}>;


export type AdminServiceInstancesListQuery = { serviceInstances: { edges: Array<{ node: { id: string, name: string, description: string | null, creation_status: Types.ServiceInstanceCreationStatus | null, capabilities: Array<string | null>, public: boolean | null, tags: Array<Types.ServiceInstanceTag> | null, logo_document_id: any, illustration_document_id: any, slug: string | null, ordering: number, links: Array<{ name: string | null, url: string | null } | null> | null, service_definition: { id: string, name: string, identifier: Types.ServiceDefinitionIdentifier } | null } | null }> } };

export type EditSeoServiceInstanceMetadataMutationVariables = Exact<{
  service_instance_id: any;
  language: Types.Locale;
  input: Types.EditSeoServiceInstanceInput;
}>;


export type EditSeoServiceInstanceMetadataMutation = { editSeoServiceInstance: { service_instance_id: any, language: Types.Locale, meta_title: string, meta_description: string } };

export type UpdatePlatformServiceMetadataMutationVariables = Exact<{
  input: Types.UpdatePlatformServiceMetadataInput;
}>;


export type UpdatePlatformServiceMetadataMutation = { updatePlatformServiceMetadata: { id: string, title: string } | null };

export type AddServicePictureMutationVariables = Exact<{
  serviceInstanceId: any;
  document: any;
  isLogo: boolean;
}>;


export type AddServicePictureMutation = { addServicePicture: { id: string, name: string } | null };

export type ServiceUserCapabilitiesQueryVariables = Exact<{
  service_instance_id: any;
}>;


export type ServiceUserCapabilitiesQuery = { userServiceCapabilities: { subscription_id: any, userServiceCapabilities: Array<{ id: string, user_service_id: string, generic_service_capability: { id: string, name: string | null } | null, subscription_capability: { id: string, service_capability: { name: string | null, id: string } | null } | null }> } };

export type SettingsQueryVariables = Exact<{ [key: string]: never; }>;


export type SettingsQuery = { settings: { environment: string, base_url_front: string, platform_feature_flags: Array<Types.FeatureFlag>, platform_providers: Array<{ name: string, provider: string, type: string }> } };

export type ServerSettingsQueryVariables = Exact<{ [key: string]: never; }>;


export type ServerSettingsQuery = { settings: { base_url_front: string, platform_feature_flags: Array<Types.FeatureFlag>, platform_providers: Array<{ provider: string }> } };

export type SolutionCategoryAddMutationVariables = Exact<{
  input: Types.AddSolutionCategoryInput;
}>;


export type SolutionCategoryAddMutation = { addSolutionCategory: { id: string, name: string, product: Array<Types.FiligranProduct> } };

export type SolutionCategoryEditMutationVariables = Exact<{
  id: string;
  input: Types.EditSolutionCategoryInput;
}>;


export type SolutionCategoryEditMutation = { editSolutionCategory: { id: string, name: string, product: Array<Types.FiligranProduct> } };

export type SolutionCategoryDeleteMutationVariables = Exact<{
  id: string;
}>;


export type SolutionCategoryDeleteMutation = { deleteSolutionCategory: { id: string } };

export type SolutionCategoryRowFragment = { id: string, name: string, product: Array<Types.FiligranProduct> };

export type SolutionCategoriesListQueryVariables = Exact<{
  count: number;
  cursor: string | null | undefined;
  orderBy: Types.SolutionCategoryOrdering;
  orderMode: Types.OrderingMode;
  product: Types.FiligranProduct | null | undefined;
}>;


export type SolutionCategoriesListQuery = { solutionCategories: { totalCount: number, edges: Array<{ node: { id: string, name: string, product: Array<Types.FiligranProduct> } }> } | null };

export type CreateSubscriptionsMutationVariables = Exact<{
  input: Types.CreateSubscriptionsInput;
}>;


export type CreateSubscriptionsMutation = { createSubscriptions: Array<{ id: string }> };

export type UpdateSubscriptionMutationVariables = Exact<{
  subscription_id: any;
  input: Types.UpdateSubscriptionInput;
}>;


export type UpdateSubscriptionMutation = { updateSubscription: { id: string } | null };

export type DeleteSubscriptionsMutationVariables = Exact<{
  subscription_ids: Array<any> | any;
}>;


export type DeleteSubscriptionsMutation = { deleteSubscriptions: Array<{ id: string }> };

export type AddSubscriptionCapabilityMutationVariables = Exact<{
  input: Types.AddSubscriptionCapabilityInput;
}>;


export type AddSubscriptionCapabilityMutation = { addSubscriptionCapability: Array<{ id: string }> };

export type SubscriptionItemFragment = { id: string, start_date: any, end_date: any, organization: { name: string, id: string, personal_space: boolean }, subscription_capability: Array<{ id: string, service_capability: { id: string, description: string | null, name: string | null } | null } | null> | null, service_instance: { id: string, name: string } };

export type SubscriptionsListQueryVariables = Exact<{
  count: number;
  cursor: string | null | undefined;
  orderBy: Types.SubscriptionOrdering;
  orderMode: Types.OrderingMode;
  filters: Array<Types.SubscriptionFilter> | Types.SubscriptionFilter | null | undefined;
  searchTerm: string | null | undefined;
}>;


export type SubscriptionsListQuery = { subscriptions: { totalCount: number, edges: Array<{ node: { id: string, start_date: any, end_date: any, organization: { name: string, id: string, personal_space: boolean }, subscription_capability: Array<{ id: string, service_capability: { id: string, description: string | null, name: string | null } | null } | null> | null, service_instance: { id: string, name: string } } }> } };

export type SubscriptionByIdQueryVariables = Exact<{
  subscriptionId: any;
}>;


export type SubscriptionByIdQuery = { subscriptionById: { id: string, organization: { id: string, name: string }, service_instance: { id: string, name: string, description: string | null, tags: Array<Types.ServiceInstanceTag> | null, service_definition: { service_capability: Array<{ id: string, name: string | null, description: string | null } | null> | null } | null }, subscription_capability: Array<{ id: string, service_capability: { id: string, name: string | null, description: string | null } | null } | null> | null } | null };

export type CreateDeploymentRequestMutationVariables = Exact<{
  input: Types.CreateDeploymentRequestInput;
}>;


export type CreateDeploymentRequestMutation = { createDeploymentRequest: { id: string, service_instance_id: any } };

export type GiveDeploymentFeedbackMutationVariables = Exact<{
  input: Types.GiveDeploymentFeedbackInput;
}>;


export type GiveDeploymentFeedbackMutation = { giveDeploymentFeedback: { success: boolean } };

export type ReachSalesMutationVariables = Exact<{
  message: string | null | undefined;
  deploymentRequestType: Types.DeploymentRequestDeploymentType | null | undefined;
}>;


export type ReachSalesMutation = { contactUs: { success: boolean } };

export type ReachSalesAboutPlatformMutationVariables = Exact<{
  message: string | null | undefined;
  platformId: string | null | undefined;
  platformIdentifier: Types.PlatformIdentifier | null | undefined;
}>;


export type ReachSalesAboutPlatformMutation = { contactUs: { success: boolean } };

export type PlatformTrialStatusQueryVariables = Exact<{
  organizationId: any;
}>;


export type PlatformTrialStatusQuery = { platformTrialStatus: { deploymentRequestId: any, isBlacklisted: boolean, hub_status: Types.DeploymentRequestHubStatus | null, end_date: any } };

export type UseCaseAddMutationVariables = Exact<{
  input: Types.AddUseCaseInput;
}>;


export type UseCaseAddMutation = { addUseCase: { id: string, name: string, color: string, product: Array<Types.FiligranProduct> } };

export type UseCaseEditMutationVariables = Exact<{
  id: string;
  input: Types.EditUseCaseInput;
}>;


export type UseCaseEditMutation = { editUseCase: { id: string, name: string, color: string, product: Array<Types.FiligranProduct> } };

export type UseCaseDeleteMutationVariables = Exact<{
  id: string;
}>;


export type UseCaseDeleteMutation = { deleteUseCase: { id: string } };

export type UseCaseRowFragment = { id: string, name: string, color: string, product: Array<Types.FiligranProduct> };

export type UseCasesListQueryVariables = Exact<{
  count: number;
  orderBy: Types.UseCaseOrdering;
  orderMode: Types.OrderingMode;
  documentType: string | null | undefined;
  product: Types.FiligranProduct | null | undefined;
}>;


export type UseCasesListQuery = { useCases: { totalCount: number, edges: Array<{ node: { id: string, name: string, color: string, product: Array<Types.FiligranProduct> } }> } | null };

export type AddUserServiceMutationVariables = Exact<{
  input: Types.UserServiceAddInput;
  service_instance_id: any;
}>;


export type AddUserServiceMutation = { addUserService: Array<{ id: string } | null> | null };

export type EditUserServiceMutationVariables = Exact<{
  input: Types.UserServiceEditInput;
  service_instance_id: any;
}>;


export type EditUserServiceMutation = { editUserService: { id: string } | null };

export type DeleteUserServicesMutationVariables = Exact<{
  input: Types.UserServicesDeleteInput;
  service_instance_id: any;
}>;


export type DeleteUserServicesMutation = { deleteUserServices: Array<{ id: string } | null> | null };

export type AddCapabilitiesToUserServicesMutationVariables = Exact<{
  input: Types.UserServicesAddCapabilitiesInput;
  service_instance_id: any;
}>;


export type AddCapabilitiesToUserServicesMutation = { addCapabilitiesToUserServices: Array<{ id: string } | null> | null };

export type UserServiceItemFragment = { id: string, user: { id: string, first_name: string | null, last_name: string | null, email: string } | null, subscription: { service_instance: { id: string, name: string, service_definition: { identifier: Types.ServiceDefinitionIdentifier } | null } } | null, user_service_capability: Array<{ id: string, generic_service_capability: { id: string, name: string | null } | null, subscription_capability: { id: string, service_capability: { id: string, name: string | null } | null } | null } | null> | null };

export type UserServicesFromSubscriptionQueryVariables = Exact<{
  count: number;
  cursor: string | null | undefined;
  orderBy: Types.UserServiceOrdering;
  orderMode: Types.OrderingMode;
  subscriptionId: any;
}>;


export type UserServicesFromSubscriptionQuery = { userServiceFromSubscription: { totalCount: number, edges: Array<{ node: { id: string, user: { id: string, first_name: string | null, last_name: string | null, email: string } | null, subscription: { service_instance: { id: string, name: string, service_definition: { identifier: Types.ServiceDefinitionIdentifier } | null } } | null, user_service_capability: Array<{ id: string, generic_service_capability: { id: string, name: string | null } | null, subscription_capability: { id: string, service_capability: { id: string, name: string | null } | null } | null } | null> | null } | null }> } | null };

export type UserDeleteMutationVariables = Exact<{
  id: string;
}>;


export type UserDeleteMutation = { deleteUser: { id: string } };

export type ChangeSelectedOrganizationMutationVariables = Exact<{
  organization_id: any;
}>;


export type ChangeSelectedOrganizationMutation = { changeSelectedOrganization: { id: string, selected_organization_id: any, selected_org_capabilities: Array<Types.OrganizationCapability> | null } | null };

export type UserResendInviteMutationVariables = Exact<{
  input: Types.AddUserInput;
}>;


export type UserResendInviteMutation = { addUser: { id: string } | null };

export type UserAdminResendInviteMutationVariables = Exact<{
  input: Types.AdminAddUserInput;
}>;


export type UserAdminResendInviteMutation = { adminAddUser: { id: string } | null };

export type PendingUserAcceptMutationVariables = Exact<{
  user_id: any;
  organization_id: any;
}>;


export type PendingUserAcceptMutation = { acceptPendingUserInOrganization: { id: string } | null };

export type PendingUserRemoveMutationVariables = Exact<{
  user_id: any;
  organization_id: any;
}>;


export type PendingUserRemoveMutation = { removePendingUserFromOrganization: { id: string } | null };

export type PendingUsersBulkAcceptMutationVariables = Exact<{
  ids: Array<any> | any | null | undefined;
  searchTerm: string | null | undefined;
  filters: Array<Types.Filter> | Types.Filter | null | undefined;
  excludedIds: Array<any> | any | null | undefined;
}>;


export type PendingUsersBulkAcceptMutation = { bulkAcceptPendingUserInOrganization: { success: boolean } | null };

export type PendingUsersBulkRemoveMutationVariables = Exact<{
  ids: Array<any> | any | null | undefined;
  searchTerm: string | null | undefined;
  filters: Array<Types.Filter> | Types.Filter | null | undefined;
  excludedIds: Array<any> | any | null | undefined;
}>;


export type PendingUsersBulkRemoveMutation = { bulkRemovePendingUserFromOrganization: { success: boolean } | null };

export type UserCapabilitiesEditMutationVariables = Exact<{
  id: string;
  input: Types.EditUserCapabilitiesInput;
}>;


export type UserCapabilitiesEditMutation = { editUserCapabilities: { id: string } };

export type UserAdminEditMutationVariables = Exact<{
  id: string;
  input: Types.AdminEditUserInput;
}>;


export type UserAdminEditMutation = { adminEditUser: { id: string } };

export type UserOrganizationRemoveMutationVariables = Exact<{
  user_id: any;
  organization_id: any;
}>;


export type UserOrganizationRemoveMutation = { removeUserFromOrganization: { id: string } | null };

export type PendingUserEventsSubscriptionVariables = Exact<{
  organizationId: string;
}>;


export type PendingUserEventsSubscription = { UserPending: { delete: { id: string } | null, invalidate: { id: string } | null } | null };

export type OrganizationUserEventsSubscriptionVariables = Exact<{
  organizationId: string;
}>;


export type OrganizationUserEventsSubscription = { User: { add: { id: string } | null } | null };

export type AdminUserEventsSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type AdminUserEventsSubscription = { AdminUser: { add: { id: string } | null } | null };

export type UsersWithCapabilitiesInOrganizationQueryVariables = Exact<{
  input: Types.UsersWithCapabilitiesInOrganizationInput;
}>;


export type UsersWithCapabilitiesInOrganizationQuery = { usersWithCapabilitiesInOrganization: Array<{ id: string, email: string, first_name: string | null, last_name: string | null }> };

export type UsersForPickerQueryVariables = Exact<{
  first: number;
  searchTerm: string | null | undefined;
}>;


export type UsersForPickerQuery = { users: { edges: Array<{ node: { id: string, email: string } }> } };

export type PendingUsersQueryVariables = Exact<{
  first: number;
  after: string | null | undefined;
  orderBy: Types.UserOrdering;
  orderMode: Types.OrderingMode;
  filters: Array<Types.Filter> | Types.Filter | null | undefined;
  searchTerm: string | null | undefined;
}>;


export type PendingUsersQuery = { pendingUsers: { totalCount: number, edges: Array<{ node: { id: string, email: string, first_name: string | null, last_name: string | null } }> } };

export type UsersListQueryVariables = Exact<{
  first: number;
  after: string | null | undefined;
  orderBy: Types.UserOrdering;
  orderMode: Types.OrderingMode;
  filters: Array<Types.Filter> | Types.Filter | null | undefined;
  searchTerm: string | null | undefined;
}>;


export type UsersListQuery = { users: { totalCount: number, edges: Array<{ node: { id: string, email: string, last_name: string | null, first_name: string | null, disabled: boolean | null, last_login: any, country: string | null, status: Types.UserAccountStatus | null, invitation_date: any, organization_capabilities: Array<{ id: string, capabilities: Array<Types.OrganizationCapability> | null, organization: { id: string, name: string, personal_space: boolean } }> | null } }> } };

export type VotingRoundCreateMutationVariables = Exact<{
  input: Types.CreateVotingRoundInput;
}>;


export type VotingRoundCreateMutation = { createVotingRound: { id: string, service_instance_id: any, name: string, description: string | null, status: Types.VotingRoundStatus, theme: Types.VotingRoundTheme, opened_at: any, closed_at: any, created_at: any } };

export type VotingRoundUpdateMutationVariables = Exact<{
  id: any;
  input: Types.UpdateVotingRoundInput;
}>;


export type VotingRoundUpdateMutation = { updateVotingRound: { id: string, service_instance_id: any, name: string, description: string | null, status: Types.VotingRoundStatus, theme: Types.VotingRoundTheme, opened_at: any, closed_at: any, created_at: any } };

export type VotingRoundSetStatusMutationVariables = Exact<{
  id: any;
  status: Types.VotingRoundStatus;
}>;


export type VotingRoundSetStatusMutation = { setVotingRoundStatus: Array<{ id: string, service_instance_id: any, name: string, description: string | null, status: Types.VotingRoundStatus, theme: Types.VotingRoundTheme, opened_at: any, closed_at: any, created_at: any }> };

export type VotingRoundDeleteMutationVariables = Exact<{
  id: any;
}>;


export type VotingRoundDeleteMutation = { deleteVotingRound: { id: string } };

export type VotableFeatureCreateMutationVariables = Exact<{
  input: Types.CreateVotableFeatureInput;
  document: Array<any> | any | null | undefined;
}>;


export type VotableFeatureCreateMutation = { createVotableFeature: { id: string, voting_round_id: any, title: string, short_description: string, description: string, product: Types.FiligranProduct, illustration_document_id: any, position: number, active: boolean, use_cases: Array<{ id: string, name: string, color: string }> } };

export type VotableFeatureUpdateMutationVariables = Exact<{
  id: any;
  input: Types.UpdateVotableFeatureInput;
  document: Array<any> | any | null | undefined;
}>;


export type VotableFeatureUpdateMutation = { updateVotableFeature: { id: string, voting_round_id: any, title: string, short_description: string, description: string, product: Types.FiligranProduct, illustration_document_id: any, position: number, active: boolean, use_cases: Array<{ id: string, name: string, color: string }> } };

export type VotableFeatureDeleteMutationVariables = Exact<{
  id: any;
}>;


export type VotableFeatureDeleteMutation = { deleteVotableFeature: { id: string } };

export type VotableFeatureAdminRowFragment = { id: string, voting_round_id: any, title: string, short_description: string, description: string, product: Types.FiligranProduct, illustration_document_id: any, position: number, active: boolean, use_cases: Array<{ id: string, name: string, color: string }> };

export type VotingRoundRowFragment = { id: string, service_instance_id: any, name: string, description: string | null, status: Types.VotingRoundStatus, theme: Types.VotingRoundTheme, opened_at: any, closed_at: any, created_at: any };

export type VotingRoundsListQueryVariables = Exact<{ [key: string]: never; }>;


export type VotingRoundsListQuery = { votingRounds: Array<{ feature_count: number, id: string, service_instance_id: any, name: string, description: string | null, status: Types.VotingRoundStatus, theme: Types.VotingRoundTheme, opened_at: any, closed_at: any, created_at: any }> };

export type VotingRoundDetailQueryVariables = Exact<{
  id: any;
}>;


export type VotingRoundDetailQuery = { votingRound: { id: string, service_instance_id: any, name: string, description: string | null, status: Types.VotingRoundStatus, theme: Types.VotingRoundTheme, opened_at: any, closed_at: any, created_at: any, features: Array<{ id: string, voting_round_id: any, title: string, short_description: string, description: string, product: Types.FiligranProduct, illustration_document_id: any, position: number, active: boolean, use_cases: Array<{ id: string, name: string, color: string }> }> } | null };

export type VotingRoundRankingQueryVariables = Exact<{
  id: any;
}>;


export type VotingRoundRankingQuery = { votingRoundResults: { total_voters: number, round: { id: string, name: string, status: Types.VotingRoundStatus }, results: Array<{ vote_count: number, feature: { id: string, voting_round_id: any, title: string, short_description: string, description: string, product: Types.FiligranProduct, illustration_document_id: any, position: number, active: boolean, use_cases: Array<{ id: string, name: string, color: string }> } }> } };

export type EpicCreateMutationVariables = Exact<{
  input: Types.CreateEpicInput;
}>;


export type EpicCreateMutation = { createEpic: { id: string, short_description: string, description: string, problem_to_solve: string, proposed_solution: string, expected_value: string, title: string, timeline: Types.Timeline, edition_type: Types.EditionType, products: Array<Types.FiligranProduct>, slack_link: string | null, active: boolean, epic_type: Types.EpicType, created_at: any, updated_at: any } };

export type EpicUpdateMutationVariables = Exact<{
  id: string;
  input: Types.UpdateEpicInput;
}>;


export type EpicUpdateMutation = { updateEpic: { id: string, short_description: string, description: string, problem_to_solve: string, proposed_solution: string, expected_value: string, title: string, timeline: Types.Timeline, edition_type: Types.EditionType, products: Array<Types.FiligranProduct>, slack_link: string | null, active: boolean, epic_type: Types.EpicType, created_at: any, updated_at: any } };

export type EpicDeleteMutationVariables = Exact<{
  id: string;
}>;


export type EpicDeleteMutation = { deleteEpic: { id: string } | null };

export type EpicFieldsFragment = { id: string, short_description: string, description: string, problem_to_solve: string, proposed_solution: string, expected_value: string, title: string, timeline: Types.Timeline, edition_type: Types.EditionType, products: Array<Types.FiligranProduct>, slack_link: string | null, active: boolean, epic_type: Types.EpicType, created_at: any, updated_at: any };

export type EpicCountPerTimelineQueryQueryVariables = Exact<{ [key: string]: never; }>;


export type EpicCountPerTimelineQueryQuery = { countEpicsPerTimeline: Array<{ timeline: Types.Timeline, count: number }> };

export type EpicsQueryVariables = Exact<{
  count: number;
  orderBy: Types.EpicOrdering;
  orderMode: Types.OrderingMode;
  searchTerm: string | null | undefined;
}>;


export type EpicsQuery = { epics: { totalCount: number, edges: Array<{ node: { id: string, short_description: string, description: string, problem_to_solve: string, proposed_solution: string, expected_value: string, title: string, timeline: Types.Timeline, edition_type: Types.EditionType, products: Array<Types.FiligranProduct>, slack_link: string | null, active: boolean, epic_type: Types.EpicType, created_at: any, updated_at: any } }> } | null };


export class TypedDocumentString<TResult, TVariables>
  extends String
  implements DocumentTypeDecoration<TResult, TVariables>
{
  __apiType?: NonNullable<DocumentTypeDecoration<TResult, TVariables>['__apiType']>;
  private value: string;
  public __meta__?: Record<string, any> | undefined;

  constructor(value: string, __meta__?: Record<string, any> | undefined) {
    super(value);
    this.value = value;
    this.__meta__ = __meta__;
  }

  override toString(): string & DocumentTypeDecoration<TResult, TVariables> {
    return this.value;
  }
}
export const AdminRegisteredPlatformRowFragmentDoc = new TypedDocumentString(`
    fragment AdminRegisteredPlatformRow on AdminRegisteredPlatform {
  service_instance_id
  platform_id
  title
  url
  identifier
  version
  contract
  commercial_model
  tenant_id
  tenant_name
  status
  last_connectivity_check
  organization {
    id
    name
  }
  registerer {
    id
    email
    first_name
    last_name
  }
  credential {
    kind
  }
  is_trial
}
    `, {"fragmentName":"AdminRegisteredPlatformRow"});
export const ApiTokenRowFragmentDoc = new TypedDocumentString(`
    fragment ApiTokenRow on ApiToken {
  id
  name
  token_prefix
  scope
  organization_id
  organization_name
  expires_at
  last_used_at
  created_at
  revoked_at
}
    `, {"fragmentName":"ApiTokenRow"});
export const CompetitorRowFragmentDoc = new TypedDocumentString(`
    fragment CompetitorRow on Competitor {
  id
  name
  domain
  tier
}
    `, {"fragmentName":"CompetitorRow"});
export const TrialsProductFragmentDoc = new TypedDocumentString(`
    fragment TrialsProduct on DeploymentRequest {
  id
  platform_identifier
  hub_status
  platform_id
  platform_url
  url
}
    `, {"fragmentName":"TrialsProduct"});
export const TrialsRowFragmentDoc = new TypedDocumentString(`
    fragment TrialsRow on DeploymentRequest {
  id
  service_instance_id
  ordering
  hub_status
  requester_email
  organization_name
  region
  request_date
  start_date
  end_date
  cancellation_date
  cancellation_user_email
  cancellation_reason
  children {
    ...TrialsProduct
  }
}
    fragment TrialsProduct on DeploymentRequest {
  id
  platform_identifier
  hub_status
  platform_id
  platform_url
  url
}`, {"fragmentName":"TrialsRow"});
export const TrialsQuotaFragmentDoc = new TypedDocumentString(`
    fragment TrialsQuota on DeploymentAvailability {
  id
  region
  availableCount
  capacity
}
    `, {"fragmentName":"TrialsQuota"});
export const XtmPlatformBundleProductFragmentDoc = new TypedDocumentString(`
    fragment XtmPlatformBundleProduct on DeploymentRequest {
  platform_identifier
  service_instance_id
  url
  service_instance {
    name
  }
  registered_platform {
    status
    last_connectivity_check
    url
    myGroups {
      id
      name
    }
  }
}
    `, {"fragmentName":"XtmPlatformBundleProduct"});
export const XtmPlatformBundleDetailsFragmentDoc = new TypedDocumentString(`
    fragment XtmPlatformBundleDetails on DeploymentRequest {
  id
  service_instance_id
  organization_name
  start_date
  end_date
  hub_status
  requester_email
  request_date
  cancellation_date
  children {
    ...XtmPlatformBundleProduct
  }
}
    fragment XtmPlatformBundleProduct on DeploymentRequest {
  platform_identifier
  service_instance_id
  url
  service_instance {
    name
  }
  registered_platform {
    status
    last_connectivity_check
    url
    myGroups {
      id
      name
    }
  }
}`, {"fragmentName":"XtmPlatformBundleDetails"});
export const XtmoneIntegrationStatusEntryFragmentDoc = new TypedDocumentString(`
    fragment XtmoneIntegrationStatusEntry on XtmoneIntegrationStatusEntry {
  status
  connected
  last_checked_at
}
    `, {"fragmentName":"XtmoneIntegrationStatusEntry"});
export const XtmoneIntegrationStatusFragmentDoc = new TypedDocumentString(`
    fragment XtmoneIntegrationStatus on XtmoneIntegrationStatus {
  opencti {
    ...XtmoneIntegrationStatusEntry
  }
  openaev {
    ...XtmoneIntegrationStatusEntry
  }
  linked
  last_checked_at
}
    fragment XtmoneIntegrationStatusEntry on XtmoneIntegrationStatusEntry {
  status
  connected
  last_checked_at
}`, {"fragmentName":"XtmoneIntegrationStatus"});
export const DocumentItemFragmentDoc = new TypedDocumentString(`
    fragment DocumentItem on Document {
  __typename
  id
  type
  file_name
  created_at
  name
  short_description
  meta_description
  description
  download_number
  share_number
  status
  updated_at
  use_cases {
    id
    name
    color
  }
  uploader {
    id
    email
    first_name
    last_name
    picture
  }
  uploader_organization {
    id
    name
    personal_space
  }
  children_documents {
    id
    file_name
    created_at
    name
    description
    download_number
    status
    source_type
    image_type
  }
  slug
  service_instance {
    id
    slug
  }
  subscription {
    id
  }
  ... on CustomDashboard {
    product_version
  }
  ... on Integration {
    integration_type
    datasheet_url
    blogpost_url
    demo_url
    solution_categories {
      id
      name
    }
    license_type
  }
  ... on CsvFeed {
    feed_url
  }
  ... on TaxiiFeed {
    feed_url
  }
  ... on RssFeed {
    feed_url
  }
  ... on Stream {
    feed_url
  }
  ... on ThirdPartyIntegration {
    product_version
    vendor_url
    github_url
  }
  ... on Connector {
    product_version
    container_image
    verified
    source_code
    subscription_link
    manager_supported
    playbook_supported
    minimum_deployable_version
    contact
  }
  ... on OpenAEVScenario {
    product_version
  }
  ... on OpenCTIPlaybook {
    product_version
  }
  ... on CustomView {
    product_version
    entity_types
  }
}
    `, {"fragmentName":"DocumentItem"});
export const PublicDocumentListItemFragmentDoc = new TypedDocumentString(`
    fragment PublicDocumentListItem on Document {
  __typename
  id
  name
  short_description
  slug
  children_documents {
    id
    image_type
  }
  use_cases {
    id
    name
    color
  }
  uploader {
    first_name
    last_name
    picture
  }
  status
  type
  ... on Integration {
    integration_type
  }
  ... on Connector {
    product_version
    verified
    manager_supported
  }
  ... on CustomView {
    entity_types
  }
}
    `, {"fragmentName":"PublicDocumentListItem"});
export const HomepageResourceDocumentFragmentDoc = new TypedDocumentString(`
    fragment HomepageResourceDocument on Document {
  ...PublicDocumentListItem
  service_instance_id
}
    fragment PublicDocumentListItem on Document {
  __typename
  id
  name
  short_description
  slug
  children_documents {
    id
    image_type
  }
  use_cases {
    id
    name
    color
  }
  uploader {
    first_name
    last_name
    picture
  }
  status
  type
  ... on Integration {
    integration_type
  }
  ... on Connector {
    product_version
    verified
    manager_supported
  }
  ... on CustomView {
    entity_types
  }
}`, {"fragmentName":"HomepageResourceDocument"});
export const HomepageDocumentFragmentDoc = new TypedDocumentString(`
    fragment HomepageDocument on Document {
  id
  name
  short_description
  type
  status
  slug
  service_instance_id
  children_documents {
    id
    image_type
  }
  use_cases {
    id
    name
  }
  ... on Connector {
    verified
    manager_supported
  }
}
    `, {"fragmentName":"HomepageDocument"});
export const PublicDocumentByServiceSlugItemFragmentDoc = new TypedDocumentString(`
    fragment PublicDocumentByServiceSlugItem on Document {
  __typename
  id
  name
  description
  short_description
  meta_description
  created_at
  updated_at
  slug
  download_number
  share_number
  children_documents {
    id
    image_type
    source_type
  }
  use_cases {
    id
    name
    color
  }
  uploader {
    id
    first_name
    last_name
    picture
  }
  status
  type
  uploader_organization {
    id
    personal_space
    name
  }
  ... on Integration {
    integration_type
    datasheet_url
    blogpost_url
    demo_url
    solution_categories {
      id
      name
    }
    license_type
  }
  ... on CustomDashboard {
    product_version
  }
  ... on CsvFeed {
    feed_url
  }
  ... on TaxiiFeed {
    feed_url
  }
  ... on RssFeed {
    feed_url
  }
  ... on Stream {
    feed_url
  }
  ... on ThirdPartyIntegration {
    product_version
    vendor_url
    github_url
  }
  ... on Connector {
    product_version
    container_image
    verified
    source_code
    subscription_link
    manager_supported
    playbook_supported
    minimum_deployable_version
    contact
  }
  ... on OpenAEVScenario {
    product_version
  }
  ... on CustomView {
    product_version
    entity_types
  }
}
    `, {"fragmentName":"PublicDocumentByServiceSlugItem"});
export const VotableFeaturePublicFragmentDoc = new TypedDocumentString(`
    fragment VotableFeaturePublic on VotableFeature {
  id
  title
  short_description
  description
  product
  use_cases {
    id
    name
    color
  }
  illustration_document_id
  position
  has_my_vote
}
    `, {"fragmentName":"VotableFeaturePublic"});
export const CurrentUserFragmentDoc = new TypedDocumentString(`
    fragment CurrentUser on User {
  id
  email
  first_name
  last_name
  country
  picture
  selected_organization_id
  capabilities {
    name
  }
  organizations {
    id
    name
    personal_space
  }
  selected_org_capabilities
  has_replied_satisfaction
}
    `, {"fragmentName":"CurrentUser"});
export const NewsFeedItemRowFragmentDoc = new TypedDocumentString(`
    fragment NewsFeedItemRow on NewsFeedItem {
  id
  title
  type
  creation_date
  tags
  is_deleted
  metadata {
    key
    value
  }
}
    `, {"fragmentName":"NewsFeedItemRow"});
export const OrganizationSubscribedServiceRowFragmentDoc = new TypedDocumentString(`
    fragment OrganizationSubscribedServiceRow on SubscriptionModel {
  id
  start_date
  service_instance {
    id
    name
    creation_status
    tags
    service_definition {
      id
      name
      identifier
    }
  }
}
    `, {"fragmentName":"OrganizationSubscribedServiceRow"});
export const OrganizationItemFragmentDoc = new TypedDocumentString(`
    fragment OrganizationItem on Organization {
  id
  name
  domains
  personal_space
}
    `, {"fragmentName":"OrganizationItem"});
export const ProductReleaseEpicFieldsFragmentDoc = new TypedDocumentString(`
    fragment ProductReleaseEpicFields on Epic {
  id
  title
}
    `, {"fragmentName":"ProductReleaseEpicFields"});
export const ProductReleaseSectionFieldsFragmentDoc = new TypedDocumentString(`
    fragment ProductReleaseSectionFields on ProductReleaseSection {
  id
  product
  description
  shared_at
  latestVersion
  epics {
    ...ProductReleaseEpicFields
  }
}
    fragment ProductReleaseEpicFields on Epic {
  id
  title
}`, {"fragmentName":"ProductReleaseSectionFields"});
export const ProductReleaseFieldsFragmentDoc = new TypedDocumentString(`
    fragment ProductReleaseFields on ProductRelease {
  id
  title
  description
  date
  sections {
    ...ProductReleaseSectionFields
  }
}
    fragment ProductReleaseEpicFields on Epic {
  id
  title
}
fragment ProductReleaseSectionFields on ProductReleaseSection {
  id
  product
  description
  shared_at
  latestVersion
  epics {
    ...ProductReleaseEpicFields
  }
}`, {"fragmentName":"ProductReleaseFields"});
export const ProductReleaseListFieldsFragmentDoc = new TypedDocumentString(`
    fragment ProductReleaseListFields on ProductRelease {
  id
  title
  description
  date
  sections {
    id
    product
    shared_at
    latestVersion
  }
}
    `, {"fragmentName":"ProductReleaseListFields"});
export const RegisteredPlatformDetailsFragmentDoc = new TypedDocumentString(`
    fragment RegisteredPlatformDetails on RegisteredPlatform {
  id
  service_instance_id
  platform_id
  last_connectivity_check
  commercial_model
  tenant_id
  title
  contract
  url
  version
  identifier
  subscription {
    start_date
    end_date
    service_instance {
      id
    }
    organization {
      id
    }
  }
  organization {
    name
  }
  deployment_request {
    id
    hub_status
    region
    counts_in_orga_quota
    platform_identifier
    requester_email
  }
  myGroups {
    name
  }
}
    `, {"fragmentName":"RegisteredPlatformDetails"});
export const SaasPlatformRowFragmentDoc = new TypedDocumentString(`
    fragment SaasPlatformRow on SaasPlatform {
  id
  product
  customer
  metadata {
    plan
    end_date
  }
  sla_cmtd
  storage {
    es_used_size {
      percent
    }
    s3_used_size {
      percent
    }
    postgres_used_size {
      percent
    }
  }
  health_issues
  contract_status
  registered_platform {
    id
    service_instance_id
    identifier
    version
    organization {
      id
      name
      administrator_emails
    }
  }
}
    `, {"fragmentName":"SaasPlatformRow"});
export const SaasPlatformQuickFilterCountFragmentDoc = new TypedDocumentString(`
    fragment SaasPlatformQuickFilterCount on FacetBucket {
  value
  count
}
    `, {"fragmentName":"SaasPlatformQuickFilterCount"});
export const SeoServiceInstanceItemFragmentDoc = new TypedDocumentString(`
    fragment SeoServiceInstanceItem on SeoServiceInstance {
  id
  name
  slug
  description
  logo_document_id
  illustration_document_id
  service_definition {
    identifier
  }
  tags
  links {
    url
    name
  }
}
    `, {"fragmentName":"SeoServiceInstanceItem"});
export const SeoServiceInstanceMetadataItemFragmentDoc = new TypedDocumentString(`
    fragment SeoServiceInstanceMetadataItem on SeoServiceInstanceMetadata {
  service_instance_id
  language
  meta_title
  meta_description
}
    `, {"fragmentName":"SeoServiceInstanceMetadataItem"});
export const ServiceInstanceItemFragmentDoc = new TypedDocumentString(`
    fragment ServiceInstanceItem on ServiceInstance {
  id
  name
  description
  slug
  capabilities
  service_definition {
    identifier
  }
}
    `, {"fragmentName":"ServiceInstanceItem"});
export const ServiceInstanceWithCapabilitiesItemFragmentDoc = new TypedDocumentString(`
    fragment ServiceInstanceWithCapabilitiesItem on ServiceInstance {
  id
  name
  description
  tags
  service_definition {
    service_capability {
      id
      description
      name
    }
  }
}
    `, {"fragmentName":"ServiceInstanceWithCapabilitiesItem"});
export const AdminServiceInstanceItemFragmentDoc = new TypedDocumentString(`
    fragment AdminServiceInstanceItem on ServiceInstance {
  id
  name
  description
  creation_status
  capabilities
  public
  tags
  links {
    name
    url
  }
  service_definition {
    id
    name
    identifier
  }
  logo_document_id
  illustration_document_id
  slug
  ordering
}
    `, {"fragmentName":"AdminServiceInstanceItem"});
export const SolutionCategoryRowFragmentDoc = new TypedDocumentString(`
    fragment SolutionCategoryRow on SolutionCategory {
  id
  name
  product
}
    `, {"fragmentName":"SolutionCategoryRow"});
export const SubscriptionItemFragmentDoc = new TypedDocumentString(`
    fragment SubscriptionItem on SubscriptionModel {
  id
  organization {
    name
    id
    personal_space
  }
  subscription_capability {
    id
    service_capability {
      id
      description
      name
    }
  }
  service_instance {
    id
    name
  }
  start_date
  end_date
}
    `, {"fragmentName":"SubscriptionItem"});
export const UseCaseRowFragmentDoc = new TypedDocumentString(`
    fragment UseCaseRow on UseCase {
  id
  name
  color
  product
}
    `, {"fragmentName":"UseCaseRow"});
export const UserServiceItemFragmentDoc = new TypedDocumentString(`
    fragment UserServiceItem on UserService {
  id
  user {
    id
    first_name
    last_name
    email
  }
  subscription {
    service_instance {
      id
      name
      service_definition {
        identifier
      }
    }
  }
  user_service_capability {
    id
    generic_service_capability {
      id
      name
    }
    subscription_capability {
      id
      service_capability {
        id
        name
      }
    }
  }
}
    `, {"fragmentName":"UserServiceItem"});
export const VotableFeatureAdminRowFragmentDoc = new TypedDocumentString(`
    fragment VotableFeatureAdminRow on VotableFeature {
  id
  voting_round_id
  title
  short_description
  description
  product
  use_cases {
    id
    name
    color
  }
  illustration_document_id
  position
  active
}
    `, {"fragmentName":"VotableFeatureAdminRow"});
export const VotingRoundRowFragmentDoc = new TypedDocumentString(`
    fragment VotingRoundRow on VotingRound {
  id
  service_instance_id
  name
  description
  status
  theme
  opened_at
  closed_at
  created_at
}
    `, {"fragmentName":"VotingRoundRow"});
export const EpicFieldsFragmentDoc = new TypedDocumentString(`
    fragment EpicFields on Epic {
  id
  short_description
  description
  problem_to_solve
  proposed_solution
  expected_value
  title
  timeline
  edition_type
  products
  slack_link
  active
  epic_type
  created_at
  updated_at
}
    `, {"fragmentName":"EpicFields"});
export const AdminUnregisterPlatformDocument = new TypedDocumentString(`
    mutation AdminUnregisterPlatform($serviceInstanceId: ServiceInstanceId!) {
  adminUnregisterPlatform(serviceInstanceId: $serviceInstanceId) {
    success
  }
}
    `);

export const useAdminUnregisterPlatformMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<AdminUnregisterPlatformMutation, TError, AdminUnregisterPlatformMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<AdminUnregisterPlatformMutation, TError, AdminUnregisterPlatformMutationVariables, TContext>(
      {
    mutationKey: ['AdminUnregisterPlatform'],
    mutationFn: (variables?: AdminUnregisterPlatformMutationVariables) => fetcher<AdminUnregisterPlatformMutation, AdminUnregisterPlatformMutationVariables>(client, AdminUnregisterPlatformDocument, variables, headers)(),
    ...options
  }
    )};

useAdminUnregisterPlatformMutation.getKey = () => ['AdminUnregisterPlatform'];
useAdminUnregisterPlatformMutation.getRootKey = () => ['AdminUnregisterPlatform'] as const;
useAdminUnregisterPlatformMutation.fetcher = (client: GraphQLClient, variables: AdminUnregisterPlatformMutationVariables, headers?: RequestInit['headers']) => fetcher<AdminUnregisterPlatformMutation, AdminUnregisterPlatformMutationVariables>(client, AdminUnregisterPlatformDocument, variables, headers);

export const AdminRegisteredPlatformsDocument = new TypedDocumentString(`
    query AdminRegisteredPlatforms($first: Int!, $after: ID, $orderBy: AdminRegisteredPlatformOrdering!, $orderMode: OrderingMode!, $searchTerm: String, $filter: AdminRegisteredPlatformsFilter) {
  adminRegisteredPlatforms(
    first: $first
    after: $after
    orderBy: $orderBy
    orderMode: $orderMode
    searchTerm: $searchTerm
    filter: $filter
  ) {
    totalCount
    edges {
      node {
        ...AdminRegisteredPlatformRow
      }
    }
  }
}
    fragment AdminRegisteredPlatformRow on AdminRegisteredPlatform {
  service_instance_id
  platform_id
  title
  url
  identifier
  version
  contract
  commercial_model
  tenant_id
  tenant_name
  status
  last_connectivity_check
  organization {
    id
    name
  }
  registerer {
    id
    email
    first_name
    last_name
  }
  credential {
    kind
  }
  is_trial
}`);

export const useAdminRegisteredPlatformsQuery = <
      TData = AdminRegisteredPlatformsQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: AdminRegisteredPlatformsQueryVariables,
      options?: Omit<UseQueryOptions<AdminRegisteredPlatformsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<AdminRegisteredPlatformsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<AdminRegisteredPlatformsQuery, TError, TData>(
      {
    queryKey: ['AdminRegisteredPlatforms', variables],
    queryFn: fetcher<AdminRegisteredPlatformsQuery, AdminRegisteredPlatformsQueryVariables>(client, AdminRegisteredPlatformsDocument, variables, headers),
    ...options
  }
    )};

useAdminRegisteredPlatformsQuery.getKey = (variables: AdminRegisteredPlatformsQueryVariables) => ['AdminRegisteredPlatforms', variables];
useAdminRegisteredPlatformsQuery.getRootKey = () => ['AdminRegisteredPlatforms'] as const;
export const useInfiniteAdminRegisteredPlatformsQuery = <
      TData = InfiniteData<AdminRegisteredPlatformsQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: AdminRegisteredPlatformsQueryVariables,
      options: Omit<UseInfiniteQueryOptions<AdminRegisteredPlatformsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<AdminRegisteredPlatformsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<AdminRegisteredPlatformsQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['AdminRegisteredPlatforms.infinite', variables],
      queryFn: (metaData) => fetcher<AdminRegisteredPlatformsQuery, AdminRegisteredPlatformsQueryVariables>(client, AdminRegisteredPlatformsDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteAdminRegisteredPlatformsQuery.getKey = (variables: AdminRegisteredPlatformsQueryVariables) => ['AdminRegisteredPlatforms.infinite', variables];
useInfiniteAdminRegisteredPlatformsQuery.getRootKey = () => ['AdminRegisteredPlatforms.infinite'] as const;
useAdminRegisteredPlatformsQuery.fetcher = (client: GraphQLClient, variables: AdminRegisteredPlatformsQueryVariables, headers?: RequestInit['headers']) => fetcher<AdminRegisteredPlatformsQuery, AdminRegisteredPlatformsQueryVariables>(client, AdminRegisteredPlatformsDocument, variables, headers);

export const ApiTokenCreateDocument = new TypedDocumentString(`
    mutation ApiTokenCreate($input: CreateApiTokenInput!) {
  createApiToken(input: $input) {
    token
    api_token {
      ...ApiTokenRow
    }
  }
}
    fragment ApiTokenRow on ApiToken {
  id
  name
  token_prefix
  scope
  organization_id
  organization_name
  expires_at
  last_used_at
  created_at
  revoked_at
}`);

export const useApiTokenCreateMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<ApiTokenCreateMutation, TError, ApiTokenCreateMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<ApiTokenCreateMutation, TError, ApiTokenCreateMutationVariables, TContext>(
      {
    mutationKey: ['ApiTokenCreate'],
    mutationFn: (variables?: ApiTokenCreateMutationVariables) => fetcher<ApiTokenCreateMutation, ApiTokenCreateMutationVariables>(client, ApiTokenCreateDocument, variables, headers)(),
    ...options
  }
    )};

useApiTokenCreateMutation.getKey = () => ['ApiTokenCreate'];
useApiTokenCreateMutation.getRootKey = () => ['ApiTokenCreate'] as const;
useApiTokenCreateMutation.fetcher = (client: GraphQLClient, variables: ApiTokenCreateMutationVariables, headers?: RequestInit['headers']) => fetcher<ApiTokenCreateMutation, ApiTokenCreateMutationVariables>(client, ApiTokenCreateDocument, variables, headers);

export const ApiTokenRevokeDocument = new TypedDocumentString(`
    mutation ApiTokenRevoke($id: ApiTokenId!) {
  revokeApiToken(id: $id) {
    ...ApiTokenRow
  }
}
    fragment ApiTokenRow on ApiToken {
  id
  name
  token_prefix
  scope
  organization_id
  organization_name
  expires_at
  last_used_at
  created_at
  revoked_at
}`);

export const useApiTokenRevokeMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<ApiTokenRevokeMutation, TError, ApiTokenRevokeMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<ApiTokenRevokeMutation, TError, ApiTokenRevokeMutationVariables, TContext>(
      {
    mutationKey: ['ApiTokenRevoke'],
    mutationFn: (variables?: ApiTokenRevokeMutationVariables) => fetcher<ApiTokenRevokeMutation, ApiTokenRevokeMutationVariables>(client, ApiTokenRevokeDocument, variables, headers)(),
    ...options
  }
    )};

useApiTokenRevokeMutation.getKey = () => ['ApiTokenRevoke'];
useApiTokenRevokeMutation.getRootKey = () => ['ApiTokenRevoke'] as const;
useApiTokenRevokeMutation.fetcher = (client: GraphQLClient, variables: ApiTokenRevokeMutationVariables, headers?: RequestInit['headers']) => fetcher<ApiTokenRevokeMutation, ApiTokenRevokeMutationVariables>(client, ApiTokenRevokeDocument, variables, headers);

export const ApiTokensDocument = new TypedDocumentString(`
    query ApiTokens {
  apiTokens {
    ...ApiTokenRow
  }
}
    fragment ApiTokenRow on ApiToken {
  id
  name
  token_prefix
  scope
  organization_id
  organization_name
  expires_at
  last_used_at
  created_at
  revoked_at
}`);

export const useApiTokensQuery = <
      TData = ApiTokensQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables?: ApiTokensQueryVariables,
      options?: Omit<UseQueryOptions<ApiTokensQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<ApiTokensQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<ApiTokensQuery, TError, TData>(
      {
    queryKey: variables === undefined ? ['ApiTokens'] : ['ApiTokens', variables],
    queryFn: fetcher<ApiTokensQuery, ApiTokensQueryVariables>(client, ApiTokensDocument, variables, headers),
    ...options
  }
    )};

useApiTokensQuery.getKey = (variables?: ApiTokensQueryVariables) => variables === undefined ? ['ApiTokens'] : ['ApiTokens', variables];
useApiTokensQuery.getRootKey = () => ['ApiTokens'] as const;
export const useInfiniteApiTokensQuery = <
      TData = InfiniteData<ApiTokensQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: ApiTokensQueryVariables,
      options: Omit<UseInfiniteQueryOptions<ApiTokensQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<ApiTokensQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<ApiTokensQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? variables === undefined ? ['ApiTokens.infinite'] : ['ApiTokens.infinite', variables],
      queryFn: (metaData) => fetcher<ApiTokensQuery, ApiTokensQueryVariables>(client, ApiTokensDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteApiTokensQuery.getKey = (variables?: ApiTokensQueryVariables) => variables === undefined ? ['ApiTokens.infinite'] : ['ApiTokens.infinite', variables];
useInfiniteApiTokensQuery.getRootKey = () => ['ApiTokens.infinite'] as const;
useApiTokensQuery.fetcher = (client: GraphQLClient, variables?: ApiTokensQueryVariables, headers?: RequestInit['headers']) => fetcher<ApiTokensQuery, ApiTokensQueryVariables>(client, ApiTokensDocument, variables, headers);

export const LoginDocument = new TypedDocumentString(`
    mutation Login($email: String!, $password: String!) {
  login(email: $email, password: $password) {
    id
  }
}
    `);

export const useLoginMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<LoginMutation, TError, LoginMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<LoginMutation, TError, LoginMutationVariables, TContext>(
      {
    mutationKey: ['Login'],
    mutationFn: (variables?: LoginMutationVariables) => fetcher<LoginMutation, LoginMutationVariables>(client, LoginDocument, variables, headers)(),
    ...options
  }
    )};

useLoginMutation.getKey = () => ['Login'];
useLoginMutation.getRootKey = () => ['Login'] as const;
useLoginMutation.fetcher = (client: GraphQLClient, variables: LoginMutationVariables, headers?: RequestInit['headers']) => fetcher<LoginMutation, LoginMutationVariables>(client, LoginDocument, variables, headers);

export const LogoutDocument = new TypedDocumentString(`
    mutation Logout {
  logout
}
    `);

export const useLogoutMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<LogoutMutation, TError, LogoutMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<LogoutMutation, TError, LogoutMutationVariables, TContext>(
      {
    mutationKey: ['Logout'],
    mutationFn: (variables?: LogoutMutationVariables) => fetcher<LogoutMutation, LogoutMutationVariables>(client, LogoutDocument, variables, headers)(),
    ...options
  }
    )};

useLogoutMutation.getKey = () => ['Logout'];
useLogoutMutation.getRootKey = () => ['Logout'] as const;
useLogoutMutation.fetcher = (client: GraphQLClient, variables?: LogoutMutationVariables, headers?: RequestInit['headers']) => fetcher<LogoutMutation, LogoutMutationVariables>(client, LogoutDocument, variables, headers);

export const CompetitorAddDocument = new TypedDocumentString(`
    mutation CompetitorAdd($input: CreateCompetitorInput!) {
  createCompetitor(input: $input) {
    ...CompetitorRow
  }
}
    fragment CompetitorRow on Competitor {
  id
  name
  domain
  tier
}`);

export const useCompetitorAddMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<CompetitorAddMutation, TError, CompetitorAddMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<CompetitorAddMutation, TError, CompetitorAddMutationVariables, TContext>(
      {
    mutationKey: ['CompetitorAdd'],
    mutationFn: (variables?: CompetitorAddMutationVariables) => fetcher<CompetitorAddMutation, CompetitorAddMutationVariables>(client, CompetitorAddDocument, variables, headers)(),
    ...options
  }
    )};

useCompetitorAddMutation.getKey = () => ['CompetitorAdd'];
useCompetitorAddMutation.getRootKey = () => ['CompetitorAdd'] as const;
useCompetitorAddMutation.fetcher = (client: GraphQLClient, variables: CompetitorAddMutationVariables, headers?: RequestInit['headers']) => fetcher<CompetitorAddMutation, CompetitorAddMutationVariables>(client, CompetitorAddDocument, variables, headers);

export const CompetitorEditDocument = new TypedDocumentString(`
    mutation CompetitorEdit($input: UpdateCompetitorInput!) {
  updateCompetitor(input: $input) {
    ...CompetitorRow
  }
}
    fragment CompetitorRow on Competitor {
  id
  name
  domain
  tier
}`);

export const useCompetitorEditMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<CompetitorEditMutation, TError, CompetitorEditMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<CompetitorEditMutation, TError, CompetitorEditMutationVariables, TContext>(
      {
    mutationKey: ['CompetitorEdit'],
    mutationFn: (variables?: CompetitorEditMutationVariables) => fetcher<CompetitorEditMutation, CompetitorEditMutationVariables>(client, CompetitorEditDocument, variables, headers)(),
    ...options
  }
    )};

useCompetitorEditMutation.getKey = () => ['CompetitorEdit'];
useCompetitorEditMutation.getRootKey = () => ['CompetitorEdit'] as const;
useCompetitorEditMutation.fetcher = (client: GraphQLClient, variables: CompetitorEditMutationVariables, headers?: RequestInit['headers']) => fetcher<CompetitorEditMutation, CompetitorEditMutationVariables>(client, CompetitorEditDocument, variables, headers);

export const CompetitorDeleteDocument = new TypedDocumentString(`
    mutation CompetitorDelete($id: CompetitorId!) {
  deleteCompetitor(id: $id) {
    id
  }
}
    `);

export const useCompetitorDeleteMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<CompetitorDeleteMutation, TError, CompetitorDeleteMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<CompetitorDeleteMutation, TError, CompetitorDeleteMutationVariables, TContext>(
      {
    mutationKey: ['CompetitorDelete'],
    mutationFn: (variables?: CompetitorDeleteMutationVariables) => fetcher<CompetitorDeleteMutation, CompetitorDeleteMutationVariables>(client, CompetitorDeleteDocument, variables, headers)(),
    ...options
  }
    )};

useCompetitorDeleteMutation.getKey = () => ['CompetitorDelete'];
useCompetitorDeleteMutation.getRootKey = () => ['CompetitorDelete'] as const;
useCompetitorDeleteMutation.fetcher = (client: GraphQLClient, variables: CompetitorDeleteMutationVariables, headers?: RequestInit['headers']) => fetcher<CompetitorDeleteMutation, CompetitorDeleteMutationVariables>(client, CompetitorDeleteDocument, variables, headers);

export const CompetitorsListDocument = new TypedDocumentString(`
    query CompetitorsList($count: Int!, $cursor: ID, $orderBy: CompetitorOrdering!, $orderMode: OrderingMode!) {
  competitors(
    first: $count
    after: $cursor
    orderBy: $orderBy
    orderMode: $orderMode
  ) {
    totalCount
    edges {
      node {
        ...CompetitorRow
      }
    }
  }
}
    fragment CompetitorRow on Competitor {
  id
  name
  domain
  tier
}`);

export const useCompetitorsListQuery = <
      TData = CompetitorsListQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: CompetitorsListQueryVariables,
      options?: Omit<UseQueryOptions<CompetitorsListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<CompetitorsListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<CompetitorsListQuery, TError, TData>(
      {
    queryKey: ['CompetitorsList', variables],
    queryFn: fetcher<CompetitorsListQuery, CompetitorsListQueryVariables>(client, CompetitorsListDocument, variables, headers),
    ...options
  }
    )};

useCompetitorsListQuery.getKey = (variables: CompetitorsListQueryVariables) => ['CompetitorsList', variables];
useCompetitorsListQuery.getRootKey = () => ['CompetitorsList'] as const;
export const useInfiniteCompetitorsListQuery = <
      TData = InfiniteData<CompetitorsListQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: CompetitorsListQueryVariables,
      options: Omit<UseInfiniteQueryOptions<CompetitorsListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<CompetitorsListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<CompetitorsListQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['CompetitorsList.infinite', variables],
      queryFn: (metaData) => fetcher<CompetitorsListQuery, CompetitorsListQueryVariables>(client, CompetitorsListDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteCompetitorsListQuery.getKey = (variables: CompetitorsListQueryVariables) => ['CompetitorsList.infinite', variables];
useInfiniteCompetitorsListQuery.getRootKey = () => ['CompetitorsList.infinite'] as const;
useCompetitorsListQuery.fetcher = (client: GraphQLClient, variables: CompetitorsListQueryVariables, headers?: RequestInit['headers']) => fetcher<CompetitorsListQuery, CompetitorsListQueryVariables>(client, CompetitorsListDocument, variables, headers);

export const SaveContentTranslationDraftDocument = new TypedDocumentString(`
    mutation SaveContentTranslationDraft($input: UpsertContentTranslationInput!) {
  saveContentTranslationDraft(input: $input) {
    key
    locale
    value
  }
}
    `);

export const useSaveContentTranslationDraftMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<SaveContentTranslationDraftMutation, TError, SaveContentTranslationDraftMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<SaveContentTranslationDraftMutation, TError, SaveContentTranslationDraftMutationVariables, TContext>(
      {
    mutationKey: ['SaveContentTranslationDraft'],
    mutationFn: (variables?: SaveContentTranslationDraftMutationVariables) => fetcher<SaveContentTranslationDraftMutation, SaveContentTranslationDraftMutationVariables>(client, SaveContentTranslationDraftDocument, variables, headers)(),
    ...options
  }
    )};

useSaveContentTranslationDraftMutation.getKey = () => ['SaveContentTranslationDraft'];
useSaveContentTranslationDraftMutation.getRootKey = () => ['SaveContentTranslationDraft'] as const;
useSaveContentTranslationDraftMutation.fetcher = (client: GraphQLClient, variables: SaveContentTranslationDraftMutationVariables, headers?: RequestInit['headers']) => fetcher<SaveContentTranslationDraftMutation, SaveContentTranslationDraftMutationVariables>(client, SaveContentTranslationDraftDocument, variables, headers);

export const PublishContentTranslationDraftsDocument = new TypedDocumentString(`
    mutation PublishContentTranslationDrafts {
  publishContentTranslationDrafts {
    key
    locale
  }
}
    `);

export const usePublishContentTranslationDraftsMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<PublishContentTranslationDraftsMutation, TError, PublishContentTranslationDraftsMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<PublishContentTranslationDraftsMutation, TError, PublishContentTranslationDraftsMutationVariables, TContext>(
      {
    mutationKey: ['PublishContentTranslationDrafts'],
    mutationFn: (variables?: PublishContentTranslationDraftsMutationVariables) => fetcher<PublishContentTranslationDraftsMutation, PublishContentTranslationDraftsMutationVariables>(client, PublishContentTranslationDraftsDocument, variables, headers)(),
    ...options
  }
    )};

usePublishContentTranslationDraftsMutation.getKey = () => ['PublishContentTranslationDrafts'];
usePublishContentTranslationDraftsMutation.getRootKey = () => ['PublishContentTranslationDrafts'] as const;
usePublishContentTranslationDraftsMutation.fetcher = (client: GraphQLClient, variables?: PublishContentTranslationDraftsMutationVariables, headers?: RequestInit['headers']) => fetcher<PublishContentTranslationDraftsMutation, PublishContentTranslationDraftsMutationVariables>(client, PublishContentTranslationDraftsDocument, variables, headers);

export const DiscardContentTranslationDraftsDocument = new TypedDocumentString(`
    mutation DiscardContentTranslationDrafts {
  discardContentTranslationDrafts
}
    `);

export const useDiscardContentTranslationDraftsMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<DiscardContentTranslationDraftsMutation, TError, DiscardContentTranslationDraftsMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<DiscardContentTranslationDraftsMutation, TError, DiscardContentTranslationDraftsMutationVariables, TContext>(
      {
    mutationKey: ['DiscardContentTranslationDrafts'],
    mutationFn: (variables?: DiscardContentTranslationDraftsMutationVariables) => fetcher<DiscardContentTranslationDraftsMutation, DiscardContentTranslationDraftsMutationVariables>(client, DiscardContentTranslationDraftsDocument, variables, headers)(),
    ...options
  }
    )};

useDiscardContentTranslationDraftsMutation.getKey = () => ['DiscardContentTranslationDrafts'];
useDiscardContentTranslationDraftsMutation.getRootKey = () => ['DiscardContentTranslationDrafts'] as const;
useDiscardContentTranslationDraftsMutation.fetcher = (client: GraphQLClient, variables?: DiscardContentTranslationDraftsMutationVariables, headers?: RequestInit['headers']) => fetcher<DiscardContentTranslationDraftsMutation, DiscardContentTranslationDraftsMutationVariables>(client, DiscardContentTranslationDraftsDocument, variables, headers);

export const ContentTranslationsByLocaleDocument = new TypedDocumentString(`
    query ContentTranslationsByLocale($locale: Locale) {
  contentTranslations(locale: $locale) {
    key
    value
  }
}
    `);

export const useContentTranslationsByLocaleQuery = <
      TData = ContentTranslationsByLocaleQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables?: ContentTranslationsByLocaleQueryVariables,
      options?: Omit<UseQueryOptions<ContentTranslationsByLocaleQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<ContentTranslationsByLocaleQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<ContentTranslationsByLocaleQuery, TError, TData>(
      {
    queryKey: variables === undefined ? ['ContentTranslationsByLocale'] : ['ContentTranslationsByLocale', variables],
    queryFn: fetcher<ContentTranslationsByLocaleQuery, ContentTranslationsByLocaleQueryVariables>(client, ContentTranslationsByLocaleDocument, variables, headers),
    ...options
  }
    )};

useContentTranslationsByLocaleQuery.getKey = (variables?: ContentTranslationsByLocaleQueryVariables) => variables === undefined ? ['ContentTranslationsByLocale'] : ['ContentTranslationsByLocale', variables];
useContentTranslationsByLocaleQuery.getRootKey = () => ['ContentTranslationsByLocale'] as const;
export const useInfiniteContentTranslationsByLocaleQuery = <
      TData = InfiniteData<ContentTranslationsByLocaleQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: ContentTranslationsByLocaleQueryVariables,
      options: Omit<UseInfiniteQueryOptions<ContentTranslationsByLocaleQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<ContentTranslationsByLocaleQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<ContentTranslationsByLocaleQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? variables === undefined ? ['ContentTranslationsByLocale.infinite'] : ['ContentTranslationsByLocale.infinite', variables],
      queryFn: (metaData) => fetcher<ContentTranslationsByLocaleQuery, ContentTranslationsByLocaleQueryVariables>(client, ContentTranslationsByLocaleDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteContentTranslationsByLocaleQuery.getKey = (variables?: ContentTranslationsByLocaleQueryVariables) => variables === undefined ? ['ContentTranslationsByLocale.infinite'] : ['ContentTranslationsByLocale.infinite', variables];
useInfiniteContentTranslationsByLocaleQuery.getRootKey = () => ['ContentTranslationsByLocale.infinite'] as const;
useContentTranslationsByLocaleQuery.fetcher = (client: GraphQLClient, variables?: ContentTranslationsByLocaleQueryVariables, headers?: RequestInit['headers']) => fetcher<ContentTranslationsByLocaleQuery, ContentTranslationsByLocaleQueryVariables>(client, ContentTranslationsByLocaleDocument, variables, headers);

export const ContentTranslationKeysDocument = new TypedDocumentString(`
    query ContentTranslationKeys {
  contentTranslations {
    key
  }
}
    `);

export const useContentTranslationKeysQuery = <
      TData = ContentTranslationKeysQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables?: ContentTranslationKeysQueryVariables,
      options?: Omit<UseQueryOptions<ContentTranslationKeysQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<ContentTranslationKeysQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<ContentTranslationKeysQuery, TError, TData>(
      {
    queryKey: variables === undefined ? ['ContentTranslationKeys'] : ['ContentTranslationKeys', variables],
    queryFn: fetcher<ContentTranslationKeysQuery, ContentTranslationKeysQueryVariables>(client, ContentTranslationKeysDocument, variables, headers),
    ...options
  }
    )};

useContentTranslationKeysQuery.getKey = (variables?: ContentTranslationKeysQueryVariables) => variables === undefined ? ['ContentTranslationKeys'] : ['ContentTranslationKeys', variables];
useContentTranslationKeysQuery.getRootKey = () => ['ContentTranslationKeys'] as const;
export const useInfiniteContentTranslationKeysQuery = <
      TData = InfiniteData<ContentTranslationKeysQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: ContentTranslationKeysQueryVariables,
      options: Omit<UseInfiniteQueryOptions<ContentTranslationKeysQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<ContentTranslationKeysQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<ContentTranslationKeysQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? variables === undefined ? ['ContentTranslationKeys.infinite'] : ['ContentTranslationKeys.infinite', variables],
      queryFn: (metaData) => fetcher<ContentTranslationKeysQuery, ContentTranslationKeysQueryVariables>(client, ContentTranslationKeysDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteContentTranslationKeysQuery.getKey = (variables?: ContentTranslationKeysQueryVariables) => variables === undefined ? ['ContentTranslationKeys.infinite'] : ['ContentTranslationKeys.infinite', variables];
useInfiniteContentTranslationKeysQuery.getRootKey = () => ['ContentTranslationKeys.infinite'] as const;
useContentTranslationKeysQuery.fetcher = (client: GraphQLClient, variables?: ContentTranslationKeysQueryVariables, headers?: RequestInit['headers']) => fetcher<ContentTranslationKeysQuery, ContentTranslationKeysQueryVariables>(client, ContentTranslationKeysDocument, variables, headers);

export const ContentTranslationForKeyDocument = new TypedDocumentString(`
    query ContentTranslationForKey($keys: [String!]) {
  contentTranslations(keys: $keys) {
    key
    locale
    value
  }
  contentTranslationDrafts(keys: $keys) {
    key
    locale
    value
  }
}
    `);

export const useContentTranslationForKeyQuery = <
      TData = ContentTranslationForKeyQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables?: ContentTranslationForKeyQueryVariables,
      options?: Omit<UseQueryOptions<ContentTranslationForKeyQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<ContentTranslationForKeyQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<ContentTranslationForKeyQuery, TError, TData>(
      {
    queryKey: variables === undefined ? ['ContentTranslationForKey'] : ['ContentTranslationForKey', variables],
    queryFn: fetcher<ContentTranslationForKeyQuery, ContentTranslationForKeyQueryVariables>(client, ContentTranslationForKeyDocument, variables, headers),
    ...options
  }
    )};

useContentTranslationForKeyQuery.getKey = (variables?: ContentTranslationForKeyQueryVariables) => variables === undefined ? ['ContentTranslationForKey'] : ['ContentTranslationForKey', variables];
useContentTranslationForKeyQuery.getRootKey = () => ['ContentTranslationForKey'] as const;
export const useInfiniteContentTranslationForKeyQuery = <
      TData = InfiniteData<ContentTranslationForKeyQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: ContentTranslationForKeyQueryVariables,
      options: Omit<UseInfiniteQueryOptions<ContentTranslationForKeyQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<ContentTranslationForKeyQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<ContentTranslationForKeyQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? variables === undefined ? ['ContentTranslationForKey.infinite'] : ['ContentTranslationForKey.infinite', variables],
      queryFn: (metaData) => fetcher<ContentTranslationForKeyQuery, ContentTranslationForKeyQueryVariables>(client, ContentTranslationForKeyDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteContentTranslationForKeyQuery.getKey = (variables?: ContentTranslationForKeyQueryVariables) => variables === undefined ? ['ContentTranslationForKey.infinite'] : ['ContentTranslationForKey.infinite', variables];
useInfiniteContentTranslationForKeyQuery.getRootKey = () => ['ContentTranslationForKey.infinite'] as const;
useContentTranslationForKeyQuery.fetcher = (client: GraphQLClient, variables?: ContentTranslationForKeyQueryVariables, headers?: RequestInit['headers']) => fetcher<ContentTranslationForKeyQuery, ContentTranslationForKeyQueryVariables>(client, ContentTranslationForKeyDocument, variables, headers);

export const ContentTranslationDraftsDocument = new TypedDocumentString(`
    query ContentTranslationDrafts {
  contentTranslationDrafts {
    key
    locale
    value
  }
}
    `);

export const useContentTranslationDraftsQuery = <
      TData = ContentTranslationDraftsQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables?: ContentTranslationDraftsQueryVariables,
      options?: Omit<UseQueryOptions<ContentTranslationDraftsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<ContentTranslationDraftsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<ContentTranslationDraftsQuery, TError, TData>(
      {
    queryKey: variables === undefined ? ['ContentTranslationDrafts'] : ['ContentTranslationDrafts', variables],
    queryFn: fetcher<ContentTranslationDraftsQuery, ContentTranslationDraftsQueryVariables>(client, ContentTranslationDraftsDocument, variables, headers),
    ...options
  }
    )};

useContentTranslationDraftsQuery.getKey = (variables?: ContentTranslationDraftsQueryVariables) => variables === undefined ? ['ContentTranslationDrafts'] : ['ContentTranslationDrafts', variables];
useContentTranslationDraftsQuery.getRootKey = () => ['ContentTranslationDrafts'] as const;
export const useInfiniteContentTranslationDraftsQuery = <
      TData = InfiniteData<ContentTranslationDraftsQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: ContentTranslationDraftsQueryVariables,
      options: Omit<UseInfiniteQueryOptions<ContentTranslationDraftsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<ContentTranslationDraftsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<ContentTranslationDraftsQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? variables === undefined ? ['ContentTranslationDrafts.infinite'] : ['ContentTranslationDrafts.infinite', variables],
      queryFn: (metaData) => fetcher<ContentTranslationDraftsQuery, ContentTranslationDraftsQueryVariables>(client, ContentTranslationDraftsDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteContentTranslationDraftsQuery.getKey = (variables?: ContentTranslationDraftsQueryVariables) => variables === undefined ? ['ContentTranslationDrafts.infinite'] : ['ContentTranslationDrafts.infinite', variables];
useInfiniteContentTranslationDraftsQuery.getRootKey = () => ['ContentTranslationDrafts.infinite'] as const;
useContentTranslationDraftsQuery.fetcher = (client: GraphQLClient, variables?: ContentTranslationDraftsQueryVariables, headers?: RequestInit['headers']) => fetcher<ContentTranslationDraftsQuery, ContentTranslationDraftsQueryVariables>(client, ContentTranslationDraftsDocument, variables, headers);

export const TrialsAdminCancelDeploymentRequestDocument = new TypedDocumentString(`
    mutation TrialsAdminCancelDeploymentRequest($deploymentRequestId: DeploymentRequestId!) {
  adminCancelDeploymentRequest(deploymentRequestId: $deploymentRequestId) {
    id
  }
}
    `);

export const useTrialsAdminCancelDeploymentRequestMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<TrialsAdminCancelDeploymentRequestMutation, TError, TrialsAdminCancelDeploymentRequestMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<TrialsAdminCancelDeploymentRequestMutation, TError, TrialsAdminCancelDeploymentRequestMutationVariables, TContext>(
      {
    mutationKey: ['TrialsAdminCancelDeploymentRequest'],
    mutationFn: (variables?: TrialsAdminCancelDeploymentRequestMutationVariables) => fetcher<TrialsAdminCancelDeploymentRequestMutation, TrialsAdminCancelDeploymentRequestMutationVariables>(client, TrialsAdminCancelDeploymentRequestDocument, variables, headers)(),
    ...options
  }
    )};

useTrialsAdminCancelDeploymentRequestMutation.getKey = () => ['TrialsAdminCancelDeploymentRequest'];
useTrialsAdminCancelDeploymentRequestMutation.getRootKey = () => ['TrialsAdminCancelDeploymentRequest'] as const;
useTrialsAdminCancelDeploymentRequestMutation.fetcher = (client: GraphQLClient, variables: TrialsAdminCancelDeploymentRequestMutationVariables, headers?: RequestInit['headers']) => fetcher<TrialsAdminCancelDeploymentRequestMutation, TrialsAdminCancelDeploymentRequestMutationVariables>(client, TrialsAdminCancelDeploymentRequestDocument, variables, headers);

export const TrialsCancelDeploymentRequestDocument = new TypedDocumentString(`
    mutation TrialsCancelDeploymentRequest($deploymentRequestId: DeploymentRequestId!, $cancellationReason: String) {
  cancelDeploymentRequest(
    deploymentRequestId: $deploymentRequestId
    cancellationReason: $cancellationReason
  ) {
    id
    region
    type
    platform_identifier
    hub_status
    counts_in_orga_quota
  }
}
    `);

export const useTrialsCancelDeploymentRequestMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<TrialsCancelDeploymentRequestMutation, TError, TrialsCancelDeploymentRequestMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<TrialsCancelDeploymentRequestMutation, TError, TrialsCancelDeploymentRequestMutationVariables, TContext>(
      {
    mutationKey: ['TrialsCancelDeploymentRequest'],
    mutationFn: (variables?: TrialsCancelDeploymentRequestMutationVariables) => fetcher<TrialsCancelDeploymentRequestMutation, TrialsCancelDeploymentRequestMutationVariables>(client, TrialsCancelDeploymentRequestDocument, variables, headers)(),
    ...options
  }
    )};

useTrialsCancelDeploymentRequestMutation.getKey = () => ['TrialsCancelDeploymentRequest'];
useTrialsCancelDeploymentRequestMutation.getRootKey = () => ['TrialsCancelDeploymentRequest'] as const;
useTrialsCancelDeploymentRequestMutation.fetcher = (client: GraphQLClient, variables: TrialsCancelDeploymentRequestMutationVariables, headers?: RequestInit['headers']) => fetcher<TrialsCancelDeploymentRequestMutation, TrialsCancelDeploymentRequestMutationVariables>(client, TrialsCancelDeploymentRequestDocument, variables, headers);

export const TrialsReorderDeploymentRequestInQueueDocument = new TypedDocumentString(`
    mutation TrialsReorderDeploymentRequestInQueue($input: ReorderDeploymentRequestInQueueInput!) {
  reorderDeploymentRequestInQueue(input: $input) {
    success
  }
}
    `);

export const useTrialsReorderDeploymentRequestInQueueMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<TrialsReorderDeploymentRequestInQueueMutation, TError, TrialsReorderDeploymentRequestInQueueMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<TrialsReorderDeploymentRequestInQueueMutation, TError, TrialsReorderDeploymentRequestInQueueMutationVariables, TContext>(
      {
    mutationKey: ['TrialsReorderDeploymentRequestInQueue'],
    mutationFn: (variables?: TrialsReorderDeploymentRequestInQueueMutationVariables) => fetcher<TrialsReorderDeploymentRequestInQueueMutation, TrialsReorderDeploymentRequestInQueueMutationVariables>(client, TrialsReorderDeploymentRequestInQueueDocument, variables, headers)(),
    ...options
  }
    )};

useTrialsReorderDeploymentRequestInQueueMutation.getKey = () => ['TrialsReorderDeploymentRequestInQueue'];
useTrialsReorderDeploymentRequestInQueueMutation.getRootKey = () => ['TrialsReorderDeploymentRequestInQueue'] as const;
useTrialsReorderDeploymentRequestInQueueMutation.fetcher = (client: GraphQLClient, variables: TrialsReorderDeploymentRequestInQueueMutationVariables, headers?: RequestInit['headers']) => fetcher<TrialsReorderDeploymentRequestInQueueMutation, TrialsReorderDeploymentRequestInQueueMutationVariables>(client, TrialsReorderDeploymentRequestInQueueDocument, variables, headers);

export const TrialsUpdateDeploymentQuotaCapacityDocument = new TypedDocumentString(`
    mutation TrialsUpdateDeploymentQuotaCapacity($input: UpdateDeploymentQuotaCapacityInput!) {
  updateDeploymentQuotaCapacity(input: $input) {
    success
  }
}
    `);

export const useTrialsUpdateDeploymentQuotaCapacityMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<TrialsUpdateDeploymentQuotaCapacityMutation, TError, TrialsUpdateDeploymentQuotaCapacityMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<TrialsUpdateDeploymentQuotaCapacityMutation, TError, TrialsUpdateDeploymentQuotaCapacityMutationVariables, TContext>(
      {
    mutationKey: ['TrialsUpdateDeploymentQuotaCapacity'],
    mutationFn: (variables?: TrialsUpdateDeploymentQuotaCapacityMutationVariables) => fetcher<TrialsUpdateDeploymentQuotaCapacityMutation, TrialsUpdateDeploymentQuotaCapacityMutationVariables>(client, TrialsUpdateDeploymentQuotaCapacityDocument, variables, headers)(),
    ...options
  }
    )};

useTrialsUpdateDeploymentQuotaCapacityMutation.getKey = () => ['TrialsUpdateDeploymentQuotaCapacity'];
useTrialsUpdateDeploymentQuotaCapacityMutation.getRootKey = () => ['TrialsUpdateDeploymentQuotaCapacity'] as const;
useTrialsUpdateDeploymentQuotaCapacityMutation.fetcher = (client: GraphQLClient, variables: TrialsUpdateDeploymentQuotaCapacityMutationVariables, headers?: RequestInit['headers']) => fetcher<TrialsUpdateDeploymentQuotaCapacityMutation, TrialsUpdateDeploymentQuotaCapacityMutationVariables>(client, TrialsUpdateDeploymentQuotaCapacityDocument, variables, headers);

export const TrialsListDocument = new TypedDocumentString(`
    query TrialsList($count: Int!, $cursor: ID, $orderBy: DeploymentRequestOrdering!, $orderMode: OrderingMode!, $filters: [DeploymentRequestFilter!], $searchTerm: String, $searchRegions: [DeploymentRequestPlatformRegion!]) {
  deploymentRequestsList(
    first: $count
    after: $cursor
    orderBy: $orderBy
    orderMode: $orderMode
    filters: $filters
    searchTerm: $searchTerm
    searchRegions: $searchRegions
  ) {
    totalCount
    edges {
      node {
        ...TrialsRow
      }
    }
  }
}
    fragment TrialsProduct on DeploymentRequest {
  id
  platform_identifier
  hub_status
  platform_id
  platform_url
  url
}
fragment TrialsRow on DeploymentRequest {
  id
  service_instance_id
  ordering
  hub_status
  requester_email
  organization_name
  region
  request_date
  start_date
  end_date
  cancellation_date
  cancellation_user_email
  cancellation_reason
  children {
    ...TrialsProduct
  }
}`);

export const useTrialsListQuery = <
      TData = TrialsListQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: TrialsListQueryVariables,
      options?: Omit<UseQueryOptions<TrialsListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<TrialsListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<TrialsListQuery, TError, TData>(
      {
    queryKey: ['TrialsList', variables],
    queryFn: fetcher<TrialsListQuery, TrialsListQueryVariables>(client, TrialsListDocument, variables, headers),
    ...options
  }
    )};

useTrialsListQuery.getKey = (variables: TrialsListQueryVariables) => ['TrialsList', variables];
useTrialsListQuery.getRootKey = () => ['TrialsList'] as const;
export const useInfiniteTrialsListQuery = <
      TData = InfiniteData<TrialsListQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: TrialsListQueryVariables,
      options: Omit<UseInfiniteQueryOptions<TrialsListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<TrialsListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<TrialsListQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['TrialsList.infinite', variables],
      queryFn: (metaData) => fetcher<TrialsListQuery, TrialsListQueryVariables>(client, TrialsListDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteTrialsListQuery.getKey = (variables: TrialsListQueryVariables) => ['TrialsList.infinite', variables];
useInfiniteTrialsListQuery.getRootKey = () => ['TrialsList.infinite'] as const;
useTrialsListQuery.fetcher = (client: GraphQLClient, variables: TrialsListQueryVariables, headers?: RequestInit['headers']) => fetcher<TrialsListQuery, TrialsListQueryVariables>(client, TrialsListDocument, variables, headers);

export const TrialsQuotasDocument = new TypedDocumentString(`
    query TrialsQuotas {
  deploymentRequestsAvailable {
    ...TrialsQuota
  }
}
    fragment TrialsQuota on DeploymentAvailability {
  id
  region
  availableCount
  capacity
}`);

export const useTrialsQuotasQuery = <
      TData = TrialsQuotasQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables?: TrialsQuotasQueryVariables,
      options?: Omit<UseQueryOptions<TrialsQuotasQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<TrialsQuotasQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<TrialsQuotasQuery, TError, TData>(
      {
    queryKey: variables === undefined ? ['TrialsQuotas'] : ['TrialsQuotas', variables],
    queryFn: fetcher<TrialsQuotasQuery, TrialsQuotasQueryVariables>(client, TrialsQuotasDocument, variables, headers),
    ...options
  }
    )};

useTrialsQuotasQuery.getKey = (variables?: TrialsQuotasQueryVariables) => variables === undefined ? ['TrialsQuotas'] : ['TrialsQuotas', variables];
useTrialsQuotasQuery.getRootKey = () => ['TrialsQuotas'] as const;
export const useInfiniteTrialsQuotasQuery = <
      TData = InfiniteData<TrialsQuotasQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: TrialsQuotasQueryVariables,
      options: Omit<UseInfiniteQueryOptions<TrialsQuotasQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<TrialsQuotasQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<TrialsQuotasQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? variables === undefined ? ['TrialsQuotas.infinite'] : ['TrialsQuotas.infinite', variables],
      queryFn: (metaData) => fetcher<TrialsQuotasQuery, TrialsQuotasQueryVariables>(client, TrialsQuotasDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteTrialsQuotasQuery.getKey = (variables?: TrialsQuotasQueryVariables) => variables === undefined ? ['TrialsQuotas.infinite'] : ['TrialsQuotas.infinite', variables];
useInfiniteTrialsQuotasQuery.getRootKey = () => ['TrialsQuotas.infinite'] as const;
useTrialsQuotasQuery.fetcher = (client: GraphQLClient, variables?: TrialsQuotasQueryVariables, headers?: RequestInit['headers']) => fetcher<TrialsQuotasQuery, TrialsQuotasQueryVariables>(client, TrialsQuotasDocument, variables, headers);

export const XtmPlatformBundleDocument = new TypedDocumentString(`
    query XtmPlatformBundle {
  xtmPlatformBundle {
    ...XtmPlatformBundleDetails
  }
}
    fragment XtmPlatformBundleProduct on DeploymentRequest {
  platform_identifier
  service_instance_id
  url
  service_instance {
    name
  }
  registered_platform {
    status
    last_connectivity_check
    url
    myGroups {
      id
      name
    }
  }
}
fragment XtmPlatformBundleDetails on DeploymentRequest {
  id
  service_instance_id
  organization_name
  start_date
  end_date
  hub_status
  requester_email
  request_date
  cancellation_date
  children {
    ...XtmPlatformBundleProduct
  }
}`);

export const useXtmPlatformBundleQuery = <
      TData = XtmPlatformBundleQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables?: XtmPlatformBundleQueryVariables,
      options?: Omit<UseQueryOptions<XtmPlatformBundleQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<XtmPlatformBundleQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<XtmPlatformBundleQuery, TError, TData>(
      {
    queryKey: variables === undefined ? ['XtmPlatformBundle'] : ['XtmPlatformBundle', variables],
    queryFn: fetcher<XtmPlatformBundleQuery, XtmPlatformBundleQueryVariables>(client, XtmPlatformBundleDocument, variables, headers),
    ...options
  }
    )};

useXtmPlatformBundleQuery.getKey = (variables?: XtmPlatformBundleQueryVariables) => variables === undefined ? ['XtmPlatformBundle'] : ['XtmPlatformBundle', variables];
useXtmPlatformBundleQuery.getRootKey = () => ['XtmPlatformBundle'] as const;
export const useInfiniteXtmPlatformBundleQuery = <
      TData = InfiniteData<XtmPlatformBundleQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: XtmPlatformBundleQueryVariables,
      options: Omit<UseInfiniteQueryOptions<XtmPlatformBundleQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<XtmPlatformBundleQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<XtmPlatformBundleQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? variables === undefined ? ['XtmPlatformBundle.infinite'] : ['XtmPlatformBundle.infinite', variables],
      queryFn: (metaData) => fetcher<XtmPlatformBundleQuery, XtmPlatformBundleQueryVariables>(client, XtmPlatformBundleDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteXtmPlatformBundleQuery.getKey = (variables?: XtmPlatformBundleQueryVariables) => variables === undefined ? ['XtmPlatformBundle.infinite'] : ['XtmPlatformBundle.infinite', variables];
useInfiniteXtmPlatformBundleQuery.getRootKey = () => ['XtmPlatformBundle.infinite'] as const;
useXtmPlatformBundleQuery.fetcher = (client: GraphQLClient, variables?: XtmPlatformBundleQueryVariables, headers?: RequestInit['headers']) => fetcher<XtmPlatformBundleQuery, XtmPlatformBundleQueryVariables>(client, XtmPlatformBundleDocument, variables, headers);

export const XtmonePlatformIntegrationStatusDocument = new TypedDocumentString(`
    query XtmonePlatformIntegrationStatus($serviceInstanceId: ServiceInstanceId!) {
  xtmonePlatformIntegrationStatus(serviceInstanceId: $serviceInstanceId) {
    ...XtmoneIntegrationStatus
  }
}
    fragment XtmoneIntegrationStatusEntry on XtmoneIntegrationStatusEntry {
  status
  connected
  last_checked_at
}
fragment XtmoneIntegrationStatus on XtmoneIntegrationStatus {
  opencti {
    ...XtmoneIntegrationStatusEntry
  }
  openaev {
    ...XtmoneIntegrationStatusEntry
  }
  linked
  last_checked_at
}`);

export const useXtmonePlatformIntegrationStatusQuery = <
      TData = XtmonePlatformIntegrationStatusQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: XtmonePlatformIntegrationStatusQueryVariables,
      options?: Omit<UseQueryOptions<XtmonePlatformIntegrationStatusQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<XtmonePlatformIntegrationStatusQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<XtmonePlatformIntegrationStatusQuery, TError, TData>(
      {
    queryKey: ['XtmonePlatformIntegrationStatus', variables],
    queryFn: fetcher<XtmonePlatformIntegrationStatusQuery, XtmonePlatformIntegrationStatusQueryVariables>(client, XtmonePlatformIntegrationStatusDocument, variables, headers),
    ...options
  }
    )};

useXtmonePlatformIntegrationStatusQuery.getKey = (variables: XtmonePlatformIntegrationStatusQueryVariables) => ['XtmonePlatformIntegrationStatus', variables];
useXtmonePlatformIntegrationStatusQuery.getRootKey = () => ['XtmonePlatformIntegrationStatus'] as const;
export const useInfiniteXtmonePlatformIntegrationStatusQuery = <
      TData = InfiniteData<XtmonePlatformIntegrationStatusQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: XtmonePlatformIntegrationStatusQueryVariables,
      options: Omit<UseInfiniteQueryOptions<XtmonePlatformIntegrationStatusQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<XtmonePlatformIntegrationStatusQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<XtmonePlatformIntegrationStatusQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['XtmonePlatformIntegrationStatus.infinite', variables],
      queryFn: (metaData) => fetcher<XtmonePlatformIntegrationStatusQuery, XtmonePlatformIntegrationStatusQueryVariables>(client, XtmonePlatformIntegrationStatusDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteXtmonePlatformIntegrationStatusQuery.getKey = (variables: XtmonePlatformIntegrationStatusQueryVariables) => ['XtmonePlatformIntegrationStatus.infinite', variables];
useInfiniteXtmonePlatformIntegrationStatusQuery.getRootKey = () => ['XtmonePlatformIntegrationStatus.infinite'] as const;
useXtmonePlatformIntegrationStatusQuery.fetcher = (client: GraphQLClient, variables: XtmonePlatformIntegrationStatusQueryVariables, headers?: RequestInit['headers']) => fetcher<XtmonePlatformIntegrationStatusQuery, XtmonePlatformIntegrationStatusQueryVariables>(client, XtmonePlatformIntegrationStatusDocument, variables, headers);

export const DocumentFacetsDocument = new TypedDocumentString(`
    query DocumentFacets($input: LoadDocumentFacetInput!) {
  documentFacets(input: $input) {
    integration_type {
      value
      count
    }
    license_type {
      value
      count
    }
    manager_supported {
      value
      count
    }
    verified {
      value
      count
    }
    solution_category {
      value
      count
    }
    use_case {
      value
      count
    }
    entity_type {
      value
      count
    }
  }
}
    `);

export const useDocumentFacetsQuery = <
      TData = DocumentFacetsQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: DocumentFacetsQueryVariables,
      options?: Omit<UseQueryOptions<DocumentFacetsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<DocumentFacetsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<DocumentFacetsQuery, TError, TData>(
      {
    queryKey: ['DocumentFacets', variables],
    queryFn: fetcher<DocumentFacetsQuery, DocumentFacetsQueryVariables>(client, DocumentFacetsDocument, variables, headers),
    ...options
  }
    )};

useDocumentFacetsQuery.getKey = (variables: DocumentFacetsQueryVariables) => ['DocumentFacets', variables];
useDocumentFacetsQuery.getRootKey = () => ['DocumentFacets'] as const;
export const useInfiniteDocumentFacetsQuery = <
      TData = InfiniteData<DocumentFacetsQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: DocumentFacetsQueryVariables,
      options: Omit<UseInfiniteQueryOptions<DocumentFacetsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<DocumentFacetsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<DocumentFacetsQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['DocumentFacets.infinite', variables],
      queryFn: (metaData) => fetcher<DocumentFacetsQuery, DocumentFacetsQueryVariables>(client, DocumentFacetsDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteDocumentFacetsQuery.getKey = (variables: DocumentFacetsQueryVariables) => ['DocumentFacets.infinite', variables];
useInfiniteDocumentFacetsQuery.getRootKey = () => ['DocumentFacets.infinite'] as const;
useDocumentFacetsQuery.fetcher = (client: GraphQLClient, variables: DocumentFacetsQueryVariables, headers?: RequestInit['headers']) => fetcher<DocumentFacetsQuery, DocumentFacetsQueryVariables>(client, DocumentFacetsDocument, variables, headers);

export const IncrementShareNumberDocumentDocument = new TypedDocumentString(`
    mutation IncrementShareNumberDocument($documentId: DocumentId!) {
  incrementShareNumberDocument(documentId: $documentId) {
    share_number
  }
}
    `);

export const useIncrementShareNumberDocumentMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<IncrementShareNumberDocumentMutation, TError, IncrementShareNumberDocumentMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<IncrementShareNumberDocumentMutation, TError, IncrementShareNumberDocumentMutationVariables, TContext>(
      {
    mutationKey: ['IncrementShareNumberDocument'],
    mutationFn: (variables?: IncrementShareNumberDocumentMutationVariables) => fetcher<IncrementShareNumberDocumentMutation, IncrementShareNumberDocumentMutationVariables>(client, IncrementShareNumberDocumentDocument, variables, headers)(),
    ...options
  }
    )};

useIncrementShareNumberDocumentMutation.getKey = () => ['IncrementShareNumberDocument'];
useIncrementShareNumberDocumentMutation.getRootKey = () => ['IncrementShareNumberDocument'] as const;
useIncrementShareNumberDocumentMutation.fetcher = (client: GraphQLClient, variables: IncrementShareNumberDocumentMutationVariables, headers?: RequestInit['headers']) => fetcher<IncrementShareNumberDocumentMutation, IncrementShareNumberDocumentMutationVariables>(client, IncrementShareNumberDocumentDocument, variables, headers);

export const DocumentCreateDocument = new TypedDocumentString(`
    mutation DocumentCreate($input: CreateDocumentInput!, $metadata: [DocumentMetadata!]!, $serviceInstanceId: ServiceInstanceId!, $sourceDocument: Upload, $logo: Upload, $images: [Upload!]) {
  createDocument(
    input: $input
    metadata: $metadata
    serviceInstanceId: $serviceInstanceId
    sourceDocument: $sourceDocument
    logo: $logo
    images: $images
  ) {
    ...DocumentItem
  }
}
    fragment DocumentItem on Document {
  __typename
  id
  type
  file_name
  created_at
  name
  short_description
  meta_description
  description
  download_number
  share_number
  status
  updated_at
  use_cases {
    id
    name
    color
  }
  uploader {
    id
    email
    first_name
    last_name
    picture
  }
  uploader_organization {
    id
    name
    personal_space
  }
  children_documents {
    id
    file_name
    created_at
    name
    description
    download_number
    status
    source_type
    image_type
  }
  slug
  service_instance {
    id
    slug
  }
  subscription {
    id
  }
  ... on CustomDashboard {
    product_version
  }
  ... on Integration {
    integration_type
    datasheet_url
    blogpost_url
    demo_url
    solution_categories {
      id
      name
    }
    license_type
  }
  ... on CsvFeed {
    feed_url
  }
  ... on TaxiiFeed {
    feed_url
  }
  ... on RssFeed {
    feed_url
  }
  ... on Stream {
    feed_url
  }
  ... on ThirdPartyIntegration {
    product_version
    vendor_url
    github_url
  }
  ... on Connector {
    product_version
    container_image
    verified
    source_code
    subscription_link
    manager_supported
    playbook_supported
    minimum_deployable_version
    contact
  }
  ... on OpenAEVScenario {
    product_version
  }
  ... on OpenCTIPlaybook {
    product_version
  }
  ... on CustomView {
    product_version
    entity_types
  }
}`);

export const useDocumentCreateMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<DocumentCreateMutation, TError, DocumentCreateMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<DocumentCreateMutation, TError, DocumentCreateMutationVariables, TContext>(
      {
    mutationKey: ['DocumentCreate'],
    mutationFn: (variables?: DocumentCreateMutationVariables) => fetcher<DocumentCreateMutation, DocumentCreateMutationVariables>(client, DocumentCreateDocument, variables, headers)(),
    ...options
  }
    )};

useDocumentCreateMutation.getKey = () => ['DocumentCreate'];
useDocumentCreateMutation.getRootKey = () => ['DocumentCreate'] as const;
useDocumentCreateMutation.fetcher = (client: GraphQLClient, variables: DocumentCreateMutationVariables, headers?: RequestInit['headers']) => fetcher<DocumentCreateMutation, DocumentCreateMutationVariables>(client, DocumentCreateDocument, variables, headers);

export const DocumentUpdateDocument = new TypedDocumentString(`
    mutation DocumentUpdate($documentId: DocumentId!, $input: UpdateDocumentInput!, $metadata: [DocumentMetadata!]!, $serviceInstanceId: ServiceInstanceId!, $sourceDocument: Upload, $logo: Upload, $images: [Upload!], $existingImageIds: [DocumentId!]) {
  updateDocument(
    documentId: $documentId
    input: $input
    metadata: $metadata
    serviceInstanceId: $serviceInstanceId
    sourceDocument: $sourceDocument
    logo: $logo
    images: $images
    existingImageIds: $existingImageIds
  ) {
    ...DocumentItem
  }
}
    fragment DocumentItem on Document {
  __typename
  id
  type
  file_name
  created_at
  name
  short_description
  meta_description
  description
  download_number
  share_number
  status
  updated_at
  use_cases {
    id
    name
    color
  }
  uploader {
    id
    email
    first_name
    last_name
    picture
  }
  uploader_organization {
    id
    name
    personal_space
  }
  children_documents {
    id
    file_name
    created_at
    name
    description
    download_number
    status
    source_type
    image_type
  }
  slug
  service_instance {
    id
    slug
  }
  subscription {
    id
  }
  ... on CustomDashboard {
    product_version
  }
  ... on Integration {
    integration_type
    datasheet_url
    blogpost_url
    demo_url
    solution_categories {
      id
      name
    }
    license_type
  }
  ... on CsvFeed {
    feed_url
  }
  ... on TaxiiFeed {
    feed_url
  }
  ... on RssFeed {
    feed_url
  }
  ... on Stream {
    feed_url
  }
  ... on ThirdPartyIntegration {
    product_version
    vendor_url
    github_url
  }
  ... on Connector {
    product_version
    container_image
    verified
    source_code
    subscription_link
    manager_supported
    playbook_supported
    minimum_deployable_version
    contact
  }
  ... on OpenAEVScenario {
    product_version
  }
  ... on OpenCTIPlaybook {
    product_version
  }
  ... on CustomView {
    product_version
    entity_types
  }
}`);

export const useDocumentUpdateMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<DocumentUpdateMutation, TError, DocumentUpdateMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<DocumentUpdateMutation, TError, DocumentUpdateMutationVariables, TContext>(
      {
    mutationKey: ['DocumentUpdate'],
    mutationFn: (variables?: DocumentUpdateMutationVariables) => fetcher<DocumentUpdateMutation, DocumentUpdateMutationVariables>(client, DocumentUpdateDocument, variables, headers)(),
    ...options
  }
    )};

useDocumentUpdateMutation.getKey = () => ['DocumentUpdate'];
useDocumentUpdateMutation.getRootKey = () => ['DocumentUpdate'] as const;
useDocumentUpdateMutation.fetcher = (client: GraphQLClient, variables: DocumentUpdateMutationVariables, headers?: RequestInit['headers']) => fetcher<DocumentUpdateMutation, DocumentUpdateMutationVariables>(client, DocumentUpdateDocument, variables, headers);

export const DocumentDeleteDocument = new TypedDocumentString(`
    mutation DocumentDelete($documentId: DocumentId!, $serviceInstanceId: ServiceInstanceId!) {
  deleteDocument(documentId: $documentId, service_instance_id: $serviceInstanceId) {
    id
  }
}
    `);

export const useDocumentDeleteMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<DocumentDeleteMutation, TError, DocumentDeleteMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<DocumentDeleteMutation, TError, DocumentDeleteMutationVariables, TContext>(
      {
    mutationKey: ['DocumentDelete'],
    mutationFn: (variables?: DocumentDeleteMutationVariables) => fetcher<DocumentDeleteMutation, DocumentDeleteMutationVariables>(client, DocumentDeleteDocument, variables, headers)(),
    ...options
  }
    )};

useDocumentDeleteMutation.getKey = () => ['DocumentDelete'];
useDocumentDeleteMutation.getRootKey = () => ['DocumentDelete'] as const;
useDocumentDeleteMutation.fetcher = (client: GraphQLClient, variables: DocumentDeleteMutationVariables, headers?: RequestInit['headers']) => fetcher<DocumentDeleteMutation, DocumentDeleteMutationVariables>(client, DocumentDeleteDocument, variables, headers);

export const OneClickDeployDocument = new TypedDocumentString(`
    mutation OneClickDeploy($input: OneClickDeployInput!) {
  sendTelemetryEvent {
    oneClickDeploy(input: $input) {
      result
      message
    }
  }
}
    `);

export const useOneClickDeployMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<OneClickDeployMutation, TError, OneClickDeployMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<OneClickDeployMutation, TError, OneClickDeployMutationVariables, TContext>(
      {
    mutationKey: ['OneClickDeploy'],
    mutationFn: (variables?: OneClickDeployMutationVariables) => fetcher<OneClickDeployMutation, OneClickDeployMutationVariables>(client, OneClickDeployDocument, variables, headers)(),
    ...options
  }
    )};

useOneClickDeployMutation.getKey = () => ['OneClickDeploy'];
useOneClickDeployMutation.getRootKey = () => ['OneClickDeploy'] as const;
useOneClickDeployMutation.fetcher = (client: GraphQLClient, variables: OneClickDeployMutationVariables, headers?: RequestInit['headers']) => fetcher<OneClickDeployMutation, OneClickDeployMutationVariables>(client, OneClickDeployDocument, variables, headers);

export const MostDeployedDocumentsQueryDocument = new TypedDocumentString(`
    query MostDeployedDocumentsQuery($limit: Int!, $platformIdentifiers: [PlatformIdentifier!]) {
  mostDeployedDocuments(limit: $limit, platformIdentifiers: $platformIdentifiers) {
    ...HomepageResourceDocument
  }
}
    fragment HomepageResourceDocument on Document {
  ...PublicDocumentListItem
  service_instance_id
}
fragment PublicDocumentListItem on Document {
  __typename
  id
  name
  short_description
  slug
  children_documents {
    id
    image_type
  }
  use_cases {
    id
    name
    color
  }
  uploader {
    first_name
    last_name
    picture
  }
  status
  type
  ... on Integration {
    integration_type
  }
  ... on Connector {
    product_version
    verified
    manager_supported
  }
  ... on CustomView {
    entity_types
  }
}`);

export const useMostDeployedDocumentsQueryQuery = <
      TData = MostDeployedDocumentsQueryQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: MostDeployedDocumentsQueryQueryVariables,
      options?: Omit<UseQueryOptions<MostDeployedDocumentsQueryQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<MostDeployedDocumentsQueryQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<MostDeployedDocumentsQueryQuery, TError, TData>(
      {
    queryKey: ['MostDeployedDocumentsQuery', variables],
    queryFn: fetcher<MostDeployedDocumentsQueryQuery, MostDeployedDocumentsQueryQueryVariables>(client, MostDeployedDocumentsQueryDocument, variables, headers),
    ...options
  }
    )};

useMostDeployedDocumentsQueryQuery.getKey = (variables: MostDeployedDocumentsQueryQueryVariables) => ['MostDeployedDocumentsQuery', variables];
useMostDeployedDocumentsQueryQuery.getRootKey = () => ['MostDeployedDocumentsQuery'] as const;
export const useInfiniteMostDeployedDocumentsQueryQuery = <
      TData = InfiniteData<MostDeployedDocumentsQueryQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: MostDeployedDocumentsQueryQueryVariables,
      options: Omit<UseInfiniteQueryOptions<MostDeployedDocumentsQueryQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<MostDeployedDocumentsQueryQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<MostDeployedDocumentsQueryQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['MostDeployedDocumentsQuery.infinite', variables],
      queryFn: (metaData) => fetcher<MostDeployedDocumentsQueryQuery, MostDeployedDocumentsQueryQueryVariables>(client, MostDeployedDocumentsQueryDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteMostDeployedDocumentsQueryQuery.getKey = (variables: MostDeployedDocumentsQueryQueryVariables) => ['MostDeployedDocumentsQuery.infinite', variables];
useInfiniteMostDeployedDocumentsQueryQuery.getRootKey = () => ['MostDeployedDocumentsQuery.infinite'] as const;
useMostDeployedDocumentsQueryQuery.fetcher = (client: GraphQLClient, variables: MostDeployedDocumentsQueryQueryVariables, headers?: RequestInit['headers']) => fetcher<MostDeployedDocumentsQueryQuery, MostDeployedDocumentsQueryQueryVariables>(client, MostDeployedDocumentsQueryDocument, variables, headers);

export const NewestDocumentsQueryDocument = new TypedDocumentString(`
    query NewestDocumentsQuery($limit: Int!, $platformIdentifiers: [PlatformIdentifier!]) {
  newestDocuments(limit: $limit, platformIdentifiers: $platformIdentifiers) {
    ...HomepageResourceDocument
  }
}
    fragment HomepageResourceDocument on Document {
  ...PublicDocumentListItem
  service_instance_id
}
fragment PublicDocumentListItem on Document {
  __typename
  id
  name
  short_description
  slug
  children_documents {
    id
    image_type
  }
  use_cases {
    id
    name
    color
  }
  uploader {
    first_name
    last_name
    picture
  }
  status
  type
  ... on Integration {
    integration_type
  }
  ... on Connector {
    product_version
    verified
    manager_supported
  }
  ... on CustomView {
    entity_types
  }
}`);

export const useNewestDocumentsQueryQuery = <
      TData = NewestDocumentsQueryQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: NewestDocumentsQueryQueryVariables,
      options?: Omit<UseQueryOptions<NewestDocumentsQueryQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<NewestDocumentsQueryQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<NewestDocumentsQueryQuery, TError, TData>(
      {
    queryKey: ['NewestDocumentsQuery', variables],
    queryFn: fetcher<NewestDocumentsQueryQuery, NewestDocumentsQueryQueryVariables>(client, NewestDocumentsQueryDocument, variables, headers),
    ...options
  }
    )};

useNewestDocumentsQueryQuery.getKey = (variables: NewestDocumentsQueryQueryVariables) => ['NewestDocumentsQuery', variables];
useNewestDocumentsQueryQuery.getRootKey = () => ['NewestDocumentsQuery'] as const;
export const useInfiniteNewestDocumentsQueryQuery = <
      TData = InfiniteData<NewestDocumentsQueryQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: NewestDocumentsQueryQueryVariables,
      options: Omit<UseInfiniteQueryOptions<NewestDocumentsQueryQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<NewestDocumentsQueryQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<NewestDocumentsQueryQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['NewestDocumentsQuery.infinite', variables],
      queryFn: (metaData) => fetcher<NewestDocumentsQueryQuery, NewestDocumentsQueryQueryVariables>(client, NewestDocumentsQueryDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteNewestDocumentsQueryQuery.getKey = (variables: NewestDocumentsQueryQueryVariables) => ['NewestDocumentsQuery.infinite', variables];
useInfiniteNewestDocumentsQueryQuery.getRootKey = () => ['NewestDocumentsQuery.infinite'] as const;
useNewestDocumentsQueryQuery.fetcher = (client: GraphQLClient, variables: NewestDocumentsQueryQueryVariables, headers?: RequestInit['headers']) => fetcher<NewestDocumentsQueryQuery, NewestDocumentsQueryQueryVariables>(client, NewestDocumentsQueryDocument, variables, headers);

export const LastDeployedOverviewQueryDocument = new TypedDocumentString(`
    query LastDeployedOverviewQuery($limit: Int!, $serviceInstanceId: ServiceInstanceId!) {
  lastDeployedOverview(limit: $limit, serviceInstanceId: $serviceInstanceId) {
    resources {
      document {
        ...HomepageDocument
      }
      deployedAt
      deployedBy {
        id
        first_name
        last_name
        email
        picture
      }
    }
  }
}
    fragment HomepageDocument on Document {
  id
  name
  short_description
  type
  status
  slug
  service_instance_id
  children_documents {
    id
    image_type
  }
  use_cases {
    id
    name
  }
  ... on Connector {
    verified
    manager_supported
  }
}`);

export const useLastDeployedOverviewQueryQuery = <
      TData = LastDeployedOverviewQueryQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: LastDeployedOverviewQueryQueryVariables,
      options?: Omit<UseQueryOptions<LastDeployedOverviewQueryQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<LastDeployedOverviewQueryQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<LastDeployedOverviewQueryQuery, TError, TData>(
      {
    queryKey: ['LastDeployedOverviewQuery', variables],
    queryFn: fetcher<LastDeployedOverviewQueryQuery, LastDeployedOverviewQueryQueryVariables>(client, LastDeployedOverviewQueryDocument, variables, headers),
    ...options
  }
    )};

useLastDeployedOverviewQueryQuery.getKey = (variables: LastDeployedOverviewQueryQueryVariables) => ['LastDeployedOverviewQuery', variables];
useLastDeployedOverviewQueryQuery.getRootKey = () => ['LastDeployedOverviewQuery'] as const;
export const useInfiniteLastDeployedOverviewQueryQuery = <
      TData = InfiniteData<LastDeployedOverviewQueryQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: LastDeployedOverviewQueryQueryVariables,
      options: Omit<UseInfiniteQueryOptions<LastDeployedOverviewQueryQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<LastDeployedOverviewQueryQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<LastDeployedOverviewQueryQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['LastDeployedOverviewQuery.infinite', variables],
      queryFn: (metaData) => fetcher<LastDeployedOverviewQueryQuery, LastDeployedOverviewQueryQueryVariables>(client, LastDeployedOverviewQueryDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteLastDeployedOverviewQueryQuery.getKey = (variables: LastDeployedOverviewQueryQueryVariables) => ['LastDeployedOverviewQuery.infinite', variables];
useInfiniteLastDeployedOverviewQueryQuery.getRootKey = () => ['LastDeployedOverviewQuery.infinite'] as const;
useLastDeployedOverviewQueryQuery.fetcher = (client: GraphQLClient, variables: LastDeployedOverviewQueryQueryVariables, headers?: RequestInit['headers']) => fetcher<LastDeployedOverviewQueryQuery, LastDeployedOverviewQueryQueryVariables>(client, LastDeployedOverviewQueryDocument, variables, headers);

export const DocumentsListDocument = new TypedDocumentString(`
    query DocumentsList($count: Int!, $cursor: ID, $orderBy: DocumentOrdering!, $orderMode: OrderingMode!, $logicalFilters: LogicalFilterInput, $searchTerm: String, $serviceInstanceId: ServiceInstanceId!, $parentsOnly: Boolean) {
  documents(
    first: $count
    after: $cursor
    orderBy: $orderBy
    orderMode: $orderMode
    searchTerm: $searchTerm
    logicalFilters: $logicalFilters
    serviceInstanceId: $serviceInstanceId
    parentsOnly: $parentsOnly
  ) {
    totalCount
    edges {
      node {
        ...DocumentItem
      }
    }
  }
}
    fragment DocumentItem on Document {
  __typename
  id
  type
  file_name
  created_at
  name
  short_description
  meta_description
  description
  download_number
  share_number
  status
  updated_at
  use_cases {
    id
    name
    color
  }
  uploader {
    id
    email
    first_name
    last_name
    picture
  }
  uploader_organization {
    id
    name
    personal_space
  }
  children_documents {
    id
    file_name
    created_at
    name
    description
    download_number
    status
    source_type
    image_type
  }
  slug
  service_instance {
    id
    slug
  }
  subscription {
    id
  }
  ... on CustomDashboard {
    product_version
  }
  ... on Integration {
    integration_type
    datasheet_url
    blogpost_url
    demo_url
    solution_categories {
      id
      name
    }
    license_type
  }
  ... on CsvFeed {
    feed_url
  }
  ... on TaxiiFeed {
    feed_url
  }
  ... on RssFeed {
    feed_url
  }
  ... on Stream {
    feed_url
  }
  ... on ThirdPartyIntegration {
    product_version
    vendor_url
    github_url
  }
  ... on Connector {
    product_version
    container_image
    verified
    source_code
    subscription_link
    manager_supported
    playbook_supported
    minimum_deployable_version
    contact
  }
  ... on OpenAEVScenario {
    product_version
  }
  ... on OpenCTIPlaybook {
    product_version
  }
  ... on CustomView {
    product_version
    entity_types
  }
}`);

export const useDocumentsListQuery = <
      TData = DocumentsListQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: DocumentsListQueryVariables,
      options?: Omit<UseQueryOptions<DocumentsListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<DocumentsListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<DocumentsListQuery, TError, TData>(
      {
    queryKey: ['DocumentsList', variables],
    queryFn: fetcher<DocumentsListQuery, DocumentsListQueryVariables>(client, DocumentsListDocument, variables, headers),
    ...options
  }
    )};

useDocumentsListQuery.getKey = (variables: DocumentsListQueryVariables) => ['DocumentsList', variables];
useDocumentsListQuery.getRootKey = () => ['DocumentsList'] as const;
export const useInfiniteDocumentsListQuery = <
      TData = InfiniteData<DocumentsListQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: DocumentsListQueryVariables,
      options: Omit<UseInfiniteQueryOptions<DocumentsListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<DocumentsListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<DocumentsListQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['DocumentsList.infinite', variables],
      queryFn: (metaData) => fetcher<DocumentsListQuery, DocumentsListQueryVariables>(client, DocumentsListDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteDocumentsListQuery.getKey = (variables: DocumentsListQueryVariables) => ['DocumentsList.infinite', variables];
useInfiniteDocumentsListQuery.getRootKey = () => ['DocumentsList.infinite'] as const;
useDocumentsListQuery.fetcher = (client: GraphQLClient, variables: DocumentsListQueryVariables, headers?: RequestInit['headers']) => fetcher<DocumentsListQuery, DocumentsListQueryVariables>(client, DocumentsListDocument, variables, headers);

export const DocumentDetailDocument = new TypedDocumentString(`
    query DocumentDetail($documentId: DocumentId!, $serviceInstanceId: ServiceInstanceId!) {
  document(documentId: $documentId, serviceInstanceId: $serviceInstanceId) {
    ...DocumentItem
  }
}
    fragment DocumentItem on Document {
  __typename
  id
  type
  file_name
  created_at
  name
  short_description
  meta_description
  description
  download_number
  share_number
  status
  updated_at
  use_cases {
    id
    name
    color
  }
  uploader {
    id
    email
    first_name
    last_name
    picture
  }
  uploader_organization {
    id
    name
    personal_space
  }
  children_documents {
    id
    file_name
    created_at
    name
    description
    download_number
    status
    source_type
    image_type
  }
  slug
  service_instance {
    id
    slug
  }
  subscription {
    id
  }
  ... on CustomDashboard {
    product_version
  }
  ... on Integration {
    integration_type
    datasheet_url
    blogpost_url
    demo_url
    solution_categories {
      id
      name
    }
    license_type
  }
  ... on CsvFeed {
    feed_url
  }
  ... on TaxiiFeed {
    feed_url
  }
  ... on RssFeed {
    feed_url
  }
  ... on Stream {
    feed_url
  }
  ... on ThirdPartyIntegration {
    product_version
    vendor_url
    github_url
  }
  ... on Connector {
    product_version
    container_image
    verified
    source_code
    subscription_link
    manager_supported
    playbook_supported
    minimum_deployable_version
    contact
  }
  ... on OpenAEVScenario {
    product_version
  }
  ... on OpenCTIPlaybook {
    product_version
  }
  ... on CustomView {
    product_version
    entity_types
  }
}`);

export const useDocumentDetailQuery = <
      TData = DocumentDetailQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: DocumentDetailQueryVariables,
      options?: Omit<UseQueryOptions<DocumentDetailQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<DocumentDetailQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<DocumentDetailQuery, TError, TData>(
      {
    queryKey: ['DocumentDetail', variables],
    queryFn: fetcher<DocumentDetailQuery, DocumentDetailQueryVariables>(client, DocumentDetailDocument, variables, headers),
    ...options
  }
    )};

useDocumentDetailQuery.getKey = (variables: DocumentDetailQueryVariables) => ['DocumentDetail', variables];
useDocumentDetailQuery.getRootKey = () => ['DocumentDetail'] as const;
export const useInfiniteDocumentDetailQuery = <
      TData = InfiniteData<DocumentDetailQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: DocumentDetailQueryVariables,
      options: Omit<UseInfiniteQueryOptions<DocumentDetailQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<DocumentDetailQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<DocumentDetailQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['DocumentDetail.infinite', variables],
      queryFn: (metaData) => fetcher<DocumentDetailQuery, DocumentDetailQueryVariables>(client, DocumentDetailDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteDocumentDetailQuery.getKey = (variables: DocumentDetailQueryVariables) => ['DocumentDetail.infinite', variables];
useInfiniteDocumentDetailQuery.getRootKey = () => ['DocumentDetail.infinite'] as const;
useDocumentDetailQuery.fetcher = (client: GraphQLClient, variables: DocumentDetailQueryVariables, headers?: RequestInit['headers']) => fetcher<DocumentDetailQuery, DocumentDetailQueryVariables>(client, DocumentDetailDocument, variables, headers);

export const PublicDocumentsByServiceSlugQueryDocument = new TypedDocumentString(`
    query PublicDocumentsByServiceSlugQuery($serviceInstanceSlug: String!) {
  publicDocumentsByServiceSlug(serviceInstanceSlug: $serviceInstanceSlug) {
    ...PublicDocumentByServiceSlugItem
  }
}
    fragment PublicDocumentByServiceSlugItem on Document {
  __typename
  id
  name
  description
  short_description
  meta_description
  created_at
  updated_at
  slug
  download_number
  share_number
  children_documents {
    id
    image_type
    source_type
  }
  use_cases {
    id
    name
    color
  }
  uploader {
    id
    first_name
    last_name
    picture
  }
  status
  type
  uploader_organization {
    id
    personal_space
    name
  }
  ... on Integration {
    integration_type
    datasheet_url
    blogpost_url
    demo_url
    solution_categories {
      id
      name
    }
    license_type
  }
  ... on CustomDashboard {
    product_version
  }
  ... on CsvFeed {
    feed_url
  }
  ... on TaxiiFeed {
    feed_url
  }
  ... on RssFeed {
    feed_url
  }
  ... on Stream {
    feed_url
  }
  ... on ThirdPartyIntegration {
    product_version
    vendor_url
    github_url
  }
  ... on Connector {
    product_version
    container_image
    verified
    source_code
    subscription_link
    manager_supported
    playbook_supported
    minimum_deployable_version
    contact
  }
  ... on OpenAEVScenario {
    product_version
  }
  ... on CustomView {
    product_version
    entity_types
  }
}`);

export const usePublicDocumentsByServiceSlugQueryQuery = <
      TData = PublicDocumentsByServiceSlugQueryQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: PublicDocumentsByServiceSlugQueryQueryVariables,
      options?: Omit<UseQueryOptions<PublicDocumentsByServiceSlugQueryQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<PublicDocumentsByServiceSlugQueryQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<PublicDocumentsByServiceSlugQueryQuery, TError, TData>(
      {
    queryKey: ['PublicDocumentsByServiceSlugQuery', variables],
    queryFn: fetcher<PublicDocumentsByServiceSlugQueryQuery, PublicDocumentsByServiceSlugQueryQueryVariables>(client, PublicDocumentsByServiceSlugQueryDocument, variables, headers),
    ...options
  }
    )};

usePublicDocumentsByServiceSlugQueryQuery.getKey = (variables: PublicDocumentsByServiceSlugQueryQueryVariables) => ['PublicDocumentsByServiceSlugQuery', variables];
usePublicDocumentsByServiceSlugQueryQuery.getRootKey = () => ['PublicDocumentsByServiceSlugQuery'] as const;
export const useInfinitePublicDocumentsByServiceSlugQueryQuery = <
      TData = InfiniteData<PublicDocumentsByServiceSlugQueryQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: PublicDocumentsByServiceSlugQueryQueryVariables,
      options: Omit<UseInfiniteQueryOptions<PublicDocumentsByServiceSlugQueryQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<PublicDocumentsByServiceSlugQueryQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<PublicDocumentsByServiceSlugQueryQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['PublicDocumentsByServiceSlugQuery.infinite', variables],
      queryFn: (metaData) => fetcher<PublicDocumentsByServiceSlugQueryQuery, PublicDocumentsByServiceSlugQueryQueryVariables>(client, PublicDocumentsByServiceSlugQueryDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfinitePublicDocumentsByServiceSlugQueryQuery.getKey = (variables: PublicDocumentsByServiceSlugQueryQueryVariables) => ['PublicDocumentsByServiceSlugQuery.infinite', variables];
useInfinitePublicDocumentsByServiceSlugQueryQuery.getRootKey = () => ['PublicDocumentsByServiceSlugQuery.infinite'] as const;
usePublicDocumentsByServiceSlugQueryQuery.fetcher = (client: GraphQLClient, variables: PublicDocumentsByServiceSlugQueryQueryVariables, headers?: RequestInit['headers']) => fetcher<PublicDocumentsByServiceSlugQueryQuery, PublicDocumentsByServiceSlugQueryQueryVariables>(client, PublicDocumentsByServiceSlugQueryDocument, variables, headers);

export const PublicDocumentsByServiceSlugSitemapQueryDocument = new TypedDocumentString(`
    query PublicDocumentsByServiceSlugSitemapQuery($serviceInstanceSlug: String!) {
  publicDocumentSlugsByServiceSlug(serviceInstanceSlug: $serviceInstanceSlug) {
    slug
    created_at
    updated_at
  }
}
    `);

export const usePublicDocumentsByServiceSlugSitemapQueryQuery = <
      TData = PublicDocumentsByServiceSlugSitemapQueryQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: PublicDocumentsByServiceSlugSitemapQueryQueryVariables,
      options?: Omit<UseQueryOptions<PublicDocumentsByServiceSlugSitemapQueryQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<PublicDocumentsByServiceSlugSitemapQueryQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<PublicDocumentsByServiceSlugSitemapQueryQuery, TError, TData>(
      {
    queryKey: ['PublicDocumentsByServiceSlugSitemapQuery', variables],
    queryFn: fetcher<PublicDocumentsByServiceSlugSitemapQueryQuery, PublicDocumentsByServiceSlugSitemapQueryQueryVariables>(client, PublicDocumentsByServiceSlugSitemapQueryDocument, variables, headers),
    ...options
  }
    )};

usePublicDocumentsByServiceSlugSitemapQueryQuery.getKey = (variables: PublicDocumentsByServiceSlugSitemapQueryQueryVariables) => ['PublicDocumentsByServiceSlugSitemapQuery', variables];
usePublicDocumentsByServiceSlugSitemapQueryQuery.getRootKey = () => ['PublicDocumentsByServiceSlugSitemapQuery'] as const;
export const useInfinitePublicDocumentsByServiceSlugSitemapQueryQuery = <
      TData = InfiniteData<PublicDocumentsByServiceSlugSitemapQueryQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: PublicDocumentsByServiceSlugSitemapQueryQueryVariables,
      options: Omit<UseInfiniteQueryOptions<PublicDocumentsByServiceSlugSitemapQueryQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<PublicDocumentsByServiceSlugSitemapQueryQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<PublicDocumentsByServiceSlugSitemapQueryQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['PublicDocumentsByServiceSlugSitemapQuery.infinite', variables],
      queryFn: (metaData) => fetcher<PublicDocumentsByServiceSlugSitemapQueryQuery, PublicDocumentsByServiceSlugSitemapQueryQueryVariables>(client, PublicDocumentsByServiceSlugSitemapQueryDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfinitePublicDocumentsByServiceSlugSitemapQueryQuery.getKey = (variables: PublicDocumentsByServiceSlugSitemapQueryQueryVariables) => ['PublicDocumentsByServiceSlugSitemapQuery.infinite', variables];
useInfinitePublicDocumentsByServiceSlugSitemapQueryQuery.getRootKey = () => ['PublicDocumentsByServiceSlugSitemapQuery.infinite'] as const;
usePublicDocumentsByServiceSlugSitemapQueryQuery.fetcher = (client: GraphQLClient, variables: PublicDocumentsByServiceSlugSitemapQueryQueryVariables, headers?: RequestInit['headers']) => fetcher<PublicDocumentsByServiceSlugSitemapQueryQuery, PublicDocumentsByServiceSlugSitemapQueryQueryVariables>(client, PublicDocumentsByServiceSlugSitemapQueryDocument, variables, headers);

export const PublicDocumentsDocument = new TypedDocumentString(`
    query PublicDocuments($slug: String!, $count: Int!, $cursor: ID, $orderBy: DocumentOrdering!, $orderMode: OrderingMode!, $logicalFilters: LogicalFilterInput, $searchTerm: String, $serviceInstanceId: ServiceInstanceId!) {
  publicDocuments(
    slug: $slug
    first: $count
    after: $cursor
    orderBy: $orderBy
    orderMode: $orderMode
    logicalFilters: $logicalFilters
    searchTerm: $searchTerm
    serviceInstanceId: $serviceInstanceId
  ) {
    totalCount
    edges {
      node {
        ...PublicDocumentListItem
      }
    }
  }
}
    fragment PublicDocumentListItem on Document {
  __typename
  id
  name
  short_description
  slug
  children_documents {
    id
    image_type
  }
  use_cases {
    id
    name
    color
  }
  uploader {
    first_name
    last_name
    picture
  }
  status
  type
  ... on Integration {
    integration_type
  }
  ... on Connector {
    product_version
    verified
    manager_supported
  }
  ... on CustomView {
    entity_types
  }
}`);

export const usePublicDocumentsQuery = <
      TData = PublicDocumentsQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: PublicDocumentsQueryVariables,
      options?: Omit<UseQueryOptions<PublicDocumentsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<PublicDocumentsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<PublicDocumentsQuery, TError, TData>(
      {
    queryKey: ['PublicDocuments', variables],
    queryFn: fetcher<PublicDocumentsQuery, PublicDocumentsQueryVariables>(client, PublicDocumentsDocument, variables, headers),
    ...options
  }
    )};

usePublicDocumentsQuery.getKey = (variables: PublicDocumentsQueryVariables) => ['PublicDocuments', variables];
usePublicDocumentsQuery.getRootKey = () => ['PublicDocuments'] as const;
export const useInfinitePublicDocumentsQuery = <
      TData = InfiniteData<PublicDocumentsQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: PublicDocumentsQueryVariables,
      options: Omit<UseInfiniteQueryOptions<PublicDocumentsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<PublicDocumentsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<PublicDocumentsQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['PublicDocuments.infinite', variables],
      queryFn: (metaData) => fetcher<PublicDocumentsQuery, PublicDocumentsQueryVariables>(client, PublicDocumentsDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfinitePublicDocumentsQuery.getKey = (variables: PublicDocumentsQueryVariables) => ['PublicDocuments.infinite', variables];
useInfinitePublicDocumentsQuery.getRootKey = () => ['PublicDocuments.infinite'] as const;
usePublicDocumentsQuery.fetcher = (client: GraphQLClient, variables: PublicDocumentsQueryVariables, headers?: RequestInit['headers']) => fetcher<PublicDocumentsQuery, PublicDocumentsQueryVariables>(client, PublicDocumentsDocument, variables, headers);

export const PublicDocumentBySlugDocument = new TypedDocumentString(`
    query PublicDocumentBySlug($serviceInstanceId: ServiceInstanceId!, $slug: String!) {
  publicDocumentBySlug(serviceInstanceId: $serviceInstanceId, slug: $slug) {
    ...PublicDocumentByServiceSlugItem
  }
}
    fragment PublicDocumentByServiceSlugItem on Document {
  __typename
  id
  name
  description
  short_description
  meta_description
  created_at
  updated_at
  slug
  download_number
  share_number
  children_documents {
    id
    image_type
    source_type
  }
  use_cases {
    id
    name
    color
  }
  uploader {
    id
    first_name
    last_name
    picture
  }
  status
  type
  uploader_organization {
    id
    personal_space
    name
  }
  ... on Integration {
    integration_type
    datasheet_url
    blogpost_url
    demo_url
    solution_categories {
      id
      name
    }
    license_type
  }
  ... on CustomDashboard {
    product_version
  }
  ... on CsvFeed {
    feed_url
  }
  ... on TaxiiFeed {
    feed_url
  }
  ... on RssFeed {
    feed_url
  }
  ... on Stream {
    feed_url
  }
  ... on ThirdPartyIntegration {
    product_version
    vendor_url
    github_url
  }
  ... on Connector {
    product_version
    container_image
    verified
    source_code
    subscription_link
    manager_supported
    playbook_supported
    minimum_deployable_version
    contact
  }
  ... on OpenAEVScenario {
    product_version
  }
  ... on CustomView {
    product_version
    entity_types
  }
}`);

export const usePublicDocumentBySlugQuery = <
      TData = PublicDocumentBySlugQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: PublicDocumentBySlugQueryVariables,
      options?: Omit<UseQueryOptions<PublicDocumentBySlugQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<PublicDocumentBySlugQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<PublicDocumentBySlugQuery, TError, TData>(
      {
    queryKey: ['PublicDocumentBySlug', variables],
    queryFn: fetcher<PublicDocumentBySlugQuery, PublicDocumentBySlugQueryVariables>(client, PublicDocumentBySlugDocument, variables, headers),
    ...options
  }
    )};

usePublicDocumentBySlugQuery.getKey = (variables: PublicDocumentBySlugQueryVariables) => ['PublicDocumentBySlug', variables];
usePublicDocumentBySlugQuery.getRootKey = () => ['PublicDocumentBySlug'] as const;
export const useInfinitePublicDocumentBySlugQuery = <
      TData = InfiniteData<PublicDocumentBySlugQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: PublicDocumentBySlugQueryVariables,
      options: Omit<UseInfiniteQueryOptions<PublicDocumentBySlugQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<PublicDocumentBySlugQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<PublicDocumentBySlugQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['PublicDocumentBySlug.infinite', variables],
      queryFn: (metaData) => fetcher<PublicDocumentBySlugQuery, PublicDocumentBySlugQueryVariables>(client, PublicDocumentBySlugDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfinitePublicDocumentBySlugQuery.getKey = (variables: PublicDocumentBySlugQueryVariables) => ['PublicDocumentBySlug.infinite', variables];
useInfinitePublicDocumentBySlugQuery.getRootKey = () => ['PublicDocumentBySlug.infinite'] as const;
usePublicDocumentBySlugQuery.fetcher = (client: GraphQLClient, variables: PublicDocumentBySlugQueryVariables, headers?: RequestInit['headers']) => fetcher<PublicDocumentBySlugQuery, PublicDocumentBySlugQueryVariables>(client, PublicDocumentBySlugDocument, variables, headers);

export const FeatureVoteDocument = new TypedDocumentString(`
    mutation FeatureVote($feature_id: VotableFeatureId!) {
  voteForFeature(feature_id: $feature_id) {
    id
    has_my_vote
  }
}
    `);

export const useFeatureVoteMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<FeatureVoteMutation, TError, FeatureVoteMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<FeatureVoteMutation, TError, FeatureVoteMutationVariables, TContext>(
      {
    mutationKey: ['FeatureVote'],
    mutationFn: (variables?: FeatureVoteMutationVariables) => fetcher<FeatureVoteMutation, FeatureVoteMutationVariables>(client, FeatureVoteDocument, variables, headers)(),
    ...options
  }
    )};

useFeatureVoteMutation.getKey = () => ['FeatureVote'];
useFeatureVoteMutation.getRootKey = () => ['FeatureVote'] as const;
useFeatureVoteMutation.fetcher = (client: GraphQLClient, variables: FeatureVoteMutationVariables, headers?: RequestInit['headers']) => fetcher<FeatureVoteMutation, FeatureVoteMutationVariables>(client, FeatureVoteDocument, variables, headers);

export const CurrentVotingRoundDocument = new TypedDocumentString(`
    query CurrentVotingRound($service_instance_id: ServiceInstanceId!) {
  me {
    id
  }
  currentVotingRound(service_instance_id: $service_instance_id) {
    id
    service_instance_id
    name
    description
    features {
      ...VotableFeaturePublic
    }
  }
}
    fragment VotableFeaturePublic on VotableFeature {
  id
  title
  short_description
  description
  product
  use_cases {
    id
    name
    color
  }
  illustration_document_id
  position
  has_my_vote
}`);

export const useCurrentVotingRoundQuery = <
      TData = CurrentVotingRoundQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: CurrentVotingRoundQueryVariables,
      options?: Omit<UseQueryOptions<CurrentVotingRoundQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<CurrentVotingRoundQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<CurrentVotingRoundQuery, TError, TData>(
      {
    queryKey: ['CurrentVotingRound', variables],
    queryFn: fetcher<CurrentVotingRoundQuery, CurrentVotingRoundQueryVariables>(client, CurrentVotingRoundDocument, variables, headers),
    ...options
  }
    )};

useCurrentVotingRoundQuery.getKey = (variables: CurrentVotingRoundQueryVariables) => ['CurrentVotingRound', variables];
useCurrentVotingRoundQuery.getRootKey = () => ['CurrentVotingRound'] as const;
export const useInfiniteCurrentVotingRoundQuery = <
      TData = InfiniteData<CurrentVotingRoundQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: CurrentVotingRoundQueryVariables,
      options: Omit<UseInfiniteQueryOptions<CurrentVotingRoundQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<CurrentVotingRoundQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<CurrentVotingRoundQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['CurrentVotingRound.infinite', variables],
      queryFn: (metaData) => fetcher<CurrentVotingRoundQuery, CurrentVotingRoundQueryVariables>(client, CurrentVotingRoundDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteCurrentVotingRoundQuery.getKey = (variables: CurrentVotingRoundQueryVariables) => ['CurrentVotingRound.infinite', variables];
useInfiniteCurrentVotingRoundQuery.getRootKey = () => ['CurrentVotingRound.infinite'] as const;
useCurrentVotingRoundQuery.fetcher = (client: GraphQLClient, variables: CurrentVotingRoundQueryVariables, headers?: RequestInit['headers']) => fetcher<CurrentVotingRoundQuery, CurrentVotingRoundQueryVariables>(client, CurrentVotingRoundDocument, variables, headers);

export const CurrentVotingRoundCalloutDocument = new TypedDocumentString(`
    query CurrentVotingRoundCallout($service_instance_id: ServiceInstanceId!) {
  currentVotingRound(service_instance_id: $service_instance_id) {
    id
    name
    description
    theme
  }
}
    `);

export const useCurrentVotingRoundCalloutQuery = <
      TData = CurrentVotingRoundCalloutQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: CurrentVotingRoundCalloutQueryVariables,
      options?: Omit<UseQueryOptions<CurrentVotingRoundCalloutQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<CurrentVotingRoundCalloutQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<CurrentVotingRoundCalloutQuery, TError, TData>(
      {
    queryKey: ['CurrentVotingRoundCallout', variables],
    queryFn: fetcher<CurrentVotingRoundCalloutQuery, CurrentVotingRoundCalloutQueryVariables>(client, CurrentVotingRoundCalloutDocument, variables, headers),
    ...options
  }
    )};

useCurrentVotingRoundCalloutQuery.getKey = (variables: CurrentVotingRoundCalloutQueryVariables) => ['CurrentVotingRoundCallout', variables];
useCurrentVotingRoundCalloutQuery.getRootKey = () => ['CurrentVotingRoundCallout'] as const;
export const useInfiniteCurrentVotingRoundCalloutQuery = <
      TData = InfiniteData<CurrentVotingRoundCalloutQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: CurrentVotingRoundCalloutQueryVariables,
      options: Omit<UseInfiniteQueryOptions<CurrentVotingRoundCalloutQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<CurrentVotingRoundCalloutQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<CurrentVotingRoundCalloutQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['CurrentVotingRoundCallout.infinite', variables],
      queryFn: (metaData) => fetcher<CurrentVotingRoundCalloutQuery, CurrentVotingRoundCalloutQueryVariables>(client, CurrentVotingRoundCalloutDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteCurrentVotingRoundCalloutQuery.getKey = (variables: CurrentVotingRoundCalloutQueryVariables) => ['CurrentVotingRoundCallout.infinite', variables];
useInfiniteCurrentVotingRoundCalloutQuery.getRootKey = () => ['CurrentVotingRoundCallout.infinite'] as const;
useCurrentVotingRoundCalloutQuery.fetcher = (client: GraphQLClient, variables: CurrentVotingRoundCalloutQueryVariables, headers?: RequestInit['headers']) => fetcher<CurrentVotingRoundCalloutQuery, CurrentVotingRoundCalloutQueryVariables>(client, CurrentVotingRoundCalloutDocument, variables, headers);

export const FrontendErrorLogDocument = new TypedDocumentString(`
    mutation FrontendErrorLog($message: String!, $codeStack: String, $componentStack: String) {
  frontendErrorLog(
    message: $message
    codeStack: $codeStack
    componentStack: $componentStack
  )
}
    `);

export const useFrontendErrorLogMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<FrontendErrorLogMutation, TError, FrontendErrorLogMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<FrontendErrorLogMutation, TError, FrontendErrorLogMutationVariables, TContext>(
      {
    mutationKey: ['FrontendErrorLog'],
    mutationFn: (variables?: FrontendErrorLogMutationVariables) => fetcher<FrontendErrorLogMutation, FrontendErrorLogMutationVariables>(client, FrontendErrorLogDocument, variables, headers)(),
    ...options
  }
    )};

useFrontendErrorLogMutation.getKey = () => ['FrontendErrorLog'];
useFrontendErrorLogMutation.getRootKey = () => ['FrontendErrorLog'] as const;
useFrontendErrorLogMutation.fetcher = (client: GraphQLClient, variables: FrontendErrorLogMutationVariables, headers?: RequestInit['headers']) => fetcher<FrontendErrorLogMutation, FrontendErrorLogMutationVariables>(client, FrontendErrorLogDocument, variables, headers);

export const IntegrationProductVersionFilterDocument = new TypedDocumentString(`
    query IntegrationProductVersionFilter($product: PlatformIdentifier!, $search: String) {
  registeredProductVersions(product: $product, search: $search) {
    version
  }
}
    `);

export const useIntegrationProductVersionFilterQuery = <
      TData = IntegrationProductVersionFilterQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: IntegrationProductVersionFilterQueryVariables,
      options?: Omit<UseQueryOptions<IntegrationProductVersionFilterQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<IntegrationProductVersionFilterQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<IntegrationProductVersionFilterQuery, TError, TData>(
      {
    queryKey: ['IntegrationProductVersionFilter', variables],
    queryFn: fetcher<IntegrationProductVersionFilterQuery, IntegrationProductVersionFilterQueryVariables>(client, IntegrationProductVersionFilterDocument, variables, headers),
    ...options
  }
    )};

useIntegrationProductVersionFilterQuery.getKey = (variables: IntegrationProductVersionFilterQueryVariables) => ['IntegrationProductVersionFilter', variables];
useIntegrationProductVersionFilterQuery.getRootKey = () => ['IntegrationProductVersionFilter'] as const;
export const useInfiniteIntegrationProductVersionFilterQuery = <
      TData = InfiniteData<IntegrationProductVersionFilterQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: IntegrationProductVersionFilterQueryVariables,
      options: Omit<UseInfiniteQueryOptions<IntegrationProductVersionFilterQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<IntegrationProductVersionFilterQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<IntegrationProductVersionFilterQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['IntegrationProductVersionFilter.infinite', variables],
      queryFn: (metaData) => fetcher<IntegrationProductVersionFilterQuery, IntegrationProductVersionFilterQueryVariables>(client, IntegrationProductVersionFilterDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteIntegrationProductVersionFilterQuery.getKey = (variables: IntegrationProductVersionFilterQueryVariables) => ['IntegrationProductVersionFilter.infinite', variables];
useInfiniteIntegrationProductVersionFilterQuery.getRootKey = () => ['IntegrationProductVersionFilter.infinite'] as const;
useIntegrationProductVersionFilterQuery.fetcher = (client: GraphQLClient, variables: IntegrationProductVersionFilterQueryVariables, headers?: RequestInit['headers']) => fetcher<IntegrationProductVersionFilterQuery, IntegrationProductVersionFilterQueryVariables>(client, IntegrationProductVersionFilterDocument, variables, headers);

export const MeProfileEditDocument = new TypedDocumentString(`
    mutation MeProfileEdit($first_name: String, $last_name: String, $country: String) {
  editMeUser(
    input: { first_name: $first_name, last_name: $last_name, country: $country }
  ) {
    ...CurrentUser
  }
}
    fragment CurrentUser on User {
  id
  email
  first_name
  last_name
  country
  picture
  selected_organization_id
  capabilities {
    name
  }
  organizations {
    id
    name
    personal_space
  }
  selected_org_capabilities
  has_replied_satisfaction
}`);

export const useMeProfileEditMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<MeProfileEditMutation, TError, MeProfileEditMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<MeProfileEditMutation, TError, MeProfileEditMutationVariables, TContext>(
      {
    mutationKey: ['MeProfileEdit'],
    mutationFn: (variables?: MeProfileEditMutationVariables) => fetcher<MeProfileEditMutation, MeProfileEditMutationVariables>(client, MeProfileEditDocument, variables, headers)(),
    ...options
  }
    )};

useMeProfileEditMutation.getKey = () => ['MeProfileEdit'];
useMeProfileEditMutation.getRootKey = () => ['MeProfileEdit'] as const;
useMeProfileEditMutation.fetcher = (client: GraphQLClient, variables?: MeProfileEditMutationVariables, headers?: RequestInit['headers']) => fetcher<MeProfileEditMutation, MeProfileEditMutationVariables>(client, MeProfileEditDocument, variables, headers);

export const MeLanguageEditDocument = new TypedDocumentString(`
    mutation MeLanguageEdit($selected_language: String!) {
  editMeUser(input: { selected_language: $selected_language }) {
    ...CurrentUser
  }
}
    fragment CurrentUser on User {
  id
  email
  first_name
  last_name
  country
  picture
  selected_organization_id
  capabilities {
    name
  }
  organizations {
    id
    name
    personal_space
  }
  selected_org_capabilities
  has_replied_satisfaction
}`);

export const useMeLanguageEditMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<MeLanguageEditMutation, TError, MeLanguageEditMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<MeLanguageEditMutation, TError, MeLanguageEditMutationVariables, TContext>(
      {
    mutationKey: ['MeLanguageEdit'],
    mutationFn: (variables?: MeLanguageEditMutationVariables) => fetcher<MeLanguageEditMutation, MeLanguageEditMutationVariables>(client, MeLanguageEditDocument, variables, headers)(),
    ...options
  }
    )};

useMeLanguageEditMutation.getKey = () => ['MeLanguageEdit'];
useMeLanguageEditMutation.getRootKey = () => ['MeLanguageEdit'] as const;
useMeLanguageEditMutation.fetcher = (client: GraphQLClient, variables: MeLanguageEditMutationVariables, headers?: RequestInit['headers']) => fetcher<MeLanguageEditMutation, MeLanguageEditMutationVariables>(client, MeLanguageEditDocument, variables, headers);

export const MePictureUploadDocument = new TypedDocumentString(`
    mutation MePictureUpload($document: Upload!) {
  uploadUserPicture(document: $document) {
    ...CurrentUser
  }
}
    fragment CurrentUser on User {
  id
  email
  first_name
  last_name
  country
  picture
  selected_organization_id
  capabilities {
    name
  }
  organizations {
    id
    name
    personal_space
  }
  selected_org_capabilities
  has_replied_satisfaction
}`);

export const useMePictureUploadMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<MePictureUploadMutation, TError, MePictureUploadMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<MePictureUploadMutation, TError, MePictureUploadMutationVariables, TContext>(
      {
    mutationKey: ['MePictureUpload'],
    mutationFn: (variables?: MePictureUploadMutationVariables) => fetcher<MePictureUploadMutation, MePictureUploadMutationVariables>(client, MePictureUploadDocument, variables, headers)(),
    ...options
  }
    )};

useMePictureUploadMutation.getKey = () => ['MePictureUpload'];
useMePictureUploadMutation.getRootKey = () => ['MePictureUpload'] as const;
useMePictureUploadMutation.fetcher = (client: GraphQLClient, variables: MePictureUploadMutationVariables, headers?: RequestInit['headers']) => fetcher<MePictureUploadMutation, MePictureUploadMutationVariables>(client, MePictureUploadDocument, variables, headers);

export const MePasswordResetDocument = new TypedDocumentString(`
    mutation MePasswordReset {
  resetPassword {
    success
  }
}
    `);

export const useMePasswordResetMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<MePasswordResetMutation, TError, MePasswordResetMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<MePasswordResetMutation, TError, MePasswordResetMutationVariables, TContext>(
      {
    mutationKey: ['MePasswordReset'],
    mutationFn: (variables?: MePasswordResetMutationVariables) => fetcher<MePasswordResetMutation, MePasswordResetMutationVariables>(client, MePasswordResetDocument, variables, headers)(),
    ...options
  }
    )};

useMePasswordResetMutation.getKey = () => ['MePasswordReset'];
useMePasswordResetMutation.getRootKey = () => ['MePasswordReset'] as const;
useMePasswordResetMutation.fetcher = (client: GraphQLClient, variables?: MePasswordResetMutationVariables, headers?: RequestInit['headers']) => fetcher<MePasswordResetMutation, MePasswordResetMutationVariables>(client, MePasswordResetDocument, variables, headers);

export const MePersonalSpaceTransferRequestDocument = new TypedDocumentString(`
    mutation MePersonalSpaceTransferRequest($new_email: String!) {
  requestTransferPersonalSpace(new_email: $new_email) {
    success
  }
}
    `);

export const useMePersonalSpaceTransferRequestMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<MePersonalSpaceTransferRequestMutation, TError, MePersonalSpaceTransferRequestMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<MePersonalSpaceTransferRequestMutation, TError, MePersonalSpaceTransferRequestMutationVariables, TContext>(
      {
    mutationKey: ['MePersonalSpaceTransferRequest'],
    mutationFn: (variables?: MePersonalSpaceTransferRequestMutationVariables) => fetcher<MePersonalSpaceTransferRequestMutation, MePersonalSpaceTransferRequestMutationVariables>(client, MePersonalSpaceTransferRequestDocument, variables, headers)(),
    ...options
  }
    )};

useMePersonalSpaceTransferRequestMutation.getKey = () => ['MePersonalSpaceTransferRequest'];
useMePersonalSpaceTransferRequestMutation.getRootKey = () => ['MePersonalSpaceTransferRequest'] as const;
useMePersonalSpaceTransferRequestMutation.fetcher = (client: GraphQLClient, variables: MePersonalSpaceTransferRequestMutationVariables, headers?: RequestInit['headers']) => fetcher<MePersonalSpaceTransferRequestMutation, MePersonalSpaceTransferRequestMutationVariables>(client, MePersonalSpaceTransferRequestDocument, variables, headers);

export const MePersonalSpaceTransferDocument = new TypedDocumentString(`
    mutation MePersonalSpaceTransfer($requestId: ID!) {
  transferPersonalSpace(requestId: $requestId) {
    success
  }
}
    `);

export const useMePersonalSpaceTransferMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<MePersonalSpaceTransferMutation, TError, MePersonalSpaceTransferMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<MePersonalSpaceTransferMutation, TError, MePersonalSpaceTransferMutationVariables, TContext>(
      {
    mutationKey: ['MePersonalSpaceTransfer'],
    mutationFn: (variables?: MePersonalSpaceTransferMutationVariables) => fetcher<MePersonalSpaceTransferMutation, MePersonalSpaceTransferMutationVariables>(client, MePersonalSpaceTransferDocument, variables, headers)(),
    ...options
  }
    )};

useMePersonalSpaceTransferMutation.getKey = () => ['MePersonalSpaceTransfer'];
useMePersonalSpaceTransferMutation.getRootKey = () => ['MePersonalSpaceTransfer'] as const;
useMePersonalSpaceTransferMutation.fetcher = (client: GraphQLClient, variables: MePersonalSpaceTransferMutationVariables, headers?: RequestInit['headers']) => fetcher<MePersonalSpaceTransferMutation, MePersonalSpaceTransferMutationVariables>(client, MePersonalSpaceTransferDocument, variables, headers);

export const MeCheckDocument = new TypedDocumentString(`
    query meCheck {
  me {
    id
  }
}
    `);

export const useMeCheckQuery = <
      TData = MeCheckQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables?: MeCheckQueryVariables,
      options?: Omit<UseQueryOptions<MeCheckQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<MeCheckQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<MeCheckQuery, TError, TData>(
      {
    queryKey: variables === undefined ? ['meCheck'] : ['meCheck', variables],
    queryFn: fetcher<MeCheckQuery, MeCheckQueryVariables>(client, MeCheckDocument, variables, headers),
    ...options
  }
    )};

useMeCheckQuery.getKey = (variables?: MeCheckQueryVariables) => variables === undefined ? ['meCheck'] : ['meCheck', variables];
useMeCheckQuery.getRootKey = () => ['meCheck'] as const;
export const useInfiniteMeCheckQuery = <
      TData = InfiniteData<MeCheckQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: MeCheckQueryVariables,
      options: Omit<UseInfiniteQueryOptions<MeCheckQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<MeCheckQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<MeCheckQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? variables === undefined ? ['meCheck.infinite'] : ['meCheck.infinite', variables],
      queryFn: (metaData) => fetcher<MeCheckQuery, MeCheckQueryVariables>(client, MeCheckDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteMeCheckQuery.getKey = (variables?: MeCheckQueryVariables) => variables === undefined ? ['meCheck.infinite'] : ['meCheck.infinite', variables];
useInfiniteMeCheckQuery.getRootKey = () => ['meCheck.infinite'] as const;
useMeCheckQuery.fetcher = (client: GraphQLClient, variables?: MeCheckQueryVariables, headers?: RequestInit['headers']) => fetcher<MeCheckQuery, MeCheckQueryVariables>(client, MeCheckDocument, variables, headers);

export const MeFirstNameDocument = new TypedDocumentString(`
    query MeFirstName {
  me {
    first_name
  }
}
    `);

export const useMeFirstNameQuery = <
      TData = MeFirstNameQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables?: MeFirstNameQueryVariables,
      options?: Omit<UseQueryOptions<MeFirstNameQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<MeFirstNameQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<MeFirstNameQuery, TError, TData>(
      {
    queryKey: variables === undefined ? ['MeFirstName'] : ['MeFirstName', variables],
    queryFn: fetcher<MeFirstNameQuery, MeFirstNameQueryVariables>(client, MeFirstNameDocument, variables, headers),
    ...options
  }
    )};

useMeFirstNameQuery.getKey = (variables?: MeFirstNameQueryVariables) => variables === undefined ? ['MeFirstName'] : ['MeFirstName', variables];
useMeFirstNameQuery.getRootKey = () => ['MeFirstName'] as const;
export const useInfiniteMeFirstNameQuery = <
      TData = InfiniteData<MeFirstNameQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: MeFirstNameQueryVariables,
      options: Omit<UseInfiniteQueryOptions<MeFirstNameQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<MeFirstNameQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<MeFirstNameQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? variables === undefined ? ['MeFirstName.infinite'] : ['MeFirstName.infinite', variables],
      queryFn: (metaData) => fetcher<MeFirstNameQuery, MeFirstNameQueryVariables>(client, MeFirstNameDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteMeFirstNameQuery.getKey = (variables?: MeFirstNameQueryVariables) => variables === undefined ? ['MeFirstName.infinite'] : ['MeFirstName.infinite', variables];
useInfiniteMeFirstNameQuery.getRootKey = () => ['MeFirstName.infinite'] as const;
useMeFirstNameQuery.fetcher = (client: GraphQLClient, variables?: MeFirstNameQueryVariables, headers?: RequestInit['headers']) => fetcher<MeFirstNameQuery, MeFirstNameQueryVariables>(client, MeFirstNameDocument, variables, headers);

export const MeOrganizationDomainsDocument = new TypedDocumentString(`
    query MeOrganizationDomains {
  me {
    organizations {
      id
      domains
    }
  }
}
    `);

export const useMeOrganizationDomainsQuery = <
      TData = MeOrganizationDomainsQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables?: MeOrganizationDomainsQueryVariables,
      options?: Omit<UseQueryOptions<MeOrganizationDomainsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<MeOrganizationDomainsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<MeOrganizationDomainsQuery, TError, TData>(
      {
    queryKey: variables === undefined ? ['MeOrganizationDomains'] : ['MeOrganizationDomains', variables],
    queryFn: fetcher<MeOrganizationDomainsQuery, MeOrganizationDomainsQueryVariables>(client, MeOrganizationDomainsDocument, variables, headers),
    ...options
  }
    )};

useMeOrganizationDomainsQuery.getKey = (variables?: MeOrganizationDomainsQueryVariables) => variables === undefined ? ['MeOrganizationDomains'] : ['MeOrganizationDomains', variables];
useMeOrganizationDomainsQuery.getRootKey = () => ['MeOrganizationDomains'] as const;
export const useInfiniteMeOrganizationDomainsQuery = <
      TData = InfiniteData<MeOrganizationDomainsQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: MeOrganizationDomainsQueryVariables,
      options: Omit<UseInfiniteQueryOptions<MeOrganizationDomainsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<MeOrganizationDomainsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<MeOrganizationDomainsQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? variables === undefined ? ['MeOrganizationDomains.infinite'] : ['MeOrganizationDomains.infinite', variables],
      queryFn: (metaData) => fetcher<MeOrganizationDomainsQuery, MeOrganizationDomainsQueryVariables>(client, MeOrganizationDomainsDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteMeOrganizationDomainsQuery.getKey = (variables?: MeOrganizationDomainsQueryVariables) => variables === undefined ? ['MeOrganizationDomains.infinite'] : ['MeOrganizationDomains.infinite', variables];
useInfiniteMeOrganizationDomainsQuery.getRootKey = () => ['MeOrganizationDomains.infinite'] as const;
useMeOrganizationDomainsQuery.fetcher = (client: GraphQLClient, variables?: MeOrganizationDomainsQueryVariables, headers?: RequestInit['headers']) => fetcher<MeOrganizationDomainsQuery, MeOrganizationDomainsQueryVariables>(client, MeOrganizationDomainsDocument, variables, headers);

export const MeOrganizationsDocument = new TypedDocumentString(`
    query MeOrganizations {
  me {
    id
    selected_organization_id
    organizations {
      id
      name
      personal_space
    }
  }
}
    `);

export const useMeOrganizationsQuery = <
      TData = MeOrganizationsQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables?: MeOrganizationsQueryVariables,
      options?: Omit<UseQueryOptions<MeOrganizationsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<MeOrganizationsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<MeOrganizationsQuery, TError, TData>(
      {
    queryKey: variables === undefined ? ['MeOrganizations'] : ['MeOrganizations', variables],
    queryFn: fetcher<MeOrganizationsQuery, MeOrganizationsQueryVariables>(client, MeOrganizationsDocument, variables, headers),
    ...options
  }
    )};

useMeOrganizationsQuery.getKey = (variables?: MeOrganizationsQueryVariables) => variables === undefined ? ['MeOrganizations'] : ['MeOrganizations', variables];
useMeOrganizationsQuery.getRootKey = () => ['MeOrganizations'] as const;
export const useInfiniteMeOrganizationsQuery = <
      TData = InfiniteData<MeOrganizationsQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: MeOrganizationsQueryVariables,
      options: Omit<UseInfiniteQueryOptions<MeOrganizationsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<MeOrganizationsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<MeOrganizationsQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? variables === undefined ? ['MeOrganizations.infinite'] : ['MeOrganizations.infinite', variables],
      queryFn: (metaData) => fetcher<MeOrganizationsQuery, MeOrganizationsQueryVariables>(client, MeOrganizationsDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteMeOrganizationsQuery.getKey = (variables?: MeOrganizationsQueryVariables) => variables === undefined ? ['MeOrganizations.infinite'] : ['MeOrganizations.infinite', variables];
useInfiniteMeOrganizationsQuery.getRootKey = () => ['MeOrganizations.infinite'] as const;
useMeOrganizationsQuery.fetcher = (client: GraphQLClient, variables?: MeOrganizationsQueryVariables, headers?: RequestInit['headers']) => fetcher<MeOrganizationsQuery, MeOrganizationsQueryVariables>(client, MeOrganizationsDocument, variables, headers);

export const MeAnalyticsDocument = new TypedDocumentString(`
    query MeAnalytics {
  me {
    email
    selected_organization_id
    organizations {
      id
      personal_space
    }
    capabilities {
      name
    }
    selected_org_capabilities
  }
}
    `);

export const useMeAnalyticsQuery = <
      TData = MeAnalyticsQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables?: MeAnalyticsQueryVariables,
      options?: Omit<UseQueryOptions<MeAnalyticsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<MeAnalyticsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<MeAnalyticsQuery, TError, TData>(
      {
    queryKey: variables === undefined ? ['MeAnalytics'] : ['MeAnalytics', variables],
    queryFn: fetcher<MeAnalyticsQuery, MeAnalyticsQueryVariables>(client, MeAnalyticsDocument, variables, headers),
    ...options
  }
    )};

useMeAnalyticsQuery.getKey = (variables?: MeAnalyticsQueryVariables) => variables === undefined ? ['MeAnalytics'] : ['MeAnalytics', variables];
useMeAnalyticsQuery.getRootKey = () => ['MeAnalytics'] as const;
export const useInfiniteMeAnalyticsQuery = <
      TData = InfiniteData<MeAnalyticsQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: MeAnalyticsQueryVariables,
      options: Omit<UseInfiniteQueryOptions<MeAnalyticsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<MeAnalyticsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<MeAnalyticsQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? variables === undefined ? ['MeAnalytics.infinite'] : ['MeAnalytics.infinite', variables],
      queryFn: (metaData) => fetcher<MeAnalyticsQuery, MeAnalyticsQueryVariables>(client, MeAnalyticsDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteMeAnalyticsQuery.getKey = (variables?: MeAnalyticsQueryVariables) => variables === undefined ? ['MeAnalytics.infinite'] : ['MeAnalytics.infinite', variables];
useInfiniteMeAnalyticsQuery.getRootKey = () => ['MeAnalytics.infinite'] as const;
useMeAnalyticsQuery.fetcher = (client: GraphQLClient, variables?: MeAnalyticsQueryVariables, headers?: RequestInit['headers']) => fetcher<MeAnalyticsQuery, MeAnalyticsQueryVariables>(client, MeAnalyticsDocument, variables, headers);

export const MeDocument = new TypedDocumentString(`
    query Me {
  me {
    ...CurrentUser
  }
}
    fragment CurrentUser on User {
  id
  email
  first_name
  last_name
  country
  picture
  selected_organization_id
  capabilities {
    name
  }
  organizations {
    id
    name
    personal_space
  }
  selected_org_capabilities
  has_replied_satisfaction
}`);

export const useMeQuery = <
      TData = MeQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables?: MeQueryVariables,
      options?: Omit<UseQueryOptions<MeQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<MeQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<MeQuery, TError, TData>(
      {
    queryKey: variables === undefined ? ['Me'] : ['Me', variables],
    queryFn: fetcher<MeQuery, MeQueryVariables>(client, MeDocument, variables, headers),
    ...options
  }
    )};

useMeQuery.getKey = (variables?: MeQueryVariables) => variables === undefined ? ['Me'] : ['Me', variables];
useMeQuery.getRootKey = () => ['Me'] as const;
export const useInfiniteMeQuery = <
      TData = InfiniteData<MeQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: MeQueryVariables,
      options: Omit<UseInfiniteQueryOptions<MeQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<MeQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<MeQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? variables === undefined ? ['Me.infinite'] : ['Me.infinite', variables],
      queryFn: (metaData) => fetcher<MeQuery, MeQueryVariables>(client, MeDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteMeQuery.getKey = (variables?: MeQueryVariables) => variables === undefined ? ['Me.infinite'] : ['Me.infinite', variables];
useInfiniteMeQuery.getRootKey = () => ['Me.infinite'] as const;
useMeQuery.fetcher = (client: GraphQLClient, variables?: MeQueryVariables, headers?: RequestInit['headers']) => fetcher<MeQuery, MeQueryVariables>(client, MeDocument, variables, headers);

export const MeUserEventsDocument = new TypedDocumentString(`
    subscription MeUserEvents {
  MeUser {
    delete {
      id
    }
    edit {
      ...CurrentUser
    }
  }
}
    fragment CurrentUser on User {
  id
  email
  first_name
  last_name
  country
  picture
  selected_organization_id
  capabilities {
    name
  }
  organizations {
    id
    name
    personal_space
  }
  selected_org_capabilities
  has_replied_satisfaction
}`);
export const NewsFeedDeleteItemDocument = new TypedDocumentString(`
    mutation NewsFeedDeleteItem($id: NewsFeedItemId!) {
  deleteNewsFeedItem(id: $id)
}
    `);

export const useNewsFeedDeleteItemMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<NewsFeedDeleteItemMutation, TError, NewsFeedDeleteItemMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<NewsFeedDeleteItemMutation, TError, NewsFeedDeleteItemMutationVariables, TContext>(
      {
    mutationKey: ['NewsFeedDeleteItem'],
    mutationFn: (variables?: NewsFeedDeleteItemMutationVariables) => fetcher<NewsFeedDeleteItemMutation, NewsFeedDeleteItemMutationVariables>(client, NewsFeedDeleteItemDocument, variables, headers)(),
    ...options
  }
    )};

useNewsFeedDeleteItemMutation.getKey = () => ['NewsFeedDeleteItem'];
useNewsFeedDeleteItemMutation.getRootKey = () => ['NewsFeedDeleteItem'] as const;
useNewsFeedDeleteItemMutation.fetcher = (client: GraphQLClient, variables: NewsFeedDeleteItemMutationVariables, headers?: RequestInit['headers']) => fetcher<NewsFeedDeleteItemMutation, NewsFeedDeleteItemMutationVariables>(client, NewsFeedDeleteItemDocument, variables, headers);

export const SendNewsFeedRedirectTelemetryDocument = new TypedDocumentString(`
    mutation SendNewsFeedRedirectTelemetry($input: NewsFeedRedirectInput!) {
  sendTelemetryEvent {
    newsFeedRedirect(input: $input) {
      result
      message
    }
  }
}
    `);

export const useSendNewsFeedRedirectTelemetryMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<SendNewsFeedRedirectTelemetryMutation, TError, SendNewsFeedRedirectTelemetryMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<SendNewsFeedRedirectTelemetryMutation, TError, SendNewsFeedRedirectTelemetryMutationVariables, TContext>(
      {
    mutationKey: ['SendNewsFeedRedirectTelemetry'],
    mutationFn: (variables?: SendNewsFeedRedirectTelemetryMutationVariables) => fetcher<SendNewsFeedRedirectTelemetryMutation, SendNewsFeedRedirectTelemetryMutationVariables>(client, SendNewsFeedRedirectTelemetryDocument, variables, headers)(),
    ...options
  }
    )};

useSendNewsFeedRedirectTelemetryMutation.getKey = () => ['SendNewsFeedRedirectTelemetry'];
useSendNewsFeedRedirectTelemetryMutation.getRootKey = () => ['SendNewsFeedRedirectTelemetry'] as const;
useSendNewsFeedRedirectTelemetryMutation.fetcher = (client: GraphQLClient, variables: SendNewsFeedRedirectTelemetryMutationVariables, headers?: RequestInit['headers']) => fetcher<SendNewsFeedRedirectTelemetryMutation, SendNewsFeedRedirectTelemetryMutationVariables>(client, SendNewsFeedRedirectTelemetryDocument, variables, headers);

export const NewsFeedListDocument = new TypedDocumentString(`
    query NewsFeedList($count: Int!, $cursor: ID) {
  newsFeedItems(first: $count, after: $cursor) {
    totalCount
    edges {
      node {
        ...NewsFeedItemRow
      }
    }
  }
}
    fragment NewsFeedItemRow on NewsFeedItem {
  id
  title
  type
  creation_date
  tags
  is_deleted
  metadata {
    key
    value
  }
}`);

export const useNewsFeedListQuery = <
      TData = NewsFeedListQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: NewsFeedListQueryVariables,
      options?: Omit<UseQueryOptions<NewsFeedListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<NewsFeedListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<NewsFeedListQuery, TError, TData>(
      {
    queryKey: ['NewsFeedList', variables],
    queryFn: fetcher<NewsFeedListQuery, NewsFeedListQueryVariables>(client, NewsFeedListDocument, variables, headers),
    ...options
  }
    )};

useNewsFeedListQuery.getKey = (variables: NewsFeedListQueryVariables) => ['NewsFeedList', variables];
useNewsFeedListQuery.getRootKey = () => ['NewsFeedList'] as const;
export const useInfiniteNewsFeedListQuery = <
      TData = InfiniteData<NewsFeedListQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: NewsFeedListQueryVariables,
      options: Omit<UseInfiniteQueryOptions<NewsFeedListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<NewsFeedListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<NewsFeedListQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['NewsFeedList.infinite', variables],
      queryFn: (metaData) => fetcher<NewsFeedListQuery, NewsFeedListQueryVariables>(client, NewsFeedListDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteNewsFeedListQuery.getKey = (variables: NewsFeedListQueryVariables) => ['NewsFeedList.infinite', variables];
useInfiniteNewsFeedListQuery.getRootKey = () => ['NewsFeedList.infinite'] as const;
useNewsFeedListQuery.fetcher = (client: GraphQLClient, variables: NewsFeedListQueryVariables, headers?: RequestInit['headers']) => fetcher<NewsFeedListQuery, NewsFeedListQueryVariables>(client, NewsFeedListDocument, variables, headers);

export const OrganizationSubscribedServicesBreadcrumbDocument = new TypedDocumentString(`
    query OrganizationSubscribedServicesBreadcrumb($id: ID!) {
  organization(id: $id) {
    id
    name
  }
}
    `);

export const useOrganizationSubscribedServicesBreadcrumbQuery = <
      TData = OrganizationSubscribedServicesBreadcrumbQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: OrganizationSubscribedServicesBreadcrumbQueryVariables,
      options?: Omit<UseQueryOptions<OrganizationSubscribedServicesBreadcrumbQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<OrganizationSubscribedServicesBreadcrumbQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<OrganizationSubscribedServicesBreadcrumbQuery, TError, TData>(
      {
    queryKey: ['OrganizationSubscribedServicesBreadcrumb', variables],
    queryFn: fetcher<OrganizationSubscribedServicesBreadcrumbQuery, OrganizationSubscribedServicesBreadcrumbQueryVariables>(client, OrganizationSubscribedServicesBreadcrumbDocument, variables, headers),
    ...options
  }
    )};

useOrganizationSubscribedServicesBreadcrumbQuery.getKey = (variables: OrganizationSubscribedServicesBreadcrumbQueryVariables) => ['OrganizationSubscribedServicesBreadcrumb', variables];
useOrganizationSubscribedServicesBreadcrumbQuery.getRootKey = () => ['OrganizationSubscribedServicesBreadcrumb'] as const;
export const useInfiniteOrganizationSubscribedServicesBreadcrumbQuery = <
      TData = InfiniteData<OrganizationSubscribedServicesBreadcrumbQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: OrganizationSubscribedServicesBreadcrumbQueryVariables,
      options: Omit<UseInfiniteQueryOptions<OrganizationSubscribedServicesBreadcrumbQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<OrganizationSubscribedServicesBreadcrumbQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<OrganizationSubscribedServicesBreadcrumbQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['OrganizationSubscribedServicesBreadcrumb.infinite', variables],
      queryFn: (metaData) => fetcher<OrganizationSubscribedServicesBreadcrumbQuery, OrganizationSubscribedServicesBreadcrumbQueryVariables>(client, OrganizationSubscribedServicesBreadcrumbDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteOrganizationSubscribedServicesBreadcrumbQuery.getKey = (variables: OrganizationSubscribedServicesBreadcrumbQueryVariables) => ['OrganizationSubscribedServicesBreadcrumb.infinite', variables];
useInfiniteOrganizationSubscribedServicesBreadcrumbQuery.getRootKey = () => ['OrganizationSubscribedServicesBreadcrumb.infinite'] as const;
useOrganizationSubscribedServicesBreadcrumbQuery.fetcher = (client: GraphQLClient, variables: OrganizationSubscribedServicesBreadcrumbQueryVariables, headers?: RequestInit['headers']) => fetcher<OrganizationSubscribedServicesBreadcrumbQuery, OrganizationSubscribedServicesBreadcrumbQueryVariables>(client, OrganizationSubscribedServicesBreadcrumbDocument, variables, headers);

export const OrganizationSubscribedServicesListDocument = new TypedDocumentString(`
    query OrganizationSubscribedServicesList($count: Int!, $after: ID, $orderBy: SubscriptionOrdering!, $orderMode: OrderingMode!, $searchTerm: String, $filters: [SubscriptionFilter!]) {
  subscriptions(
    first: $count
    after: $after
    orderBy: $orderBy
    orderMode: $orderMode
    searchTerm: $searchTerm
    filters: $filters
  ) {
    totalCount
    edges {
      node {
        ...OrganizationSubscribedServiceRow
      }
    }
    pageInfo {
      hasNextPage
      hasPreviousPage
      startCursor
      endCursor
    }
  }
}
    fragment OrganizationSubscribedServiceRow on SubscriptionModel {
  id
  start_date
  service_instance {
    id
    name
    creation_status
    tags
    service_definition {
      id
      name
      identifier
    }
  }
}`);

export const useOrganizationSubscribedServicesListQuery = <
      TData = OrganizationSubscribedServicesListQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: OrganizationSubscribedServicesListQueryVariables,
      options?: Omit<UseQueryOptions<OrganizationSubscribedServicesListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<OrganizationSubscribedServicesListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<OrganizationSubscribedServicesListQuery, TError, TData>(
      {
    queryKey: ['OrganizationSubscribedServicesList', variables],
    queryFn: fetcher<OrganizationSubscribedServicesListQuery, OrganizationSubscribedServicesListQueryVariables>(client, OrganizationSubscribedServicesListDocument, variables, headers),
    ...options
  }
    )};

useOrganizationSubscribedServicesListQuery.getKey = (variables: OrganizationSubscribedServicesListQueryVariables) => ['OrganizationSubscribedServicesList', variables];
useOrganizationSubscribedServicesListQuery.getRootKey = () => ['OrganizationSubscribedServicesList'] as const;
export const useInfiniteOrganizationSubscribedServicesListQuery = <
      TData = InfiniteData<OrganizationSubscribedServicesListQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: OrganizationSubscribedServicesListQueryVariables,
      options: Omit<UseInfiniteQueryOptions<OrganizationSubscribedServicesListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<OrganizationSubscribedServicesListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<OrganizationSubscribedServicesListQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['OrganizationSubscribedServicesList.infinite', variables],
      queryFn: (metaData) => fetcher<OrganizationSubscribedServicesListQuery, OrganizationSubscribedServicesListQueryVariables>(client, OrganizationSubscribedServicesListDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteOrganizationSubscribedServicesListQuery.getKey = (variables: OrganizationSubscribedServicesListQueryVariables) => ['OrganizationSubscribedServicesList.infinite', variables];
useInfiniteOrganizationSubscribedServicesListQuery.getRootKey = () => ['OrganizationSubscribedServicesList.infinite'] as const;
useOrganizationSubscribedServicesListQuery.fetcher = (client: GraphQLClient, variables: OrganizationSubscribedServicesListQueryVariables, headers?: RequestInit['headers']) => fetcher<OrganizationSubscribedServicesListQuery, OrganizationSubscribedServicesListQueryVariables>(client, OrganizationSubscribedServicesListDocument, variables, headers);

export const OrganizationCreateDocument = new TypedDocumentString(`
    mutation OrganizationCreate($input: OrganizationInput!) {
  addOrganization(input: $input) {
    ...OrganizationItem
  }
}
    fragment OrganizationItem on Organization {
  id
  name
  domains
  personal_space
}`);

export const useOrganizationCreateMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<OrganizationCreateMutation, TError, OrganizationCreateMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<OrganizationCreateMutation, TError, OrganizationCreateMutationVariables, TContext>(
      {
    mutationKey: ['OrganizationCreate'],
    mutationFn: (variables?: OrganizationCreateMutationVariables) => fetcher<OrganizationCreateMutation, OrganizationCreateMutationVariables>(client, OrganizationCreateDocument, variables, headers)(),
    ...options
  }
    )};

useOrganizationCreateMutation.getKey = () => ['OrganizationCreate'];
useOrganizationCreateMutation.getRootKey = () => ['OrganizationCreate'] as const;
useOrganizationCreateMutation.fetcher = (client: GraphQLClient, variables: OrganizationCreateMutationVariables, headers?: RequestInit['headers']) => fetcher<OrganizationCreateMutation, OrganizationCreateMutationVariables>(client, OrganizationCreateDocument, variables, headers);

export const OrganizationEditDocument = new TypedDocumentString(`
    mutation OrganizationEdit($id: ID!, $input: OrganizationInput!) {
  editOrganization(id: $id, input: $input) {
    ...OrganizationItem
  }
}
    fragment OrganizationItem on Organization {
  id
  name
  domains
  personal_space
}`);

export const useOrganizationEditMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<OrganizationEditMutation, TError, OrganizationEditMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<OrganizationEditMutation, TError, OrganizationEditMutationVariables, TContext>(
      {
    mutationKey: ['OrganizationEdit'],
    mutationFn: (variables?: OrganizationEditMutationVariables) => fetcher<OrganizationEditMutation, OrganizationEditMutationVariables>(client, OrganizationEditDocument, variables, headers)(),
    ...options
  }
    )};

useOrganizationEditMutation.getKey = () => ['OrganizationEdit'];
useOrganizationEditMutation.getRootKey = () => ['OrganizationEdit'] as const;
useOrganizationEditMutation.fetcher = (client: GraphQLClient, variables: OrganizationEditMutationVariables, headers?: RequestInit['headers']) => fetcher<OrganizationEditMutation, OrganizationEditMutationVariables>(client, OrganizationEditDocument, variables, headers);

export const OrganizationDeleteDocument = new TypedDocumentString(`
    mutation OrganizationDelete($id: ID!) {
  deleteOrganization(id: $id) {
    id
  }
}
    `);

export const useOrganizationDeleteMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<OrganizationDeleteMutation, TError, OrganizationDeleteMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<OrganizationDeleteMutation, TError, OrganizationDeleteMutationVariables, TContext>(
      {
    mutationKey: ['OrganizationDelete'],
    mutationFn: (variables?: OrganizationDeleteMutationVariables) => fetcher<OrganizationDeleteMutation, OrganizationDeleteMutationVariables>(client, OrganizationDeleteDocument, variables, headers)(),
    ...options
  }
    )};

useOrganizationDeleteMutation.getKey = () => ['OrganizationDelete'];
useOrganizationDeleteMutation.getRootKey = () => ['OrganizationDelete'] as const;
useOrganizationDeleteMutation.fetcher = (client: GraphQLClient, variables: OrganizationDeleteMutationVariables, headers?: RequestInit['headers']) => fetcher<OrganizationDeleteMutation, OrganizationDeleteMutationVariables>(client, OrganizationDeleteDocument, variables, headers);

export const OrganizationsListDocument = new TypedDocumentString(`
    query OrganizationsList($count: Int, $cursor: ID, $orderBy: OrganizationOrdering!, $orderMode: OrderingMode!, $searchTerm: String) {
  organizations(
    first: $count
    after: $cursor
    orderBy: $orderBy
    orderMode: $orderMode
    searchTerm: $searchTerm
  ) {
    totalCount
    edges {
      node {
        ...OrganizationItem
      }
    }
  }
}
    fragment OrganizationItem on Organization {
  id
  name
  domains
  personal_space
}`);

export const useOrganizationsListQuery = <
      TData = OrganizationsListQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: OrganizationsListQueryVariables,
      options?: Omit<UseQueryOptions<OrganizationsListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<OrganizationsListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<OrganizationsListQuery, TError, TData>(
      {
    queryKey: ['OrganizationsList', variables],
    queryFn: fetcher<OrganizationsListQuery, OrganizationsListQueryVariables>(client, OrganizationsListDocument, variables, headers),
    ...options
  }
    )};

useOrganizationsListQuery.getKey = (variables: OrganizationsListQueryVariables) => ['OrganizationsList', variables];
useOrganizationsListQuery.getRootKey = () => ['OrganizationsList'] as const;
export const useInfiniteOrganizationsListQuery = <
      TData = InfiniteData<OrganizationsListQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: OrganizationsListQueryVariables,
      options: Omit<UseInfiniteQueryOptions<OrganizationsListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<OrganizationsListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<OrganizationsListQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['OrganizationsList.infinite', variables],
      queryFn: (metaData) => fetcher<OrganizationsListQuery, OrganizationsListQueryVariables>(client, OrganizationsListDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteOrganizationsListQuery.getKey = (variables: OrganizationsListQueryVariables) => ['OrganizationsList.infinite', variables];
useInfiniteOrganizationsListQuery.getRootKey = () => ['OrganizationsList.infinite'] as const;
useOrganizationsListQuery.fetcher = (client: GraphQLClient, variables: OrganizationsListQueryVariables, headers?: RequestInit['headers']) => fetcher<OrganizationsListQuery, OrganizationsListQueryVariables>(client, OrganizationsListDocument, variables, headers);

export const OrganizationsAdminListDocument = new TypedDocumentString(`
    query OrganizationsAdminList($count: Int, $cursor: ID, $orderBy: OrganizationOrdering!, $orderMode: OrderingMode!, $searchTerm: String) {
  organizations(
    first: $count
    after: $cursor
    orderBy: $orderBy
    orderMode: $orderMode
    searchTerm: $searchTerm
  ) {
    totalCount
    edges {
      node {
        ...OrganizationItem
        administrator_emails
        members_count
      }
    }
  }
}
    fragment OrganizationItem on Organization {
  id
  name
  domains
  personal_space
}`);

export const useOrganizationsAdminListQuery = <
      TData = OrganizationsAdminListQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: OrganizationsAdminListQueryVariables,
      options?: Omit<UseQueryOptions<OrganizationsAdminListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<OrganizationsAdminListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<OrganizationsAdminListQuery, TError, TData>(
      {
    queryKey: ['OrganizationsAdminList', variables],
    queryFn: fetcher<OrganizationsAdminListQuery, OrganizationsAdminListQueryVariables>(client, OrganizationsAdminListDocument, variables, headers),
    ...options
  }
    )};

useOrganizationsAdminListQuery.getKey = (variables: OrganizationsAdminListQueryVariables) => ['OrganizationsAdminList', variables];
useOrganizationsAdminListQuery.getRootKey = () => ['OrganizationsAdminList'] as const;
export const useInfiniteOrganizationsAdminListQuery = <
      TData = InfiniteData<OrganizationsAdminListQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: OrganizationsAdminListQueryVariables,
      options: Omit<UseInfiniteQueryOptions<OrganizationsAdminListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<OrganizationsAdminListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<OrganizationsAdminListQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['OrganizationsAdminList.infinite', variables],
      queryFn: (metaData) => fetcher<OrganizationsAdminListQuery, OrganizationsAdminListQueryVariables>(client, OrganizationsAdminListDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteOrganizationsAdminListQuery.getKey = (variables: OrganizationsAdminListQueryVariables) => ['OrganizationsAdminList.infinite', variables];
useInfiniteOrganizationsAdminListQuery.getRootKey = () => ['OrganizationsAdminList.infinite'] as const;
useOrganizationsAdminListQuery.fetcher = (client: GraphQLClient, variables: OrganizationsAdminListQueryVariables, headers?: RequestInit['headers']) => fetcher<OrganizationsAdminListQuery, OrganizationsAdminListQueryVariables>(client, OrganizationsAdminListDocument, variables, headers);

export const UserOrganizationsDocument = new TypedDocumentString(`
    query UserOrganizations {
  userOrganizations {
    id
    name
    personal_space
  }
}
    `);

export const useUserOrganizationsQuery = <
      TData = UserOrganizationsQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables?: UserOrganizationsQueryVariables,
      options?: Omit<UseQueryOptions<UserOrganizationsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<UserOrganizationsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<UserOrganizationsQuery, TError, TData>(
      {
    queryKey: variables === undefined ? ['UserOrganizations'] : ['UserOrganizations', variables],
    queryFn: fetcher<UserOrganizationsQuery, UserOrganizationsQueryVariables>(client, UserOrganizationsDocument, variables, headers),
    ...options
  }
    )};

useUserOrganizationsQuery.getKey = (variables?: UserOrganizationsQueryVariables) => variables === undefined ? ['UserOrganizations'] : ['UserOrganizations', variables];
useUserOrganizationsQuery.getRootKey = () => ['UserOrganizations'] as const;
export const useInfiniteUserOrganizationsQuery = <
      TData = InfiniteData<UserOrganizationsQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: UserOrganizationsQueryVariables,
      options: Omit<UseInfiniteQueryOptions<UserOrganizationsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<UserOrganizationsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<UserOrganizationsQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? variables === undefined ? ['UserOrganizations.infinite'] : ['UserOrganizations.infinite', variables],
      queryFn: (metaData) => fetcher<UserOrganizationsQuery, UserOrganizationsQueryVariables>(client, UserOrganizationsDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteUserOrganizationsQuery.getKey = (variables?: UserOrganizationsQueryVariables) => variables === undefined ? ['UserOrganizations.infinite'] : ['UserOrganizations.infinite', variables];
useInfiniteUserOrganizationsQuery.getRootKey = () => ['UserOrganizations.infinite'] as const;
useUserOrganizationsQuery.fetcher = (client: GraphQLClient, variables?: UserOrganizationsQueryVariables, headers?: RequestInit['headers']) => fetcher<UserOrganizationsQuery, UserOrganizationsQueryVariables>(client, UserOrganizationsDocument, variables, headers);

export const OrganizationMembersDocument = new TypedDocumentString(`
    query OrganizationMembers($organizationId: OrganizationId!, $first: Int!, $after: ID, $searchTerm: String) {
  organizationMembers(
    organizationId: $organizationId
    first: $first
    after: $after
    searchTerm: $searchTerm
  ) {
    totalCount
    edges {
      node {
        id
        email
        first_name
        last_name
        capabilities
      }
    }
  }
}
    `);

export const useOrganizationMembersQuery = <
      TData = OrganizationMembersQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: OrganizationMembersQueryVariables,
      options?: Omit<UseQueryOptions<OrganizationMembersQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<OrganizationMembersQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<OrganizationMembersQuery, TError, TData>(
      {
    queryKey: ['OrganizationMembers', variables],
    queryFn: fetcher<OrganizationMembersQuery, OrganizationMembersQueryVariables>(client, OrganizationMembersDocument, variables, headers),
    ...options
  }
    )};

useOrganizationMembersQuery.getKey = (variables: OrganizationMembersQueryVariables) => ['OrganizationMembers', variables];
useOrganizationMembersQuery.getRootKey = () => ['OrganizationMembers'] as const;
export const useInfiniteOrganizationMembersQuery = <
      TData = InfiniteData<OrganizationMembersQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: OrganizationMembersQueryVariables,
      options: Omit<UseInfiniteQueryOptions<OrganizationMembersQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<OrganizationMembersQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<OrganizationMembersQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['OrganizationMembers.infinite', variables],
      queryFn: (metaData) => fetcher<OrganizationMembersQuery, OrganizationMembersQueryVariables>(client, OrganizationMembersDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteOrganizationMembersQuery.getKey = (variables: OrganizationMembersQueryVariables) => ['OrganizationMembers.infinite', variables];
useInfiniteOrganizationMembersQuery.getRootKey = () => ['OrganizationMembers.infinite'] as const;
useOrganizationMembersQuery.fetcher = (client: GraphQLClient, variables: OrganizationMembersQueryVariables, headers?: RequestInit['headers']) => fetcher<OrganizationMembersQuery, OrganizationMembersQueryVariables>(client, OrganizationMembersDocument, variables, headers);

export const OrganizationMembersForPickerDocument = new TypedDocumentString(`
    query OrganizationMembersForPicker($organizationId: OrganizationId!, $first: Int!, $searchTerm: String) {
  organizationMembers(
    organizationId: $organizationId
    first: $first
    searchTerm: $searchTerm
  ) {
    edges {
      node {
        id
        email
      }
    }
  }
}
    `);

export const useOrganizationMembersForPickerQuery = <
      TData = OrganizationMembersForPickerQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: OrganizationMembersForPickerQueryVariables,
      options?: Omit<UseQueryOptions<OrganizationMembersForPickerQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<OrganizationMembersForPickerQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<OrganizationMembersForPickerQuery, TError, TData>(
      {
    queryKey: ['OrganizationMembersForPicker', variables],
    queryFn: fetcher<OrganizationMembersForPickerQuery, OrganizationMembersForPickerQueryVariables>(client, OrganizationMembersForPickerDocument, variables, headers),
    ...options
  }
    )};

useOrganizationMembersForPickerQuery.getKey = (variables: OrganizationMembersForPickerQueryVariables) => ['OrganizationMembersForPicker', variables];
useOrganizationMembersForPickerQuery.getRootKey = () => ['OrganizationMembersForPicker'] as const;
export const useInfiniteOrganizationMembersForPickerQuery = <
      TData = InfiniteData<OrganizationMembersForPickerQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: OrganizationMembersForPickerQueryVariables,
      options: Omit<UseInfiniteQueryOptions<OrganizationMembersForPickerQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<OrganizationMembersForPickerQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<OrganizationMembersForPickerQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['OrganizationMembersForPicker.infinite', variables],
      queryFn: (metaData) => fetcher<OrganizationMembersForPickerQuery, OrganizationMembersForPickerQueryVariables>(client, OrganizationMembersForPickerDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteOrganizationMembersForPickerQuery.getKey = (variables: OrganizationMembersForPickerQueryVariables) => ['OrganizationMembersForPicker.infinite', variables];
useInfiniteOrganizationMembersForPickerQuery.getRootKey = () => ['OrganizationMembersForPicker.infinite'] as const;
useOrganizationMembersForPickerQuery.fetcher = (client: GraphQLClient, variables: OrganizationMembersForPickerQueryVariables, headers?: RequestInit['headers']) => fetcher<OrganizationMembersForPickerQuery, OrganizationMembersForPickerQueryVariables>(client, OrganizationMembersForPickerDocument, variables, headers);

export const OrganizationMembersForTrialPickerDocument = new TypedDocumentString(`
    query OrganizationMembersForTrialPicker($organizationId: OrganizationId!, $first: Int!, $searchTerm: String, $withStatus: Boolean!) {
  organizationMembers(
    organizationId: $organizationId
    first: $first
    searchTerm: $searchTerm
  ) {
    edges {
      node {
        id
        email
        status @include(if: $withStatus)
      }
    }
  }
}
    `);

export const useOrganizationMembersForTrialPickerQuery = <
      TData = OrganizationMembersForTrialPickerQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: OrganizationMembersForTrialPickerQueryVariables,
      options?: Omit<UseQueryOptions<OrganizationMembersForTrialPickerQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<OrganizationMembersForTrialPickerQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<OrganizationMembersForTrialPickerQuery, TError, TData>(
      {
    queryKey: ['OrganizationMembersForTrialPicker', variables],
    queryFn: fetcher<OrganizationMembersForTrialPickerQuery, OrganizationMembersForTrialPickerQueryVariables>(client, OrganizationMembersForTrialPickerDocument, variables, headers),
    ...options
  }
    )};

useOrganizationMembersForTrialPickerQuery.getKey = (variables: OrganizationMembersForTrialPickerQueryVariables) => ['OrganizationMembersForTrialPicker', variables];
useOrganizationMembersForTrialPickerQuery.getRootKey = () => ['OrganizationMembersForTrialPicker'] as const;
export const useInfiniteOrganizationMembersForTrialPickerQuery = <
      TData = InfiniteData<OrganizationMembersForTrialPickerQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: OrganizationMembersForTrialPickerQueryVariables,
      options: Omit<UseInfiniteQueryOptions<OrganizationMembersForTrialPickerQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<OrganizationMembersForTrialPickerQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<OrganizationMembersForTrialPickerQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['OrganizationMembersForTrialPicker.infinite', variables],
      queryFn: (metaData) => fetcher<OrganizationMembersForTrialPickerQuery, OrganizationMembersForTrialPickerQueryVariables>(client, OrganizationMembersForTrialPickerDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteOrganizationMembersForTrialPickerQuery.getKey = (variables: OrganizationMembersForTrialPickerQueryVariables) => ['OrganizationMembersForTrialPicker.infinite', variables];
useInfiniteOrganizationMembersForTrialPickerQuery.getRootKey = () => ['OrganizationMembersForTrialPicker.infinite'] as const;
useOrganizationMembersForTrialPickerQuery.fetcher = (client: GraphQLClient, variables: OrganizationMembersForTrialPickerQueryVariables, headers?: RequestInit['headers']) => fetcher<OrganizationMembersForTrialPickerQuery, OrganizationMembersForTrialPickerQueryVariables>(client, OrganizationMembersForTrialPickerDocument, variables, headers);

export const RegisteredSaasPlatformDataDocument = new TypedDocumentString(`
    query RegisteredSaasPlatformData($input: RegisteredSaasPlatformDataInput!) {
  registeredSaasPlatformData(input: $input) {
    metadata {
      hostname
      plan
      start_date
      end_date
      region
    }
    metrics {
      start
      end
      resolution
      series {
        metric_type
        points {
          timestamp
          value
        }
      }
    }
    storage {
      es_used_size {
        percent
        used
        limit
      }
      s3_used_size {
        percent
        used
        limit
      }
      postgres_used_size {
        percent
        used
        limit
      }
    }
    sla {
      target
      months {
        month
        availability
        days {
          day
          availability
        }
      }
    }
  }
}
    `);

export const useRegisteredSaasPlatformDataQuery = <
      TData = RegisteredSaasPlatformDataQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: RegisteredSaasPlatformDataQueryVariables,
      options?: Omit<UseQueryOptions<RegisteredSaasPlatformDataQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<RegisteredSaasPlatformDataQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<RegisteredSaasPlatformDataQuery, TError, TData>(
      {
    queryKey: ['RegisteredSaasPlatformData', variables],
    queryFn: fetcher<RegisteredSaasPlatformDataQuery, RegisteredSaasPlatformDataQueryVariables>(client, RegisteredSaasPlatformDataDocument, variables, headers),
    ...options
  }
    )};

useRegisteredSaasPlatformDataQuery.getKey = (variables: RegisteredSaasPlatformDataQueryVariables) => ['RegisteredSaasPlatformData', variables];
useRegisteredSaasPlatformDataQuery.getRootKey = () => ['RegisteredSaasPlatformData'] as const;
export const useInfiniteRegisteredSaasPlatformDataQuery = <
      TData = InfiniteData<RegisteredSaasPlatformDataQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: RegisteredSaasPlatformDataQueryVariables,
      options: Omit<UseInfiniteQueryOptions<RegisteredSaasPlatformDataQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<RegisteredSaasPlatformDataQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<RegisteredSaasPlatformDataQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['RegisteredSaasPlatformData.infinite', variables],
      queryFn: (metaData) => fetcher<RegisteredSaasPlatformDataQuery, RegisteredSaasPlatformDataQueryVariables>(client, RegisteredSaasPlatformDataDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteRegisteredSaasPlatformDataQuery.getKey = (variables: RegisteredSaasPlatformDataQueryVariables) => ['RegisteredSaasPlatformData.infinite', variables];
useInfiniteRegisteredSaasPlatformDataQuery.getRootKey = () => ['RegisteredSaasPlatformData.infinite'] as const;
useRegisteredSaasPlatformDataQuery.fetcher = (client: GraphQLClient, variables: RegisteredSaasPlatformDataQueryVariables, headers?: RequestInit['headers']) => fetcher<RegisteredSaasPlatformDataQuery, RegisteredSaasPlatformDataQueryVariables>(client, RegisteredSaasPlatformDataDocument, variables, headers);

export const CreateProductReleaseDocument = new TypedDocumentString(`
    mutation CreateProductRelease {
  createProductRelease {
    ...ProductReleaseFields
  }
}
    fragment ProductReleaseEpicFields on Epic {
  id
  title
}
fragment ProductReleaseSectionFields on ProductReleaseSection {
  id
  product
  description
  shared_at
  latestVersion
  epics {
    ...ProductReleaseEpicFields
  }
}
fragment ProductReleaseFields on ProductRelease {
  id
  title
  description
  date
  sections {
    ...ProductReleaseSectionFields
  }
}`);

export const useCreateProductReleaseMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<CreateProductReleaseMutation, TError, CreateProductReleaseMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<CreateProductReleaseMutation, TError, CreateProductReleaseMutationVariables, TContext>(
      {
    mutationKey: ['CreateProductRelease'],
    mutationFn: (variables?: CreateProductReleaseMutationVariables) => fetcher<CreateProductReleaseMutation, CreateProductReleaseMutationVariables>(client, CreateProductReleaseDocument, variables, headers)(),
    ...options
  }
    )};

useCreateProductReleaseMutation.getKey = () => ['CreateProductRelease'];
useCreateProductReleaseMutation.getRootKey = () => ['CreateProductRelease'] as const;
useCreateProductReleaseMutation.fetcher = (client: GraphQLClient, variables?: CreateProductReleaseMutationVariables, headers?: RequestInit['headers']) => fetcher<CreateProductReleaseMutation, CreateProductReleaseMutationVariables>(client, CreateProductReleaseDocument, variables, headers);

export const UpdateProductReleaseSectionDocument = new TypedDocumentString(`
    mutation UpdateProductReleaseSection($id: ID!, $description: String!, $epicIds: [ID!]!) {
  updateProductReleaseSection(
    id: $id
    description: $description
    epicIds: $epicIds
  ) {
    ...ProductReleaseSectionFields
  }
}
    fragment ProductReleaseEpicFields on Epic {
  id
  title
}
fragment ProductReleaseSectionFields on ProductReleaseSection {
  id
  product
  description
  shared_at
  latestVersion
  epics {
    ...ProductReleaseEpicFields
  }
}`);

export const useUpdateProductReleaseSectionMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<UpdateProductReleaseSectionMutation, TError, UpdateProductReleaseSectionMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<UpdateProductReleaseSectionMutation, TError, UpdateProductReleaseSectionMutationVariables, TContext>(
      {
    mutationKey: ['UpdateProductReleaseSection'],
    mutationFn: (variables?: UpdateProductReleaseSectionMutationVariables) => fetcher<UpdateProductReleaseSectionMutation, UpdateProductReleaseSectionMutationVariables>(client, UpdateProductReleaseSectionDocument, variables, headers)(),
    ...options
  }
    )};

useUpdateProductReleaseSectionMutation.getKey = () => ['UpdateProductReleaseSection'];
useUpdateProductReleaseSectionMutation.getRootKey = () => ['UpdateProductReleaseSection'] as const;
useUpdateProductReleaseSectionMutation.fetcher = (client: GraphQLClient, variables: UpdateProductReleaseSectionMutationVariables, headers?: RequestInit['headers']) => fetcher<UpdateProductReleaseSectionMutation, UpdateProductReleaseSectionMutationVariables>(client, UpdateProductReleaseSectionDocument, variables, headers);

export const UpdateProductReleaseMarketingDocument = new TypedDocumentString(`
    mutation UpdateProductReleaseMarketing($id: ID!, $title: String!, $description: String!) {
  updateProductReleaseMarketing(id: $id, title: $title, description: $description) {
    id
    title
    description
  }
}
    `);

export const useUpdateProductReleaseMarketingMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<UpdateProductReleaseMarketingMutation, TError, UpdateProductReleaseMarketingMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<UpdateProductReleaseMarketingMutation, TError, UpdateProductReleaseMarketingMutationVariables, TContext>(
      {
    mutationKey: ['UpdateProductReleaseMarketing'],
    mutationFn: (variables?: UpdateProductReleaseMarketingMutationVariables) => fetcher<UpdateProductReleaseMarketingMutation, UpdateProductReleaseMarketingMutationVariables>(client, UpdateProductReleaseMarketingDocument, variables, headers)(),
    ...options
  }
    )};

useUpdateProductReleaseMarketingMutation.getKey = () => ['UpdateProductReleaseMarketing'];
useUpdateProductReleaseMarketingMutation.getRootKey = () => ['UpdateProductReleaseMarketing'] as const;
useUpdateProductReleaseMarketingMutation.fetcher = (client: GraphQLClient, variables: UpdateProductReleaseMarketingMutationVariables, headers?: RequestInit['headers']) => fetcher<UpdateProductReleaseMarketingMutation, UpdateProductReleaseMarketingMutationVariables>(client, UpdateProductReleaseMarketingDocument, variables, headers);

export const PublishProductReleaseDocument = new TypedDocumentString(`
    mutation PublishProductRelease($id: ID!, $title: String!, $description: String!) {
  publishProductRelease(id: $id, title: $title, description: $description) {
    id
    title
    description
  }
}
    `);

export const usePublishProductReleaseMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<PublishProductReleaseMutation, TError, PublishProductReleaseMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<PublishProductReleaseMutation, TError, PublishProductReleaseMutationVariables, TContext>(
      {
    mutationKey: ['PublishProductRelease'],
    mutationFn: (variables?: PublishProductReleaseMutationVariables) => fetcher<PublishProductReleaseMutation, PublishProductReleaseMutationVariables>(client, PublishProductReleaseDocument, variables, headers)(),
    ...options
  }
    )};

usePublishProductReleaseMutation.getKey = () => ['PublishProductRelease'];
usePublishProductReleaseMutation.getRootKey = () => ['PublishProductRelease'] as const;
usePublishProductReleaseMutation.fetcher = (client: GraphQLClient, variables: PublishProductReleaseMutationVariables, headers?: RequestInit['headers']) => fetcher<PublishProductReleaseMutation, PublishProductReleaseMutationVariables>(client, PublishProductReleaseDocument, variables, headers);

export const UploadProductReleaseSectionImageDocument = new TypedDocumentString(`
    mutation UploadProductReleaseSectionImage($id: ID!, $document: Upload!) {
  uploadProductReleaseSectionImage(id: $id, document: $document)
}
    `);

export const useUploadProductReleaseSectionImageMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<UploadProductReleaseSectionImageMutation, TError, UploadProductReleaseSectionImageMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<UploadProductReleaseSectionImageMutation, TError, UploadProductReleaseSectionImageMutationVariables, TContext>(
      {
    mutationKey: ['UploadProductReleaseSectionImage'],
    mutationFn: (variables?: UploadProductReleaseSectionImageMutationVariables) => fetcher<UploadProductReleaseSectionImageMutation, UploadProductReleaseSectionImageMutationVariables>(client, UploadProductReleaseSectionImageDocument, variables, headers)(),
    ...options
  }
    )};

useUploadProductReleaseSectionImageMutation.getKey = () => ['UploadProductReleaseSectionImage'];
useUploadProductReleaseSectionImageMutation.getRootKey = () => ['UploadProductReleaseSectionImage'] as const;
useUploadProductReleaseSectionImageMutation.fetcher = (client: GraphQLClient, variables: UploadProductReleaseSectionImageMutationVariables, headers?: RequestInit['headers']) => fetcher<UploadProductReleaseSectionImageMutation, UploadProductReleaseSectionImageMutationVariables>(client, UploadProductReleaseSectionImageDocument, variables, headers);

export const UploadProductReleaseMarketingImageDocument = new TypedDocumentString(`
    mutation UploadProductReleaseMarketingImage($id: ID!, $document: Upload!) {
  uploadProductReleaseMarketingImage(id: $id, document: $document)
}
    `);

export const useUploadProductReleaseMarketingImageMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<UploadProductReleaseMarketingImageMutation, TError, UploadProductReleaseMarketingImageMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<UploadProductReleaseMarketingImageMutation, TError, UploadProductReleaseMarketingImageMutationVariables, TContext>(
      {
    mutationKey: ['UploadProductReleaseMarketingImage'],
    mutationFn: (variables?: UploadProductReleaseMarketingImageMutationVariables) => fetcher<UploadProductReleaseMarketingImageMutation, UploadProductReleaseMarketingImageMutationVariables>(client, UploadProductReleaseMarketingImageDocument, variables, headers)(),
    ...options
  }
    )};

useUploadProductReleaseMarketingImageMutation.getKey = () => ['UploadProductReleaseMarketingImage'];
useUploadProductReleaseMarketingImageMutation.getRootKey = () => ['UploadProductReleaseMarketingImage'] as const;
useUploadProductReleaseMarketingImageMutation.fetcher = (client: GraphQLClient, variables: UploadProductReleaseMarketingImageMutationVariables, headers?: RequestInit['headers']) => fetcher<UploadProductReleaseMarketingImageMutation, UploadProductReleaseMarketingImageMutationVariables>(client, UploadProductReleaseMarketingImageDocument, variables, headers);

export const ShareProductReleaseSectionDocument = new TypedDocumentString(`
    mutation ShareProductReleaseSection($id: ID!) {
  shareProductReleaseSection(id: $id) {
    ...ProductReleaseSectionFields
  }
}
    fragment ProductReleaseEpicFields on Epic {
  id
  title
}
fragment ProductReleaseSectionFields on ProductReleaseSection {
  id
  product
  description
  shared_at
  latestVersion
  epics {
    ...ProductReleaseEpicFields
  }
}`);

export const useShareProductReleaseSectionMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<ShareProductReleaseSectionMutation, TError, ShareProductReleaseSectionMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<ShareProductReleaseSectionMutation, TError, ShareProductReleaseSectionMutationVariables, TContext>(
      {
    mutationKey: ['ShareProductReleaseSection'],
    mutationFn: (variables?: ShareProductReleaseSectionMutationVariables) => fetcher<ShareProductReleaseSectionMutation, ShareProductReleaseSectionMutationVariables>(client, ShareProductReleaseSectionDocument, variables, headers)(),
    ...options
  }
    )};

useShareProductReleaseSectionMutation.getKey = () => ['ShareProductReleaseSection'];
useShareProductReleaseSectionMutation.getRootKey = () => ['ShareProductReleaseSection'] as const;
useShareProductReleaseSectionMutation.fetcher = (client: GraphQLClient, variables: ShareProductReleaseSectionMutationVariables, headers?: RequestInit['headers']) => fetcher<ShareProductReleaseSectionMutation, ShareProductReleaseSectionMutationVariables>(client, ShareProductReleaseSectionDocument, variables, headers);

export const DraftProductReleaseDocument = new TypedDocumentString(`
    query DraftProductRelease {
  draftProductRelease {
    ...ProductReleaseFields
  }
}
    fragment ProductReleaseEpicFields on Epic {
  id
  title
}
fragment ProductReleaseSectionFields on ProductReleaseSection {
  id
  product
  description
  shared_at
  latestVersion
  epics {
    ...ProductReleaseEpicFields
  }
}
fragment ProductReleaseFields on ProductRelease {
  id
  title
  description
  date
  sections {
    ...ProductReleaseSectionFields
  }
}`);

export const useDraftProductReleaseQuery = <
      TData = DraftProductReleaseQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables?: DraftProductReleaseQueryVariables,
      options?: Omit<UseQueryOptions<DraftProductReleaseQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<DraftProductReleaseQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<DraftProductReleaseQuery, TError, TData>(
      {
    queryKey: variables === undefined ? ['DraftProductRelease'] : ['DraftProductRelease', variables],
    queryFn: fetcher<DraftProductReleaseQuery, DraftProductReleaseQueryVariables>(client, DraftProductReleaseDocument, variables, headers),
    ...options
  }
    )};

useDraftProductReleaseQuery.getKey = (variables?: DraftProductReleaseQueryVariables) => variables === undefined ? ['DraftProductRelease'] : ['DraftProductRelease', variables];
useDraftProductReleaseQuery.getRootKey = () => ['DraftProductRelease'] as const;
export const useInfiniteDraftProductReleaseQuery = <
      TData = InfiniteData<DraftProductReleaseQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: DraftProductReleaseQueryVariables,
      options: Omit<UseInfiniteQueryOptions<DraftProductReleaseQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<DraftProductReleaseQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<DraftProductReleaseQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? variables === undefined ? ['DraftProductRelease.infinite'] : ['DraftProductRelease.infinite', variables],
      queryFn: (metaData) => fetcher<DraftProductReleaseQuery, DraftProductReleaseQueryVariables>(client, DraftProductReleaseDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteDraftProductReleaseQuery.getKey = (variables?: DraftProductReleaseQueryVariables) => variables === undefined ? ['DraftProductRelease.infinite'] : ['DraftProductRelease.infinite', variables];
useInfiniteDraftProductReleaseQuery.getRootKey = () => ['DraftProductRelease.infinite'] as const;
useDraftProductReleaseQuery.fetcher = (client: GraphQLClient, variables?: DraftProductReleaseQueryVariables, headers?: RequestInit['headers']) => fetcher<DraftProductReleaseQuery, DraftProductReleaseQueryVariables>(client, DraftProductReleaseDocument, variables, headers);

export const ProductReleasesDocument = new TypedDocumentString(`
    query ProductReleases($first: Int!, $after: ID, $searchTerm: String) {
  productReleases(first: $first, after: $after, searchTerm: $searchTerm) {
    totalCount
    edges {
      cursor
      node {
        ...ProductReleaseListFields
      }
    }
    pageInfo {
      endCursor
      hasNextPage
    }
  }
}
    fragment ProductReleaseListFields on ProductRelease {
  id
  title
  description
  date
  sections {
    id
    product
    shared_at
    latestVersion
  }
}`);

export const useProductReleasesQuery = <
      TData = ProductReleasesQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: ProductReleasesQueryVariables,
      options?: Omit<UseQueryOptions<ProductReleasesQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<ProductReleasesQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<ProductReleasesQuery, TError, TData>(
      {
    queryKey: ['ProductReleases', variables],
    queryFn: fetcher<ProductReleasesQuery, ProductReleasesQueryVariables>(client, ProductReleasesDocument, variables, headers),
    ...options
  }
    )};

useProductReleasesQuery.getKey = (variables: ProductReleasesQueryVariables) => ['ProductReleases', variables];
useProductReleasesQuery.getRootKey = () => ['ProductReleases'] as const;
export const useInfiniteProductReleasesQuery = <
      TData = InfiniteData<ProductReleasesQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: ProductReleasesQueryVariables,
      options: Omit<UseInfiniteQueryOptions<ProductReleasesQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<ProductReleasesQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<ProductReleasesQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['ProductReleases.infinite', variables],
      queryFn: (metaData) => fetcher<ProductReleasesQuery, ProductReleasesQueryVariables>(client, ProductReleasesDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteProductReleasesQuery.getKey = (variables: ProductReleasesQueryVariables) => ['ProductReleases.infinite', variables];
useInfiniteProductReleasesQuery.getRootKey = () => ['ProductReleases.infinite'] as const;
useProductReleasesQuery.fetcher = (client: GraphQLClient, variables: ProductReleasesQueryVariables, headers?: RequestInit['headers']) => fetcher<ProductReleasesQuery, ProductReleasesQueryVariables>(client, ProductReleasesDocument, variables, headers);

export const ActiveUnfinishedEpicsDocument = new TypedDocumentString(`
    query ActiveUnfinishedEpics($product: FiligranProduct!) {
  activeUnfinishedEpics(product: $product) {
    ...ProductReleaseEpicFields
  }
}
    fragment ProductReleaseEpicFields on Epic {
  id
  title
}`);

export const useActiveUnfinishedEpicsQuery = <
      TData = ActiveUnfinishedEpicsQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: ActiveUnfinishedEpicsQueryVariables,
      options?: Omit<UseQueryOptions<ActiveUnfinishedEpicsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<ActiveUnfinishedEpicsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<ActiveUnfinishedEpicsQuery, TError, TData>(
      {
    queryKey: ['ActiveUnfinishedEpics', variables],
    queryFn: fetcher<ActiveUnfinishedEpicsQuery, ActiveUnfinishedEpicsQueryVariables>(client, ActiveUnfinishedEpicsDocument, variables, headers),
    ...options
  }
    )};

useActiveUnfinishedEpicsQuery.getKey = (variables: ActiveUnfinishedEpicsQueryVariables) => ['ActiveUnfinishedEpics', variables];
useActiveUnfinishedEpicsQuery.getRootKey = () => ['ActiveUnfinishedEpics'] as const;
export const useInfiniteActiveUnfinishedEpicsQuery = <
      TData = InfiniteData<ActiveUnfinishedEpicsQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: ActiveUnfinishedEpicsQueryVariables,
      options: Omit<UseInfiniteQueryOptions<ActiveUnfinishedEpicsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<ActiveUnfinishedEpicsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<ActiveUnfinishedEpicsQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['ActiveUnfinishedEpics.infinite', variables],
      queryFn: (metaData) => fetcher<ActiveUnfinishedEpicsQuery, ActiveUnfinishedEpicsQueryVariables>(client, ActiveUnfinishedEpicsDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteActiveUnfinishedEpicsQuery.getKey = (variables: ActiveUnfinishedEpicsQueryVariables) => ['ActiveUnfinishedEpics.infinite', variables];
useInfiniteActiveUnfinishedEpicsQuery.getRootKey = () => ['ActiveUnfinishedEpics.infinite'] as const;
useActiveUnfinishedEpicsQuery.fetcher = (client: GraphQLClient, variables: ActiveUnfinishedEpicsQueryVariables, headers?: RequestInit['headers']) => fetcher<ActiveUnfinishedEpicsQuery, ActiveUnfinishedEpicsQueryVariables>(client, ActiveUnfinishedEpicsDocument, variables, headers);

export const ProductReleaseTeamsChannelsDocument = new TypedDocumentString(`
    query ProductReleaseTeamsChannels {
  productReleaseTeamsChannels {
    product
    url
  }
}
    `);

export const useProductReleaseTeamsChannelsQuery = <
      TData = ProductReleaseTeamsChannelsQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables?: ProductReleaseTeamsChannelsQueryVariables,
      options?: Omit<UseQueryOptions<ProductReleaseTeamsChannelsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<ProductReleaseTeamsChannelsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<ProductReleaseTeamsChannelsQuery, TError, TData>(
      {
    queryKey: variables === undefined ? ['ProductReleaseTeamsChannels'] : ['ProductReleaseTeamsChannels', variables],
    queryFn: fetcher<ProductReleaseTeamsChannelsQuery, ProductReleaseTeamsChannelsQueryVariables>(client, ProductReleaseTeamsChannelsDocument, variables, headers),
    ...options
  }
    )};

useProductReleaseTeamsChannelsQuery.getKey = (variables?: ProductReleaseTeamsChannelsQueryVariables) => variables === undefined ? ['ProductReleaseTeamsChannels'] : ['ProductReleaseTeamsChannels', variables];
useProductReleaseTeamsChannelsQuery.getRootKey = () => ['ProductReleaseTeamsChannels'] as const;
export const useInfiniteProductReleaseTeamsChannelsQuery = <
      TData = InfiniteData<ProductReleaseTeamsChannelsQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: ProductReleaseTeamsChannelsQueryVariables,
      options: Omit<UseInfiniteQueryOptions<ProductReleaseTeamsChannelsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<ProductReleaseTeamsChannelsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<ProductReleaseTeamsChannelsQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? variables === undefined ? ['ProductReleaseTeamsChannels.infinite'] : ['ProductReleaseTeamsChannels.infinite', variables],
      queryFn: (metaData) => fetcher<ProductReleaseTeamsChannelsQuery, ProductReleaseTeamsChannelsQueryVariables>(client, ProductReleaseTeamsChannelsDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteProductReleaseTeamsChannelsQuery.getKey = (variables?: ProductReleaseTeamsChannelsQueryVariables) => variables === undefined ? ['ProductReleaseTeamsChannels.infinite'] : ['ProductReleaseTeamsChannels.infinite', variables];
useInfiniteProductReleaseTeamsChannelsQuery.getRootKey = () => ['ProductReleaseTeamsChannels.infinite'] as const;
useProductReleaseTeamsChannelsQuery.fetcher = (client: GraphQLClient, variables?: ProductReleaseTeamsChannelsQueryVariables, headers?: RequestInit['headers']) => fetcher<ProductReleaseTeamsChannelsQuery, ProductReleaseTeamsChannelsQueryVariables>(client, ProductReleaseTeamsChannelsDocument, variables, headers);

export const RegisteredPlatformsListDocument = new TypedDocumentString(`
    query RegisteredPlatformsList($input: RegisteredPlatformsInput!) {
  registeredPlatforms(input: $input) {
    id
    platform_id
    title
    url
    contract
    version
    identifier
    deployment_request {
      parent_id
    }
    subscription {
      end_date
      start_date
      service_instance {
        id
        name
      }
    }
  }
}
    `);

export const useRegisteredPlatformsListQuery = <
      TData = RegisteredPlatformsListQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: RegisteredPlatformsListQueryVariables,
      options?: Omit<UseQueryOptions<RegisteredPlatformsListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<RegisteredPlatformsListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<RegisteredPlatformsListQuery, TError, TData>(
      {
    queryKey: ['RegisteredPlatformsList', variables],
    queryFn: fetcher<RegisteredPlatformsListQuery, RegisteredPlatformsListQueryVariables>(client, RegisteredPlatformsListDocument, variables, headers),
    ...options
  }
    )};

useRegisteredPlatformsListQuery.getKey = (variables: RegisteredPlatformsListQueryVariables) => ['RegisteredPlatformsList', variables];
useRegisteredPlatformsListQuery.getRootKey = () => ['RegisteredPlatformsList'] as const;
export const useInfiniteRegisteredPlatformsListQuery = <
      TData = InfiniteData<RegisteredPlatformsListQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: RegisteredPlatformsListQueryVariables,
      options: Omit<UseInfiniteQueryOptions<RegisteredPlatformsListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<RegisteredPlatformsListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<RegisteredPlatformsListQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['RegisteredPlatformsList.infinite', variables],
      queryFn: (metaData) => fetcher<RegisteredPlatformsListQuery, RegisteredPlatformsListQueryVariables>(client, RegisteredPlatformsListDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteRegisteredPlatformsListQuery.getKey = (variables: RegisteredPlatformsListQueryVariables) => ['RegisteredPlatformsList.infinite', variables];
useInfiniteRegisteredPlatformsListQuery.getRootKey = () => ['RegisteredPlatformsList.infinite'] as const;
useRegisteredPlatformsListQuery.fetcher = (client: GraphQLClient, variables: RegisteredPlatformsListQueryVariables, headers?: RequestInit['headers']) => fetcher<RegisteredPlatformsListQuery, RegisteredPlatformsListQueryVariables>(client, RegisteredPlatformsListDocument, variables, headers);

export const RefreshUserPlatformTokenDocument = new TypedDocumentString(`
    mutation RefreshUserPlatformToken {
  refreshUserPlatformToken {
    token
  }
}
    `);

export const useRefreshUserPlatformTokenMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<RefreshUserPlatformTokenMutation, TError, RefreshUserPlatformTokenMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<RefreshUserPlatformTokenMutation, TError, RefreshUserPlatformTokenMutationVariables, TContext>(
      {
    mutationKey: ['RefreshUserPlatformToken'],
    mutationFn: (variables?: RefreshUserPlatformTokenMutationVariables) => fetcher<RefreshUserPlatformTokenMutation, RefreshUserPlatformTokenMutationVariables>(client, RefreshUserPlatformTokenDocument, variables, headers)(),
    ...options
  }
    )};

useRefreshUserPlatformTokenMutation.getKey = () => ['RefreshUserPlatformToken'];
useRefreshUserPlatformTokenMutation.getRootKey = () => ['RefreshUserPlatformToken'] as const;
useRefreshUserPlatformTokenMutation.fetcher = (client: GraphQLClient, variables?: RefreshUserPlatformTokenMutationVariables, headers?: RequestInit['headers']) => fetcher<RefreshUserPlatformTokenMutation, RefreshUserPlatformTokenMutationVariables>(client, RefreshUserPlatformTokenDocument, variables, headers);

export const UnregisterPlatformDocument = new TypedDocumentString(`
    mutation UnregisterPlatform($input: UnregisterPlatformInput!) {
  unregisterPlatform(input: $input) {
    success
  }
}
    `);

export const useUnregisterPlatformMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<UnregisterPlatformMutation, TError, UnregisterPlatformMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<UnregisterPlatformMutation, TError, UnregisterPlatformMutationVariables, TContext>(
      {
    mutationKey: ['UnregisterPlatform'],
    mutationFn: (variables?: UnregisterPlatformMutationVariables) => fetcher<UnregisterPlatformMutation, UnregisterPlatformMutationVariables>(client, UnregisterPlatformDocument, variables, headers)(),
    ...options
  }
    )};

useUnregisterPlatformMutation.getKey = () => ['UnregisterPlatform'];
useUnregisterPlatformMutation.getRootKey = () => ['UnregisterPlatform'] as const;
useUnregisterPlatformMutation.fetcher = (client: GraphQLClient, variables: UnregisterPlatformMutationVariables, headers?: RequestInit['headers']) => fetcher<UnregisterPlatformMutation, UnregisterPlatformMutationVariables>(client, UnregisterPlatformDocument, variables, headers);

export const RegisterPlatformDocument = new TypedDocumentString(`
    mutation RegisterPlatform($input: RegisterPlatformInput!) {
  registerPlatform(input: $input) {
    token
    organizationName
  }
}
    `);

export const useRegisterPlatformMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<RegisterPlatformMutation, TError, RegisterPlatformMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<RegisterPlatformMutation, TError, RegisterPlatformMutationVariables, TContext>(
      {
    mutationKey: ['RegisterPlatform'],
    mutationFn: (variables?: RegisterPlatformMutationVariables) => fetcher<RegisterPlatformMutation, RegisterPlatformMutationVariables>(client, RegisterPlatformDocument, variables, headers)(),
    ...options
  }
    )};

useRegisterPlatformMutation.getKey = () => ['RegisterPlatform'];
useRegisterPlatformMutation.getRootKey = () => ['RegisterPlatform'] as const;
useRegisterPlatformMutation.fetcher = (client: GraphQLClient, variables: RegisterPlatformMutationVariables, headers?: RequestInit['headers']) => fetcher<RegisterPlatformMutation, RegisterPlatformMutationVariables>(client, RegisterPlatformDocument, variables, headers);

export const RegisteredPlatformsDocument = new TypedDocumentString(`
    query RegisteredPlatforms($input: RegisteredPlatformsInput!) {
  registeredPlatforms(input: $input) {
    id
    identifier
    title
    contract
    deployment_request {
      parent_id
    }
    subscription {
      start_date
      end_date
      service_instance_id
    }
  }
}
    `);

export const useRegisteredPlatformsQuery = <
      TData = RegisteredPlatformsQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: RegisteredPlatformsQueryVariables,
      options?: Omit<UseQueryOptions<RegisteredPlatformsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<RegisteredPlatformsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<RegisteredPlatformsQuery, TError, TData>(
      {
    queryKey: ['RegisteredPlatforms', variables],
    queryFn: fetcher<RegisteredPlatformsQuery, RegisteredPlatformsQueryVariables>(client, RegisteredPlatformsDocument, variables, headers),
    ...options
  }
    )};

useRegisteredPlatformsQuery.getKey = (variables: RegisteredPlatformsQueryVariables) => ['RegisteredPlatforms', variables];
useRegisteredPlatformsQuery.getRootKey = () => ['RegisteredPlatforms'] as const;
export const useInfiniteRegisteredPlatformsQuery = <
      TData = InfiniteData<RegisteredPlatformsQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: RegisteredPlatformsQueryVariables,
      options: Omit<UseInfiniteQueryOptions<RegisteredPlatformsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<RegisteredPlatformsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<RegisteredPlatformsQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['RegisteredPlatforms.infinite', variables],
      queryFn: (metaData) => fetcher<RegisteredPlatformsQuery, RegisteredPlatformsQueryVariables>(client, RegisteredPlatformsDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteRegisteredPlatformsQuery.getKey = (variables: RegisteredPlatformsQueryVariables) => ['RegisteredPlatforms.infinite', variables];
useInfiniteRegisteredPlatformsQuery.getRootKey = () => ['RegisteredPlatforms.infinite'] as const;
useRegisteredPlatformsQuery.fetcher = (client: GraphQLClient, variables: RegisteredPlatformsQueryVariables, headers?: RequestInit['headers']) => fetcher<RegisteredPlatformsQuery, RegisteredPlatformsQueryVariables>(client, RegisteredPlatformsDocument, variables, headers);

export const PlatformAssociatedOrganizationDocument = new TypedDocumentString(`
    query PlatformAssociatedOrganization($platformId: String!, $tenantId: String) {
  platformAssociatedOrganization(platformId: $platformId, tenantId: $tenantId) {
    id
  }
}
    `);

export const usePlatformAssociatedOrganizationQuery = <
      TData = PlatformAssociatedOrganizationQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: PlatformAssociatedOrganizationQueryVariables,
      options?: Omit<UseQueryOptions<PlatformAssociatedOrganizationQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<PlatformAssociatedOrganizationQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<PlatformAssociatedOrganizationQuery, TError, TData>(
      {
    queryKey: ['PlatformAssociatedOrganization', variables],
    queryFn: fetcher<PlatformAssociatedOrganizationQuery, PlatformAssociatedOrganizationQueryVariables>(client, PlatformAssociatedOrganizationDocument, variables, headers),
    ...options
  }
    )};

usePlatformAssociatedOrganizationQuery.getKey = (variables: PlatformAssociatedOrganizationQueryVariables) => ['PlatformAssociatedOrganization', variables];
usePlatformAssociatedOrganizationQuery.getRootKey = () => ['PlatformAssociatedOrganization'] as const;
export const useInfinitePlatformAssociatedOrganizationQuery = <
      TData = InfiniteData<PlatformAssociatedOrganizationQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: PlatformAssociatedOrganizationQueryVariables,
      options: Omit<UseInfiniteQueryOptions<PlatformAssociatedOrganizationQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<PlatformAssociatedOrganizationQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<PlatformAssociatedOrganizationQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['PlatformAssociatedOrganization.infinite', variables],
      queryFn: (metaData) => fetcher<PlatformAssociatedOrganizationQuery, PlatformAssociatedOrganizationQueryVariables>(client, PlatformAssociatedOrganizationDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfinitePlatformAssociatedOrganizationQuery.getKey = (variables: PlatformAssociatedOrganizationQueryVariables) => ['PlatformAssociatedOrganization.infinite', variables];
useInfinitePlatformAssociatedOrganizationQuery.getRootKey = () => ['PlatformAssociatedOrganization.infinite'] as const;
usePlatformAssociatedOrganizationQuery.fetcher = (client: GraphQLClient, variables: PlatformAssociatedOrganizationQueryVariables, headers?: RequestInit['headers']) => fetcher<PlatformAssociatedOrganizationQuery, PlatformAssociatedOrganizationQueryVariables>(client, PlatformAssociatedOrganizationDocument, variables, headers);

export const RegisteredPlatformRedirectTargetDocument = new TypedDocumentString(`
    query RegisteredPlatformRedirectTarget($input: RegisteredPlatformByPlatformIdInput!) {
  registeredPlatformByPlatformId(input: $input) {
    service_instance_id
    identifier
    deployment_request {
      parent_id
    }
  }
}
    `);

export const useRegisteredPlatformRedirectTargetQuery = <
      TData = RegisteredPlatformRedirectTargetQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: RegisteredPlatformRedirectTargetQueryVariables,
      options?: Omit<UseQueryOptions<RegisteredPlatformRedirectTargetQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<RegisteredPlatformRedirectTargetQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<RegisteredPlatformRedirectTargetQuery, TError, TData>(
      {
    queryKey: ['RegisteredPlatformRedirectTarget', variables],
    queryFn: fetcher<RegisteredPlatformRedirectTargetQuery, RegisteredPlatformRedirectTargetQueryVariables>(client, RegisteredPlatformRedirectTargetDocument, variables, headers),
    ...options
  }
    )};

useRegisteredPlatformRedirectTargetQuery.getKey = (variables: RegisteredPlatformRedirectTargetQueryVariables) => ['RegisteredPlatformRedirectTarget', variables];
useRegisteredPlatformRedirectTargetQuery.getRootKey = () => ['RegisteredPlatformRedirectTarget'] as const;
export const useInfiniteRegisteredPlatformRedirectTargetQuery = <
      TData = InfiniteData<RegisteredPlatformRedirectTargetQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: RegisteredPlatformRedirectTargetQueryVariables,
      options: Omit<UseInfiniteQueryOptions<RegisteredPlatformRedirectTargetQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<RegisteredPlatformRedirectTargetQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<RegisteredPlatformRedirectTargetQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['RegisteredPlatformRedirectTarget.infinite', variables],
      queryFn: (metaData) => fetcher<RegisteredPlatformRedirectTargetQuery, RegisteredPlatformRedirectTargetQueryVariables>(client, RegisteredPlatformRedirectTargetDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteRegisteredPlatformRedirectTargetQuery.getKey = (variables: RegisteredPlatformRedirectTargetQueryVariables) => ['RegisteredPlatformRedirectTarget.infinite', variables];
useInfiniteRegisteredPlatformRedirectTargetQuery.getRootKey = () => ['RegisteredPlatformRedirectTarget.infinite'] as const;
useRegisteredPlatformRedirectTargetQuery.fetcher = (client: GraphQLClient, variables: RegisteredPlatformRedirectTargetQueryVariables, headers?: RequestInit['headers']) => fetcher<RegisteredPlatformRedirectTargetQuery, RegisteredPlatformRedirectTargetQueryVariables>(client, RegisteredPlatformRedirectTargetDocument, variables, headers);

export const RegisteredPlatformByServiceInstanceDocument = new TypedDocumentString(`
    query RegisteredPlatformByServiceInstance($input: RegisteredPlatformInput!) {
  registeredPlatform(input: $input) {
    ...RegisteredPlatformDetails
  }
}
    fragment RegisteredPlatformDetails on RegisteredPlatform {
  id
  service_instance_id
  platform_id
  last_connectivity_check
  commercial_model
  tenant_id
  title
  contract
  url
  version
  identifier
  subscription {
    start_date
    end_date
    service_instance {
      id
    }
    organization {
      id
    }
  }
  organization {
    name
  }
  deployment_request {
    id
    hub_status
    region
    counts_in_orga_quota
    platform_identifier
    requester_email
  }
  myGroups {
    name
  }
}`);

export const useRegisteredPlatformByServiceInstanceQuery = <
      TData = RegisteredPlatformByServiceInstanceQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: RegisteredPlatformByServiceInstanceQueryVariables,
      options?: Omit<UseQueryOptions<RegisteredPlatformByServiceInstanceQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<RegisteredPlatformByServiceInstanceQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<RegisteredPlatformByServiceInstanceQuery, TError, TData>(
      {
    queryKey: ['RegisteredPlatformByServiceInstance', variables],
    queryFn: fetcher<RegisteredPlatformByServiceInstanceQuery, RegisteredPlatformByServiceInstanceQueryVariables>(client, RegisteredPlatformByServiceInstanceDocument, variables, headers),
    ...options
  }
    )};

useRegisteredPlatformByServiceInstanceQuery.getKey = (variables: RegisteredPlatformByServiceInstanceQueryVariables) => ['RegisteredPlatformByServiceInstance', variables];
useRegisteredPlatformByServiceInstanceQuery.getRootKey = () => ['RegisteredPlatformByServiceInstance'] as const;
export const useInfiniteRegisteredPlatformByServiceInstanceQuery = <
      TData = InfiniteData<RegisteredPlatformByServiceInstanceQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: RegisteredPlatformByServiceInstanceQueryVariables,
      options: Omit<UseInfiniteQueryOptions<RegisteredPlatformByServiceInstanceQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<RegisteredPlatformByServiceInstanceQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<RegisteredPlatformByServiceInstanceQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['RegisteredPlatformByServiceInstance.infinite', variables],
      queryFn: (metaData) => fetcher<RegisteredPlatformByServiceInstanceQuery, RegisteredPlatformByServiceInstanceQueryVariables>(client, RegisteredPlatformByServiceInstanceDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteRegisteredPlatformByServiceInstanceQuery.getKey = (variables: RegisteredPlatformByServiceInstanceQueryVariables) => ['RegisteredPlatformByServiceInstance.infinite', variables];
useInfiniteRegisteredPlatformByServiceInstanceQuery.getRootKey = () => ['RegisteredPlatformByServiceInstance.infinite'] as const;
useRegisteredPlatformByServiceInstanceQuery.fetcher = (client: GraphQLClient, variables: RegisteredPlatformByServiceInstanceQueryVariables, headers?: RequestInit['headers']) => fetcher<RegisteredPlatformByServiceInstanceQuery, RegisteredPlatformByServiceInstanceQueryVariables>(client, RegisteredPlatformByServiceInstanceDocument, variables, headers);

export const IsPlatformRegisteredDocument = new TypedDocumentString(`
    query IsPlatformRegistered($input: IsPlatformRegisteredInput!) {
  isPlatformRegistered(input: $input) {
    status
    platformTitle
    organization {
      id
    }
  }
}
    `);

export const useIsPlatformRegisteredQuery = <
      TData = IsPlatformRegisteredQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: IsPlatformRegisteredQueryVariables,
      options?: Omit<UseQueryOptions<IsPlatformRegisteredQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<IsPlatformRegisteredQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<IsPlatformRegisteredQuery, TError, TData>(
      {
    queryKey: ['IsPlatformRegistered', variables],
    queryFn: fetcher<IsPlatformRegisteredQuery, IsPlatformRegisteredQueryVariables>(client, IsPlatformRegisteredDocument, variables, headers),
    ...options
  }
    )};

useIsPlatformRegisteredQuery.getKey = (variables: IsPlatformRegisteredQueryVariables) => ['IsPlatformRegistered', variables];
useIsPlatformRegisteredQuery.getRootKey = () => ['IsPlatformRegistered'] as const;
export const useInfiniteIsPlatformRegisteredQuery = <
      TData = InfiniteData<IsPlatformRegisteredQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: IsPlatformRegisteredQueryVariables,
      options: Omit<UseInfiniteQueryOptions<IsPlatformRegisteredQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<IsPlatformRegisteredQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<IsPlatformRegisteredQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['IsPlatformRegistered.infinite', variables],
      queryFn: (metaData) => fetcher<IsPlatformRegisteredQuery, IsPlatformRegisteredQueryVariables>(client, IsPlatformRegisteredDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteIsPlatformRegisteredQuery.getKey = (variables: IsPlatformRegisteredQueryVariables) => ['IsPlatformRegistered.infinite', variables];
useInfiniteIsPlatformRegisteredQuery.getRootKey = () => ['IsPlatformRegistered.infinite'] as const;
useIsPlatformRegisteredQuery.fetcher = (client: GraphQLClient, variables: IsPlatformRegisteredQueryVariables, headers?: RequestInit['headers']) => fetcher<IsPlatformRegisteredQuery, IsPlatformRegisteredQueryVariables>(client, IsPlatformRegisteredDocument, variables, headers);

export const CanUnregisterPlatformDocument = new TypedDocumentString(`
    query CanUnregisterPlatform($input: CanUnregisterPlatformInput!) {
  canUnregisterPlatform(input: $input) {
    isPlatformRegistered
    isAllowed
    isInOrganization
    organizationId
    organizationName
  }
}
    `);

export const useCanUnregisterPlatformQuery = <
      TData = CanUnregisterPlatformQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: CanUnregisterPlatformQueryVariables,
      options?: Omit<UseQueryOptions<CanUnregisterPlatformQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<CanUnregisterPlatformQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<CanUnregisterPlatformQuery, TError, TData>(
      {
    queryKey: ['CanUnregisterPlatform', variables],
    queryFn: fetcher<CanUnregisterPlatformQuery, CanUnregisterPlatformQueryVariables>(client, CanUnregisterPlatformDocument, variables, headers),
    ...options
  }
    )};

useCanUnregisterPlatformQuery.getKey = (variables: CanUnregisterPlatformQueryVariables) => ['CanUnregisterPlatform', variables];
useCanUnregisterPlatformQuery.getRootKey = () => ['CanUnregisterPlatform'] as const;
export const useInfiniteCanUnregisterPlatformQuery = <
      TData = InfiniteData<CanUnregisterPlatformQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: CanUnregisterPlatformQueryVariables,
      options: Omit<UseInfiniteQueryOptions<CanUnregisterPlatformQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<CanUnregisterPlatformQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<CanUnregisterPlatformQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['CanUnregisterPlatform.infinite', variables],
      queryFn: (metaData) => fetcher<CanUnregisterPlatformQuery, CanUnregisterPlatformQueryVariables>(client, CanUnregisterPlatformDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteCanUnregisterPlatformQuery.getKey = (variables: CanUnregisterPlatformQueryVariables) => ['CanUnregisterPlatform.infinite', variables];
useInfiniteCanUnregisterPlatformQuery.getRootKey = () => ['CanUnregisterPlatform.infinite'] as const;
useCanUnregisterPlatformQuery.fetcher = (client: GraphQLClient, variables: CanUnregisterPlatformQueryVariables, headers?: RequestInit['headers']) => fetcher<CanUnregisterPlatformQuery, CanUnregisterPlatformQueryVariables>(client, CanUnregisterPlatformDocument, variables, headers);

export const AddRolePortalDocument = new TypedDocumentString(`
    mutation AddRolePortal($input: AddRolePortalInput!) {
  addRolePortal(input: $input) {
    id
    name
    capabilities {
      id
      name
    }
  }
}
    `);

export const useAddRolePortalMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<AddRolePortalMutation, TError, AddRolePortalMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<AddRolePortalMutation, TError, AddRolePortalMutationVariables, TContext>(
      {
    mutationKey: ['AddRolePortal'],
    mutationFn: (variables?: AddRolePortalMutationVariables) => fetcher<AddRolePortalMutation, AddRolePortalMutationVariables>(client, AddRolePortalDocument, variables, headers)(),
    ...options
  }
    )};

useAddRolePortalMutation.getKey = () => ['AddRolePortal'];
useAddRolePortalMutation.getRootKey = () => ['AddRolePortal'] as const;
useAddRolePortalMutation.fetcher = (client: GraphQLClient, variables: AddRolePortalMutationVariables, headers?: RequestInit['headers']) => fetcher<AddRolePortalMutation, AddRolePortalMutationVariables>(client, AddRolePortalDocument, variables, headers);

export const UpdateRolePortalDocument = new TypedDocumentString(`
    mutation UpdateRolePortal($name: String!, $input: UpdateRolePortalInput!) {
  updateRolePortal(name: $name, input: $input) {
    id
    name
    capabilities {
      id
      name
    }
  }
}
    `);

export const useUpdateRolePortalMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<UpdateRolePortalMutation, TError, UpdateRolePortalMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<UpdateRolePortalMutation, TError, UpdateRolePortalMutationVariables, TContext>(
      {
    mutationKey: ['UpdateRolePortal'],
    mutationFn: (variables?: UpdateRolePortalMutationVariables) => fetcher<UpdateRolePortalMutation, UpdateRolePortalMutationVariables>(client, UpdateRolePortalDocument, variables, headers)(),
    ...options
  }
    )};

useUpdateRolePortalMutation.getKey = () => ['UpdateRolePortal'];
useUpdateRolePortalMutation.getRootKey = () => ['UpdateRolePortal'] as const;
useUpdateRolePortalMutation.fetcher = (client: GraphQLClient, variables: UpdateRolePortalMutationVariables, headers?: RequestInit['headers']) => fetcher<UpdateRolePortalMutation, UpdateRolePortalMutationVariables>(client, UpdateRolePortalDocument, variables, headers);

export const DeleteRolePortalDocument = new TypedDocumentString(`
    mutation DeleteRolePortal($name: String!) {
  deleteRolePortal(name: $name) {
    id
    name
  }
}
    `);

export const useDeleteRolePortalMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<DeleteRolePortalMutation, TError, DeleteRolePortalMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<DeleteRolePortalMutation, TError, DeleteRolePortalMutationVariables, TContext>(
      {
    mutationKey: ['DeleteRolePortal'],
    mutationFn: (variables?: DeleteRolePortalMutationVariables) => fetcher<DeleteRolePortalMutation, DeleteRolePortalMutationVariables>(client, DeleteRolePortalDocument, variables, headers)(),
    ...options
  }
    )};

useDeleteRolePortalMutation.getKey = () => ['DeleteRolePortal'];
useDeleteRolePortalMutation.getRootKey = () => ['DeleteRolePortal'] as const;
useDeleteRolePortalMutation.fetcher = (client: GraphQLClient, variables: DeleteRolePortalMutationVariables, headers?: RequestInit['headers']) => fetcher<DeleteRolePortalMutation, DeleteRolePortalMutationVariables>(client, DeleteRolePortalDocument, variables, headers);

export const AddSsoGroupRolePortalDocument = new TypedDocumentString(`
    mutation AddSSOGroupRolePortal($input: AddSSOGroupRolePortalInput!) {
  addSSOGroupRolePortal(input: $input) {
    ssoGroup
    rolePortal {
      id
      name
    }
  }
}
    `);

export const useAddSsoGroupRolePortalMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<AddSsoGroupRolePortalMutation, TError, AddSsoGroupRolePortalMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<AddSsoGroupRolePortalMutation, TError, AddSsoGroupRolePortalMutationVariables, TContext>(
      {
    mutationKey: ['AddSSOGroupRolePortal'],
    mutationFn: (variables?: AddSsoGroupRolePortalMutationVariables) => fetcher<AddSsoGroupRolePortalMutation, AddSsoGroupRolePortalMutationVariables>(client, AddSsoGroupRolePortalDocument, variables, headers)(),
    ...options
  }
    )};

useAddSsoGroupRolePortalMutation.getKey = () => ['AddSSOGroupRolePortal'];
useAddSsoGroupRolePortalMutation.getRootKey = () => ['AddSSOGroupRolePortal'] as const;
useAddSsoGroupRolePortalMutation.fetcher = (client: GraphQLClient, variables: AddSsoGroupRolePortalMutationVariables, headers?: RequestInit['headers']) => fetcher<AddSsoGroupRolePortalMutation, AddSsoGroupRolePortalMutationVariables>(client, AddSsoGroupRolePortalDocument, variables, headers);

export const UpdateSsoGroupRolePortalDocument = new TypedDocumentString(`
    mutation UpdateSSOGroupRolePortal($ssoGroup: String!, $rolePortal: String!, $input: UpdateSSOGroupRolePortalInput!) {
  updateSSOGroupRolePortal(
    ssoGroup: $ssoGroup
    rolePortal: $rolePortal
    input: $input
  ) {
    ssoGroup
    rolePortal {
      id
      name
    }
  }
}
    `);

export const useUpdateSsoGroupRolePortalMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<UpdateSsoGroupRolePortalMutation, TError, UpdateSsoGroupRolePortalMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<UpdateSsoGroupRolePortalMutation, TError, UpdateSsoGroupRolePortalMutationVariables, TContext>(
      {
    mutationKey: ['UpdateSSOGroupRolePortal'],
    mutationFn: (variables?: UpdateSsoGroupRolePortalMutationVariables) => fetcher<UpdateSsoGroupRolePortalMutation, UpdateSsoGroupRolePortalMutationVariables>(client, UpdateSsoGroupRolePortalDocument, variables, headers)(),
    ...options
  }
    )};

useUpdateSsoGroupRolePortalMutation.getKey = () => ['UpdateSSOGroupRolePortal'];
useUpdateSsoGroupRolePortalMutation.getRootKey = () => ['UpdateSSOGroupRolePortal'] as const;
useUpdateSsoGroupRolePortalMutation.fetcher = (client: GraphQLClient, variables: UpdateSsoGroupRolePortalMutationVariables, headers?: RequestInit['headers']) => fetcher<UpdateSsoGroupRolePortalMutation, UpdateSsoGroupRolePortalMutationVariables>(client, UpdateSsoGroupRolePortalDocument, variables, headers);

export const DeleteSsoGroupRolePortalDocument = new TypedDocumentString(`
    mutation DeleteSSOGroupRolePortal($input: DeleteSSOGroupRolePortalInput!) {
  deleteSSOGroupRolePortal(input: $input) {
    ssoGroup
    rolePortal {
      id
      name
    }
  }
}
    `);

export const useDeleteSsoGroupRolePortalMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<DeleteSsoGroupRolePortalMutation, TError, DeleteSsoGroupRolePortalMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<DeleteSsoGroupRolePortalMutation, TError, DeleteSsoGroupRolePortalMutationVariables, TContext>(
      {
    mutationKey: ['DeleteSSOGroupRolePortal'],
    mutationFn: (variables?: DeleteSsoGroupRolePortalMutationVariables) => fetcher<DeleteSsoGroupRolePortalMutation, DeleteSsoGroupRolePortalMutationVariables>(client, DeleteSsoGroupRolePortalDocument, variables, headers)(),
    ...options
  }
    )};

useDeleteSsoGroupRolePortalMutation.getKey = () => ['DeleteSSOGroupRolePortal'];
useDeleteSsoGroupRolePortalMutation.getRootKey = () => ['DeleteSSOGroupRolePortal'] as const;
useDeleteSsoGroupRolePortalMutation.fetcher = (client: GraphQLClient, variables: DeleteSsoGroupRolePortalMutationVariables, headers?: RequestInit['headers']) => fetcher<DeleteSsoGroupRolePortalMutation, DeleteSsoGroupRolePortalMutationVariables>(client, DeleteSsoGroupRolePortalDocument, variables, headers);

export const RolePortalsDocument = new TypedDocumentString(`
    query RolePortals {
  rolePortals {
    id
    name
    capabilities {
      id
      name
    }
  }
}
    `);

export const useRolePortalsQuery = <
      TData = RolePortalsQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables?: RolePortalsQueryVariables,
      options?: Omit<UseQueryOptions<RolePortalsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<RolePortalsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<RolePortalsQuery, TError, TData>(
      {
    queryKey: variables === undefined ? ['RolePortals'] : ['RolePortals', variables],
    queryFn: fetcher<RolePortalsQuery, RolePortalsQueryVariables>(client, RolePortalsDocument, variables, headers),
    ...options
  }
    )};

useRolePortalsQuery.getKey = (variables?: RolePortalsQueryVariables) => variables === undefined ? ['RolePortals'] : ['RolePortals', variables];
useRolePortalsQuery.getRootKey = () => ['RolePortals'] as const;
export const useInfiniteRolePortalsQuery = <
      TData = InfiniteData<RolePortalsQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: RolePortalsQueryVariables,
      options: Omit<UseInfiniteQueryOptions<RolePortalsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<RolePortalsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<RolePortalsQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? variables === undefined ? ['RolePortals.infinite'] : ['RolePortals.infinite', variables],
      queryFn: (metaData) => fetcher<RolePortalsQuery, RolePortalsQueryVariables>(client, RolePortalsDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteRolePortalsQuery.getKey = (variables?: RolePortalsQueryVariables) => variables === undefined ? ['RolePortals.infinite'] : ['RolePortals.infinite', variables];
useInfiniteRolePortalsQuery.getRootKey = () => ['RolePortals.infinite'] as const;
useRolePortalsQuery.fetcher = (client: GraphQLClient, variables?: RolePortalsQueryVariables, headers?: RequestInit['headers']) => fetcher<RolePortalsQuery, RolePortalsQueryVariables>(client, RolePortalsDocument, variables, headers);

export const SsoGroupRolePortalsDocument = new TypedDocumentString(`
    query SSOGroupRolePortals {
  ssoGroupRolePortals {
    ssoGroup
    rolePortal {
      id
      name
    }
  }
}
    `);

export const useSsoGroupRolePortalsQuery = <
      TData = SsoGroupRolePortalsQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables?: SsoGroupRolePortalsQueryVariables,
      options?: Omit<UseQueryOptions<SsoGroupRolePortalsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<SsoGroupRolePortalsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<SsoGroupRolePortalsQuery, TError, TData>(
      {
    queryKey: variables === undefined ? ['SSOGroupRolePortals'] : ['SSOGroupRolePortals', variables],
    queryFn: fetcher<SsoGroupRolePortalsQuery, SsoGroupRolePortalsQueryVariables>(client, SsoGroupRolePortalsDocument, variables, headers),
    ...options
  }
    )};

useSsoGroupRolePortalsQuery.getKey = (variables?: SsoGroupRolePortalsQueryVariables) => variables === undefined ? ['SSOGroupRolePortals'] : ['SSOGroupRolePortals', variables];
useSsoGroupRolePortalsQuery.getRootKey = () => ['SSOGroupRolePortals'] as const;
export const useInfiniteSsoGroupRolePortalsQuery = <
      TData = InfiniteData<SsoGroupRolePortalsQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: SsoGroupRolePortalsQueryVariables,
      options: Omit<UseInfiniteQueryOptions<SsoGroupRolePortalsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<SsoGroupRolePortalsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<SsoGroupRolePortalsQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? variables === undefined ? ['SSOGroupRolePortals.infinite'] : ['SSOGroupRolePortals.infinite', variables],
      queryFn: (metaData) => fetcher<SsoGroupRolePortalsQuery, SsoGroupRolePortalsQueryVariables>(client, SsoGroupRolePortalsDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteSsoGroupRolePortalsQuery.getKey = (variables?: SsoGroupRolePortalsQueryVariables) => variables === undefined ? ['SSOGroupRolePortals.infinite'] : ['SSOGroupRolePortals.infinite', variables];
useInfiniteSsoGroupRolePortalsQuery.getRootKey = () => ['SSOGroupRolePortals.infinite'] as const;
useSsoGroupRolePortalsQuery.fetcher = (client: GraphQLClient, variables?: SsoGroupRolePortalsQueryVariables, headers?: RequestInit['headers']) => fetcher<SsoGroupRolePortalsQuery, SsoGroupRolePortalsQueryVariables>(client, SsoGroupRolePortalsDocument, variables, headers);

export const SaasManagerPlatformsListDocument = new TypedDocumentString(`
    query SaasManagerPlatformsList($first: Int!, $after: ID, $orderBy: SaasPlatformOrdering!, $orderMode: OrderingMode!, $searchTerm: String, $products: [SaasProduct!], $plans: [SaasPlatformPlan!], $contractEnds: [SaasPlatformContractEnd!], $contractEndRange: SaasPlatformContractEndRangeInput, $hubConnections: [SaasPlatformHubConnection!], $health: [SaasPlatformHealth!], $quickFilter: SaasPlatformQuickFilter) {
  saasManagerPlatforms(
    first: $first
    after: $after
    orderBy: $orderBy
    orderMode: $orderMode
    searchTerm: $searchTerm
    products: $products
    plans: $plans
    contractEnds: $contractEnds
    contractEndRange: $contractEndRange
    hubConnections: $hubConnections
    health: $health
    quickFilter: $quickFilter
  ) {
    totalCount
    edges {
      node {
        ...SaasPlatformRow
      }
    }
  }
}
    fragment SaasPlatformRow on SaasPlatform {
  id
  product
  customer
  metadata {
    plan
    end_date
  }
  sla_cmtd
  storage {
    es_used_size {
      percent
    }
    s3_used_size {
      percent
    }
    postgres_used_size {
      percent
    }
  }
  health_issues
  contract_status
  registered_platform {
    id
    service_instance_id
    identifier
    version
    organization {
      id
      name
      administrator_emails
    }
  }
}`);

export const useSaasManagerPlatformsListQuery = <
      TData = SaasManagerPlatformsListQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: SaasManagerPlatformsListQueryVariables,
      options?: Omit<UseQueryOptions<SaasManagerPlatformsListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<SaasManagerPlatformsListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<SaasManagerPlatformsListQuery, TError, TData>(
      {
    queryKey: ['SaasManagerPlatformsList', variables],
    queryFn: fetcher<SaasManagerPlatformsListQuery, SaasManagerPlatformsListQueryVariables>(client, SaasManagerPlatformsListDocument, variables, headers),
    ...options
  }
    )};

useSaasManagerPlatformsListQuery.getKey = (variables: SaasManagerPlatformsListQueryVariables) => ['SaasManagerPlatformsList', variables];
useSaasManagerPlatformsListQuery.getRootKey = () => ['SaasManagerPlatformsList'] as const;
export const useInfiniteSaasManagerPlatformsListQuery = <
      TData = InfiniteData<SaasManagerPlatformsListQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: SaasManagerPlatformsListQueryVariables,
      options: Omit<UseInfiniteQueryOptions<SaasManagerPlatformsListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<SaasManagerPlatformsListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<SaasManagerPlatformsListQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['SaasManagerPlatformsList.infinite', variables],
      queryFn: (metaData) => fetcher<SaasManagerPlatformsListQuery, SaasManagerPlatformsListQueryVariables>(client, SaasManagerPlatformsListDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteSaasManagerPlatformsListQuery.getKey = (variables: SaasManagerPlatformsListQueryVariables) => ['SaasManagerPlatformsList.infinite', variables];
useInfiniteSaasManagerPlatformsListQuery.getRootKey = () => ['SaasManagerPlatformsList.infinite'] as const;
useSaasManagerPlatformsListQuery.fetcher = (client: GraphQLClient, variables: SaasManagerPlatformsListQueryVariables, headers?: RequestInit['headers']) => fetcher<SaasManagerPlatformsListQuery, SaasManagerPlatformsListQueryVariables>(client, SaasManagerPlatformsListDocument, variables, headers);

export const SaasManagerPlatformFacetsDocument = new TypedDocumentString(`
    query SaasManagerPlatformFacets($searchTerm: String, $products: [SaasProduct!], $plans: [SaasPlatformPlan!], $contractEnds: [SaasPlatformContractEnd!], $contractEndRange: SaasPlatformContractEndRangeInput, $hubConnections: [SaasPlatformHubConnection!], $health: [SaasPlatformHealth!], $quickFilter: SaasPlatformQuickFilter) {
  saasManagerPlatformFacets(
    searchTerm: $searchTerm
    products: $products
    plans: $plans
    contractEnds: $contractEnds
    contractEndRange: $contractEndRange
    hubConnections: $hubConnections
    health: $health
    quickFilter: $quickFilter
  ) {
    products {
      value
      count
    }
    plans {
      value
      count
    }
    contract_ends {
      value
      count
    }
    hub_connections {
      value
      count
    }
    health {
      value
      count
    }
  }
}
    `);

export const useSaasManagerPlatformFacetsQuery = <
      TData = SaasManagerPlatformFacetsQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables?: SaasManagerPlatformFacetsQueryVariables,
      options?: Omit<UseQueryOptions<SaasManagerPlatformFacetsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<SaasManagerPlatformFacetsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<SaasManagerPlatformFacetsQuery, TError, TData>(
      {
    queryKey: variables === undefined ? ['SaasManagerPlatformFacets'] : ['SaasManagerPlatformFacets', variables],
    queryFn: fetcher<SaasManagerPlatformFacetsQuery, SaasManagerPlatformFacetsQueryVariables>(client, SaasManagerPlatformFacetsDocument, variables, headers),
    ...options
  }
    )};

useSaasManagerPlatformFacetsQuery.getKey = (variables?: SaasManagerPlatformFacetsQueryVariables) => variables === undefined ? ['SaasManagerPlatformFacets'] : ['SaasManagerPlatformFacets', variables];
useSaasManagerPlatformFacetsQuery.getRootKey = () => ['SaasManagerPlatformFacets'] as const;
export const useInfiniteSaasManagerPlatformFacetsQuery = <
      TData = InfiniteData<SaasManagerPlatformFacetsQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: SaasManagerPlatformFacetsQueryVariables,
      options: Omit<UseInfiniteQueryOptions<SaasManagerPlatformFacetsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<SaasManagerPlatformFacetsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<SaasManagerPlatformFacetsQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? variables === undefined ? ['SaasManagerPlatformFacets.infinite'] : ['SaasManagerPlatformFacets.infinite', variables],
      queryFn: (metaData) => fetcher<SaasManagerPlatformFacetsQuery, SaasManagerPlatformFacetsQueryVariables>(client, SaasManagerPlatformFacetsDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteSaasManagerPlatformFacetsQuery.getKey = (variables?: SaasManagerPlatformFacetsQueryVariables) => variables === undefined ? ['SaasManagerPlatformFacets.infinite'] : ['SaasManagerPlatformFacets.infinite', variables];
useInfiniteSaasManagerPlatformFacetsQuery.getRootKey = () => ['SaasManagerPlatformFacets.infinite'] as const;
useSaasManagerPlatformFacetsQuery.fetcher = (client: GraphQLClient, variables?: SaasManagerPlatformFacetsQueryVariables, headers?: RequestInit['headers']) => fetcher<SaasManagerPlatformFacetsQuery, SaasManagerPlatformFacetsQueryVariables>(client, SaasManagerPlatformFacetsDocument, variables, headers);

export const SaasManagerPlatformQuickFilterCountsDocument = new TypedDocumentString(`
    query SaasManagerPlatformQuickFilterCounts {
  saasManagerPlatformQuickFilterCounts {
    ...SaasPlatformQuickFilterCount
  }
}
    fragment SaasPlatformQuickFilterCount on FacetBucket {
  value
  count
}`);

export const useSaasManagerPlatformQuickFilterCountsQuery = <
      TData = SaasManagerPlatformQuickFilterCountsQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables?: SaasManagerPlatformQuickFilterCountsQueryVariables,
      options?: Omit<UseQueryOptions<SaasManagerPlatformQuickFilterCountsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<SaasManagerPlatformQuickFilterCountsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<SaasManagerPlatformQuickFilterCountsQuery, TError, TData>(
      {
    queryKey: variables === undefined ? ['SaasManagerPlatformQuickFilterCounts'] : ['SaasManagerPlatformQuickFilterCounts', variables],
    queryFn: fetcher<SaasManagerPlatformQuickFilterCountsQuery, SaasManagerPlatformQuickFilterCountsQueryVariables>(client, SaasManagerPlatformQuickFilterCountsDocument, variables, headers),
    ...options
  }
    )};

useSaasManagerPlatformQuickFilterCountsQuery.getKey = (variables?: SaasManagerPlatformQuickFilterCountsQueryVariables) => variables === undefined ? ['SaasManagerPlatformQuickFilterCounts'] : ['SaasManagerPlatformQuickFilterCounts', variables];
useSaasManagerPlatformQuickFilterCountsQuery.getRootKey = () => ['SaasManagerPlatformQuickFilterCounts'] as const;
export const useInfiniteSaasManagerPlatformQuickFilterCountsQuery = <
      TData = InfiniteData<SaasManagerPlatformQuickFilterCountsQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: SaasManagerPlatformQuickFilterCountsQueryVariables,
      options: Omit<UseInfiniteQueryOptions<SaasManagerPlatformQuickFilterCountsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<SaasManagerPlatformQuickFilterCountsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<SaasManagerPlatformQuickFilterCountsQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? variables === undefined ? ['SaasManagerPlatformQuickFilterCounts.infinite'] : ['SaasManagerPlatformQuickFilterCounts.infinite', variables],
      queryFn: (metaData) => fetcher<SaasManagerPlatformQuickFilterCountsQuery, SaasManagerPlatformQuickFilterCountsQueryVariables>(client, SaasManagerPlatformQuickFilterCountsDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteSaasManagerPlatformQuickFilterCountsQuery.getKey = (variables?: SaasManagerPlatformQuickFilterCountsQueryVariables) => variables === undefined ? ['SaasManagerPlatformQuickFilterCounts.infinite'] : ['SaasManagerPlatformQuickFilterCounts.infinite', variables];
useInfiniteSaasManagerPlatformQuickFilterCountsQuery.getRootKey = () => ['SaasManagerPlatformQuickFilterCounts.infinite'] as const;
useSaasManagerPlatformQuickFilterCountsQuery.fetcher = (client: GraphQLClient, variables?: SaasManagerPlatformQuickFilterCountsQueryVariables, headers?: RequestInit['headers']) => fetcher<SaasManagerPlatformQuickFilterCountsQuery, SaasManagerPlatformQuickFilterCountsQueryVariables>(client, SaasManagerPlatformQuickFilterCountsDocument, variables, headers);

export const AddUsersToBundleGroupsDocument = new TypedDocumentString(`
    mutation AddUsersToBundleGroups($serviceInstanceId: ServiceInstanceId!, $input: AddUsersToBundleGroupsInput!) {
  addUsersToBundleGroups(serviceInstanceId: $serviceInstanceId, input: $input) {
    user {
      id
      email
    }
    groups {
      platformIdentifier
      name
    }
  }
}
    `);

export const useAddUsersToBundleGroupsMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<AddUsersToBundleGroupsMutation, TError, AddUsersToBundleGroupsMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<AddUsersToBundleGroupsMutation, TError, AddUsersToBundleGroupsMutationVariables, TContext>(
      {
    mutationKey: ['AddUsersToBundleGroups'],
    mutationFn: (variables?: AddUsersToBundleGroupsMutationVariables) => fetcher<AddUsersToBundleGroupsMutation, AddUsersToBundleGroupsMutationVariables>(client, AddUsersToBundleGroupsDocument, variables, headers)(),
    ...options
  }
    )};

useAddUsersToBundleGroupsMutation.getKey = () => ['AddUsersToBundleGroups'];
useAddUsersToBundleGroupsMutation.getRootKey = () => ['AddUsersToBundleGroups'] as const;
useAddUsersToBundleGroupsMutation.fetcher = (client: GraphQLClient, variables: AddUsersToBundleGroupsMutationVariables, headers?: RequestInit['headers']) => fetcher<AddUsersToBundleGroupsMutation, AddUsersToBundleGroupsMutationVariables>(client, AddUsersToBundleGroupsDocument, variables, headers);

export const RemoveUsersFromBundleGroupsDocument = new TypedDocumentString(`
    mutation RemoveUsersFromBundleGroups($serviceInstanceId: ServiceInstanceId!, $userIds: [UserId!]!) {
  removeUsersFromBundleGroups(
    serviceInstanceId: $serviceInstanceId
    userIds: $userIds
  )
}
    `);

export const useRemoveUsersFromBundleGroupsMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<RemoveUsersFromBundleGroupsMutation, TError, RemoveUsersFromBundleGroupsMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<RemoveUsersFromBundleGroupsMutation, TError, RemoveUsersFromBundleGroupsMutationVariables, TContext>(
      {
    mutationKey: ['RemoveUsersFromBundleGroups'],
    mutationFn: (variables?: RemoveUsersFromBundleGroupsMutationVariables) => fetcher<RemoveUsersFromBundleGroupsMutation, RemoveUsersFromBundleGroupsMutationVariables>(client, RemoveUsersFromBundleGroupsDocument, variables, headers)(),
    ...options
  }
    )};

useRemoveUsersFromBundleGroupsMutation.getKey = () => ['RemoveUsersFromBundleGroups'];
useRemoveUsersFromBundleGroupsMutation.getRootKey = () => ['RemoveUsersFromBundleGroups'] as const;
useRemoveUsersFromBundleGroupsMutation.fetcher = (client: GraphQLClient, variables: RemoveUsersFromBundleGroupsMutationVariables, headers?: RequestInit['headers']) => fetcher<RemoveUsersFromBundleGroupsMutation, RemoveUsersFromBundleGroupsMutationVariables>(client, RemoveUsersFromBundleGroupsDocument, variables, headers);

export const UpdateBundleUserGroupsDocument = new TypedDocumentString(`
    mutation UpdateBundleUserGroups($serviceInstanceId: ServiceInstanceId!, $input: UpdateBundleUserGroupsInput!) {
  updateBundleUserGroups(serviceInstanceId: $serviceInstanceId, input: $input) {
    user {
      id
      email
    }
    groups {
      platformIdentifier
      name
    }
  }
}
    `);

export const useUpdateBundleUserGroupsMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<UpdateBundleUserGroupsMutation, TError, UpdateBundleUserGroupsMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<UpdateBundleUserGroupsMutation, TError, UpdateBundleUserGroupsMutationVariables, TContext>(
      {
    mutationKey: ['UpdateBundleUserGroups'],
    mutationFn: (variables?: UpdateBundleUserGroupsMutationVariables) => fetcher<UpdateBundleUserGroupsMutation, UpdateBundleUserGroupsMutationVariables>(client, UpdateBundleUserGroupsDocument, variables, headers)(),
    ...options
  }
    )};

useUpdateBundleUserGroupsMutation.getKey = () => ['UpdateBundleUserGroups'];
useUpdateBundleUserGroupsMutation.getRootKey = () => ['UpdateBundleUserGroups'] as const;
useUpdateBundleUserGroupsMutation.fetcher = (client: GraphQLClient, variables: UpdateBundleUserGroupsMutationVariables, headers?: RequestInit['headers']) => fetcher<UpdateBundleUserGroupsMutation, UpdateBundleUserGroupsMutationVariables>(client, UpdateBundleUserGroupsDocument, variables, headers);

export const UpdateServiceGroupsDocument = new TypedDocumentString(`
    mutation UpdateServiceGroups($input: UpdateServiceGroupsInput!) {
  updateServiceGroups(input: $input) {
    id
  }
}
    `);

export const useUpdateServiceGroupsMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<UpdateServiceGroupsMutation, TError, UpdateServiceGroupsMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<UpdateServiceGroupsMutation, TError, UpdateServiceGroupsMutationVariables, TContext>(
      {
    mutationKey: ['UpdateServiceGroups'],
    mutationFn: (variables?: UpdateServiceGroupsMutationVariables) => fetcher<UpdateServiceGroupsMutation, UpdateServiceGroupsMutationVariables>(client, UpdateServiceGroupsDocument, variables, headers)(),
    ...options
  }
    )};

useUpdateServiceGroupsMutation.getKey = () => ['UpdateServiceGroups'];
useUpdateServiceGroupsMutation.getRootKey = () => ['UpdateServiceGroups'] as const;
useUpdateServiceGroupsMutation.fetcher = (client: GraphQLClient, variables: UpdateServiceGroupsMutationVariables, headers?: RequestInit['headers']) => fetcher<UpdateServiceGroupsMutation, UpdateServiceGroupsMutationVariables>(client, UpdateServiceGroupsDocument, variables, headers);

export const BundleUserServiceGroupsDocument = new TypedDocumentString(`
    query BundleUserServiceGroups($serviceInstanceId: ServiceInstanceId!) {
  bundleUserServiceGroups(serviceInstanceId: $serviceInstanceId) {
    user {
      id
      email
    }
    groups {
      platformIdentifier
      name
    }
  }
}
    `);

export const useBundleUserServiceGroupsQuery = <
      TData = BundleUserServiceGroupsQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: BundleUserServiceGroupsQueryVariables,
      options?: Omit<UseQueryOptions<BundleUserServiceGroupsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<BundleUserServiceGroupsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<BundleUserServiceGroupsQuery, TError, TData>(
      {
    queryKey: ['BundleUserServiceGroups', variables],
    queryFn: fetcher<BundleUserServiceGroupsQuery, BundleUserServiceGroupsQueryVariables>(client, BundleUserServiceGroupsDocument, variables, headers),
    ...options
  }
    )};

useBundleUserServiceGroupsQuery.getKey = (variables: BundleUserServiceGroupsQueryVariables) => ['BundleUserServiceGroups', variables];
useBundleUserServiceGroupsQuery.getRootKey = () => ['BundleUserServiceGroups'] as const;
export const useInfiniteBundleUserServiceGroupsQuery = <
      TData = InfiniteData<BundleUserServiceGroupsQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: BundleUserServiceGroupsQueryVariables,
      options: Omit<UseInfiniteQueryOptions<BundleUserServiceGroupsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<BundleUserServiceGroupsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<BundleUserServiceGroupsQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['BundleUserServiceGroups.infinite', variables],
      queryFn: (metaData) => fetcher<BundleUserServiceGroupsQuery, BundleUserServiceGroupsQueryVariables>(client, BundleUserServiceGroupsDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteBundleUserServiceGroupsQuery.getKey = (variables: BundleUserServiceGroupsQueryVariables) => ['BundleUserServiceGroups.infinite', variables];
useInfiniteBundleUserServiceGroupsQuery.getRootKey = () => ['BundleUserServiceGroups.infinite'] as const;
useBundleUserServiceGroupsQuery.fetcher = (client: GraphQLClient, variables: BundleUserServiceGroupsQueryVariables, headers?: RequestInit['headers']) => fetcher<BundleUserServiceGroupsQuery, BundleUserServiceGroupsQueryVariables>(client, BundleUserServiceGroupsDocument, variables, headers);

export const BundleProductsDocument = new TypedDocumentString(`
    query BundleProducts($serviceInstanceId: ServiceInstanceId!) {
  bundleProducts(serviceInstanceId: $serviceInstanceId)
}
    `);

export const useBundleProductsQuery = <
      TData = BundleProductsQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: BundleProductsQueryVariables,
      options?: Omit<UseQueryOptions<BundleProductsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<BundleProductsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<BundleProductsQuery, TError, TData>(
      {
    queryKey: ['BundleProducts', variables],
    queryFn: fetcher<BundleProductsQuery, BundleProductsQueryVariables>(client, BundleProductsDocument, variables, headers),
    ...options
  }
    )};

useBundleProductsQuery.getKey = (variables: BundleProductsQueryVariables) => ['BundleProducts', variables];
useBundleProductsQuery.getRootKey = () => ['BundleProducts'] as const;
export const useInfiniteBundleProductsQuery = <
      TData = InfiniteData<BundleProductsQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: BundleProductsQueryVariables,
      options: Omit<UseInfiniteQueryOptions<BundleProductsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<BundleProductsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<BundleProductsQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['BundleProducts.infinite', variables],
      queryFn: (metaData) => fetcher<BundleProductsQuery, BundleProductsQueryVariables>(client, BundleProductsDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteBundleProductsQuery.getKey = (variables: BundleProductsQueryVariables) => ['BundleProducts.infinite', variables];
useInfiniteBundleProductsQuery.getRootKey = () => ['BundleProducts.infinite'] as const;
useBundleProductsQuery.fetcher = (client: GraphQLClient, variables: BundleProductsQueryVariables, headers?: RequestInit['headers']) => fetcher<BundleProductsQuery, BundleProductsQueryVariables>(client, BundleProductsDocument, variables, headers);

export const ServiceGroupsDocument = new TypedDocumentString(`
    query ServiceGroups($serviceInstanceId: ServiceInstanceId!) {
  serviceGroups(serviceInstanceId: $serviceInstanceId) {
    id
    name
    users {
      id
      email
    }
  }
}
    `);

export const useServiceGroupsQuery = <
      TData = ServiceGroupsQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: ServiceGroupsQueryVariables,
      options?: Omit<UseQueryOptions<ServiceGroupsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<ServiceGroupsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<ServiceGroupsQuery, TError, TData>(
      {
    queryKey: ['ServiceGroups', variables],
    queryFn: fetcher<ServiceGroupsQuery, ServiceGroupsQueryVariables>(client, ServiceGroupsDocument, variables, headers),
    ...options
  }
    )};

useServiceGroupsQuery.getKey = (variables: ServiceGroupsQueryVariables) => ['ServiceGroups', variables];
useServiceGroupsQuery.getRootKey = () => ['ServiceGroups'] as const;
export const useInfiniteServiceGroupsQuery = <
      TData = InfiniteData<ServiceGroupsQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: ServiceGroupsQueryVariables,
      options: Omit<UseInfiniteQueryOptions<ServiceGroupsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<ServiceGroupsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<ServiceGroupsQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['ServiceGroups.infinite', variables],
      queryFn: (metaData) => fetcher<ServiceGroupsQuery, ServiceGroupsQueryVariables>(client, ServiceGroupsDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteServiceGroupsQuery.getKey = (variables: ServiceGroupsQueryVariables) => ['ServiceGroups.infinite', variables];
useInfiniteServiceGroupsQuery.getRootKey = () => ['ServiceGroups.infinite'] as const;
useServiceGroupsQuery.fetcher = (client: GraphQLClient, variables: ServiceGroupsQueryVariables, headers?: RequestInit['headers']) => fetcher<ServiceGroupsQuery, ServiceGroupsQueryVariables>(client, ServiceGroupsDocument, variables, headers);

export const ServiceInstancesListDocument = new TypedDocumentString(`
    query ServiceInstancesList($count: Int!, $orderBy: ServiceInstanceOrdering!, $orderMode: OrderingMode!, $filters: [ServiceInstanceFilter!], $searchTerm: String) {
  serviceInstances(
    first: $count
    orderBy: $orderBy
    orderMode: $orderMode
    filters: $filters
    searchTerm: $searchTerm
  ) {
    edges {
      node {
        id
        name
        service_definition {
          identifier
        }
      }
    }
  }
}
    `);

export const useServiceInstancesListQuery = <
      TData = ServiceInstancesListQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: ServiceInstancesListQueryVariables,
      options?: Omit<UseQueryOptions<ServiceInstancesListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<ServiceInstancesListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<ServiceInstancesListQuery, TError, TData>(
      {
    queryKey: ['ServiceInstancesList', variables],
    queryFn: fetcher<ServiceInstancesListQuery, ServiceInstancesListQueryVariables>(client, ServiceInstancesListDocument, variables, headers),
    ...options
  }
    )};

useServiceInstancesListQuery.getKey = (variables: ServiceInstancesListQueryVariables) => ['ServiceInstancesList', variables];
useServiceInstancesListQuery.getRootKey = () => ['ServiceInstancesList'] as const;
export const useInfiniteServiceInstancesListQuery = <
      TData = InfiniteData<ServiceInstancesListQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: ServiceInstancesListQueryVariables,
      options: Omit<UseInfiniteQueryOptions<ServiceInstancesListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<ServiceInstancesListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<ServiceInstancesListQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['ServiceInstancesList.infinite', variables],
      queryFn: (metaData) => fetcher<ServiceInstancesListQuery, ServiceInstancesListQueryVariables>(client, ServiceInstancesListDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteServiceInstancesListQuery.getKey = (variables: ServiceInstancesListQueryVariables) => ['ServiceInstancesList.infinite', variables];
useInfiniteServiceInstancesListQuery.getRootKey = () => ['ServiceInstancesList.infinite'] as const;
useServiceInstancesListQuery.fetcher = (client: GraphQLClient, variables: ServiceInstancesListQueryVariables, headers?: RequestInit['headers']) => fetcher<ServiceInstancesListQuery, ServiceInstancesListQueryVariables>(client, ServiceInstancesListDocument, variables, headers);

export const SeoServiceInstancesDocument = new TypedDocumentString(`
    query SeoServiceInstances {
  seoServiceInstances {
    ...SeoServiceInstanceItem
  }
}
    fragment SeoServiceInstanceItem on SeoServiceInstance {
  id
  name
  slug
  description
  logo_document_id
  illustration_document_id
  service_definition {
    identifier
  }
  tags
  links {
    url
    name
  }
}`);

export const useSeoServiceInstancesQuery = <
      TData = SeoServiceInstancesQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables?: SeoServiceInstancesQueryVariables,
      options?: Omit<UseQueryOptions<SeoServiceInstancesQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<SeoServiceInstancesQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<SeoServiceInstancesQuery, TError, TData>(
      {
    queryKey: variables === undefined ? ['SeoServiceInstances'] : ['SeoServiceInstances', variables],
    queryFn: fetcher<SeoServiceInstancesQuery, SeoServiceInstancesQueryVariables>(client, SeoServiceInstancesDocument, variables, headers),
    ...options
  }
    )};

useSeoServiceInstancesQuery.getKey = (variables?: SeoServiceInstancesQueryVariables) => variables === undefined ? ['SeoServiceInstances'] : ['SeoServiceInstances', variables];
useSeoServiceInstancesQuery.getRootKey = () => ['SeoServiceInstances'] as const;
export const useInfiniteSeoServiceInstancesQuery = <
      TData = InfiniteData<SeoServiceInstancesQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: SeoServiceInstancesQueryVariables,
      options: Omit<UseInfiniteQueryOptions<SeoServiceInstancesQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<SeoServiceInstancesQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<SeoServiceInstancesQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? variables === undefined ? ['SeoServiceInstances.infinite'] : ['SeoServiceInstances.infinite', variables],
      queryFn: (metaData) => fetcher<SeoServiceInstancesQuery, SeoServiceInstancesQueryVariables>(client, SeoServiceInstancesDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteSeoServiceInstancesQuery.getKey = (variables?: SeoServiceInstancesQueryVariables) => variables === undefined ? ['SeoServiceInstances.infinite'] : ['SeoServiceInstances.infinite', variables];
useInfiniteSeoServiceInstancesQuery.getRootKey = () => ['SeoServiceInstances.infinite'] as const;
useSeoServiceInstancesQuery.fetcher = (client: GraphQLClient, variables?: SeoServiceInstancesQueryVariables, headers?: RequestInit['headers']) => fetcher<SeoServiceInstancesQuery, SeoServiceInstancesQueryVariables>(client, SeoServiceInstancesDocument, variables, headers);

export const SeoServiceInstanceBySlugDocument = new TypedDocumentString(`
    query SeoServiceInstanceBySlug($slug: String!) {
  seoServiceInstance(slug: $slug) {
    ...SeoServiceInstanceItem
  }
}
    fragment SeoServiceInstanceItem on SeoServiceInstance {
  id
  name
  slug
  description
  logo_document_id
  illustration_document_id
  service_definition {
    identifier
  }
  tags
  links {
    url
    name
  }
}`);

export const useSeoServiceInstanceBySlugQuery = <
      TData = SeoServiceInstanceBySlugQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: SeoServiceInstanceBySlugQueryVariables,
      options?: Omit<UseQueryOptions<SeoServiceInstanceBySlugQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<SeoServiceInstanceBySlugQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<SeoServiceInstanceBySlugQuery, TError, TData>(
      {
    queryKey: ['SeoServiceInstanceBySlug', variables],
    queryFn: fetcher<SeoServiceInstanceBySlugQuery, SeoServiceInstanceBySlugQueryVariables>(client, SeoServiceInstanceBySlugDocument, variables, headers),
    ...options
  }
    )};

useSeoServiceInstanceBySlugQuery.getKey = (variables: SeoServiceInstanceBySlugQueryVariables) => ['SeoServiceInstanceBySlug', variables];
useSeoServiceInstanceBySlugQuery.getRootKey = () => ['SeoServiceInstanceBySlug'] as const;
export const useInfiniteSeoServiceInstanceBySlugQuery = <
      TData = InfiniteData<SeoServiceInstanceBySlugQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: SeoServiceInstanceBySlugQueryVariables,
      options: Omit<UseInfiniteQueryOptions<SeoServiceInstanceBySlugQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<SeoServiceInstanceBySlugQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<SeoServiceInstanceBySlugQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['SeoServiceInstanceBySlug.infinite', variables],
      queryFn: (metaData) => fetcher<SeoServiceInstanceBySlugQuery, SeoServiceInstanceBySlugQueryVariables>(client, SeoServiceInstanceBySlugDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteSeoServiceInstanceBySlugQuery.getKey = (variables: SeoServiceInstanceBySlugQueryVariables) => ['SeoServiceInstanceBySlug.infinite', variables];
useInfiniteSeoServiceInstanceBySlugQuery.getRootKey = () => ['SeoServiceInstanceBySlug.infinite'] as const;
useSeoServiceInstanceBySlugQuery.fetcher = (client: GraphQLClient, variables: SeoServiceInstanceBySlugQueryVariables, headers?: RequestInit['headers']) => fetcher<SeoServiceInstanceBySlugQuery, SeoServiceInstanceBySlugQueryVariables>(client, SeoServiceInstanceBySlugDocument, variables, headers);

export const ServiceInstanceLinksByTagsDocument = new TypedDocumentString(`
    query ServiceInstanceLinksByTags($tags: [ServiceInstanceTag!]!) {
  serviceInstanceLinksByTags(tags: $tags) {
    ...SeoServiceInstanceItem
  }
}
    fragment SeoServiceInstanceItem on SeoServiceInstance {
  id
  name
  slug
  description
  logo_document_id
  illustration_document_id
  service_definition {
    identifier
  }
  tags
  links {
    url
    name
  }
}`);

export const useServiceInstanceLinksByTagsQuery = <
      TData = ServiceInstanceLinksByTagsQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: ServiceInstanceLinksByTagsQueryVariables,
      options?: Omit<UseQueryOptions<ServiceInstanceLinksByTagsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<ServiceInstanceLinksByTagsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<ServiceInstanceLinksByTagsQuery, TError, TData>(
      {
    queryKey: ['ServiceInstanceLinksByTags', variables],
    queryFn: fetcher<ServiceInstanceLinksByTagsQuery, ServiceInstanceLinksByTagsQueryVariables>(client, ServiceInstanceLinksByTagsDocument, variables, headers),
    ...options
  }
    )};

useServiceInstanceLinksByTagsQuery.getKey = (variables: ServiceInstanceLinksByTagsQueryVariables) => ['ServiceInstanceLinksByTags', variables];
useServiceInstanceLinksByTagsQuery.getRootKey = () => ['ServiceInstanceLinksByTags'] as const;
export const useInfiniteServiceInstanceLinksByTagsQuery = <
      TData = InfiniteData<ServiceInstanceLinksByTagsQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: ServiceInstanceLinksByTagsQueryVariables,
      options: Omit<UseInfiniteQueryOptions<ServiceInstanceLinksByTagsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<ServiceInstanceLinksByTagsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<ServiceInstanceLinksByTagsQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['ServiceInstanceLinksByTags.infinite', variables],
      queryFn: (metaData) => fetcher<ServiceInstanceLinksByTagsQuery, ServiceInstanceLinksByTagsQueryVariables>(client, ServiceInstanceLinksByTagsDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteServiceInstanceLinksByTagsQuery.getKey = (variables: ServiceInstanceLinksByTagsQueryVariables) => ['ServiceInstanceLinksByTags.infinite', variables];
useInfiniteServiceInstanceLinksByTagsQuery.getRootKey = () => ['ServiceInstanceLinksByTags.infinite'] as const;
useServiceInstanceLinksByTagsQuery.fetcher = (client: GraphQLClient, variables: ServiceInstanceLinksByTagsQueryVariables, headers?: RequestInit['headers']) => fetcher<ServiceInstanceLinksByTagsQuery, ServiceInstanceLinksByTagsQueryVariables>(client, ServiceInstanceLinksByTagsDocument, variables, headers);

export const ServiceInstanceSeoMetadataByIdDocument = new TypedDocumentString(`
    query ServiceInstanceSeoMetadataById($service_instance_id: ServiceInstanceId!) {
  seoServiceInstanceMetadata(service_instance_id: $service_instance_id) {
    ...SeoServiceInstanceMetadataItem
  }
}
    fragment SeoServiceInstanceMetadataItem on SeoServiceInstanceMetadata {
  service_instance_id
  language
  meta_title
  meta_description
}`);

export const useServiceInstanceSeoMetadataByIdQuery = <
      TData = ServiceInstanceSeoMetadataByIdQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: ServiceInstanceSeoMetadataByIdQueryVariables,
      options?: Omit<UseQueryOptions<ServiceInstanceSeoMetadataByIdQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<ServiceInstanceSeoMetadataByIdQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<ServiceInstanceSeoMetadataByIdQuery, TError, TData>(
      {
    queryKey: ['ServiceInstanceSeoMetadataById', variables],
    queryFn: fetcher<ServiceInstanceSeoMetadataByIdQuery, ServiceInstanceSeoMetadataByIdQueryVariables>(client, ServiceInstanceSeoMetadataByIdDocument, variables, headers),
    ...options
  }
    )};

useServiceInstanceSeoMetadataByIdQuery.getKey = (variables: ServiceInstanceSeoMetadataByIdQueryVariables) => ['ServiceInstanceSeoMetadataById', variables];
useServiceInstanceSeoMetadataByIdQuery.getRootKey = () => ['ServiceInstanceSeoMetadataById'] as const;
export const useInfiniteServiceInstanceSeoMetadataByIdQuery = <
      TData = InfiniteData<ServiceInstanceSeoMetadataByIdQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: ServiceInstanceSeoMetadataByIdQueryVariables,
      options: Omit<UseInfiniteQueryOptions<ServiceInstanceSeoMetadataByIdQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<ServiceInstanceSeoMetadataByIdQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<ServiceInstanceSeoMetadataByIdQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['ServiceInstanceSeoMetadataById.infinite', variables],
      queryFn: (metaData) => fetcher<ServiceInstanceSeoMetadataByIdQuery, ServiceInstanceSeoMetadataByIdQueryVariables>(client, ServiceInstanceSeoMetadataByIdDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteServiceInstanceSeoMetadataByIdQuery.getKey = (variables: ServiceInstanceSeoMetadataByIdQueryVariables) => ['ServiceInstanceSeoMetadataById.infinite', variables];
useInfiniteServiceInstanceSeoMetadataByIdQuery.getRootKey = () => ['ServiceInstanceSeoMetadataById.infinite'] as const;
useServiceInstanceSeoMetadataByIdQuery.fetcher = (client: GraphQLClient, variables: ServiceInstanceSeoMetadataByIdQueryVariables, headers?: RequestInit['headers']) => fetcher<ServiceInstanceSeoMetadataByIdQuery, ServiceInstanceSeoMetadataByIdQueryVariables>(client, ServiceInstanceSeoMetadataByIdDocument, variables, headers);

export const ServiceInstanceByIdDocument = new TypedDocumentString(`
    query ServiceInstanceById($service_instance_id: ServiceInstanceId!) {
  serviceInstanceById(service_instance_id: $service_instance_id) {
    ...ServiceInstanceItem
  }
}
    fragment ServiceInstanceItem on ServiceInstance {
  id
  name
  description
  slug
  capabilities
  service_definition {
    identifier
  }
}`);

export const useServiceInstanceByIdQuery = <
      TData = ServiceInstanceByIdQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: ServiceInstanceByIdQueryVariables,
      options?: Omit<UseQueryOptions<ServiceInstanceByIdQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<ServiceInstanceByIdQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<ServiceInstanceByIdQuery, TError, TData>(
      {
    queryKey: ['ServiceInstanceById', variables],
    queryFn: fetcher<ServiceInstanceByIdQuery, ServiceInstanceByIdQueryVariables>(client, ServiceInstanceByIdDocument, variables, headers),
    ...options
  }
    )};

useServiceInstanceByIdQuery.getKey = (variables: ServiceInstanceByIdQueryVariables) => ['ServiceInstanceById', variables];
useServiceInstanceByIdQuery.getRootKey = () => ['ServiceInstanceById'] as const;
export const useInfiniteServiceInstanceByIdQuery = <
      TData = InfiniteData<ServiceInstanceByIdQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: ServiceInstanceByIdQueryVariables,
      options: Omit<UseInfiniteQueryOptions<ServiceInstanceByIdQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<ServiceInstanceByIdQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<ServiceInstanceByIdQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['ServiceInstanceById.infinite', variables],
      queryFn: (metaData) => fetcher<ServiceInstanceByIdQuery, ServiceInstanceByIdQueryVariables>(client, ServiceInstanceByIdDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteServiceInstanceByIdQuery.getKey = (variables: ServiceInstanceByIdQueryVariables) => ['ServiceInstanceById.infinite', variables];
useInfiniteServiceInstanceByIdQuery.getRootKey = () => ['ServiceInstanceById.infinite'] as const;
useServiceInstanceByIdQuery.fetcher = (client: GraphQLClient, variables: ServiceInstanceByIdQueryVariables, headers?: RequestInit['headers']) => fetcher<ServiceInstanceByIdQuery, ServiceInstanceByIdQueryVariables>(client, ServiceInstanceByIdDocument, variables, headers);

export const ServiceInstanceWithCapabilitiesByIdDocument = new TypedDocumentString(`
    query ServiceInstanceWithCapabilitiesById($service_instance_id: ServiceInstanceId!) {
  serviceInstanceById(service_instance_id: $service_instance_id) {
    ...ServiceInstanceWithCapabilitiesItem
  }
}
    fragment ServiceInstanceWithCapabilitiesItem on ServiceInstance {
  id
  name
  description
  tags
  service_definition {
    service_capability {
      id
      description
      name
    }
  }
}`);

export const useServiceInstanceWithCapabilitiesByIdQuery = <
      TData = ServiceInstanceWithCapabilitiesByIdQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: ServiceInstanceWithCapabilitiesByIdQueryVariables,
      options?: Omit<UseQueryOptions<ServiceInstanceWithCapabilitiesByIdQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<ServiceInstanceWithCapabilitiesByIdQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<ServiceInstanceWithCapabilitiesByIdQuery, TError, TData>(
      {
    queryKey: ['ServiceInstanceWithCapabilitiesById', variables],
    queryFn: fetcher<ServiceInstanceWithCapabilitiesByIdQuery, ServiceInstanceWithCapabilitiesByIdQueryVariables>(client, ServiceInstanceWithCapabilitiesByIdDocument, variables, headers),
    ...options
  }
    )};

useServiceInstanceWithCapabilitiesByIdQuery.getKey = (variables: ServiceInstanceWithCapabilitiesByIdQueryVariables) => ['ServiceInstanceWithCapabilitiesById', variables];
useServiceInstanceWithCapabilitiesByIdQuery.getRootKey = () => ['ServiceInstanceWithCapabilitiesById'] as const;
export const useInfiniteServiceInstanceWithCapabilitiesByIdQuery = <
      TData = InfiniteData<ServiceInstanceWithCapabilitiesByIdQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: ServiceInstanceWithCapabilitiesByIdQueryVariables,
      options: Omit<UseInfiniteQueryOptions<ServiceInstanceWithCapabilitiesByIdQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<ServiceInstanceWithCapabilitiesByIdQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<ServiceInstanceWithCapabilitiesByIdQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['ServiceInstanceWithCapabilitiesById.infinite', variables],
      queryFn: (metaData) => fetcher<ServiceInstanceWithCapabilitiesByIdQuery, ServiceInstanceWithCapabilitiesByIdQueryVariables>(client, ServiceInstanceWithCapabilitiesByIdDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteServiceInstanceWithCapabilitiesByIdQuery.getKey = (variables: ServiceInstanceWithCapabilitiesByIdQueryVariables) => ['ServiceInstanceWithCapabilitiesById.infinite', variables];
useInfiniteServiceInstanceWithCapabilitiesByIdQuery.getRootKey = () => ['ServiceInstanceWithCapabilitiesById.infinite'] as const;
useServiceInstanceWithCapabilitiesByIdQuery.fetcher = (client: GraphQLClient, variables: ServiceInstanceWithCapabilitiesByIdQueryVariables, headers?: RequestInit['headers']) => fetcher<ServiceInstanceWithCapabilitiesByIdQuery, ServiceInstanceWithCapabilitiesByIdQueryVariables>(client, ServiceInstanceWithCapabilitiesByIdDocument, variables, headers);

export const AdminServiceInstancesListDocument = new TypedDocumentString(`
    query AdminServiceInstancesList($count: Int!, $orderBy: ServiceInstanceOrdering!, $orderMode: OrderingMode!, $filters: [ServiceInstanceFilter!], $searchTerm: String, $includeInaccessible: Boolean) {
  serviceInstances(
    first: $count
    orderBy: $orderBy
    orderMode: $orderMode
    filters: $filters
    searchTerm: $searchTerm
    includeInaccessible: $includeInaccessible
  ) {
    edges {
      node {
        ...AdminServiceInstanceItem
      }
    }
  }
}
    fragment AdminServiceInstanceItem on ServiceInstance {
  id
  name
  description
  creation_status
  capabilities
  public
  tags
  links {
    name
    url
  }
  service_definition {
    id
    name
    identifier
  }
  logo_document_id
  illustration_document_id
  slug
  ordering
}`);

export const useAdminServiceInstancesListQuery = <
      TData = AdminServiceInstancesListQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: AdminServiceInstancesListQueryVariables,
      options?: Omit<UseQueryOptions<AdminServiceInstancesListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<AdminServiceInstancesListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<AdminServiceInstancesListQuery, TError, TData>(
      {
    queryKey: ['AdminServiceInstancesList', variables],
    queryFn: fetcher<AdminServiceInstancesListQuery, AdminServiceInstancesListQueryVariables>(client, AdminServiceInstancesListDocument, variables, headers),
    ...options
  }
    )};

useAdminServiceInstancesListQuery.getKey = (variables: AdminServiceInstancesListQueryVariables) => ['AdminServiceInstancesList', variables];
useAdminServiceInstancesListQuery.getRootKey = () => ['AdminServiceInstancesList'] as const;
export const useInfiniteAdminServiceInstancesListQuery = <
      TData = InfiniteData<AdminServiceInstancesListQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: AdminServiceInstancesListQueryVariables,
      options: Omit<UseInfiniteQueryOptions<AdminServiceInstancesListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<AdminServiceInstancesListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<AdminServiceInstancesListQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['AdminServiceInstancesList.infinite', variables],
      queryFn: (metaData) => fetcher<AdminServiceInstancesListQuery, AdminServiceInstancesListQueryVariables>(client, AdminServiceInstancesListDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteAdminServiceInstancesListQuery.getKey = (variables: AdminServiceInstancesListQueryVariables) => ['AdminServiceInstancesList.infinite', variables];
useInfiniteAdminServiceInstancesListQuery.getRootKey = () => ['AdminServiceInstancesList.infinite'] as const;
useAdminServiceInstancesListQuery.fetcher = (client: GraphQLClient, variables: AdminServiceInstancesListQueryVariables, headers?: RequestInit['headers']) => fetcher<AdminServiceInstancesListQuery, AdminServiceInstancesListQueryVariables>(client, AdminServiceInstancesListDocument, variables, headers);

export const EditSeoServiceInstanceMetadataDocument = new TypedDocumentString(`
    mutation EditSeoServiceInstanceMetadata($service_instance_id: ServiceInstanceId!, $language: Locale!, $input: EditSeoServiceInstanceInput!) {
  editSeoServiceInstance(
    service_instance_id: $service_instance_id
    language: $language
    input: $input
  ) {
    service_instance_id
    language
    meta_title
    meta_description
  }
}
    `);

export const useEditSeoServiceInstanceMetadataMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<EditSeoServiceInstanceMetadataMutation, TError, EditSeoServiceInstanceMetadataMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<EditSeoServiceInstanceMetadataMutation, TError, EditSeoServiceInstanceMetadataMutationVariables, TContext>(
      {
    mutationKey: ['EditSeoServiceInstanceMetadata'],
    mutationFn: (variables?: EditSeoServiceInstanceMetadataMutationVariables) => fetcher<EditSeoServiceInstanceMetadataMutation, EditSeoServiceInstanceMetadataMutationVariables>(client, EditSeoServiceInstanceMetadataDocument, variables, headers)(),
    ...options
  }
    )};

useEditSeoServiceInstanceMetadataMutation.getKey = () => ['EditSeoServiceInstanceMetadata'];
useEditSeoServiceInstanceMetadataMutation.getRootKey = () => ['EditSeoServiceInstanceMetadata'] as const;
useEditSeoServiceInstanceMetadataMutation.fetcher = (client: GraphQLClient, variables: EditSeoServiceInstanceMetadataMutationVariables, headers?: RequestInit['headers']) => fetcher<EditSeoServiceInstanceMetadataMutation, EditSeoServiceInstanceMetadataMutationVariables>(client, EditSeoServiceInstanceMetadataDocument, variables, headers);

export const UpdatePlatformServiceMetadataDocument = new TypedDocumentString(`
    mutation UpdatePlatformServiceMetadata($input: UpdatePlatformServiceMetadataInput!) {
  updatePlatformServiceMetadata(input: $input) {
    id
    title
  }
}
    `);

export const useUpdatePlatformServiceMetadataMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<UpdatePlatformServiceMetadataMutation, TError, UpdatePlatformServiceMetadataMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<UpdatePlatformServiceMetadataMutation, TError, UpdatePlatformServiceMetadataMutationVariables, TContext>(
      {
    mutationKey: ['UpdatePlatformServiceMetadata'],
    mutationFn: (variables?: UpdatePlatformServiceMetadataMutationVariables) => fetcher<UpdatePlatformServiceMetadataMutation, UpdatePlatformServiceMetadataMutationVariables>(client, UpdatePlatformServiceMetadataDocument, variables, headers)(),
    ...options
  }
    )};

useUpdatePlatformServiceMetadataMutation.getKey = () => ['UpdatePlatformServiceMetadata'];
useUpdatePlatformServiceMetadataMutation.getRootKey = () => ['UpdatePlatformServiceMetadata'] as const;
useUpdatePlatformServiceMetadataMutation.fetcher = (client: GraphQLClient, variables: UpdatePlatformServiceMetadataMutationVariables, headers?: RequestInit['headers']) => fetcher<UpdatePlatformServiceMetadataMutation, UpdatePlatformServiceMetadataMutationVariables>(client, UpdatePlatformServiceMetadataDocument, variables, headers);

export const AddServicePictureDocument = new TypedDocumentString(`
    mutation AddServicePicture($serviceInstanceId: ServiceInstanceId!, $document: Upload, $isLogo: Boolean!) {
  addServicePicture(
    serviceInstanceId: $serviceInstanceId
    document: $document
    isLogo: $isLogo
  ) {
    id
    name
  }
}
    `);

export const useAddServicePictureMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<AddServicePictureMutation, TError, AddServicePictureMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<AddServicePictureMutation, TError, AddServicePictureMutationVariables, TContext>(
      {
    mutationKey: ['AddServicePicture'],
    mutationFn: (variables?: AddServicePictureMutationVariables) => fetcher<AddServicePictureMutation, AddServicePictureMutationVariables>(client, AddServicePictureDocument, variables, headers)(),
    ...options
  }
    )};

useAddServicePictureMutation.getKey = () => ['AddServicePicture'];
useAddServicePictureMutation.getRootKey = () => ['AddServicePicture'] as const;
useAddServicePictureMutation.fetcher = (client: GraphQLClient, variables: AddServicePictureMutationVariables, headers?: RequestInit['headers']) => fetcher<AddServicePictureMutation, AddServicePictureMutationVariables>(client, AddServicePictureDocument, variables, headers);

export const ServiceUserCapabilitiesDocument = new TypedDocumentString(`
    query ServiceUserCapabilities($service_instance_id: ServiceInstanceId!) {
  userServiceCapabilities(service_instance_id: $service_instance_id) {
    subscription_id
    userServiceCapabilities {
      id
      user_service_id
      generic_service_capability {
        id
        name
      }
      subscription_capability {
        id
        service_capability {
          name
          id
        }
      }
    }
  }
}
    `);

export const useServiceUserCapabilitiesQuery = <
      TData = ServiceUserCapabilitiesQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: ServiceUserCapabilitiesQueryVariables,
      options?: Omit<UseQueryOptions<ServiceUserCapabilitiesQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<ServiceUserCapabilitiesQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<ServiceUserCapabilitiesQuery, TError, TData>(
      {
    queryKey: ['ServiceUserCapabilities', variables],
    queryFn: fetcher<ServiceUserCapabilitiesQuery, ServiceUserCapabilitiesQueryVariables>(client, ServiceUserCapabilitiesDocument, variables, headers),
    ...options
  }
    )};

useServiceUserCapabilitiesQuery.getKey = (variables: ServiceUserCapabilitiesQueryVariables) => ['ServiceUserCapabilities', variables];
useServiceUserCapabilitiesQuery.getRootKey = () => ['ServiceUserCapabilities'] as const;
export const useInfiniteServiceUserCapabilitiesQuery = <
      TData = InfiniteData<ServiceUserCapabilitiesQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: ServiceUserCapabilitiesQueryVariables,
      options: Omit<UseInfiniteQueryOptions<ServiceUserCapabilitiesQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<ServiceUserCapabilitiesQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<ServiceUserCapabilitiesQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['ServiceUserCapabilities.infinite', variables],
      queryFn: (metaData) => fetcher<ServiceUserCapabilitiesQuery, ServiceUserCapabilitiesQueryVariables>(client, ServiceUserCapabilitiesDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteServiceUserCapabilitiesQuery.getKey = (variables: ServiceUserCapabilitiesQueryVariables) => ['ServiceUserCapabilities.infinite', variables];
useInfiniteServiceUserCapabilitiesQuery.getRootKey = () => ['ServiceUserCapabilities.infinite'] as const;
useServiceUserCapabilitiesQuery.fetcher = (client: GraphQLClient, variables: ServiceUserCapabilitiesQueryVariables, headers?: RequestInit['headers']) => fetcher<ServiceUserCapabilitiesQuery, ServiceUserCapabilitiesQueryVariables>(client, ServiceUserCapabilitiesDocument, variables, headers);

export const SettingsDocument = new TypedDocumentString(`
    query Settings {
  settings {
    platform_providers {
      name
      provider
      type
    }
    environment
    base_url_front
    platform_feature_flags
  }
}
    `);

export const useSettingsQuery = <
      TData = SettingsQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables?: SettingsQueryVariables,
      options?: Omit<UseQueryOptions<SettingsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<SettingsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<SettingsQuery, TError, TData>(
      {
    queryKey: variables === undefined ? ['Settings'] : ['Settings', variables],
    queryFn: fetcher<SettingsQuery, SettingsQueryVariables>(client, SettingsDocument, variables, headers),
    ...options
  }
    )};

useSettingsQuery.getKey = (variables?: SettingsQueryVariables) => variables === undefined ? ['Settings'] : ['Settings', variables];
useSettingsQuery.getRootKey = () => ['Settings'] as const;
export const useInfiniteSettingsQuery = <
      TData = InfiniteData<SettingsQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: SettingsQueryVariables,
      options: Omit<UseInfiniteQueryOptions<SettingsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<SettingsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<SettingsQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? variables === undefined ? ['Settings.infinite'] : ['Settings.infinite', variables],
      queryFn: (metaData) => fetcher<SettingsQuery, SettingsQueryVariables>(client, SettingsDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteSettingsQuery.getKey = (variables?: SettingsQueryVariables) => variables === undefined ? ['Settings.infinite'] : ['Settings.infinite', variables];
useInfiniteSettingsQuery.getRootKey = () => ['Settings.infinite'] as const;
useSettingsQuery.fetcher = (client: GraphQLClient, variables?: SettingsQueryVariables, headers?: RequestInit['headers']) => fetcher<SettingsQuery, SettingsQueryVariables>(client, SettingsDocument, variables, headers);

export const ServerSettingsDocument = new TypedDocumentString(`
    query ServerSettings {
  settings {
    platform_providers {
      provider
    }
    base_url_front
    platform_feature_flags
  }
}
    `);

export const useServerSettingsQuery = <
      TData = ServerSettingsQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables?: ServerSettingsQueryVariables,
      options?: Omit<UseQueryOptions<ServerSettingsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<ServerSettingsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<ServerSettingsQuery, TError, TData>(
      {
    queryKey: variables === undefined ? ['ServerSettings'] : ['ServerSettings', variables],
    queryFn: fetcher<ServerSettingsQuery, ServerSettingsQueryVariables>(client, ServerSettingsDocument, variables, headers),
    ...options
  }
    )};

useServerSettingsQuery.getKey = (variables?: ServerSettingsQueryVariables) => variables === undefined ? ['ServerSettings'] : ['ServerSettings', variables];
useServerSettingsQuery.getRootKey = () => ['ServerSettings'] as const;
export const useInfiniteServerSettingsQuery = <
      TData = InfiniteData<ServerSettingsQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: ServerSettingsQueryVariables,
      options: Omit<UseInfiniteQueryOptions<ServerSettingsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<ServerSettingsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<ServerSettingsQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? variables === undefined ? ['ServerSettings.infinite'] : ['ServerSettings.infinite', variables],
      queryFn: (metaData) => fetcher<ServerSettingsQuery, ServerSettingsQueryVariables>(client, ServerSettingsDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteServerSettingsQuery.getKey = (variables?: ServerSettingsQueryVariables) => variables === undefined ? ['ServerSettings.infinite'] : ['ServerSettings.infinite', variables];
useInfiniteServerSettingsQuery.getRootKey = () => ['ServerSettings.infinite'] as const;
useServerSettingsQuery.fetcher = (client: GraphQLClient, variables?: ServerSettingsQueryVariables, headers?: RequestInit['headers']) => fetcher<ServerSettingsQuery, ServerSettingsQueryVariables>(client, ServerSettingsDocument, variables, headers);

export const SolutionCategoryAddDocument = new TypedDocumentString(`
    mutation SolutionCategoryAdd($input: AddSolutionCategoryInput!) {
  addSolutionCategory(input: $input) {
    ...SolutionCategoryRow
  }
}
    fragment SolutionCategoryRow on SolutionCategory {
  id
  name
  product
}`);

export const useSolutionCategoryAddMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<SolutionCategoryAddMutation, TError, SolutionCategoryAddMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<SolutionCategoryAddMutation, TError, SolutionCategoryAddMutationVariables, TContext>(
      {
    mutationKey: ['SolutionCategoryAdd'],
    mutationFn: (variables?: SolutionCategoryAddMutationVariables) => fetcher<SolutionCategoryAddMutation, SolutionCategoryAddMutationVariables>(client, SolutionCategoryAddDocument, variables, headers)(),
    ...options
  }
    )};

useSolutionCategoryAddMutation.getKey = () => ['SolutionCategoryAdd'];
useSolutionCategoryAddMutation.getRootKey = () => ['SolutionCategoryAdd'] as const;
useSolutionCategoryAddMutation.fetcher = (client: GraphQLClient, variables: SolutionCategoryAddMutationVariables, headers?: RequestInit['headers']) => fetcher<SolutionCategoryAddMutation, SolutionCategoryAddMutationVariables>(client, SolutionCategoryAddDocument, variables, headers);

export const SolutionCategoryEditDocument = new TypedDocumentString(`
    mutation SolutionCategoryEdit($id: ID!, $input: EditSolutionCategoryInput!) {
  editSolutionCategory(id: $id, input: $input) {
    ...SolutionCategoryRow
  }
}
    fragment SolutionCategoryRow on SolutionCategory {
  id
  name
  product
}`);

export const useSolutionCategoryEditMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<SolutionCategoryEditMutation, TError, SolutionCategoryEditMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<SolutionCategoryEditMutation, TError, SolutionCategoryEditMutationVariables, TContext>(
      {
    mutationKey: ['SolutionCategoryEdit'],
    mutationFn: (variables?: SolutionCategoryEditMutationVariables) => fetcher<SolutionCategoryEditMutation, SolutionCategoryEditMutationVariables>(client, SolutionCategoryEditDocument, variables, headers)(),
    ...options
  }
    )};

useSolutionCategoryEditMutation.getKey = () => ['SolutionCategoryEdit'];
useSolutionCategoryEditMutation.getRootKey = () => ['SolutionCategoryEdit'] as const;
useSolutionCategoryEditMutation.fetcher = (client: GraphQLClient, variables: SolutionCategoryEditMutationVariables, headers?: RequestInit['headers']) => fetcher<SolutionCategoryEditMutation, SolutionCategoryEditMutationVariables>(client, SolutionCategoryEditDocument, variables, headers);

export const SolutionCategoryDeleteDocument = new TypedDocumentString(`
    mutation SolutionCategoryDelete($id: ID!) {
  deleteSolutionCategory(id: $id) {
    id
  }
}
    `);

export const useSolutionCategoryDeleteMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<SolutionCategoryDeleteMutation, TError, SolutionCategoryDeleteMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<SolutionCategoryDeleteMutation, TError, SolutionCategoryDeleteMutationVariables, TContext>(
      {
    mutationKey: ['SolutionCategoryDelete'],
    mutationFn: (variables?: SolutionCategoryDeleteMutationVariables) => fetcher<SolutionCategoryDeleteMutation, SolutionCategoryDeleteMutationVariables>(client, SolutionCategoryDeleteDocument, variables, headers)(),
    ...options
  }
    )};

useSolutionCategoryDeleteMutation.getKey = () => ['SolutionCategoryDelete'];
useSolutionCategoryDeleteMutation.getRootKey = () => ['SolutionCategoryDelete'] as const;
useSolutionCategoryDeleteMutation.fetcher = (client: GraphQLClient, variables: SolutionCategoryDeleteMutationVariables, headers?: RequestInit['headers']) => fetcher<SolutionCategoryDeleteMutation, SolutionCategoryDeleteMutationVariables>(client, SolutionCategoryDeleteDocument, variables, headers);

export const SolutionCategoriesListDocument = new TypedDocumentString(`
    query SolutionCategoriesList($count: Int!, $cursor: ID, $orderBy: SolutionCategoryOrdering!, $orderMode: OrderingMode!, $product: FiligranProduct) {
  solutionCategories(
    first: $count
    after: $cursor
    orderBy: $orderBy
    orderMode: $orderMode
    product: $product
  ) {
    totalCount
    edges {
      node {
        id
        name
        product
      }
    }
  }
}
    `);

export const useSolutionCategoriesListQuery = <
      TData = SolutionCategoriesListQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: SolutionCategoriesListQueryVariables,
      options?: Omit<UseQueryOptions<SolutionCategoriesListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<SolutionCategoriesListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<SolutionCategoriesListQuery, TError, TData>(
      {
    queryKey: ['SolutionCategoriesList', variables],
    queryFn: fetcher<SolutionCategoriesListQuery, SolutionCategoriesListQueryVariables>(client, SolutionCategoriesListDocument, variables, headers),
    ...options
  }
    )};

useSolutionCategoriesListQuery.getKey = (variables: SolutionCategoriesListQueryVariables) => ['SolutionCategoriesList', variables];
useSolutionCategoriesListQuery.getRootKey = () => ['SolutionCategoriesList'] as const;
export const useInfiniteSolutionCategoriesListQuery = <
      TData = InfiniteData<SolutionCategoriesListQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: SolutionCategoriesListQueryVariables,
      options: Omit<UseInfiniteQueryOptions<SolutionCategoriesListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<SolutionCategoriesListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<SolutionCategoriesListQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['SolutionCategoriesList.infinite', variables],
      queryFn: (metaData) => fetcher<SolutionCategoriesListQuery, SolutionCategoriesListQueryVariables>(client, SolutionCategoriesListDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteSolutionCategoriesListQuery.getKey = (variables: SolutionCategoriesListQueryVariables) => ['SolutionCategoriesList.infinite', variables];
useInfiniteSolutionCategoriesListQuery.getRootKey = () => ['SolutionCategoriesList.infinite'] as const;
useSolutionCategoriesListQuery.fetcher = (client: GraphQLClient, variables: SolutionCategoriesListQueryVariables, headers?: RequestInit['headers']) => fetcher<SolutionCategoriesListQuery, SolutionCategoriesListQueryVariables>(client, SolutionCategoriesListDocument, variables, headers);

export const CreateSubscriptionsDocument = new TypedDocumentString(`
    mutation CreateSubscriptions($input: CreateSubscriptionsInput!) {
  createSubscriptions(input: $input) {
    id
  }
}
    `);

export const useCreateSubscriptionsMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<CreateSubscriptionsMutation, TError, CreateSubscriptionsMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<CreateSubscriptionsMutation, TError, CreateSubscriptionsMutationVariables, TContext>(
      {
    mutationKey: ['CreateSubscriptions'],
    mutationFn: (variables?: CreateSubscriptionsMutationVariables) => fetcher<CreateSubscriptionsMutation, CreateSubscriptionsMutationVariables>(client, CreateSubscriptionsDocument, variables, headers)(),
    ...options
  }
    )};

useCreateSubscriptionsMutation.getKey = () => ['CreateSubscriptions'];
useCreateSubscriptionsMutation.getRootKey = () => ['CreateSubscriptions'] as const;
useCreateSubscriptionsMutation.fetcher = (client: GraphQLClient, variables: CreateSubscriptionsMutationVariables, headers?: RequestInit['headers']) => fetcher<CreateSubscriptionsMutation, CreateSubscriptionsMutationVariables>(client, CreateSubscriptionsDocument, variables, headers);

export const UpdateSubscriptionDocument = new TypedDocumentString(`
    mutation UpdateSubscription($subscription_id: SubscriptionId!, $input: UpdateSubscriptionInput!) {
  updateSubscription(subscription_id: $subscription_id, input: $input) {
    id
  }
}
    `);

export const useUpdateSubscriptionMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<UpdateSubscriptionMutation, TError, UpdateSubscriptionMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<UpdateSubscriptionMutation, TError, UpdateSubscriptionMutationVariables, TContext>(
      {
    mutationKey: ['UpdateSubscription'],
    mutationFn: (variables?: UpdateSubscriptionMutationVariables) => fetcher<UpdateSubscriptionMutation, UpdateSubscriptionMutationVariables>(client, UpdateSubscriptionDocument, variables, headers)(),
    ...options
  }
    )};

useUpdateSubscriptionMutation.getKey = () => ['UpdateSubscription'];
useUpdateSubscriptionMutation.getRootKey = () => ['UpdateSubscription'] as const;
useUpdateSubscriptionMutation.fetcher = (client: GraphQLClient, variables: UpdateSubscriptionMutationVariables, headers?: RequestInit['headers']) => fetcher<UpdateSubscriptionMutation, UpdateSubscriptionMutationVariables>(client, UpdateSubscriptionDocument, variables, headers);

export const DeleteSubscriptionsDocument = new TypedDocumentString(`
    mutation DeleteSubscriptions($subscription_ids: [SubscriptionId!]!) {
  deleteSubscriptions(subscription_ids: $subscription_ids) {
    id
  }
}
    `);

export const useDeleteSubscriptionsMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<DeleteSubscriptionsMutation, TError, DeleteSubscriptionsMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<DeleteSubscriptionsMutation, TError, DeleteSubscriptionsMutationVariables, TContext>(
      {
    mutationKey: ['DeleteSubscriptions'],
    mutationFn: (variables?: DeleteSubscriptionsMutationVariables) => fetcher<DeleteSubscriptionsMutation, DeleteSubscriptionsMutationVariables>(client, DeleteSubscriptionsDocument, variables, headers)(),
    ...options
  }
    )};

useDeleteSubscriptionsMutation.getKey = () => ['DeleteSubscriptions'];
useDeleteSubscriptionsMutation.getRootKey = () => ['DeleteSubscriptions'] as const;
useDeleteSubscriptionsMutation.fetcher = (client: GraphQLClient, variables: DeleteSubscriptionsMutationVariables, headers?: RequestInit['headers']) => fetcher<DeleteSubscriptionsMutation, DeleteSubscriptionsMutationVariables>(client, DeleteSubscriptionsDocument, variables, headers);

export const AddSubscriptionCapabilityDocument = new TypedDocumentString(`
    mutation AddSubscriptionCapability($input: AddSubscriptionCapabilityInput!) {
  addSubscriptionCapability(input: $input) {
    id
  }
}
    `);

export const useAddSubscriptionCapabilityMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<AddSubscriptionCapabilityMutation, TError, AddSubscriptionCapabilityMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<AddSubscriptionCapabilityMutation, TError, AddSubscriptionCapabilityMutationVariables, TContext>(
      {
    mutationKey: ['AddSubscriptionCapability'],
    mutationFn: (variables?: AddSubscriptionCapabilityMutationVariables) => fetcher<AddSubscriptionCapabilityMutation, AddSubscriptionCapabilityMutationVariables>(client, AddSubscriptionCapabilityDocument, variables, headers)(),
    ...options
  }
    )};

useAddSubscriptionCapabilityMutation.getKey = () => ['AddSubscriptionCapability'];
useAddSubscriptionCapabilityMutation.getRootKey = () => ['AddSubscriptionCapability'] as const;
useAddSubscriptionCapabilityMutation.fetcher = (client: GraphQLClient, variables: AddSubscriptionCapabilityMutationVariables, headers?: RequestInit['headers']) => fetcher<AddSubscriptionCapabilityMutation, AddSubscriptionCapabilityMutationVariables>(client, AddSubscriptionCapabilityDocument, variables, headers);

export const SubscriptionsListDocument = new TypedDocumentString(`
    query SubscriptionsList($count: Int!, $cursor: ID, $orderBy: SubscriptionOrdering!, $orderMode: OrderingMode!, $filters: [SubscriptionFilter!], $searchTerm: String) {
  subscriptions(
    first: $count
    after: $cursor
    orderBy: $orderBy
    orderMode: $orderMode
    searchTerm: $searchTerm
    filters: $filters
  ) {
    totalCount
    edges {
      node {
        ...SubscriptionItem
      }
    }
  }
}
    fragment SubscriptionItem on SubscriptionModel {
  id
  organization {
    name
    id
    personal_space
  }
  subscription_capability {
    id
    service_capability {
      id
      description
      name
    }
  }
  service_instance {
    id
    name
  }
  start_date
  end_date
}`);

export const useSubscriptionsListQuery = <
      TData = SubscriptionsListQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: SubscriptionsListQueryVariables,
      options?: Omit<UseQueryOptions<SubscriptionsListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<SubscriptionsListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<SubscriptionsListQuery, TError, TData>(
      {
    queryKey: ['SubscriptionsList', variables],
    queryFn: fetcher<SubscriptionsListQuery, SubscriptionsListQueryVariables>(client, SubscriptionsListDocument, variables, headers),
    ...options
  }
    )};

useSubscriptionsListQuery.getKey = (variables: SubscriptionsListQueryVariables) => ['SubscriptionsList', variables];
useSubscriptionsListQuery.getRootKey = () => ['SubscriptionsList'] as const;
export const useInfiniteSubscriptionsListQuery = <
      TData = InfiniteData<SubscriptionsListQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: SubscriptionsListQueryVariables,
      options: Omit<UseInfiniteQueryOptions<SubscriptionsListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<SubscriptionsListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<SubscriptionsListQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['SubscriptionsList.infinite', variables],
      queryFn: (metaData) => fetcher<SubscriptionsListQuery, SubscriptionsListQueryVariables>(client, SubscriptionsListDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteSubscriptionsListQuery.getKey = (variables: SubscriptionsListQueryVariables) => ['SubscriptionsList.infinite', variables];
useInfiniteSubscriptionsListQuery.getRootKey = () => ['SubscriptionsList.infinite'] as const;
useSubscriptionsListQuery.fetcher = (client: GraphQLClient, variables: SubscriptionsListQueryVariables, headers?: RequestInit['headers']) => fetcher<SubscriptionsListQuery, SubscriptionsListQueryVariables>(client, SubscriptionsListDocument, variables, headers);

export const SubscriptionByIdDocument = new TypedDocumentString(`
    query SubscriptionById($subscriptionId: SubscriptionId) {
  subscriptionById(subscription_id: $subscriptionId) {
    id
    organization {
      id
      name
    }
    service_instance {
      id
      name
      description
      tags
      service_definition {
        service_capability {
          id
          name
          description
        }
      }
    }
    subscription_capability {
      id
      service_capability {
        id
        name
        description
      }
    }
  }
}
    `);

export const useSubscriptionByIdQuery = <
      TData = SubscriptionByIdQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables?: SubscriptionByIdQueryVariables,
      options?: Omit<UseQueryOptions<SubscriptionByIdQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<SubscriptionByIdQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<SubscriptionByIdQuery, TError, TData>(
      {
    queryKey: variables === undefined ? ['SubscriptionById'] : ['SubscriptionById', variables],
    queryFn: fetcher<SubscriptionByIdQuery, SubscriptionByIdQueryVariables>(client, SubscriptionByIdDocument, variables, headers),
    ...options
  }
    )};

useSubscriptionByIdQuery.getKey = (variables?: SubscriptionByIdQueryVariables) => variables === undefined ? ['SubscriptionById'] : ['SubscriptionById', variables];
useSubscriptionByIdQuery.getRootKey = () => ['SubscriptionById'] as const;
export const useInfiniteSubscriptionByIdQuery = <
      TData = InfiniteData<SubscriptionByIdQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: SubscriptionByIdQueryVariables,
      options: Omit<UseInfiniteQueryOptions<SubscriptionByIdQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<SubscriptionByIdQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<SubscriptionByIdQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? variables === undefined ? ['SubscriptionById.infinite'] : ['SubscriptionById.infinite', variables],
      queryFn: (metaData) => fetcher<SubscriptionByIdQuery, SubscriptionByIdQueryVariables>(client, SubscriptionByIdDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteSubscriptionByIdQuery.getKey = (variables?: SubscriptionByIdQueryVariables) => variables === undefined ? ['SubscriptionById.infinite'] : ['SubscriptionById.infinite', variables];
useInfiniteSubscriptionByIdQuery.getRootKey = () => ['SubscriptionById.infinite'] as const;
useSubscriptionByIdQuery.fetcher = (client: GraphQLClient, variables?: SubscriptionByIdQueryVariables, headers?: RequestInit['headers']) => fetcher<SubscriptionByIdQuery, SubscriptionByIdQueryVariables>(client, SubscriptionByIdDocument, variables, headers);

export const CreateDeploymentRequestDocument = new TypedDocumentString(`
    mutation CreateDeploymentRequest($input: CreateDeploymentRequestInput!) {
  createDeploymentRequest(input: $input) {
    id
    service_instance_id
  }
}
    `);

export const useCreateDeploymentRequestMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<CreateDeploymentRequestMutation, TError, CreateDeploymentRequestMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<CreateDeploymentRequestMutation, TError, CreateDeploymentRequestMutationVariables, TContext>(
      {
    mutationKey: ['CreateDeploymentRequest'],
    mutationFn: (variables?: CreateDeploymentRequestMutationVariables) => fetcher<CreateDeploymentRequestMutation, CreateDeploymentRequestMutationVariables>(client, CreateDeploymentRequestDocument, variables, headers)(),
    ...options
  }
    )};

useCreateDeploymentRequestMutation.getKey = () => ['CreateDeploymentRequest'];
useCreateDeploymentRequestMutation.getRootKey = () => ['CreateDeploymentRequest'] as const;
useCreateDeploymentRequestMutation.fetcher = (client: GraphQLClient, variables: CreateDeploymentRequestMutationVariables, headers?: RequestInit['headers']) => fetcher<CreateDeploymentRequestMutation, CreateDeploymentRequestMutationVariables>(client, CreateDeploymentRequestDocument, variables, headers);

export const GiveDeploymentFeedbackDocument = new TypedDocumentString(`
    mutation GiveDeploymentFeedback($input: GiveDeploymentFeedbackInput!) {
  giveDeploymentFeedback(input: $input) {
    success
  }
}
    `);

export const useGiveDeploymentFeedbackMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<GiveDeploymentFeedbackMutation, TError, GiveDeploymentFeedbackMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<GiveDeploymentFeedbackMutation, TError, GiveDeploymentFeedbackMutationVariables, TContext>(
      {
    mutationKey: ['GiveDeploymentFeedback'],
    mutationFn: (variables?: GiveDeploymentFeedbackMutationVariables) => fetcher<GiveDeploymentFeedbackMutation, GiveDeploymentFeedbackMutationVariables>(client, GiveDeploymentFeedbackDocument, variables, headers)(),
    ...options
  }
    )};

useGiveDeploymentFeedbackMutation.getKey = () => ['GiveDeploymentFeedback'];
useGiveDeploymentFeedbackMutation.getRootKey = () => ['GiveDeploymentFeedback'] as const;
useGiveDeploymentFeedbackMutation.fetcher = (client: GraphQLClient, variables: GiveDeploymentFeedbackMutationVariables, headers?: RequestInit['headers']) => fetcher<GiveDeploymentFeedbackMutation, GiveDeploymentFeedbackMutationVariables>(client, GiveDeploymentFeedbackDocument, variables, headers);

export const ReachSalesDocument = new TypedDocumentString(`
    mutation ReachSales($message: String, $deploymentRequestType: DeploymentRequestDeploymentType) {
  contactUs(message: $message, deploymentRequestType: $deploymentRequestType) {
    success
  }
}
    `);

export const useReachSalesMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<ReachSalesMutation, TError, ReachSalesMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<ReachSalesMutation, TError, ReachSalesMutationVariables, TContext>(
      {
    mutationKey: ['ReachSales'],
    mutationFn: (variables?: ReachSalesMutationVariables) => fetcher<ReachSalesMutation, ReachSalesMutationVariables>(client, ReachSalesDocument, variables, headers)(),
    ...options
  }
    )};

useReachSalesMutation.getKey = () => ['ReachSales'];
useReachSalesMutation.getRootKey = () => ['ReachSales'] as const;
useReachSalesMutation.fetcher = (client: GraphQLClient, variables?: ReachSalesMutationVariables, headers?: RequestInit['headers']) => fetcher<ReachSalesMutation, ReachSalesMutationVariables>(client, ReachSalesDocument, variables, headers);

export const ReachSalesAboutPlatformDocument = new TypedDocumentString(`
    mutation ReachSalesAboutPlatform($message: String, $platformId: ID, $platformIdentifier: PlatformIdentifier) {
  contactUs(
    message: $message
    platformId: $platformId
    platformIdentifier: $platformIdentifier
  ) {
    success
  }
}
    `);

export const useReachSalesAboutPlatformMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<ReachSalesAboutPlatformMutation, TError, ReachSalesAboutPlatformMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<ReachSalesAboutPlatformMutation, TError, ReachSalesAboutPlatformMutationVariables, TContext>(
      {
    mutationKey: ['ReachSalesAboutPlatform'],
    mutationFn: (variables?: ReachSalesAboutPlatformMutationVariables) => fetcher<ReachSalesAboutPlatformMutation, ReachSalesAboutPlatformMutationVariables>(client, ReachSalesAboutPlatformDocument, variables, headers)(),
    ...options
  }
    )};

useReachSalesAboutPlatformMutation.getKey = () => ['ReachSalesAboutPlatform'];
useReachSalesAboutPlatformMutation.getRootKey = () => ['ReachSalesAboutPlatform'] as const;
useReachSalesAboutPlatformMutation.fetcher = (client: GraphQLClient, variables?: ReachSalesAboutPlatformMutationVariables, headers?: RequestInit['headers']) => fetcher<ReachSalesAboutPlatformMutation, ReachSalesAboutPlatformMutationVariables>(client, ReachSalesAboutPlatformDocument, variables, headers);

export const PlatformTrialStatusDocument = new TypedDocumentString(`
    query PlatformTrialStatus($organizationId: OrganizationId!) {
  platformTrialStatus(organizationId: $organizationId) {
    deploymentRequestId
    isBlacklisted
    hub_status
    end_date
  }
}
    `);

export const usePlatformTrialStatusQuery = <
      TData = PlatformTrialStatusQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: PlatformTrialStatusQueryVariables,
      options?: Omit<UseQueryOptions<PlatformTrialStatusQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<PlatformTrialStatusQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<PlatformTrialStatusQuery, TError, TData>(
      {
    queryKey: ['PlatformTrialStatus', variables],
    queryFn: fetcher<PlatformTrialStatusQuery, PlatformTrialStatusQueryVariables>(client, PlatformTrialStatusDocument, variables, headers),
    ...options
  }
    )};

usePlatformTrialStatusQuery.getKey = (variables: PlatformTrialStatusQueryVariables) => ['PlatformTrialStatus', variables];
usePlatformTrialStatusQuery.getRootKey = () => ['PlatformTrialStatus'] as const;
export const useInfinitePlatformTrialStatusQuery = <
      TData = InfiniteData<PlatformTrialStatusQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: PlatformTrialStatusQueryVariables,
      options: Omit<UseInfiniteQueryOptions<PlatformTrialStatusQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<PlatformTrialStatusQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<PlatformTrialStatusQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['PlatformTrialStatus.infinite', variables],
      queryFn: (metaData) => fetcher<PlatformTrialStatusQuery, PlatformTrialStatusQueryVariables>(client, PlatformTrialStatusDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfinitePlatformTrialStatusQuery.getKey = (variables: PlatformTrialStatusQueryVariables) => ['PlatformTrialStatus.infinite', variables];
useInfinitePlatformTrialStatusQuery.getRootKey = () => ['PlatformTrialStatus.infinite'] as const;
usePlatformTrialStatusQuery.fetcher = (client: GraphQLClient, variables: PlatformTrialStatusQueryVariables, headers?: RequestInit['headers']) => fetcher<PlatformTrialStatusQuery, PlatformTrialStatusQueryVariables>(client, PlatformTrialStatusDocument, variables, headers);

export const UseCaseAddDocument = new TypedDocumentString(`
    mutation UseCaseAdd($input: AddUseCaseInput!) {
  addUseCase(input: $input) {
    ...UseCaseRow
  }
}
    fragment UseCaseRow on UseCase {
  id
  name
  color
  product
}`);

export const useUseCaseAddMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<UseCaseAddMutation, TError, UseCaseAddMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<UseCaseAddMutation, TError, UseCaseAddMutationVariables, TContext>(
      {
    mutationKey: ['UseCaseAdd'],
    mutationFn: (variables?: UseCaseAddMutationVariables) => fetcher<UseCaseAddMutation, UseCaseAddMutationVariables>(client, UseCaseAddDocument, variables, headers)(),
    ...options
  }
    )};

useUseCaseAddMutation.getKey = () => ['UseCaseAdd'];
useUseCaseAddMutation.getRootKey = () => ['UseCaseAdd'] as const;
useUseCaseAddMutation.fetcher = (client: GraphQLClient, variables: UseCaseAddMutationVariables, headers?: RequestInit['headers']) => fetcher<UseCaseAddMutation, UseCaseAddMutationVariables>(client, UseCaseAddDocument, variables, headers);

export const UseCaseEditDocument = new TypedDocumentString(`
    mutation UseCaseEdit($id: ID!, $input: EditUseCaseInput!) {
  editUseCase(id: $id, input: $input) {
    ...UseCaseRow
  }
}
    fragment UseCaseRow on UseCase {
  id
  name
  color
  product
}`);

export const useUseCaseEditMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<UseCaseEditMutation, TError, UseCaseEditMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<UseCaseEditMutation, TError, UseCaseEditMutationVariables, TContext>(
      {
    mutationKey: ['UseCaseEdit'],
    mutationFn: (variables?: UseCaseEditMutationVariables) => fetcher<UseCaseEditMutation, UseCaseEditMutationVariables>(client, UseCaseEditDocument, variables, headers)(),
    ...options
  }
    )};

useUseCaseEditMutation.getKey = () => ['UseCaseEdit'];
useUseCaseEditMutation.getRootKey = () => ['UseCaseEdit'] as const;
useUseCaseEditMutation.fetcher = (client: GraphQLClient, variables: UseCaseEditMutationVariables, headers?: RequestInit['headers']) => fetcher<UseCaseEditMutation, UseCaseEditMutationVariables>(client, UseCaseEditDocument, variables, headers);

export const UseCaseDeleteDocument = new TypedDocumentString(`
    mutation UseCaseDelete($id: ID!) {
  deleteUseCase(id: $id) {
    id
  }
}
    `);

export const useUseCaseDeleteMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<UseCaseDeleteMutation, TError, UseCaseDeleteMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<UseCaseDeleteMutation, TError, UseCaseDeleteMutationVariables, TContext>(
      {
    mutationKey: ['UseCaseDelete'],
    mutationFn: (variables?: UseCaseDeleteMutationVariables) => fetcher<UseCaseDeleteMutation, UseCaseDeleteMutationVariables>(client, UseCaseDeleteDocument, variables, headers)(),
    ...options
  }
    )};

useUseCaseDeleteMutation.getKey = () => ['UseCaseDelete'];
useUseCaseDeleteMutation.getRootKey = () => ['UseCaseDelete'] as const;
useUseCaseDeleteMutation.fetcher = (client: GraphQLClient, variables: UseCaseDeleteMutationVariables, headers?: RequestInit['headers']) => fetcher<UseCaseDeleteMutation, UseCaseDeleteMutationVariables>(client, UseCaseDeleteDocument, variables, headers);

export const UseCasesListDocument = new TypedDocumentString(`
    query UseCasesList($count: Int!, $orderBy: UseCaseOrdering!, $orderMode: OrderingMode!, $documentType: String, $product: FiligranProduct) {
  useCases(
    first: $count
    orderBy: $orderBy
    orderMode: $orderMode
    documentType: $documentType
    product: $product
  ) {
    totalCount
    edges {
      node {
        id
        name
        color
        product
      }
    }
  }
}
    `);

export const useUseCasesListQuery = <
      TData = UseCasesListQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: UseCasesListQueryVariables,
      options?: Omit<UseQueryOptions<UseCasesListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<UseCasesListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<UseCasesListQuery, TError, TData>(
      {
    queryKey: ['UseCasesList', variables],
    queryFn: fetcher<UseCasesListQuery, UseCasesListQueryVariables>(client, UseCasesListDocument, variables, headers),
    ...options
  }
    )};

useUseCasesListQuery.getKey = (variables: UseCasesListQueryVariables) => ['UseCasesList', variables];
useUseCasesListQuery.getRootKey = () => ['UseCasesList'] as const;
export const useInfiniteUseCasesListQuery = <
      TData = InfiniteData<UseCasesListQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: UseCasesListQueryVariables,
      options: Omit<UseInfiniteQueryOptions<UseCasesListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<UseCasesListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<UseCasesListQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['UseCasesList.infinite', variables],
      queryFn: (metaData) => fetcher<UseCasesListQuery, UseCasesListQueryVariables>(client, UseCasesListDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteUseCasesListQuery.getKey = (variables: UseCasesListQueryVariables) => ['UseCasesList.infinite', variables];
useInfiniteUseCasesListQuery.getRootKey = () => ['UseCasesList.infinite'] as const;
useUseCasesListQuery.fetcher = (client: GraphQLClient, variables: UseCasesListQueryVariables, headers?: RequestInit['headers']) => fetcher<UseCasesListQuery, UseCasesListQueryVariables>(client, UseCasesListDocument, variables, headers);

export const AddUserServiceDocument = new TypedDocumentString(`
    mutation AddUserService($input: UserServiceAddInput!, $service_instance_id: ServiceInstanceId!) {
  addUserService(input: $input, service_instance_id: $service_instance_id) {
    id
  }
}
    `);

export const useAddUserServiceMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<AddUserServiceMutation, TError, AddUserServiceMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<AddUserServiceMutation, TError, AddUserServiceMutationVariables, TContext>(
      {
    mutationKey: ['AddUserService'],
    mutationFn: (variables?: AddUserServiceMutationVariables) => fetcher<AddUserServiceMutation, AddUserServiceMutationVariables>(client, AddUserServiceDocument, variables, headers)(),
    ...options
  }
    )};

useAddUserServiceMutation.getKey = () => ['AddUserService'];
useAddUserServiceMutation.getRootKey = () => ['AddUserService'] as const;
useAddUserServiceMutation.fetcher = (client: GraphQLClient, variables: AddUserServiceMutationVariables, headers?: RequestInit['headers']) => fetcher<AddUserServiceMutation, AddUserServiceMutationVariables>(client, AddUserServiceDocument, variables, headers);

export const EditUserServiceDocument = new TypedDocumentString(`
    mutation EditUserService($input: UserServiceEditInput!, $service_instance_id: ServiceInstanceId!) {
  editUserService(input: $input, service_instance_id: $service_instance_id) {
    id
  }
}
    `);

export const useEditUserServiceMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<EditUserServiceMutation, TError, EditUserServiceMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<EditUserServiceMutation, TError, EditUserServiceMutationVariables, TContext>(
      {
    mutationKey: ['EditUserService'],
    mutationFn: (variables?: EditUserServiceMutationVariables) => fetcher<EditUserServiceMutation, EditUserServiceMutationVariables>(client, EditUserServiceDocument, variables, headers)(),
    ...options
  }
    )};

useEditUserServiceMutation.getKey = () => ['EditUserService'];
useEditUserServiceMutation.getRootKey = () => ['EditUserService'] as const;
useEditUserServiceMutation.fetcher = (client: GraphQLClient, variables: EditUserServiceMutationVariables, headers?: RequestInit['headers']) => fetcher<EditUserServiceMutation, EditUserServiceMutationVariables>(client, EditUserServiceDocument, variables, headers);

export const DeleteUserServicesDocument = new TypedDocumentString(`
    mutation DeleteUserServices($input: UserServicesDeleteInput!, $service_instance_id: ServiceInstanceId!) {
  deleteUserServices(input: $input, service_instance_id: $service_instance_id) {
    id
  }
}
    `);

export const useDeleteUserServicesMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<DeleteUserServicesMutation, TError, DeleteUserServicesMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<DeleteUserServicesMutation, TError, DeleteUserServicesMutationVariables, TContext>(
      {
    mutationKey: ['DeleteUserServices'],
    mutationFn: (variables?: DeleteUserServicesMutationVariables) => fetcher<DeleteUserServicesMutation, DeleteUserServicesMutationVariables>(client, DeleteUserServicesDocument, variables, headers)(),
    ...options
  }
    )};

useDeleteUserServicesMutation.getKey = () => ['DeleteUserServices'];
useDeleteUserServicesMutation.getRootKey = () => ['DeleteUserServices'] as const;
useDeleteUserServicesMutation.fetcher = (client: GraphQLClient, variables: DeleteUserServicesMutationVariables, headers?: RequestInit['headers']) => fetcher<DeleteUserServicesMutation, DeleteUserServicesMutationVariables>(client, DeleteUserServicesDocument, variables, headers);

export const AddCapabilitiesToUserServicesDocument = new TypedDocumentString(`
    mutation AddCapabilitiesToUserServices($input: UserServicesAddCapabilitiesInput!, $service_instance_id: ServiceInstanceId!) {
  addCapabilitiesToUserServices(
    input: $input
    service_instance_id: $service_instance_id
  ) {
    id
  }
}
    `);

export const useAddCapabilitiesToUserServicesMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<AddCapabilitiesToUserServicesMutation, TError, AddCapabilitiesToUserServicesMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<AddCapabilitiesToUserServicesMutation, TError, AddCapabilitiesToUserServicesMutationVariables, TContext>(
      {
    mutationKey: ['AddCapabilitiesToUserServices'],
    mutationFn: (variables?: AddCapabilitiesToUserServicesMutationVariables) => fetcher<AddCapabilitiesToUserServicesMutation, AddCapabilitiesToUserServicesMutationVariables>(client, AddCapabilitiesToUserServicesDocument, variables, headers)(),
    ...options
  }
    )};

useAddCapabilitiesToUserServicesMutation.getKey = () => ['AddCapabilitiesToUserServices'];
useAddCapabilitiesToUserServicesMutation.getRootKey = () => ['AddCapabilitiesToUserServices'] as const;
useAddCapabilitiesToUserServicesMutation.fetcher = (client: GraphQLClient, variables: AddCapabilitiesToUserServicesMutationVariables, headers?: RequestInit['headers']) => fetcher<AddCapabilitiesToUserServicesMutation, AddCapabilitiesToUserServicesMutationVariables>(client, AddCapabilitiesToUserServicesDocument, variables, headers);

export const UserServicesFromSubscriptionDocument = new TypedDocumentString(`
    query UserServicesFromSubscription($count: Int!, $cursor: ID, $orderBy: UserServiceOrdering!, $orderMode: OrderingMode!, $subscriptionId: SubscriptionId!) {
  userServiceFromSubscription(
    first: $count
    after: $cursor
    orderBy: $orderBy
    orderMode: $orderMode
    subscription_id: $subscriptionId
  ) {
    totalCount
    edges {
      node {
        ...UserServiceItem
      }
    }
  }
}
    fragment UserServiceItem on UserService {
  id
  user {
    id
    first_name
    last_name
    email
  }
  subscription {
    service_instance {
      id
      name
      service_definition {
        identifier
      }
    }
  }
  user_service_capability {
    id
    generic_service_capability {
      id
      name
    }
    subscription_capability {
      id
      service_capability {
        id
        name
      }
    }
  }
}`);

export const useUserServicesFromSubscriptionQuery = <
      TData = UserServicesFromSubscriptionQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: UserServicesFromSubscriptionQueryVariables,
      options?: Omit<UseQueryOptions<UserServicesFromSubscriptionQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<UserServicesFromSubscriptionQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<UserServicesFromSubscriptionQuery, TError, TData>(
      {
    queryKey: ['UserServicesFromSubscription', variables],
    queryFn: fetcher<UserServicesFromSubscriptionQuery, UserServicesFromSubscriptionQueryVariables>(client, UserServicesFromSubscriptionDocument, variables, headers),
    ...options
  }
    )};

useUserServicesFromSubscriptionQuery.getKey = (variables: UserServicesFromSubscriptionQueryVariables) => ['UserServicesFromSubscription', variables];
useUserServicesFromSubscriptionQuery.getRootKey = () => ['UserServicesFromSubscription'] as const;
export const useInfiniteUserServicesFromSubscriptionQuery = <
      TData = InfiniteData<UserServicesFromSubscriptionQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: UserServicesFromSubscriptionQueryVariables,
      options: Omit<UseInfiniteQueryOptions<UserServicesFromSubscriptionQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<UserServicesFromSubscriptionQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<UserServicesFromSubscriptionQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['UserServicesFromSubscription.infinite', variables],
      queryFn: (metaData) => fetcher<UserServicesFromSubscriptionQuery, UserServicesFromSubscriptionQueryVariables>(client, UserServicesFromSubscriptionDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteUserServicesFromSubscriptionQuery.getKey = (variables: UserServicesFromSubscriptionQueryVariables) => ['UserServicesFromSubscription.infinite', variables];
useInfiniteUserServicesFromSubscriptionQuery.getRootKey = () => ['UserServicesFromSubscription.infinite'] as const;
useUserServicesFromSubscriptionQuery.fetcher = (client: GraphQLClient, variables: UserServicesFromSubscriptionQueryVariables, headers?: RequestInit['headers']) => fetcher<UserServicesFromSubscriptionQuery, UserServicesFromSubscriptionQueryVariables>(client, UserServicesFromSubscriptionDocument, variables, headers);

export const UserDeleteDocument = new TypedDocumentString(`
    mutation UserDelete($id: ID!) {
  deleteUser(id: $id) {
    id
  }
}
    `);

export const useUserDeleteMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<UserDeleteMutation, TError, UserDeleteMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<UserDeleteMutation, TError, UserDeleteMutationVariables, TContext>(
      {
    mutationKey: ['UserDelete'],
    mutationFn: (variables?: UserDeleteMutationVariables) => fetcher<UserDeleteMutation, UserDeleteMutationVariables>(client, UserDeleteDocument, variables, headers)(),
    ...options
  }
    )};

useUserDeleteMutation.getKey = () => ['UserDelete'];
useUserDeleteMutation.getRootKey = () => ['UserDelete'] as const;
useUserDeleteMutation.fetcher = (client: GraphQLClient, variables: UserDeleteMutationVariables, headers?: RequestInit['headers']) => fetcher<UserDeleteMutation, UserDeleteMutationVariables>(client, UserDeleteDocument, variables, headers);

export const ChangeSelectedOrganizationDocument = new TypedDocumentString(`
    mutation ChangeSelectedOrganization($organization_id: OrganizationId!) {
  changeSelectedOrganization(organization_id: $organization_id) {
    id
    selected_organization_id
    selected_org_capabilities
  }
}
    `);

export const useChangeSelectedOrganizationMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<ChangeSelectedOrganizationMutation, TError, ChangeSelectedOrganizationMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<ChangeSelectedOrganizationMutation, TError, ChangeSelectedOrganizationMutationVariables, TContext>(
      {
    mutationKey: ['ChangeSelectedOrganization'],
    mutationFn: (variables?: ChangeSelectedOrganizationMutationVariables) => fetcher<ChangeSelectedOrganizationMutation, ChangeSelectedOrganizationMutationVariables>(client, ChangeSelectedOrganizationDocument, variables, headers)(),
    ...options
  }
    )};

useChangeSelectedOrganizationMutation.getKey = () => ['ChangeSelectedOrganization'];
useChangeSelectedOrganizationMutation.getRootKey = () => ['ChangeSelectedOrganization'] as const;
useChangeSelectedOrganizationMutation.fetcher = (client: GraphQLClient, variables: ChangeSelectedOrganizationMutationVariables, headers?: RequestInit['headers']) => fetcher<ChangeSelectedOrganizationMutation, ChangeSelectedOrganizationMutationVariables>(client, ChangeSelectedOrganizationDocument, variables, headers);

export const UserResendInviteDocument = new TypedDocumentString(`
    mutation UserResendInvite($input: AddUserInput!) {
  addUser(input: $input) {
    id
  }
}
    `);

export const useUserResendInviteMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<UserResendInviteMutation, TError, UserResendInviteMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<UserResendInviteMutation, TError, UserResendInviteMutationVariables, TContext>(
      {
    mutationKey: ['UserResendInvite'],
    mutationFn: (variables?: UserResendInviteMutationVariables) => fetcher<UserResendInviteMutation, UserResendInviteMutationVariables>(client, UserResendInviteDocument, variables, headers)(),
    ...options
  }
    )};

useUserResendInviteMutation.getKey = () => ['UserResendInvite'];
useUserResendInviteMutation.getRootKey = () => ['UserResendInvite'] as const;
useUserResendInviteMutation.fetcher = (client: GraphQLClient, variables: UserResendInviteMutationVariables, headers?: RequestInit['headers']) => fetcher<UserResendInviteMutation, UserResendInviteMutationVariables>(client, UserResendInviteDocument, variables, headers);

export const UserAdminResendInviteDocument = new TypedDocumentString(`
    mutation UserAdminResendInvite($input: AdminAddUserInput!) {
  adminAddUser(input: $input) {
    id
  }
}
    `);

export const useUserAdminResendInviteMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<UserAdminResendInviteMutation, TError, UserAdminResendInviteMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<UserAdminResendInviteMutation, TError, UserAdminResendInviteMutationVariables, TContext>(
      {
    mutationKey: ['UserAdminResendInvite'],
    mutationFn: (variables?: UserAdminResendInviteMutationVariables) => fetcher<UserAdminResendInviteMutation, UserAdminResendInviteMutationVariables>(client, UserAdminResendInviteDocument, variables, headers)(),
    ...options
  }
    )};

useUserAdminResendInviteMutation.getKey = () => ['UserAdminResendInvite'];
useUserAdminResendInviteMutation.getRootKey = () => ['UserAdminResendInvite'] as const;
useUserAdminResendInviteMutation.fetcher = (client: GraphQLClient, variables: UserAdminResendInviteMutationVariables, headers?: RequestInit['headers']) => fetcher<UserAdminResendInviteMutation, UserAdminResendInviteMutationVariables>(client, UserAdminResendInviteDocument, variables, headers);

export const PendingUserAcceptDocument = new TypedDocumentString(`
    mutation PendingUserAccept($user_id: UserId!, $organization_id: OrganizationId!) {
  acceptPendingUserInOrganization(
    user_id: $user_id
    organization_id: $organization_id
  ) {
    id
  }
}
    `);

export const usePendingUserAcceptMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<PendingUserAcceptMutation, TError, PendingUserAcceptMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<PendingUserAcceptMutation, TError, PendingUserAcceptMutationVariables, TContext>(
      {
    mutationKey: ['PendingUserAccept'],
    mutationFn: (variables?: PendingUserAcceptMutationVariables) => fetcher<PendingUserAcceptMutation, PendingUserAcceptMutationVariables>(client, PendingUserAcceptDocument, variables, headers)(),
    ...options
  }
    )};

usePendingUserAcceptMutation.getKey = () => ['PendingUserAccept'];
usePendingUserAcceptMutation.getRootKey = () => ['PendingUserAccept'] as const;
usePendingUserAcceptMutation.fetcher = (client: GraphQLClient, variables: PendingUserAcceptMutationVariables, headers?: RequestInit['headers']) => fetcher<PendingUserAcceptMutation, PendingUserAcceptMutationVariables>(client, PendingUserAcceptDocument, variables, headers);

export const PendingUserRemoveDocument = new TypedDocumentString(`
    mutation PendingUserRemove($user_id: UserId!, $organization_id: OrganizationId!) {
  removePendingUserFromOrganization(
    user_id: $user_id
    organization_id: $organization_id
  ) {
    id
  }
}
    `);

export const usePendingUserRemoveMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<PendingUserRemoveMutation, TError, PendingUserRemoveMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<PendingUserRemoveMutation, TError, PendingUserRemoveMutationVariables, TContext>(
      {
    mutationKey: ['PendingUserRemove'],
    mutationFn: (variables?: PendingUserRemoveMutationVariables) => fetcher<PendingUserRemoveMutation, PendingUserRemoveMutationVariables>(client, PendingUserRemoveDocument, variables, headers)(),
    ...options
  }
    )};

usePendingUserRemoveMutation.getKey = () => ['PendingUserRemove'];
usePendingUserRemoveMutation.getRootKey = () => ['PendingUserRemove'] as const;
usePendingUserRemoveMutation.fetcher = (client: GraphQLClient, variables: PendingUserRemoveMutationVariables, headers?: RequestInit['headers']) => fetcher<PendingUserRemoveMutation, PendingUserRemoveMutationVariables>(client, PendingUserRemoveDocument, variables, headers);

export const PendingUsersBulkAcceptDocument = new TypedDocumentString(`
    mutation PendingUsersBulkAccept($ids: [UserId!], $searchTerm: String, $filters: [Filter!], $excludedIds: [UserId!]) {
  bulkAcceptPendingUserInOrganization(
    input: {
      ids: $ids
      searchTerm: $searchTerm
      filters: $filters
      excludedIds: $excludedIds
    }
  ) {
    success
  }
}
    `);

export const usePendingUsersBulkAcceptMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<PendingUsersBulkAcceptMutation, TError, PendingUsersBulkAcceptMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<PendingUsersBulkAcceptMutation, TError, PendingUsersBulkAcceptMutationVariables, TContext>(
      {
    mutationKey: ['PendingUsersBulkAccept'],
    mutationFn: (variables?: PendingUsersBulkAcceptMutationVariables) => fetcher<PendingUsersBulkAcceptMutation, PendingUsersBulkAcceptMutationVariables>(client, PendingUsersBulkAcceptDocument, variables, headers)(),
    ...options
  }
    )};

usePendingUsersBulkAcceptMutation.getKey = () => ['PendingUsersBulkAccept'];
usePendingUsersBulkAcceptMutation.getRootKey = () => ['PendingUsersBulkAccept'] as const;
usePendingUsersBulkAcceptMutation.fetcher = (client: GraphQLClient, variables?: PendingUsersBulkAcceptMutationVariables, headers?: RequestInit['headers']) => fetcher<PendingUsersBulkAcceptMutation, PendingUsersBulkAcceptMutationVariables>(client, PendingUsersBulkAcceptDocument, variables, headers);

export const PendingUsersBulkRemoveDocument = new TypedDocumentString(`
    mutation PendingUsersBulkRemove($ids: [UserId!], $searchTerm: String, $filters: [Filter!], $excludedIds: [UserId!]) {
  bulkRemovePendingUserFromOrganization(
    input: {
      ids: $ids
      searchTerm: $searchTerm
      filters: $filters
      excludedIds: $excludedIds
    }
  ) {
    success
  }
}
    `);

export const usePendingUsersBulkRemoveMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<PendingUsersBulkRemoveMutation, TError, PendingUsersBulkRemoveMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<PendingUsersBulkRemoveMutation, TError, PendingUsersBulkRemoveMutationVariables, TContext>(
      {
    mutationKey: ['PendingUsersBulkRemove'],
    mutationFn: (variables?: PendingUsersBulkRemoveMutationVariables) => fetcher<PendingUsersBulkRemoveMutation, PendingUsersBulkRemoveMutationVariables>(client, PendingUsersBulkRemoveDocument, variables, headers)(),
    ...options
  }
    )};

usePendingUsersBulkRemoveMutation.getKey = () => ['PendingUsersBulkRemove'];
usePendingUsersBulkRemoveMutation.getRootKey = () => ['PendingUsersBulkRemove'] as const;
usePendingUsersBulkRemoveMutation.fetcher = (client: GraphQLClient, variables?: PendingUsersBulkRemoveMutationVariables, headers?: RequestInit['headers']) => fetcher<PendingUsersBulkRemoveMutation, PendingUsersBulkRemoveMutationVariables>(client, PendingUsersBulkRemoveDocument, variables, headers);

export const UserCapabilitiesEditDocument = new TypedDocumentString(`
    mutation UserCapabilitiesEdit($id: ID!, $input: EditUserCapabilitiesInput!) {
  editUserCapabilities(id: $id, input: $input) {
    id
  }
}
    `);

export const useUserCapabilitiesEditMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<UserCapabilitiesEditMutation, TError, UserCapabilitiesEditMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<UserCapabilitiesEditMutation, TError, UserCapabilitiesEditMutationVariables, TContext>(
      {
    mutationKey: ['UserCapabilitiesEdit'],
    mutationFn: (variables?: UserCapabilitiesEditMutationVariables) => fetcher<UserCapabilitiesEditMutation, UserCapabilitiesEditMutationVariables>(client, UserCapabilitiesEditDocument, variables, headers)(),
    ...options
  }
    )};

useUserCapabilitiesEditMutation.getKey = () => ['UserCapabilitiesEdit'];
useUserCapabilitiesEditMutation.getRootKey = () => ['UserCapabilitiesEdit'] as const;
useUserCapabilitiesEditMutation.fetcher = (client: GraphQLClient, variables: UserCapabilitiesEditMutationVariables, headers?: RequestInit['headers']) => fetcher<UserCapabilitiesEditMutation, UserCapabilitiesEditMutationVariables>(client, UserCapabilitiesEditDocument, variables, headers);

export const UserAdminEditDocument = new TypedDocumentString(`
    mutation UserAdminEdit($id: ID!, $input: AdminEditUserInput!) {
  adminEditUser(id: $id, input: $input) {
    id
  }
}
    `);

export const useUserAdminEditMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<UserAdminEditMutation, TError, UserAdminEditMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<UserAdminEditMutation, TError, UserAdminEditMutationVariables, TContext>(
      {
    mutationKey: ['UserAdminEdit'],
    mutationFn: (variables?: UserAdminEditMutationVariables) => fetcher<UserAdminEditMutation, UserAdminEditMutationVariables>(client, UserAdminEditDocument, variables, headers)(),
    ...options
  }
    )};

useUserAdminEditMutation.getKey = () => ['UserAdminEdit'];
useUserAdminEditMutation.getRootKey = () => ['UserAdminEdit'] as const;
useUserAdminEditMutation.fetcher = (client: GraphQLClient, variables: UserAdminEditMutationVariables, headers?: RequestInit['headers']) => fetcher<UserAdminEditMutation, UserAdminEditMutationVariables>(client, UserAdminEditDocument, variables, headers);

export const UserOrganizationRemoveDocument = new TypedDocumentString(`
    mutation UserOrganizationRemove($user_id: UserId!, $organization_id: OrganizationId!) {
  removeUserFromOrganization(user_id: $user_id, organization_id: $organization_id) {
    id
  }
}
    `);

export const useUserOrganizationRemoveMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<UserOrganizationRemoveMutation, TError, UserOrganizationRemoveMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<UserOrganizationRemoveMutation, TError, UserOrganizationRemoveMutationVariables, TContext>(
      {
    mutationKey: ['UserOrganizationRemove'],
    mutationFn: (variables?: UserOrganizationRemoveMutationVariables) => fetcher<UserOrganizationRemoveMutation, UserOrganizationRemoveMutationVariables>(client, UserOrganizationRemoveDocument, variables, headers)(),
    ...options
  }
    )};

useUserOrganizationRemoveMutation.getKey = () => ['UserOrganizationRemove'];
useUserOrganizationRemoveMutation.getRootKey = () => ['UserOrganizationRemove'] as const;
useUserOrganizationRemoveMutation.fetcher = (client: GraphQLClient, variables: UserOrganizationRemoveMutationVariables, headers?: RequestInit['headers']) => fetcher<UserOrganizationRemoveMutation, UserOrganizationRemoveMutationVariables>(client, UserOrganizationRemoveDocument, variables, headers);

export const PendingUserEventsDocument = new TypedDocumentString(`
    subscription PendingUserEvents($organizationId: ID!) {
  UserPending(organizationId: $organizationId) {
    delete {
      id
    }
    invalidate {
      id
    }
  }
}
    `);
export const OrganizationUserEventsDocument = new TypedDocumentString(`
    subscription OrganizationUserEvents($organizationId: ID!) {
  User(organizationId: $organizationId) {
    add {
      id
    }
  }
}
    `);
export const AdminUserEventsDocument = new TypedDocumentString(`
    subscription AdminUserEvents {
  AdminUser {
    add {
      id
    }
  }
}
    `);
export const UsersWithCapabilitiesInOrganizationDocument = new TypedDocumentString(`
    query UsersWithCapabilitiesInOrganization($input: UsersWithCapabilitiesInOrganizationInput!) {
  usersWithCapabilitiesInOrganization(input: $input) {
    id
    email
    first_name
    last_name
  }
}
    `);

export const useUsersWithCapabilitiesInOrganizationQuery = <
      TData = UsersWithCapabilitiesInOrganizationQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: UsersWithCapabilitiesInOrganizationQueryVariables,
      options?: Omit<UseQueryOptions<UsersWithCapabilitiesInOrganizationQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<UsersWithCapabilitiesInOrganizationQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<UsersWithCapabilitiesInOrganizationQuery, TError, TData>(
      {
    queryKey: ['UsersWithCapabilitiesInOrganization', variables],
    queryFn: fetcher<UsersWithCapabilitiesInOrganizationQuery, UsersWithCapabilitiesInOrganizationQueryVariables>(client, UsersWithCapabilitiesInOrganizationDocument, variables, headers),
    ...options
  }
    )};

useUsersWithCapabilitiesInOrganizationQuery.getKey = (variables: UsersWithCapabilitiesInOrganizationQueryVariables) => ['UsersWithCapabilitiesInOrganization', variables];
useUsersWithCapabilitiesInOrganizationQuery.getRootKey = () => ['UsersWithCapabilitiesInOrganization'] as const;
export const useInfiniteUsersWithCapabilitiesInOrganizationQuery = <
      TData = InfiniteData<UsersWithCapabilitiesInOrganizationQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: UsersWithCapabilitiesInOrganizationQueryVariables,
      options: Omit<UseInfiniteQueryOptions<UsersWithCapabilitiesInOrganizationQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<UsersWithCapabilitiesInOrganizationQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<UsersWithCapabilitiesInOrganizationQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['UsersWithCapabilitiesInOrganization.infinite', variables],
      queryFn: (metaData) => fetcher<UsersWithCapabilitiesInOrganizationQuery, UsersWithCapabilitiesInOrganizationQueryVariables>(client, UsersWithCapabilitiesInOrganizationDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteUsersWithCapabilitiesInOrganizationQuery.getKey = (variables: UsersWithCapabilitiesInOrganizationQueryVariables) => ['UsersWithCapabilitiesInOrganization.infinite', variables];
useInfiniteUsersWithCapabilitiesInOrganizationQuery.getRootKey = () => ['UsersWithCapabilitiesInOrganization.infinite'] as const;
useUsersWithCapabilitiesInOrganizationQuery.fetcher = (client: GraphQLClient, variables: UsersWithCapabilitiesInOrganizationQueryVariables, headers?: RequestInit['headers']) => fetcher<UsersWithCapabilitiesInOrganizationQuery, UsersWithCapabilitiesInOrganizationQueryVariables>(client, UsersWithCapabilitiesInOrganizationDocument, variables, headers);

export const UsersForPickerDocument = new TypedDocumentString(`
    query UsersForPicker($first: Int!, $searchTerm: String) {
  users(first: $first, orderBy: email, orderMode: asc, searchTerm: $searchTerm) {
    edges {
      node {
        id
        email
      }
    }
  }
}
    `);

export const useUsersForPickerQuery = <
      TData = UsersForPickerQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: UsersForPickerQueryVariables,
      options?: Omit<UseQueryOptions<UsersForPickerQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<UsersForPickerQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<UsersForPickerQuery, TError, TData>(
      {
    queryKey: ['UsersForPicker', variables],
    queryFn: fetcher<UsersForPickerQuery, UsersForPickerQueryVariables>(client, UsersForPickerDocument, variables, headers),
    ...options
  }
    )};

useUsersForPickerQuery.getKey = (variables: UsersForPickerQueryVariables) => ['UsersForPicker', variables];
useUsersForPickerQuery.getRootKey = () => ['UsersForPicker'] as const;
export const useInfiniteUsersForPickerQuery = <
      TData = InfiniteData<UsersForPickerQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: UsersForPickerQueryVariables,
      options: Omit<UseInfiniteQueryOptions<UsersForPickerQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<UsersForPickerQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<UsersForPickerQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['UsersForPicker.infinite', variables],
      queryFn: (metaData) => fetcher<UsersForPickerQuery, UsersForPickerQueryVariables>(client, UsersForPickerDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteUsersForPickerQuery.getKey = (variables: UsersForPickerQueryVariables) => ['UsersForPicker.infinite', variables];
useInfiniteUsersForPickerQuery.getRootKey = () => ['UsersForPicker.infinite'] as const;
useUsersForPickerQuery.fetcher = (client: GraphQLClient, variables: UsersForPickerQueryVariables, headers?: RequestInit['headers']) => fetcher<UsersForPickerQuery, UsersForPickerQueryVariables>(client, UsersForPickerDocument, variables, headers);

export const PendingUsersDocument = new TypedDocumentString(`
    query PendingUsers($first: Int!, $after: ID, $orderBy: UserOrdering!, $orderMode: OrderingMode!, $filters: [Filter!], $searchTerm: String) {
  pendingUsers(
    first: $first
    after: $after
    orderBy: $orderBy
    orderMode: $orderMode
    filters: $filters
    searchTerm: $searchTerm
  ) {
    totalCount
    edges {
      node {
        id
        email
        first_name
        last_name
      }
    }
  }
}
    `);

export const usePendingUsersQuery = <
      TData = PendingUsersQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: PendingUsersQueryVariables,
      options?: Omit<UseQueryOptions<PendingUsersQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<PendingUsersQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<PendingUsersQuery, TError, TData>(
      {
    queryKey: ['PendingUsers', variables],
    queryFn: fetcher<PendingUsersQuery, PendingUsersQueryVariables>(client, PendingUsersDocument, variables, headers),
    ...options
  }
    )};

usePendingUsersQuery.getKey = (variables: PendingUsersQueryVariables) => ['PendingUsers', variables];
usePendingUsersQuery.getRootKey = () => ['PendingUsers'] as const;
export const useInfinitePendingUsersQuery = <
      TData = InfiniteData<PendingUsersQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: PendingUsersQueryVariables,
      options: Omit<UseInfiniteQueryOptions<PendingUsersQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<PendingUsersQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<PendingUsersQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['PendingUsers.infinite', variables],
      queryFn: (metaData) => fetcher<PendingUsersQuery, PendingUsersQueryVariables>(client, PendingUsersDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfinitePendingUsersQuery.getKey = (variables: PendingUsersQueryVariables) => ['PendingUsers.infinite', variables];
useInfinitePendingUsersQuery.getRootKey = () => ['PendingUsers.infinite'] as const;
usePendingUsersQuery.fetcher = (client: GraphQLClient, variables: PendingUsersQueryVariables, headers?: RequestInit['headers']) => fetcher<PendingUsersQuery, PendingUsersQueryVariables>(client, PendingUsersDocument, variables, headers);

export const UsersListDocument = new TypedDocumentString(`
    query UsersList($first: Int!, $after: ID, $orderBy: UserOrdering!, $orderMode: OrderingMode!, $filters: [Filter!], $searchTerm: String) {
  users(
    first: $first
    after: $after
    orderBy: $orderBy
    orderMode: $orderMode
    filters: $filters
    searchTerm: $searchTerm
  ) {
    totalCount
    edges {
      node {
        id
        email
        last_name
        first_name
        disabled
        last_login
        country
        status
        invitation_date
        organization_capabilities {
          id
          organization {
            id
            name
            personal_space
          }
          capabilities
        }
      }
    }
  }
}
    `);

export const useUsersListQuery = <
      TData = UsersListQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: UsersListQueryVariables,
      options?: Omit<UseQueryOptions<UsersListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<UsersListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<UsersListQuery, TError, TData>(
      {
    queryKey: ['UsersList', variables],
    queryFn: fetcher<UsersListQuery, UsersListQueryVariables>(client, UsersListDocument, variables, headers),
    ...options
  }
    )};

useUsersListQuery.getKey = (variables: UsersListQueryVariables) => ['UsersList', variables];
useUsersListQuery.getRootKey = () => ['UsersList'] as const;
export const useInfiniteUsersListQuery = <
      TData = InfiniteData<UsersListQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: UsersListQueryVariables,
      options: Omit<UseInfiniteQueryOptions<UsersListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<UsersListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<UsersListQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['UsersList.infinite', variables],
      queryFn: (metaData) => fetcher<UsersListQuery, UsersListQueryVariables>(client, UsersListDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteUsersListQuery.getKey = (variables: UsersListQueryVariables) => ['UsersList.infinite', variables];
useInfiniteUsersListQuery.getRootKey = () => ['UsersList.infinite'] as const;
useUsersListQuery.fetcher = (client: GraphQLClient, variables: UsersListQueryVariables, headers?: RequestInit['headers']) => fetcher<UsersListQuery, UsersListQueryVariables>(client, UsersListDocument, variables, headers);

export const VotingRoundCreateDocument = new TypedDocumentString(`
    mutation VotingRoundCreate($input: CreateVotingRoundInput!) {
  createVotingRound(input: $input) {
    ...VotingRoundRow
  }
}
    fragment VotingRoundRow on VotingRound {
  id
  service_instance_id
  name
  description
  status
  theme
  opened_at
  closed_at
  created_at
}`);

export const useVotingRoundCreateMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<VotingRoundCreateMutation, TError, VotingRoundCreateMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<VotingRoundCreateMutation, TError, VotingRoundCreateMutationVariables, TContext>(
      {
    mutationKey: ['VotingRoundCreate'],
    mutationFn: (variables?: VotingRoundCreateMutationVariables) => fetcher<VotingRoundCreateMutation, VotingRoundCreateMutationVariables>(client, VotingRoundCreateDocument, variables, headers)(),
    ...options
  }
    )};

useVotingRoundCreateMutation.getKey = () => ['VotingRoundCreate'];
useVotingRoundCreateMutation.getRootKey = () => ['VotingRoundCreate'] as const;
useVotingRoundCreateMutation.fetcher = (client: GraphQLClient, variables: VotingRoundCreateMutationVariables, headers?: RequestInit['headers']) => fetcher<VotingRoundCreateMutation, VotingRoundCreateMutationVariables>(client, VotingRoundCreateDocument, variables, headers);

export const VotingRoundUpdateDocument = new TypedDocumentString(`
    mutation VotingRoundUpdate($id: VotingRoundId!, $input: UpdateVotingRoundInput!) {
  updateVotingRound(id: $id, input: $input) {
    ...VotingRoundRow
  }
}
    fragment VotingRoundRow on VotingRound {
  id
  service_instance_id
  name
  description
  status
  theme
  opened_at
  closed_at
  created_at
}`);

export const useVotingRoundUpdateMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<VotingRoundUpdateMutation, TError, VotingRoundUpdateMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<VotingRoundUpdateMutation, TError, VotingRoundUpdateMutationVariables, TContext>(
      {
    mutationKey: ['VotingRoundUpdate'],
    mutationFn: (variables?: VotingRoundUpdateMutationVariables) => fetcher<VotingRoundUpdateMutation, VotingRoundUpdateMutationVariables>(client, VotingRoundUpdateDocument, variables, headers)(),
    ...options
  }
    )};

useVotingRoundUpdateMutation.getKey = () => ['VotingRoundUpdate'];
useVotingRoundUpdateMutation.getRootKey = () => ['VotingRoundUpdate'] as const;
useVotingRoundUpdateMutation.fetcher = (client: GraphQLClient, variables: VotingRoundUpdateMutationVariables, headers?: RequestInit['headers']) => fetcher<VotingRoundUpdateMutation, VotingRoundUpdateMutationVariables>(client, VotingRoundUpdateDocument, variables, headers);

export const VotingRoundSetStatusDocument = new TypedDocumentString(`
    mutation VotingRoundSetStatus($id: VotingRoundId!, $status: VotingRoundStatus!) {
  setVotingRoundStatus(id: $id, status: $status) {
    ...VotingRoundRow
  }
}
    fragment VotingRoundRow on VotingRound {
  id
  service_instance_id
  name
  description
  status
  theme
  opened_at
  closed_at
  created_at
}`);

export const useVotingRoundSetStatusMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<VotingRoundSetStatusMutation, TError, VotingRoundSetStatusMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<VotingRoundSetStatusMutation, TError, VotingRoundSetStatusMutationVariables, TContext>(
      {
    mutationKey: ['VotingRoundSetStatus'],
    mutationFn: (variables?: VotingRoundSetStatusMutationVariables) => fetcher<VotingRoundSetStatusMutation, VotingRoundSetStatusMutationVariables>(client, VotingRoundSetStatusDocument, variables, headers)(),
    ...options
  }
    )};

useVotingRoundSetStatusMutation.getKey = () => ['VotingRoundSetStatus'];
useVotingRoundSetStatusMutation.getRootKey = () => ['VotingRoundSetStatus'] as const;
useVotingRoundSetStatusMutation.fetcher = (client: GraphQLClient, variables: VotingRoundSetStatusMutationVariables, headers?: RequestInit['headers']) => fetcher<VotingRoundSetStatusMutation, VotingRoundSetStatusMutationVariables>(client, VotingRoundSetStatusDocument, variables, headers);

export const VotingRoundDeleteDocument = new TypedDocumentString(`
    mutation VotingRoundDelete($id: VotingRoundId!) {
  deleteVotingRound(id: $id) {
    id
  }
}
    `);

export const useVotingRoundDeleteMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<VotingRoundDeleteMutation, TError, VotingRoundDeleteMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<VotingRoundDeleteMutation, TError, VotingRoundDeleteMutationVariables, TContext>(
      {
    mutationKey: ['VotingRoundDelete'],
    mutationFn: (variables?: VotingRoundDeleteMutationVariables) => fetcher<VotingRoundDeleteMutation, VotingRoundDeleteMutationVariables>(client, VotingRoundDeleteDocument, variables, headers)(),
    ...options
  }
    )};

useVotingRoundDeleteMutation.getKey = () => ['VotingRoundDelete'];
useVotingRoundDeleteMutation.getRootKey = () => ['VotingRoundDelete'] as const;
useVotingRoundDeleteMutation.fetcher = (client: GraphQLClient, variables: VotingRoundDeleteMutationVariables, headers?: RequestInit['headers']) => fetcher<VotingRoundDeleteMutation, VotingRoundDeleteMutationVariables>(client, VotingRoundDeleteDocument, variables, headers);

export const VotableFeatureCreateDocument = new TypedDocumentString(`
    mutation VotableFeatureCreate($input: CreateVotableFeatureInput!, $document: [Upload!]) {
  createVotableFeature(input: $input, document: $document) {
    ...VotableFeatureAdminRow
  }
}
    fragment VotableFeatureAdminRow on VotableFeature {
  id
  voting_round_id
  title
  short_description
  description
  product
  use_cases {
    id
    name
    color
  }
  illustration_document_id
  position
  active
}`);

export const useVotableFeatureCreateMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<VotableFeatureCreateMutation, TError, VotableFeatureCreateMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<VotableFeatureCreateMutation, TError, VotableFeatureCreateMutationVariables, TContext>(
      {
    mutationKey: ['VotableFeatureCreate'],
    mutationFn: (variables?: VotableFeatureCreateMutationVariables) => fetcher<VotableFeatureCreateMutation, VotableFeatureCreateMutationVariables>(client, VotableFeatureCreateDocument, variables, headers)(),
    ...options
  }
    )};

useVotableFeatureCreateMutation.getKey = () => ['VotableFeatureCreate'];
useVotableFeatureCreateMutation.getRootKey = () => ['VotableFeatureCreate'] as const;
useVotableFeatureCreateMutation.fetcher = (client: GraphQLClient, variables: VotableFeatureCreateMutationVariables, headers?: RequestInit['headers']) => fetcher<VotableFeatureCreateMutation, VotableFeatureCreateMutationVariables>(client, VotableFeatureCreateDocument, variables, headers);

export const VotableFeatureUpdateDocument = new TypedDocumentString(`
    mutation VotableFeatureUpdate($id: VotableFeatureId!, $input: UpdateVotableFeatureInput!, $document: [Upload!]) {
  updateVotableFeature(id: $id, input: $input, document: $document) {
    ...VotableFeatureAdminRow
  }
}
    fragment VotableFeatureAdminRow on VotableFeature {
  id
  voting_round_id
  title
  short_description
  description
  product
  use_cases {
    id
    name
    color
  }
  illustration_document_id
  position
  active
}`);

export const useVotableFeatureUpdateMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<VotableFeatureUpdateMutation, TError, VotableFeatureUpdateMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<VotableFeatureUpdateMutation, TError, VotableFeatureUpdateMutationVariables, TContext>(
      {
    mutationKey: ['VotableFeatureUpdate'],
    mutationFn: (variables?: VotableFeatureUpdateMutationVariables) => fetcher<VotableFeatureUpdateMutation, VotableFeatureUpdateMutationVariables>(client, VotableFeatureUpdateDocument, variables, headers)(),
    ...options
  }
    )};

useVotableFeatureUpdateMutation.getKey = () => ['VotableFeatureUpdate'];
useVotableFeatureUpdateMutation.getRootKey = () => ['VotableFeatureUpdate'] as const;
useVotableFeatureUpdateMutation.fetcher = (client: GraphQLClient, variables: VotableFeatureUpdateMutationVariables, headers?: RequestInit['headers']) => fetcher<VotableFeatureUpdateMutation, VotableFeatureUpdateMutationVariables>(client, VotableFeatureUpdateDocument, variables, headers);

export const VotableFeatureDeleteDocument = new TypedDocumentString(`
    mutation VotableFeatureDelete($id: VotableFeatureId!) {
  deleteVotableFeature(id: $id) {
    id
  }
}
    `);

export const useVotableFeatureDeleteMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<VotableFeatureDeleteMutation, TError, VotableFeatureDeleteMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<VotableFeatureDeleteMutation, TError, VotableFeatureDeleteMutationVariables, TContext>(
      {
    mutationKey: ['VotableFeatureDelete'],
    mutationFn: (variables?: VotableFeatureDeleteMutationVariables) => fetcher<VotableFeatureDeleteMutation, VotableFeatureDeleteMutationVariables>(client, VotableFeatureDeleteDocument, variables, headers)(),
    ...options
  }
    )};

useVotableFeatureDeleteMutation.getKey = () => ['VotableFeatureDelete'];
useVotableFeatureDeleteMutation.getRootKey = () => ['VotableFeatureDelete'] as const;
useVotableFeatureDeleteMutation.fetcher = (client: GraphQLClient, variables: VotableFeatureDeleteMutationVariables, headers?: RequestInit['headers']) => fetcher<VotableFeatureDeleteMutation, VotableFeatureDeleteMutationVariables>(client, VotableFeatureDeleteDocument, variables, headers);

export const VotingRoundsListDocument = new TypedDocumentString(`
    query VotingRoundsList {
  votingRounds {
    ...VotingRoundRow
    feature_count
  }
}
    fragment VotingRoundRow on VotingRound {
  id
  service_instance_id
  name
  description
  status
  theme
  opened_at
  closed_at
  created_at
}`);

export const useVotingRoundsListQuery = <
      TData = VotingRoundsListQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables?: VotingRoundsListQueryVariables,
      options?: Omit<UseQueryOptions<VotingRoundsListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<VotingRoundsListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<VotingRoundsListQuery, TError, TData>(
      {
    queryKey: variables === undefined ? ['VotingRoundsList'] : ['VotingRoundsList', variables],
    queryFn: fetcher<VotingRoundsListQuery, VotingRoundsListQueryVariables>(client, VotingRoundsListDocument, variables, headers),
    ...options
  }
    )};

useVotingRoundsListQuery.getKey = (variables?: VotingRoundsListQueryVariables) => variables === undefined ? ['VotingRoundsList'] : ['VotingRoundsList', variables];
useVotingRoundsListQuery.getRootKey = () => ['VotingRoundsList'] as const;
export const useInfiniteVotingRoundsListQuery = <
      TData = InfiniteData<VotingRoundsListQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: VotingRoundsListQueryVariables,
      options: Omit<UseInfiniteQueryOptions<VotingRoundsListQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<VotingRoundsListQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<VotingRoundsListQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? variables === undefined ? ['VotingRoundsList.infinite'] : ['VotingRoundsList.infinite', variables],
      queryFn: (metaData) => fetcher<VotingRoundsListQuery, VotingRoundsListQueryVariables>(client, VotingRoundsListDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteVotingRoundsListQuery.getKey = (variables?: VotingRoundsListQueryVariables) => variables === undefined ? ['VotingRoundsList.infinite'] : ['VotingRoundsList.infinite', variables];
useInfiniteVotingRoundsListQuery.getRootKey = () => ['VotingRoundsList.infinite'] as const;
useVotingRoundsListQuery.fetcher = (client: GraphQLClient, variables?: VotingRoundsListQueryVariables, headers?: RequestInit['headers']) => fetcher<VotingRoundsListQuery, VotingRoundsListQueryVariables>(client, VotingRoundsListDocument, variables, headers);

export const VotingRoundDetailDocument = new TypedDocumentString(`
    query VotingRoundDetail($id: VotingRoundId!) {
  votingRound(id: $id) {
    ...VotingRoundRow
    features {
      ...VotableFeatureAdminRow
    }
  }
}
    fragment VotableFeatureAdminRow on VotableFeature {
  id
  voting_round_id
  title
  short_description
  description
  product
  use_cases {
    id
    name
    color
  }
  illustration_document_id
  position
  active
}
fragment VotingRoundRow on VotingRound {
  id
  service_instance_id
  name
  description
  status
  theme
  opened_at
  closed_at
  created_at
}`);

export const useVotingRoundDetailQuery = <
      TData = VotingRoundDetailQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: VotingRoundDetailQueryVariables,
      options?: Omit<UseQueryOptions<VotingRoundDetailQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<VotingRoundDetailQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<VotingRoundDetailQuery, TError, TData>(
      {
    queryKey: ['VotingRoundDetail', variables],
    queryFn: fetcher<VotingRoundDetailQuery, VotingRoundDetailQueryVariables>(client, VotingRoundDetailDocument, variables, headers),
    ...options
  }
    )};

useVotingRoundDetailQuery.getKey = (variables: VotingRoundDetailQueryVariables) => ['VotingRoundDetail', variables];
useVotingRoundDetailQuery.getRootKey = () => ['VotingRoundDetail'] as const;
export const useInfiniteVotingRoundDetailQuery = <
      TData = InfiniteData<VotingRoundDetailQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: VotingRoundDetailQueryVariables,
      options: Omit<UseInfiniteQueryOptions<VotingRoundDetailQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<VotingRoundDetailQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<VotingRoundDetailQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['VotingRoundDetail.infinite', variables],
      queryFn: (metaData) => fetcher<VotingRoundDetailQuery, VotingRoundDetailQueryVariables>(client, VotingRoundDetailDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteVotingRoundDetailQuery.getKey = (variables: VotingRoundDetailQueryVariables) => ['VotingRoundDetail.infinite', variables];
useInfiniteVotingRoundDetailQuery.getRootKey = () => ['VotingRoundDetail.infinite'] as const;
useVotingRoundDetailQuery.fetcher = (client: GraphQLClient, variables: VotingRoundDetailQueryVariables, headers?: RequestInit['headers']) => fetcher<VotingRoundDetailQuery, VotingRoundDetailQueryVariables>(client, VotingRoundDetailDocument, variables, headers);

export const VotingRoundRankingDocument = new TypedDocumentString(`
    query VotingRoundRanking($id: VotingRoundId!) {
  votingRoundResults(id: $id) {
    total_voters
    round {
      id
      name
      status
    }
    results {
      vote_count
      feature {
        ...VotableFeatureAdminRow
      }
    }
  }
}
    fragment VotableFeatureAdminRow on VotableFeature {
  id
  voting_round_id
  title
  short_description
  description
  product
  use_cases {
    id
    name
    color
  }
  illustration_document_id
  position
  active
}`);

export const useVotingRoundRankingQuery = <
      TData = VotingRoundRankingQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: VotingRoundRankingQueryVariables,
      options?: Omit<UseQueryOptions<VotingRoundRankingQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<VotingRoundRankingQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<VotingRoundRankingQuery, TError, TData>(
      {
    queryKey: ['VotingRoundRanking', variables],
    queryFn: fetcher<VotingRoundRankingQuery, VotingRoundRankingQueryVariables>(client, VotingRoundRankingDocument, variables, headers),
    ...options
  }
    )};

useVotingRoundRankingQuery.getKey = (variables: VotingRoundRankingQueryVariables) => ['VotingRoundRanking', variables];
useVotingRoundRankingQuery.getRootKey = () => ['VotingRoundRanking'] as const;
export const useInfiniteVotingRoundRankingQuery = <
      TData = InfiniteData<VotingRoundRankingQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: VotingRoundRankingQueryVariables,
      options: Omit<UseInfiniteQueryOptions<VotingRoundRankingQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<VotingRoundRankingQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<VotingRoundRankingQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['VotingRoundRanking.infinite', variables],
      queryFn: (metaData) => fetcher<VotingRoundRankingQuery, VotingRoundRankingQueryVariables>(client, VotingRoundRankingDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteVotingRoundRankingQuery.getKey = (variables: VotingRoundRankingQueryVariables) => ['VotingRoundRanking.infinite', variables];
useInfiniteVotingRoundRankingQuery.getRootKey = () => ['VotingRoundRanking.infinite'] as const;
useVotingRoundRankingQuery.fetcher = (client: GraphQLClient, variables: VotingRoundRankingQueryVariables, headers?: RequestInit['headers']) => fetcher<VotingRoundRankingQuery, VotingRoundRankingQueryVariables>(client, VotingRoundRankingDocument, variables, headers);

export const EpicCreateDocument = new TypedDocumentString(`
    mutation EpicCreate($input: CreateEpicInput!) {
  createEpic(input: $input) {
    ...EpicFields
  }
}
    fragment EpicFields on Epic {
  id
  short_description
  description
  problem_to_solve
  proposed_solution
  expected_value
  title
  timeline
  edition_type
  products
  slack_link
  active
  epic_type
  created_at
  updated_at
}`);

export const useEpicCreateMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<EpicCreateMutation, TError, EpicCreateMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<EpicCreateMutation, TError, EpicCreateMutationVariables, TContext>(
      {
    mutationKey: ['EpicCreate'],
    mutationFn: (variables?: EpicCreateMutationVariables) => fetcher<EpicCreateMutation, EpicCreateMutationVariables>(client, EpicCreateDocument, variables, headers)(),
    ...options
  }
    )};

useEpicCreateMutation.getKey = () => ['EpicCreate'];
useEpicCreateMutation.getRootKey = () => ['EpicCreate'] as const;
useEpicCreateMutation.fetcher = (client: GraphQLClient, variables: EpicCreateMutationVariables, headers?: RequestInit['headers']) => fetcher<EpicCreateMutation, EpicCreateMutationVariables>(client, EpicCreateDocument, variables, headers);

export const EpicUpdateDocument = new TypedDocumentString(`
    mutation EpicUpdate($id: ID!, $input: UpdateEpicInput!) {
  updateEpic(id: $id, input: $input) {
    ...EpicFields
  }
}
    fragment EpicFields on Epic {
  id
  short_description
  description
  problem_to_solve
  proposed_solution
  expected_value
  title
  timeline
  edition_type
  products
  slack_link
  active
  epic_type
  created_at
  updated_at
}`);

export const useEpicUpdateMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<EpicUpdateMutation, TError, EpicUpdateMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<EpicUpdateMutation, TError, EpicUpdateMutationVariables, TContext>(
      {
    mutationKey: ['EpicUpdate'],
    mutationFn: (variables?: EpicUpdateMutationVariables) => fetcher<EpicUpdateMutation, EpicUpdateMutationVariables>(client, EpicUpdateDocument, variables, headers)(),
    ...options
  }
    )};

useEpicUpdateMutation.getKey = () => ['EpicUpdate'];
useEpicUpdateMutation.getRootKey = () => ['EpicUpdate'] as const;
useEpicUpdateMutation.fetcher = (client: GraphQLClient, variables: EpicUpdateMutationVariables, headers?: RequestInit['headers']) => fetcher<EpicUpdateMutation, EpicUpdateMutationVariables>(client, EpicUpdateDocument, variables, headers);

export const EpicDeleteDocument = new TypedDocumentString(`
    mutation EpicDelete($id: ID!) {
  deleteEpic(id: $id) {
    id
  }
}
    `);

export const useEpicDeleteMutation = <
      TError = unknown,
      TContext = unknown
    >(
      client: GraphQLClient,
      options?: UseMutationOptions<EpicDeleteMutation, TError, EpicDeleteMutationVariables, TContext>,
      headers?: RequestInit['headers']
    ) => {
    
    return useMutation<EpicDeleteMutation, TError, EpicDeleteMutationVariables, TContext>(
      {
    mutationKey: ['EpicDelete'],
    mutationFn: (variables?: EpicDeleteMutationVariables) => fetcher<EpicDeleteMutation, EpicDeleteMutationVariables>(client, EpicDeleteDocument, variables, headers)(),
    ...options
  }
    )};

useEpicDeleteMutation.getKey = () => ['EpicDelete'];
useEpicDeleteMutation.getRootKey = () => ['EpicDelete'] as const;
useEpicDeleteMutation.fetcher = (client: GraphQLClient, variables: EpicDeleteMutationVariables, headers?: RequestInit['headers']) => fetcher<EpicDeleteMutation, EpicDeleteMutationVariables>(client, EpicDeleteDocument, variables, headers);

export const EpicCountPerTimelineQueryDocument = new TypedDocumentString(`
    query EpicCountPerTimelineQuery {
  countEpicsPerTimeline {
    timeline
    count
  }
}
    `);

export const useEpicCountPerTimelineQueryQuery = <
      TData = EpicCountPerTimelineQueryQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables?: EpicCountPerTimelineQueryQueryVariables,
      options?: Omit<UseQueryOptions<EpicCountPerTimelineQueryQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<EpicCountPerTimelineQueryQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<EpicCountPerTimelineQueryQuery, TError, TData>(
      {
    queryKey: variables === undefined ? ['EpicCountPerTimelineQuery'] : ['EpicCountPerTimelineQuery', variables],
    queryFn: fetcher<EpicCountPerTimelineQueryQuery, EpicCountPerTimelineQueryQueryVariables>(client, EpicCountPerTimelineQueryDocument, variables, headers),
    ...options
  }
    )};

useEpicCountPerTimelineQueryQuery.getKey = (variables?: EpicCountPerTimelineQueryQueryVariables) => variables === undefined ? ['EpicCountPerTimelineQuery'] : ['EpicCountPerTimelineQuery', variables];
useEpicCountPerTimelineQueryQuery.getRootKey = () => ['EpicCountPerTimelineQuery'] as const;
export const useInfiniteEpicCountPerTimelineQueryQuery = <
      TData = InfiniteData<EpicCountPerTimelineQueryQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: EpicCountPerTimelineQueryQueryVariables,
      options: Omit<UseInfiniteQueryOptions<EpicCountPerTimelineQueryQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<EpicCountPerTimelineQueryQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<EpicCountPerTimelineQueryQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? variables === undefined ? ['EpicCountPerTimelineQuery.infinite'] : ['EpicCountPerTimelineQuery.infinite', variables],
      queryFn: (metaData) => fetcher<EpicCountPerTimelineQueryQuery, EpicCountPerTimelineQueryQueryVariables>(client, EpicCountPerTimelineQueryDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteEpicCountPerTimelineQueryQuery.getKey = (variables?: EpicCountPerTimelineQueryQueryVariables) => variables === undefined ? ['EpicCountPerTimelineQuery.infinite'] : ['EpicCountPerTimelineQuery.infinite', variables];
useInfiniteEpicCountPerTimelineQueryQuery.getRootKey = () => ['EpicCountPerTimelineQuery.infinite'] as const;
useEpicCountPerTimelineQueryQuery.fetcher = (client: GraphQLClient, variables?: EpicCountPerTimelineQueryQueryVariables, headers?: RequestInit['headers']) => fetcher<EpicCountPerTimelineQueryQuery, EpicCountPerTimelineQueryQueryVariables>(client, EpicCountPerTimelineQueryDocument, variables, headers);

export const EpicsDocument = new TypedDocumentString(`
    query Epics($count: Int!, $orderBy: EpicOrdering!, $orderMode: OrderingMode!, $searchTerm: String) {
  epics(
    first: $count
    orderBy: $orderBy
    orderMode: $orderMode
    searchTerm: $searchTerm
  ) {
    totalCount
    edges {
      node {
        ...EpicFields
      }
    }
  }
}
    fragment EpicFields on Epic {
  id
  short_description
  description
  problem_to_solve
  proposed_solution
  expected_value
  title
  timeline
  edition_type
  products
  slack_link
  active
  epic_type
  created_at
  updated_at
}`);

export const useEpicsQuery = <
      TData = EpicsQuery,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: EpicsQueryVariables,
      options?: Omit<UseQueryOptions<EpicsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseQueryOptions<EpicsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useQuery<EpicsQuery, TError, TData>(
      {
    queryKey: ['Epics', variables],
    queryFn: fetcher<EpicsQuery, EpicsQueryVariables>(client, EpicsDocument, variables, headers),
    ...options
  }
    )};

useEpicsQuery.getKey = (variables: EpicsQueryVariables) => ['Epics', variables];
useEpicsQuery.getRootKey = () => ['Epics'] as const;
export const useInfiniteEpicsQuery = <
      TData = InfiniteData<EpicsQuery>,
      TError = unknown
    >(
      client: GraphQLClient,
      variables: EpicsQueryVariables,
      options: Omit<UseInfiniteQueryOptions<EpicsQuery, TError, TData>, 'queryKey'> & { queryKey?: UseInfiniteQueryOptions<EpicsQuery, TError, TData>['queryKey'] },
      headers?: RequestInit['headers']
    ) => {
    
    return useInfiniteQuery<EpicsQuery, TError, TData>(
      (() => {
    const { queryKey: optionsQueryKey, ...restOptions } = options;
    return {
      queryKey: optionsQueryKey ?? ['Epics.infinite', variables],
      queryFn: (metaData) => fetcher<EpicsQuery, EpicsQueryVariables>(client, EpicsDocument, {...variables, ...(metaData.pageParam ?? {})}, headers)(),
      ...restOptions
    }
  })()
    )};

useInfiniteEpicsQuery.getKey = (variables: EpicsQueryVariables) => ['Epics.infinite', variables];
useInfiniteEpicsQuery.getRootKey = () => ['Epics.infinite'] as const;
useEpicsQuery.fetcher = (client: GraphQLClient, variables: EpicsQueryVariables, headers?: RequestInit['headers']) => fetcher<EpicsQuery, EpicsQueryVariables>(client, EpicsDocument, variables, headers);
