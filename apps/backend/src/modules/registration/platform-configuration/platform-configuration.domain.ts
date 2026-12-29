import { Knex } from 'knex';
import z from 'zod';
import { db, dbRaw } from '../../../../knexfile';
import {
  CommercialModel,
  PlatformConfigurationStatus,
  PlatformContract,
  PlatformIdentifier,
} from '../../../__generated__/resolvers-types';
import { withTransaction } from '../../../context/database.context';
import { OrganizationId } from '../../../model/kanel/public/Organization';
import PlatformConfiguration, {
  PlatformConfigurationMutator,
} from '../../../model/kanel/public/PlatformConfiguration';
import ServiceDefinition from '../../../model/kanel/public/ServiceDefinition';
import { ServiceInstanceId } from '../../../model/kanel/public/ServiceInstance';
import { UserId } from '../../../model/kanel/public/User';
import { logApp } from '../../../utils/app-logger.util';
import { ErrorCode } from '../../../utils/error/error.code';
import { formatRawObject } from '../../../utils/query-raw.util';
import { isUuid } from '../../../utils/uuid.util';
import { DeploymentRequestDomain } from '../../deployment/deployment.domain';
import { PLATFORM_ASSERTION_KID_MAX_LENGTH } from '../../security-management/token/platform-assertion.util';
import type { PlatformConfigurationInput } from '../registration.domain';
import { platformIdentifierMappedByServiceDefinitionIdentifier } from '../registration.mapping';

// A platform URL is stored and rendered as a link: only web schemes, never javascript: or file:.
export const PlatformUrlSchema = z.url({ protocol: /^https?$/ });

const PlatformConfigurationFieldsSchema = z.object({
  registerer_id: z.uuid(),
  platform_id: z.uuid(),
  tenant_id: z.string().min(1).optional(),
  tenant_name: z.string().min(1).optional(),
  platform_url: PlatformUrlSchema,
  platform_title: z.string().min(1),
  platform_version: z.string().min(1).optional(),
  platform_contract: z.enum(PlatformContract),
  last_connectivity_check: z.date().optional(),
});

// A token or a public key, never both (the platformconfiguration_credential_check constraint allows both).
const PlatformConfigurationValidationSchema = z.union([
  PlatformConfigurationFieldsSchema.extend({
    token: z.uuid(),
    public_key: z.null(),
    public_key_id: z.null(),
    key_enrolled_at: z.null(),
  }).strict(),
  PlatformConfigurationFieldsSchema.extend({
    token: z.null(),
    public_key: z.string().min(1),
    public_key_id: z.string().min(1).max(PLATFORM_ASSERTION_KID_MAX_LENGTH),
    key_enrolled_at: z.date(),
  }).strict(),
]);

export type FullPlatformConfiguration = {
  platformConfiguration: PlatformConfiguration;
  serviceDefinition: ServiceDefinition;
  platformIdentifier: PlatformIdentifier;
};

type PlatformConfigurationWithDefinition = PlatformConfiguration & {
  service_definition: (Partial<ServiceDefinition> & { id?: string }) | null;
};

const resolvePlatformFromJoinedRow = (
  row: PlatformConfigurationWithDefinition
): FullPlatformConfiguration => {
  const { service_definition, ...platformConfiguration } = row;
  if (!service_definition?.id) {
    throw new Error(ErrorCode.ServiceDefinitionNotFound);
  }
  const serviceDefinition = service_definition as ServiceDefinition;
  const platformIdentifier =
    platformIdentifierMappedByServiceDefinitionIdentifier[
      serviceDefinition.identifier
    ];
  if (!platformIdentifier) {
    throw new Error(ErrorCode.InvalidPlatformIdentifier);
  }
  return {
    platformConfiguration,
    serviceDefinition,
    platformIdentifier,
  };
};

// The public JWK a product enrolls (TDR-34): the Hub never stores a private key.
export type PlatformPublicKey = {
  kty: 'OKP';
  crv: 'Ed25519';
  x: string;
  kid: string;
  alg: 'EdDSA';
  use: 'sig';
};

// The partial unique index on (platform_id, tenant, public_key_id): a key is enrolled on one registration of a
// platform and tenant at most, a registration unregistered on purpose left aside.
export const PLATFORM_KEY_UNIQUE_CONSTRAINT =
  'platformconfiguration_platform_tenant_key_unique';

const arePlatformAndTenantUuids = ({
  platform_id,
  tenant_id,
}: {
  platform_id: string;
  tenant_id?: string | null;
}): boolean =>
  isUuid(platform_id) &&
  (tenant_id === undefined || tenant_id === null || isUuid(tenant_id));

const areCredentialsUuids = ({
  platform_id,
  token,
  tenant_id,
}: {
  platform_id: string;
  token: string;
  tenant_id?: string | null;
}): boolean =>
  arePlatformAndTenantUuids({ platform_id, tenant_id }) && isUuid(token);

// A null tenant is the registration of the whole instance, never "any tenant": an OpenAEV instance shares one key
// across all its tenant registrations.
const whereTenant = (
  qb: Knex.QueryBuilder,
  tenantId: string | null,
  column = 'tenant_id'
): Knex.QueryBuilder =>
  tenantId === null ? qb.whereNull(column) : qb.where(column, '=', tenantId);

// The SaaS Manager pushed the platform as a production instance.
const SAAS_MANAGER_PROD_PLATFORM = `EXISTS (SELECT 1 FROM "SaasManagerInstance" WHERE "SaasManagerInstance"."id" = "PlatformConfiguration"."platform_id" AND "SaasManagerInstance"."data"->>'commercial_model' = 'PROD')`;

/**
 * The commercial model of the platform, selected as commercial_model after PlatformConfiguration.*, which it replaces:
 * a platform stored as OTHER is SAAS when the SaaS Manager pushed it as PROD. A platform without a configuration has none.
 */
export const selectResolvedCommercialModel = (): Knex.Raw =>
  dbRaw(
    `CASE WHEN "PlatformConfiguration"."commercial_model" = ? AND ${SAAS_MANAGER_PROD_PLATFORM} THEN ? ELSE "PlatformConfiguration"."commercial_model" END AS commercial_model`,
    [CommercialModel.Other, CommercialModel.Saas]
  );

// Keeps the SaaS platforms: stored as SAAS, or pushed by the SaaS Manager as PROD.
export const whereSaasCommercialModel = (
  query: Knex.QueryBuilder
): Knex.QueryBuilder =>
  query.where((saas) =>
    saas
      .where(
        'PlatformConfiguration.commercial_model',
        '=',
        CommercialModel.Saas
      )
      .orWhereRaw(SAAS_MANAGER_PROD_PLATFORM)
  );

const buildJoinedConfigurationQuery = () =>
  db<PlatformConfiguration>('PlatformConfiguration')
    .leftJoin(
      'ServiceInstance',
      'ServiceInstance.id',
      '=',
      'PlatformConfiguration.service_instance_id'
    )
    .leftJoin(
      'ServiceDefinition',
      'ServiceDefinition.id',
      '=',
      'ServiceInstance.service_definition_id'
    )
    .select([
      'PlatformConfiguration.*',
      selectResolvedCommercialModel(),
      dbRaw(
        formatRawObject({
          columnName: 'ServiceDefinition',
          typename: 'ServiceDefinition',
          as: 'service_definition',
        })
      ),
    ]);

// The column's value when the registration holds no token, else null.
const keptWithoutToken = (column: keyof PlatformConfiguration) =>
  dbRaw('CASE WHEN "token" IS NULL THEN ?? END', [column]);

export const PlatformConfigurationDomain = {
  countConfigurationsByRegisterer: async (userId: UserId): Promise<number> => {
    const result = await db<PlatformConfiguration>('PlatformConfiguration')
      .where('registerer_id', '=', userId)
      .count<[{ count: string }]>('service_instance_id as count')
      .first();
    return Number(result?.count ?? 0);
  },

  countConfigurationsByOrganization: async (
    organizationId: OrganizationId
  ): Promise<number> => {
    const result = await db<PlatformConfiguration>('PlatformConfiguration')
      .join(
        'Subscription',
        'Subscription.service_instance_id',
        '=',
        'PlatformConfiguration.service_instance_id'
      )
      .where('Subscription.organization_id', '=', organizationId)
      .count<[{ count: string }]>(
        'PlatformConfiguration.service_instance_id as count'
      )
      .first();
    return Number(result?.count ?? 0);
  },

  isPlatformConfigurationValid: async (
    config: Record<string, unknown>
  ): Promise<boolean> => {
    const { success, error } =
      PlatformConfigurationValidationSchema.safeParse(config);
    if (!success) {
      logApp.error('Invalid platform configuration', { error });
    }
    return success;
  },

  // activeOnly: only an active registration authenticates its platform, an unregistered one matches nothing.
  loadConfigurationByPlatformAndToken: async ({
    platform_id,
    token,
    tenant_id,
    withoutTenantId,
    activeOnly,
  }: {
    platform_id: string;
    token: string;
    tenant_id?: string;
    withoutTenantId?: boolean;
    activeOnly?: boolean;
  }): Promise<PlatformConfiguration | undefined> => {
    if (!areCredentialsUuids({ platform_id, token, tenant_id })) {
      return undefined;
    }

    const qb = db<PlatformConfiguration>('PlatformConfiguration')
      .where('platform_id', '=', platform_id)
      .where('token', '=', token);

    if (activeOnly) {
      qb.where('status', '=', PlatformConfigurationStatus.Active);
    }

    if (tenant_id) {
      qb.where('tenant_id', '=', tenant_id);
    } else if (withoutTenantId) {
      qb.whereNull('tenant_id');
    }

    return qb.first('PlatformConfiguration.*', selectResolvedCommercialModel());
  },

  // The registration a platform assertion names, with its product.
  loadResolvedConfigurationByPlatformAndKeyId: async ({
    platform_id,
    tenant_id,
    public_key_id,
  }: {
    platform_id: string;
    tenant_id: string | null;
    public_key_id: string;
  }): Promise<FullPlatformConfiguration | undefined> => {
    if (!arePlatformAndTenantUuids({ platform_id, tenant_id })) {
      return undefined;
    }

    const qb = buildJoinedConfigurationQuery()
      .where('PlatformConfiguration.platform_id', '=', platform_id)
      .where('PlatformConfiguration.public_key_id', '=', public_key_id)
      // An unregistered registration no longer reserves its key: the one that holds it now is the registration.
      .whereNull('PlatformConfiguration.unregistered_at');

    const row = (await whereTenant(
      qb,
      tenant_id,
      'PlatformConfiguration.tenant_id'
    ).first()) as PlatformConfigurationWithDefinition | undefined;
    return row ? resolvePlatformFromJoinedRow(row) : undefined;
  },

  // Whether an active registration of the platform has enrolled a key: its token was replaced, and no longer
  // authenticates it.
  hasActiveEnrolledKey: async (platform_id: string): Promise<boolean> => {
    if (!isUuid(platform_id)) {
      return false;
    }
    const row = await db<PlatformConfiguration>('PlatformConfiguration')
      .where('platform_id', '=', platform_id)
      .where('status', '=', PlatformConfigurationStatus.Active)
      .whereNull('unregistered_at')
      .whereNotNull('public_key_id')
      .first('service_instance_id');
    return row !== undefined;
  },

  // Whether the active registration of this tenant of the platform (the whole instance for a null tenant) has enrolled
  // a key: a token another tenant enrolled says nothing about this one.
  hasActiveEnrolledKeyForTenant: async (
    platform_id: string,
    tenant_id: string | null
  ): Promise<boolean> => {
    if (!arePlatformAndTenantUuids({ platform_id, tenant_id })) {
      return false;
    }
    const qb = db<PlatformConfiguration>('PlatformConfiguration')
      .where('platform_id', '=', platform_id)
      .where('status', '=', PlatformConfigurationStatus.Active)
      .whereNotNull('public_key_id');
    const row = await whereTenant(qb, tenant_id).first('service_instance_id');
    return row !== undefined;
  },

  // Stores the key and revokes the token in one conditional statement, on an active registration only (an
  // unregistered one no longer vouches for its token), and only when it holds no key or this very key (same kid and
  // same x: a kid alone does not name the key, another key pair may reuse it): of two concurrent
  // enrollments with the same token, the second waits for the first, then matches nothing, so a second key can never
  // replace the first one here. A trial registers with the token of its deployment request, which no longer vouches for
  // it once it holds a key: that token is marked consumed in the same transaction.
  enrollKey: async ({
    platform_id,
    tenant_id,
    token,
    publicKey,
  }: {
    platform_id: string;
    tenant_id: string | null;
    token: string;
    publicKey: PlatformPublicKey;
  }): Promise<PlatformConfiguration | undefined> => {
    if (!areCredentialsUuids({ platform_id, token, tenant_id })) {
      return undefined;
    }

    return withTransaction(async () => {
      const qb = db<PlatformConfiguration>('PlatformConfiguration')
        .where('platform_id', '=', platform_id)
        .where('token', '=', token)
        .where('status', '=', PlatformConfigurationStatus.Active)
        .where((keyQb) =>
          keyQb
            .whereNull('public_key_id')
            .orWhere((sameKeyQb) =>
              sameKeyQb
                .where('public_key_id', '=', publicKey.kid)
                .whereRaw(`public_key->>'x' = ?`, [publicKey.x])
            )
        );

      const [enrolled] = await whereTenant(qb, tenant_id)
        .update({
          public_key: JSON.stringify(publicKey),
          public_key_id: publicKey.kid,
          key_enrolled_at: new Date(),
          token: null,
        })
        .returning('*');

      if (enrolled) {
        await DeploymentRequestDomain.consumePlatformTokensOfServiceInstance(
          enrolled.service_instance_id
        );
      }
      return enrolled;
    });
  },

  // The keys the active registrations of a platform (and tenant) enrolled, to answer an enrollment its token no longer
  // matches. The column is jsonb: the caller validates what it reads.
  loadActiveEnrolledKeys: async ({
    platform_id,
    tenant_id,
  }: {
    platform_id: string;
    tenant_id: string | null;
  }): Promise<
    Pick<PlatformConfiguration, 'public_key' | 'public_key_id'>[]
  > => {
    if (!arePlatformAndTenantUuids({ platform_id, tenant_id })) {
      return [];
    }
    const qb = db<PlatformConfiguration>('PlatformConfiguration')
      .where('platform_id', '=', platform_id)
      .where('status', '=', PlatformConfigurationStatus.Active)
      .whereNotNull('public_key_id');
    return whereTenant(qb, tenant_id).select('public_key', 'public_key_id');
  },

  loadConfigurationByPlatform: async (
    platformId: string,
    options?: { tenantId?: string | null } & PlatformConfigurationMutator
  ): Promise<PlatformConfiguration | undefined> => {
    const { tenantId, ...filter } = options ?? {};

    const qb = db<PlatformConfiguration>('PlatformConfiguration')
      .where('platform_id', '=', platformId)
      .where(filter)
      .first()
      .select('*');

    if (tenantId) {
      qb.where('tenant_id', '=', tenantId);
    }

    return qb;
  },

  loadResolvedConfigurationByServiceInstance: async (
    serviceInstanceId: ServiceInstanceId
  ): Promise<FullPlatformConfiguration | undefined> => {
    if (!isUuid(serviceInstanceId)) {
      return undefined;
    }
    const row = (await buildJoinedConfigurationQuery()
      .where(
        'PlatformConfiguration.service_instance_id',
        '=',
        serviceInstanceId
      )
      .first()) as PlatformConfigurationWithDefinition | undefined;
    return row ? resolvePlatformFromJoinedRow(row) : undefined;
  },

  loadConfigurationByServiceInstance: async (
    serviceInstanceId: ServiceInstanceId
  ): Promise<PlatformConfiguration | undefined> =>
    db<PlatformConfiguration>('PlatformConfiguration')
      .select('*')
      .where('service_instance_id', '=', serviceInstanceId)
      .first(),

  // Of two concurrent calls only the first gets true. explicit marks the unregistration as asked for by the owner
  // organization or a platform admin, on an active registration or one the Hub deactivated: only then may another
  // organization connect the platform, or its register link replace its credential. Any other deactivation (an omitted
  // tenant, a platform reporting itself removed) moves an active registration only and leaves the marker null: the
  // registration stays with its owner organization and keeps its credential.
  deactivateConfiguration: async (
    serviceInstanceId: ServiceInstanceId,
    { explicit }: { explicit: boolean }
  ): Promise<boolean> => {
    const updated = await db<PlatformConfiguration>('PlatformConfiguration')
      .update({
        status: PlatformConfigurationStatus.Inactive,
        // Unregistered on purpose: the key no longer vouches for anything, so its kid is freed for another
        // registration of the platform. A registration holding only its key keeps it, as a registration always holds a
        // credential: inactive, it authenticates nothing, and registering again replaces it. A registration
        // deactivated by the Hub itself keeps its key, the only credential it can come back with.
        ...(explicit
          ? {
              unregistered_at: new Date(),
              public_key: keptWithoutToken('public_key'),
              public_key_id: keptWithoutToken('public_key_id'),
              key_enrolled_at: keptWithoutToken('key_enrolled_at'),
            }
          : {}),
      })
      .where('service_instance_id', '=', serviceInstanceId)
      .where((query) =>
        explicit
          ? query.whereNull('unregistered_at')
          : query.where('status', '=', PlatformConfigurationStatus.Active)
      )
      .returning('service_instance_id');
    return updated.length > 0;
  },

  // A registration that becomes active again is no longer unregistered.
  updateConfiguration: async (
    serviceInstanceId: ServiceInstanceId,
    mutator: PlatformConfigurationMutator
  ) => {
    await db<PlatformConfiguration>('PlatformConfiguration')
      .update(
        mutator.status === PlatformConfigurationStatus.Active
          ? { ...mutator, unregistered_at: null }
          : mutator
      )
      .where('service_instance_id', '=', serviceInstanceId);
  },

  // Updates the registration only while it holds no key: an enrollment that committed meanwhile is never overwritten.
  // Whether it was updated.
  updateConfigurationWithoutKey: async (
    serviceInstanceId: ServiceInstanceId,
    mutator: PlatformConfigurationMutator
  ): Promise<boolean> => {
    const updated = await db<PlatformConfiguration>('PlatformConfiguration')
      .update(
        mutator.status === PlatformConfigurationStatus.Active
          ? { ...mutator, unregistered_at: null }
          : mutator
      )
      .where('service_instance_id', '=', serviceInstanceId)
      .whereNull('public_key_id')
      .returning('service_instance_id');
    return updated.length > 0;
  },

  // Creates the registration of a service instance, never replaces it. Whether it was created.
  insertConfigurationIfAbsent: async (
    serviceInstanceId: ServiceInstanceId,
    config: PlatformConfigurationInput
  ): Promise<boolean> => {
    const inserted = await db<PlatformConfiguration>('PlatformConfiguration')
      .insert({
        service_instance_id: serviceInstanceId,
        ...config,
      })
      .onConflict('service_instance_id')
      .ignore()
      .returning('service_instance_id');
    return inserted.length > 0;
  },

  createConfiguration: async (
    serviceInstanceId: ServiceInstanceId,
    config: PlatformConfigurationInput
  ) => {
    await db<PlatformConfiguration>('PlatformConfiguration').insert({
      service_instance_id: serviceInstanceId,
      ...config,
    });
  },

  // Whether the registration was written: false when it already holds a key.
  upsertConfiguration: async (
    serviceInstanceId: ServiceInstanceId,
    config: PlatformConfigurationInput
  ): Promise<boolean> => {
    const written = await db<PlatformConfiguration>('PlatformConfiguration')
      .insert({
        service_instance_id: serviceInstanceId,
        ...config,
      })
      .returning('service_instance_id')
      .onConflict('service_instance_id')
      .merge()
      // A registration that enrolled a key no longer has a token: a deployment token read before the enrollment
      // committed must not come back next to the key, nor replace it.
      .whereNull('PlatformConfiguration.public_key_id');
    return written.length > 0;
  },

  deleteConfigurationBy: async (conditions: PlatformConfigurationMutator) => {
    await db<PlatformConfiguration>('PlatformConfiguration')
      .where(conditions)
      .delete();
  },

  loadResolvedConfigurationByPlatform: async (
    platformId: string,
    options?: { tenantId?: string | null } & PlatformConfigurationMutator
  ): Promise<FullPlatformConfiguration | undefined> => {
    const { tenantId, ...filter } = options ?? {};

    const prefixedFilter = Object.fromEntries(
      Object.entries(filter).map(([key, value]) => [
        `PlatformConfiguration.${key}`,
        value,
      ])
    );

    const qb = buildJoinedConfigurationQuery()
      .where('PlatformConfiguration.platform_id', '=', platformId)
      .where(prefixedFilter);

    if (tenantId) {
      qb.where('PlatformConfiguration.tenant_id', '=', tenantId);
    }

    const row = (await qb.first()) as
      PlatformConfigurationWithDefinition | undefined;
    return row ? resolvePlatformFromJoinedRow(row) : undefined;
  },

  // activeOnly: see loadConfigurationByPlatformAndToken.
  loadResolvedConfigurationByPlatformAndToken: async ({
    platform_id,
    token,
    tenant_id,
    withoutTenantId,
    activeOnly,
  }: {
    platform_id: string;
    token: string;
    tenant_id?: string;
    withoutTenantId?: boolean;
    activeOnly?: boolean;
  }): Promise<FullPlatformConfiguration | undefined> => {
    if (!areCredentialsUuids({ platform_id, token, tenant_id })) {
      return undefined;
    }

    const qb = buildJoinedConfigurationQuery()
      .where('PlatformConfiguration.platform_id', '=', platform_id)
      .where('PlatformConfiguration.token', '=', token);

    if (activeOnly) {
      qb.where(
        'PlatformConfiguration.status',
        '=',
        PlatformConfigurationStatus.Active
      );
    }

    if (tenant_id) {
      qb.where('PlatformConfiguration.tenant_id', '=', tenant_id);
    } else if (withoutTenantId) {
      qb.whereNull('PlatformConfiguration.tenant_id');
    }

    const row = (await qb.first()) as
      PlatformConfigurationWithDefinition | undefined;
    return row ? resolvePlatformFromJoinedRow(row) : undefined;
  },

  loadActiveConfigurationsByPlatformExcludingTenants: async (
    platformId: string,
    excludedTenantIds: string[],
    silentSince?: Date
  ): Promise<PlatformConfiguration[]> => {
    const qb = db<PlatformConfiguration[]>('PlatformConfiguration')
      .where('platform_id', '=', platformId)
      .where('status', '=', PlatformConfigurationStatus.Active)
      .whereNotNull('tenant_id')
      .select('*');

    if (excludedTenantIds.length > 0) {
      qb.whereNotIn('tenant_id', excludedTenantIds);
    }

    if (silentSince) {
      qb.where((silent) =>
        silent
          .whereNull('last_connectivity_check')
          .orWhere('last_connectivity_check', '<', silentSince)
      );
    }

    return qb;
  },
};
