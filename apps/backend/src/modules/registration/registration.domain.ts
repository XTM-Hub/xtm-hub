import { Knex } from 'knex';
import { v4 as uuidv4 } from 'uuid';
import { db, dbRaw } from '../../../knexfile';
import {
  AdminRegisteredPlatformOrdering,
  CommercialModel,
  DeploymentRequestDeploymentType,
  DeploymentRequestHubStatus,
  OrderingMode,
  OrganizationCapability,
  PlatformConfigurationStatus,
  PlatformContract,
  PlatformIdentifier,
  PortalCapability,
  RegisteredPlatformCredentialKind,
  ServiceDefinitionIdentifier,
  ServiceInstanceCreationStatus,
} from '../../__generated__/resolvers-types';
import { requestContext } from '../../context/request.context';
import { DocumentId } from '../../model/kanel/public/Document';
import Organization, {
  OrganizationId,
} from '../../model/kanel/public/Organization';
import PlatformConfigurationModel from '../../model/kanel/public/PlatformConfiguration';
import { ServiceDefinitionId } from '../../model/kanel/public/ServiceDefinition';
import ServiceInstance, {
  ServiceInstanceId,
} from '../../model/kanel/public/ServiceInstance';
import Subscription, {
  SubscriptionId,
} from '../../model/kanel/public/Subscription';
import { UserId } from '../../model/kanel/public/User';
import { securityGuard } from '../../security/guard';
import {
  AlreadyExistsErrorCode,
  ErrorCode,
} from '../../utils/error/error.code';
import { escapeLikePattern } from '../../utils/format';
import { OrganizationDomain } from '../organization-management/organization/organization.domain';
import { selectOrganizationIdsWithCapabilityUserEmailLike } from '../organization-management/user/user-domain/user.domain';
import { AuthHelper } from '../security-management/capability/auth.helper';
import { ServiceInstanceDomain } from '../service/instance/service-instance.domain';
import { SubscriptionDomain } from '../subscription/subscription.domain';
import {
  PlatformConfigurationDomain,
  selectResolvedCommercialModel,
  whereSaasCommercialModel,
} from './platform-configuration/platform-configuration.domain';
import { serviceDefinitionIdentifierMappedByPlatformIdentifier } from './registration.mapping';

export type PlatformConfigurationInput = {
  registerer_id: UserId;
  platform_id: string;
  tenant_id?: string;
  tenant_name?: string;
  platform_url: string;
  platform_title: string;
  platform_version?: string;
  platform_contract: PlatformContract;
  last_connectivity_check: Date;
  commercial_model?: CommercialModel;
} & PlatformCredentialInput;

// A registration holds a token or a public key, never both: every write of a credential sets all four columns.
export type PlatformCredentialInput =
  | {
      token: string;
      public_key: null;
      public_key_id: null;
      key_enrolled_at: null;
    }
  | {
      token: null;
      // The JSON of a PlatformPublicKey (jsonb column).
      public_key: string;
      public_key_id: string;
      key_enrolled_at: Date;
    };

export interface DomainRegisteredPlatform extends PlatformConfigurationModel {
  identifier: ServiceDefinitionIdentifier;
  illustration_document_id: DocumentId | null;
  id: string;
}

export interface PlatformOwnerOrganization extends Organization {
  service_instance_id: ServiceInstanceId;
}

// The token value never leaves the database: only whether one exists.
export interface AdminRegisteredPlatformRow {
  service_instance_id: ServiceInstanceId;
  platform_id: string;
  platform_title: string;
  platform_url: string;
  platform_version: string | null;
  platform_contract: PlatformContract;
  commercial_model: CommercialModel;
  tenant_id: string | null;
  tenant_name: string | null;
  status: PlatformConfigurationStatus;
  unregistered_at: Date | null;
  last_connectivity_check: Date | null;
  service_definition_identifier: ServiceDefinitionIdentifier;
  organization_id: OrganizationId | null;
  organization_name: string | null;
  registerer_id: UserId;
  registerer_email: string | null;
  registerer_first_name: string | null;
  registerer_last_name: string | null;
  has_token: boolean;
  public_key_id: string | null;
  key_enrolled_at: Date | null;
  is_trial: boolean;
}

export interface AdminRegisteredPlatformsFilters {
  platformIdentifier?: PlatformIdentifier;
  status?: PlatformConfigurationStatus;
  organizationId?: OrganizationId;
  credential?: RegisteredPlatformCredentialKind;
  searchTerm?: string;
}

const ADMIN_REGISTERED_PLATFORM_ORDER_COLUMNS: Record<
  AdminRegisteredPlatformOrdering,
  string
> = {
  [AdminRegisteredPlatformOrdering.Title]:
    'PlatformConfiguration.platform_title',
  [AdminRegisteredPlatformOrdering.LastConnectivityCheck]:
    'PlatformConfiguration.last_connectivity_check',
  [AdminRegisteredPlatformOrdering.OrganizationName]: 'Organization.name',
};

const ADMIN_REGISTERED_PLATFORM_SEARCH_COLUMNS = [
  'PlatformConfiguration.platform_title',
  'PlatformConfiguration.platform_url',
  'PlatformConfiguration.platform_id',
  'PlatformConfiguration.service_instance_id',
  'PlatformConfiguration.tenant_id',
  'PlatformConfiguration.tenant_name',
  'Organization.name',
  'User.email',
];

// The term is matched as %term% over every search column: a longer one cannot match more, it only costs more.
export const ADMIN_REGISTERED_PLATFORMS_SEARCH_TERM_MAX_LENGTH = 100;

// Both the user's and the admin's lists of registered platforms hide a disabled service instance.
const excludeDisabledServiceInstances = (query: Knex.QueryBuilder) =>
  query.where(
    'ServiceInstance.creation_status',
    '!=',
    ServiceInstanceCreationStatus.Disabled
  );

const getAdminRegisteredPlatformsBaseQuery = () =>
  db<PlatformConfigurationModel>('PlatformConfiguration')
    .join(
      'ServiceInstance',
      'ServiceInstance.id',
      '=',
      'PlatformConfiguration.service_instance_id'
    )
    .join(
      'ServiceDefinition',
      'ServiceDefinition.id',
      '=',
      'ServiceInstance.service_definition_id'
    )
    .leftJoin(
      getPlatformOwnerSubscriptionsQuery()
        .select('service_instance_id', 'organization_id')
        .as('OwnerSubscription'),
      'OwnerSubscription.service_instance_id',
      '=',
      'PlatformConfiguration.service_instance_id'
    )
    .leftJoin(
      'Organization',
      'Organization.id',
      '=',
      'OwnerSubscription.organization_id'
    )
    .leftJoin('User', 'User.id', '=', 'PlatformConfiguration.registerer_id')
    .modify(excludeDisabledServiceInstances)
    .whereIn(
      'ServiceDefinition.identifier',
      Object.values(serviceDefinitionIdentifierMappedByPlatformIdentifier)
    );

// The credential CHECK keeps every registration holding a token or a key, never neither, so none
// matches no row: it is kept because the filter takes every value of the enum. A Record rather than a switch, so a new
// credential kind fails check-ts until it has its condition instead of silently filtering nothing.
const WHERE_CREDENTIAL: Record<
  RegisteredPlatformCredentialKind,
  (query: Knex.QueryBuilder) => Knex.QueryBuilder
> = {
  [RegisteredPlatformCredentialKind.Key]: (query) =>
    query.whereNotNull('PlatformConfiguration.public_key_id'),
  [RegisteredPlatformCredentialKind.Token]: (query) =>
    query
      .whereNotNull('PlatformConfiguration.token')
      .whereNull('PlatformConfiguration.public_key_id'),
  [RegisteredPlatformCredentialKind.None]: (query) =>
    query
      .whereNull('PlatformConfiguration.token')
      .whereNull('PlatformConfiguration.public_key_id'),
};

const applyAdminRegisteredPlatformsFilters = (
  query: Knex.QueryBuilder,
  filters: AdminRegisteredPlatformsFilters
) => {
  const { platformIdentifier, status, organizationId, credential, searchTerm } =
    filters;
  if (platformIdentifier) {
    query.where(
      'ServiceDefinition.identifier',
      '=',
      serviceDefinitionIdentifierMappedByPlatformIdentifier[platformIdentifier]
    );
  }
  if (status) {
    query.where('PlatformConfiguration.status', '=', status);
  }
  if (organizationId) {
    query.where('OwnerSubscription.organization_id', '=', organizationId);
  }
  if (credential) {
    WHERE_CREDENTIAL[credential](query);
  }
  const trimmedSearchTerm = searchTerm
    ?.trim()
    .slice(0, ADMIN_REGISTERED_PLATFORMS_SEARCH_TERM_MAX_LENGTH);
  if (trimmedSearchTerm) {
    const pattern = `%${escapeLikePattern(trimmedSearchTerm)}%`;
    query.where((search) => {
      ADMIN_REGISTERED_PLATFORM_SEARCH_COLUMNS.forEach((column) =>
        search.orWhereRaw('CAST(?? AS text) ILIKE ?', [column, pattern])
      );
    });
  }
  return query;
};

// A trial is only ended through its own lifecycle, never unregistered by an admin: its contract is trial, or a trial
// deployment request is linked to its service instance, whatever its hub_status or counts_in_orga_quota. The admin
// list and the unregister refusal both use this definition.
const selectIsTrialRegistration = () =>
  dbRaw(
    // eslint-disable-next-line local/table-owner
    `("PlatformConfiguration"."platform_contract" = ? OR EXISTS (
      SELECT 1 FROM "DeploymentRequest"
      WHERE "DeploymentRequest"."service_instance_id" = "PlatformConfiguration"."service_instance_id"
        AND "DeploymentRequest"."type" = ?
    )) as is_trial`,
    [PlatformContract.Trial, DeploymentRequestDeploymentType.Trial]
  );

const selectAdminRegisteredPlatformColumns = (query: Knex.QueryBuilder) =>
  query.select<AdminRegisteredPlatformRow[]>([
    'PlatformConfiguration.service_instance_id',
    'PlatformConfiguration.platform_id',
    'PlatformConfiguration.platform_title',
    'PlatformConfiguration.platform_url',
    'PlatformConfiguration.platform_version',
    'PlatformConfiguration.platform_contract',
    'PlatformConfiguration.commercial_model',
    'PlatformConfiguration.tenant_id',
    'PlatformConfiguration.tenant_name',
    'PlatformConfiguration.status',
    'PlatformConfiguration.unregistered_at',
    'PlatformConfiguration.last_connectivity_check',
    'PlatformConfiguration.registerer_id',
    'ServiceDefinition.identifier as service_definition_identifier',
    'OwnerSubscription.organization_id as organization_id',
    'Organization.name as organization_name',
    'User.email as registerer_email',
    'User.first_name as registerer_first_name',
    'User.last_name as registerer_last_name',
    dbRaw('("PlatformConfiguration"."token" IS NOT NULL) as has_token'),
    'PlatformConfiguration.public_key_id',
    'PlatformConfiguration.key_enrolled_at',
    selectIsTrialRegistration(),
  ]);

const LTS_VERSION_PATTERN = '%-lts%';

const registeredPlatformsSelectColumns = () => [
  'ServiceDefinition.identifier as identifier',
  'ServiceInstance.id as id',
  'ServiceInstance.illustration_document_id as illustration_document_id',
  'PlatformConfiguration.*',
  selectResolvedCommercialModel(),
];

// An organization taking a registration over from another one: what the log of the takeover records.
export interface PlatformTakeover {
  serviceInstanceId: ServiceInstanceId;
  previousOrganizationId: OrganizationId;
  organizationId: OrganizationId;
  previousUnregisteredAt: Date | null;
}

export const RegistrationDomain = {
  registerNewPlatform: async ({
    serviceDefinitionId,
    organizationId,
    configuration,
    platformIdentifier,
    serviceInstanceCreationStatus = ServiceInstanceCreationStatus.Ready,
  }: {
    serviceDefinitionId: ServiceDefinitionId;
    organizationId: OrganizationId;
    configuration?: PlatformConfigurationInput;
    platformIdentifier: PlatformIdentifier;
    serviceInstanceCreationStatus?: ServiceInstanceCreationStatus;
  }): Promise<ServiceInstanceId> => {
    const user = requestContext.requireUser();
    await securityGuard.assertUserIsAllowedOnOrganization(user, {
      organizationId,
      requiredCapability: OrganizationCapability.ManagePlatformRegistration,
    });

    const serviceInstanceId =
      await ServiceInstanceDomain.createPlatformServiceInstance(
        serviceDefinitionId,
        platformIdentifier,
        serviceInstanceCreationStatus
      );

    await SubscriptionDomain.createSubscription({
      id: uuidv4() as SubscriptionId,
      organization_id: organizationId,
      service_instance_id: serviceInstanceId,
      start_date: new Date(),
      end_date: null,
    });

    if (configuration) {
      await PlatformConfigurationDomain.createConfiguration(
        serviceInstanceId,
        configuration
      );
    }
    return serviceInstanceId;
  },

  // Saves the registration of an existing platform, and moves it to the target organization when another one owns it.
  // Returns the takeover when the organization changed, so the caller logs it once the transaction is committed.
  refreshExistingPlatform: async (
    params: RefreshExistingPlatformParams
  ): Promise<PlatformTakeover | null> => {
    const takeover = await moveRegistrationToTargetOrganization(params);
    await PlatformConfigurationDomain.updateConfiguration(
      params.serviceInstanceId,
      toActiveConfiguration(params.configuration)
    );
    return takeover;
  },

  // Same as refreshExistingPlatform, for a token registration that was not unregistered: it is written only while it
  // still holds no key. A key enrolled since the registration was read means the platform holds its key, and it is
  // never overridden.
  refreshTokenRegistration: async (
    params: RefreshExistingPlatformParams
  ): Promise<PlatformTakeover | null> => {
    const takeover = await moveRegistrationToTargetOrganization(params);
    const isUpdated =
      await PlatformConfigurationDomain.updateConfigurationWithoutKey(
        params.serviceInstanceId,
        toActiveConfiguration(params.configuration)
      );
    if (!isUpdated) {
      throw new Error(AlreadyExistsErrorCode.PlatformAlreadyRegistered);
    }
    return takeover;
  },

  loadRegisteredPlatform: async (
    serviceInstanceId: ServiceInstanceId
  ): Promise<DomainRegisteredPlatform[]> => {
    const skipOrganizationFilter = AuthHelper.userHasPortalCapability(
      requestContext.requireUser(),
      [PortalCapability.Bypass, PortalCapability.ReadSaasMetrics]
    );
    return getRegisteredPlatformsDataQuery({ skipOrganizationFilter }).where(
      'ServiceInstance.id',
      '=',
      serviceInstanceId
    );
  },

  // Active registration of one platform tenant in the selected organization; a null tenant matches only a
  // registration without tenant.
  loadRegisteredPlatformByPlatformId: async ({
    platformIdentifier,
    platformId,
    tenantId,
  }: {
    platformIdentifier: PlatformIdentifier;
    platformId: string;
    tenantId: string | null;
  }): Promise<DomainRegisteredPlatform | undefined> => {
    const query = getRegisteredPlatformsDataQuery()
      .where(
        'ServiceDefinition.identifier',
        '=',
        serviceDefinitionIdentifierMappedByPlatformIdentifier[
          platformIdentifier
        ]
      )
      .where('PlatformConfiguration.platform_id', '=', platformId)
      .where(
        'PlatformConfiguration.status',
        '=',
        PlatformConfigurationStatus.Active
      );
    if (tenantId) {
      query.where('PlatformConfiguration.tenant_id', '=', tenantId);
    } else {
      query.whereNull('PlatformConfiguration.tenant_id');
    }
    return query.first();
  },

  loadRegisteredPlatformsByServiceInstanceIds: async (
    serviceInstanceIds: readonly ServiceInstanceId[]
  ): Promise<DomainRegisteredPlatform[]> => {
    if (serviceInstanceIds.length === 0) {
      return [];
    }
    return getRegisteredPlatformsDataQuery().whereIn('ServiceInstance.id', [
      ...serviceInstanceIds,
    ]);
  },

  loadSaasRegisteredPlatformsByPlatformIds: async (
    platformIds: readonly string[]
  ): Promise<DomainRegisteredPlatform[]> => {
    if (platformIds.length === 0) {
      return [];
    }
    const skipOrganizationFilter = AuthHelper.userHasPortalCapability(
      requestContext.requireUser(),
      [PortalCapability.Bypass, PortalCapability.ReadSaasMetrics]
    );
    return getRegisteredPlatformsDataQuery({ skipOrganizationFilter })
      .whereIn('PlatformConfiguration.platform_id', [...platformIds])
      .where(
        'PlatformConfiguration.status',
        '=',
        PlatformConfigurationStatus.Active
      )
      .modify(whereSaasCommercialModel)
      .orderBy('PlatformConfiguration.last_connectivity_check', 'desc', 'last');
  },

  loadPlatformOwnerOrganizationsByServiceInstanceIds: async (
    serviceInstanceIds: readonly ServiceInstanceId[]
  ): Promise<PlatformOwnerOrganization[]> => {
    if (serviceInstanceIds.length === 0) {
      return [];
    }
    // eslint-disable-next-line local/table-owner
    return db<Organization>('Organization')
      .join(
        getPlatformOwnerSubscriptionsQuery()
          .select('service_instance_id', 'organization_id')
          .whereIn('service_instance_id', [...serviceInstanceIds])
          .as('OwnerSubscription'),
        'OwnerSubscription.organization_id',
        '=',
        'Organization.id'
      )
      .select<PlatformOwnerOrganization[]>(
        'Organization.*',
        'OwnerSubscription.service_instance_id'
      );
  },

  // Every organization: the caller is a platform admin, checked by the resolver guard. first is clamped to a page size
  // the API allows, after is an offset cursor written by this method.
  loadAdminRegisteredPlatforms: async ({
    filters,
    offset,
    limit,
    orderBy,
    orderMode,
  }: {
    filters: AdminRegisteredPlatformsFilters;
    offset: number;
    limit: number;
    orderBy: AdminRegisteredPlatformOrdering;
    orderMode: OrderingMode;
  }): Promise<{ rows: AdminRegisteredPlatformRow[]; totalCount: number }> => {
    const filteredQuery = applyAdminRegisteredPlatformsFilters(
      getAdminRegisteredPlatformsBaseQuery(),
      filters
    );
    const countQuery = filteredQuery
      .clone()
      .count<{ count: string }[]>('PlatformConfiguration.service_instance_id');
    const rowsQuery = selectAdminRegisteredPlatformColumns(filteredQuery)
      .orderBy([
        {
          column: ADMIN_REGISTERED_PLATFORM_ORDER_COLUMNS[orderBy],
          order: orderMode,
          nulls: 'last',
        },
        { column: 'PlatformConfiguration.service_instance_id', order: 'asc' },
      ])
      .offset(offset)
      .limit(limit);

    const [rows, [countRow]] = await Promise.all([rowsQuery, countQuery]);
    return { rows, totalCount: Number(countRow?.count ?? 0) };
  },

  // Same definition of a trial as the admin list and the admin unregistration.
  isTrialRegistration: async (
    serviceInstanceId: ServiceInstanceId
  ): Promise<boolean> => {
    const registration = await db<PlatformConfigurationModel>(
      'PlatformConfiguration'
    )
      .select<{ is_trial: boolean }[]>(selectIsTrialRegistration())
      .where(
        'PlatformConfiguration.service_instance_id',
        '=',
        serviceInstanceId
      )
      .first();
    return registration?.is_trial ?? false;
  },

  loadAdminRegisteredPlatform: async (
    serviceInstanceId: ServiceInstanceId
  ): Promise<AdminRegisteredPlatformRow | undefined> =>
    selectAdminRegisteredPlatformColumns(
      getAdminRegisteredPlatformsBaseQuery().where(
        'PlatformConfiguration.service_instance_id',
        '=',
        serviceInstanceId
      )
    ).first(),

  loadAllActiveRegisteredPlatformsByPlatformIdentifier: async (
    platformIdentifier: PlatformIdentifier,
    { isLts }: { isLts?: boolean } = {}
  ): Promise<DomainRegisteredPlatform[]> => {
    const serviceDefinitionIdentifier =
      serviceDefinitionIdentifierMappedByPlatformIdentifier[platformIdentifier];

    // eslint-disable-next-line local/table-owner
    return db<ServiceInstance>('ServiceInstance')
      .leftJoin(
        'PlatformConfiguration',
        'PlatformConfiguration.service_instance_id',
        '=',
        'ServiceInstance.id'
      )
      .leftJoin(
        'ServiceDefinition',
        'ServiceDefinition.id',
        '=',
        'ServiceInstance.service_definition_id'
      )
      .where(
        'ServiceInstance.creation_status',
        '!=',
        ServiceInstanceCreationStatus.Disabled
      )
      .where('ServiceDefinition.identifier', '=', serviceDefinitionIdentifier)
      .where(
        'PlatformConfiguration.status',
        '=',
        PlatformConfigurationStatus.Active
      )
      .modify((queryBuilder) => {
        // A platform without a version matches neither LIKE nor NOT LIKE
        if (isLts !== undefined) {
          queryBuilder.where(
            'PlatformConfiguration.platform_version',
            isLts ? 'like' : 'not like',
            LTS_VERSION_PATTERN
          );
        }
      })
      .select(registeredPlatformsSelectColumns());
  },

  loadRegisteredPlatforms: async (
    query: {
      platformIdentifier?: PlatformIdentifier;
      onlyActive?: boolean;
      onlyTrial?: boolean;
      hasDeployedResources?: boolean;
    } = {}
  ): Promise<DomainRegisteredPlatform[]> => {
    const { platformIdentifier, onlyActive, onlyTrial, hasDeployedResources } =
      query;
    const serviceDefinitionIdentifiers = platformIdentifier
      ? [
          serviceDefinitionIdentifierMappedByPlatformIdentifier[
            platformIdentifier
          ],
        ]
      : Object.values(serviceDefinitionIdentifierMappedByPlatformIdentifier);

    return getRegisteredPlatformsDataQuery()
      .whereIn('ServiceDefinition.identifier', serviceDefinitionIdentifiers)
      .where(function () {
        this.where('PlatformConfiguration.status', '=', 'active').orWhereNull(
          'PlatformConfiguration.service_instance_id'
        );
      })
      .where(function () {
        if (onlyActive) {
          this.whereNull('DeploymentRequest.id').orWhere(function () {
            this.where(
              'DeploymentRequest.counts_in_orga_quota',
              '=',
              true
            ).andWhere(
              'DeploymentRequest.hub_status',
              '=',
              DeploymentRequestHubStatus.Active
            );
          });
        }
      })
      .where(function () {
        if (onlyTrial) {
          this.whereNotNull('DeploymentRequest.id').andWhere(function () {
            this.where(
              'DeploymentRequest.counts_in_orga_quota',
              '=',
              true
            ).andWhere(
              'DeploymentRequest.type',
              '=',
              DeploymentRequestDeploymentType.Trial
            );
          });
        }
      })
      .where(function () {
        if (hasDeployedResources) {
          this.whereExists(function () {
            // eslint-disable-next-line local/table-owner
            this.from('OneClickDeployment')
              .whereRaw(
                '"OneClickDeployment".platform_id = "PlatformConfiguration".platform_id'
              )
              .whereRaw(
                '"OneClickDeployment".tenant_id IS NOT DISTINCT FROM "PlatformConfiguration".tenant_id'
              );
          });
        }
      });
  },
};

interface RefreshExistingPlatformParams {
  configuration: PlatformConfigurationInput;
  serviceInstanceId: ServiceInstanceId;
  targetOrganizationId: OrganizationId;
}

// Active again: the update clears unregistered_at.
const toActiveConfiguration = (configuration: PlatformConfigurationInput) => ({
  ...configuration,
  status: PlatformConfigurationStatus.Active,
});

// Checks the user may save the registration, and moves it to the target organization when another one owns it.
// Another organization takes a registration over only when it was explicitly unregistered (unregistered_at): one a
// connectivity check or the platform itself marked inactive, or an active one, stays with its owner organization
// unless the user may manage platform registrations on it as well. A trial never moves to another organization.
const moveRegistrationToTargetOrganization = async ({
  serviceInstanceId,
  targetOrganizationId,
}: RefreshExistingPlatformParams): Promise<PlatformTakeover | null> => {
  const user = requestContext.requireUser();
  await securityGuard.assertUserIsAllowedOnOrganization(user, {
    organizationId: targetOrganizationId,
    requiredCapability: OrganizationCapability.ManagePlatformRegistration,
  });

  const registration =
    await PlatformConfigurationDomain.loadConfigurationByServiceInstance(
      serviceInstanceId
    );
  if (!registration) {
    throw new Error(ErrorCode.PlatformNotRegistered);
  }
  const subscription = await SubscriptionDomain.loadSubscriptionBy({
    service_instance_id: serviceInstanceId,
  });
  if (!subscription) {
    throw new Error(ErrorCode.SubscriptionNotFound);
  }

  let takeover: PlatformTakeover | null = null;
  if (subscription.organization_id !== targetOrganizationId) {
    const userOrganizations = await OrganizationDomain.loadOrganizationsByUser(
      user.id
    );
    if (userOrganizations.length > 2) {
      throw new Error(ErrorCode.RegistrationOnAnotherOrganizationForbidden);
    }

    const isExplicitlyUnregistered =
      registration.status === PlatformConfigurationStatus.Inactive &&
      registration.unregistered_at !== null;
    if (!isExplicitlyUnregistered) {
      await securityGuard.assertUserIsAllowedOnOrganization(user, {
        organizationId: subscription.organization_id,
        requiredCapability: OrganizationCapability.ManagePlatformRegistration,
      });
    }

    // Checked before the subscription or the token change: a trial stays with its organization, whoever
    // unregistered it. The owner organization connecting its own trial again never gets here.
    if (await RegistrationDomain.isTrialRegistration(serviceInstanceId)) {
      throw new Error(ErrorCode.RegistrationOnAnotherOrganizationForbidden);
    }

    await SubscriptionDomain.transferSubscriptionToOrganization({
      subscriptionId: subscription.id,
      organizationId: targetOrganizationId,
    });
    // Read before updateConfiguration clears it.
    takeover = {
      serviceInstanceId,
      previousOrganizationId: subscription.organization_id,
      organizationId: targetOrganizationId,
      previousUnregisteredAt: registration.unregistered_at,
    };
  }
  return takeover;
};

// The owner of a platform is the organization of its newest subscription.
const getPlatformOwnerSubscriptionsQuery = () =>
  // eslint-disable-next-line local/table-owner
  db<Subscription>('Subscription')
    .distinctOn('service_instance_id')
    .orderBy([
      { column: 'service_instance_id' },
      { column: 'start_date', order: 'desc', nulls: 'last' },
      { column: 'id', order: 'asc' },
    ]);

const getRegisteredPlatformsBaseQuery = () =>
  // eslint-disable-next-line local/table-owner
  db<ServiceInstance>('ServiceInstance')
    .leftJoin(
      'PlatformConfiguration',
      'PlatformConfiguration.service_instance_id',
      '=',
      'ServiceInstance.id'
    )
    .leftJoin(
      'ServiceDefinition',
      'ServiceDefinition.id',
      '=',
      'ServiceInstance.service_definition_id'
    )
    .modify(excludeDisabledServiceInstances);

/**
 * The registrations SaasPlatform.registered_platform reads, on a service instance not disabled: active and SaaS. Every
 * organization: only a READ_SAAS_METRICS holder lists the SaaS platforms, and its loader skips the organization filter.
 * The SaaS platform lists match any such registration of a platform id, while the display keeps its most recently seen
 * one.
 */
const selectActiveSaasRegistrations = (): Knex.QueryBuilder =>
  getRegisteredPlatformsBaseQuery()
    .where(
      'PlatformConfiguration.status',
      '=',
      PlatformConfigurationStatus.Active
    )
    .modify(whereSaasCommercialModel);

// The SaaS registrations with their owner organization, as loadPlatformOwnerOrganizationsByServiceInstanceIds reads
// it: the one of the newest subscription of the service instance. NULL without any subscription.
const selectActiveSaasRegistrationsWithOwner = (): Knex.QueryBuilder =>
  selectActiveSaasRegistrations()
    .leftJoin(
      getPlatformOwnerSubscriptionsQuery()
        .select('service_instance_id', 'organization_id')
        .as('OwnerSubscription'),
      'OwnerSubscription.service_instance_id',
      '=',
      'ServiceInstance.id'
    )
    .leftJoin(
      'Organization',
      'Organization.id',
      '=',
      'OwnerSubscription.organization_id'
    );

/**
 * The platform ids of the SaaS registrations whose owner organization has a name, or an administrator with an email,
 * that the ILIKE pattern matches.
 */
export const selectSaasPlatformIdsByOwnerOrganizationLike = (
  pattern: string
): Knex.QueryBuilder =>
  selectActiveSaasRegistrationsWithOwner()
    .where((owner) =>
      owner
        .whereILike('Organization.name', pattern)
        .orWhereIn(
          'Organization.id',
          selectOrganizationIdsWithCapabilityUserEmailLike(
            OrganizationCapability.AdministrateOrganization,
            pattern
          )
        )
    )
    .select('PlatformConfiguration.platform_id');

/**
 * The platform ids of the SaaS registrations the board links to their metrics: not the XTM One ones, which have no
 * metrics page. Never null, so that NOT IN on them is safe.
 */
export const selectConnectedSaasPlatformIds = (): Knex.QueryBuilder =>
  selectActiveSaasRegistrations()
    .whereNotIn('ServiceDefinition.identifier', [
      ServiceDefinitionIdentifier.XtmoneRegistration,
    ])
    .select('PlatformConfiguration.platform_id');

/**
 * The name of the organization SaasPlatform.registered_platform shows for the platform whose id is at the column, as a
 * correlated subquery: the owner of its most recently seen SaaS registration, the one
 * loadSaasRegisteredPlatformsByPlatformIds orders first, an XTM One one included. Null without a registration, or
 * when that registration has no owner, even if an older one has. On a tie of last_connectivity_check, which the
 * display leaves to the database, the service instance id decides.
 */
export const selectShownSaasOwnerOrganizationName = (
  platformIdColumn: string
): Knex.QueryBuilder =>
  selectActiveSaasRegistrationsWithOwner()
    .where(
      'PlatformConfiguration.platform_id',
      '=',
      dbRaw('??', [platformIdColumn])
    )
    .orderBy([
      {
        column: 'PlatformConfiguration.last_connectivity_check',
        order: 'desc',
        nulls: 'last',
      },
      { column: 'PlatformConfiguration.service_instance_id', order: 'asc' },
    ])
    .limit(1)
    .select('Organization.name');

const getRegisteredPlatformsDataQuery = ({
  skipOrganizationFilter = false,
}: { skipOrganizationFilter?: boolean } = {}): Knex.QueryBuilder<
  ServiceInstance,
  DomainRegisteredPlatform[]
> => {
  const user = requestContext.requireUser();
  const userSelectedOrganization = user.selected_organization_id;
  const query = getRegisteredPlatformsBaseQuery()
    .leftJoin(
      'Subscription',
      'Subscription.service_instance_id',
      '=',
      'ServiceInstance.id'
    )
    .leftJoin(
      'DeploymentRequest',
      'DeploymentRequest.service_instance_id',
      '=',
      'ServiceInstance.id'
    )
    .select(registeredPlatformsSelectColumns());
  if (!skipOrganizationFilter) {
    query.where('Subscription.organization_id', '=', userSelectedOrganization);
  }
  return query;
};
