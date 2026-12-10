import { type Knex } from 'knex';
import { db, dbRaw, paginate } from '../../../../../knexfile';
import {
  Organization,
  OrganizationCapability,
  OrganizationMember,
  OrganizationMemberConnection,
  PlatformIdentifier,
  QueryOrganizationMembersArgs,
  QueryUsersArgs,
  ServiceGroupName,
  UserAccountStatus,
  UserConnection,
  User as UserGenerated,
} from '../../../../__generated__/resolvers-types';
import { requestContext } from '../../../../context/request.context';
import CapabilityPortal from '../../../../model/kanel/public/CapabilityPortal';
import { DeploymentRequestId } from '../../../../model/kanel/public/DeploymentRequest';
import { OrganizationId } from '../../../../model/kanel/public/Organization';
import User, {
  UserId,
  UserInitializer,
  UserMutator,
} from '../../../../model/kanel/public/User';
import UserOrganization from '../../../../model/kanel/public/UserOrganization';
import UserService from '../../../../model/kanel/public/UserService';
import {
  UserLoadUserBy,
  UserWithOrganizationsAndRole,
} from '../../../../model/user';
import { ADMIN_UUID, CAPABILITY_BYPASS } from '../../../../portal.const';
import { ApiTokenReach } from '../../../../security/api-token-reach';
import {
  restrictCapabilityPortalToApiToken,
  restrictOrganizationToApiToken,
  restrictRolePortalToApiToken,
} from '../../../../security/restriction/api-token';
import {
  restrictOrganizationToMembersReadable,
  restrictOrganizationToProfessionalSpace,
} from '../../../../security/restriction/organization';
import { auth0Client } from '../../../../thirdparty/auth0/client';
import { hubspotLoginHook } from '../../../../thirdparty/hubspot/hubspot';
import { logApp } from '../../../../utils/app-logger.util';
import {
  ErrorCode,
  UnknownErrorCode,
} from '../../../../utils/error/error.code';
import { UnknownError } from '../../../../utils/error/error.util';
import { formatRawAggObject } from '../../../../utils/query-raw.util';
import { addPrefixToObject } from '../../../../utils/typescript';
import { isEmpty } from '../../../../utils/utils';
import { RolePortalDomain } from '../../../role-portal/role-portal.domain';
import { TelemetryApp } from '../../../telemetry/telemetry.app';
import { TelemetryHelper } from '../../../telemetry/telemetry.helper';
import { canReadGuardedUserFields } from '../user.security';

// The search of a reader who may not read the guarded User fields: paginate's applySearch also matches the country.
// Grouped, so that an OR never escapes the organization filter or the restrictions
const whereUserMatchesUnguardedColumns = (
  query: Knex.QueryBuilder,
  searchTerm: string
) =>
  query.where((search) =>
    search
      .whereILike('User.email', `%${searchTerm}%`)
      .orWhereILike('User.first_name', `%${searchTerm}%`)
      .orWhereILike('User.last_name', `%${searchTerm}%`)
  );

export type UserToSyncAccountStatus = User & {
  status: UserAccountStatus.Waiting | UserAccountStatus.Invited;
};

export type LoadUserByFilter = (
  addPrefixToObject<UserMutator, 'User.'> | UserMutator
) & {
  'Organization.id'?: OrganizationId;
};

// The users holding one of the capabilities in an organization, once per organization and capability held.
const getUsersWithCapabilitiesInOrganizationsQuery = (
  capabilities: OrganizationCapability[]
) =>
  db<User>('User')
    .join('User_Organization', 'User_Organization.user_id', 'User.id')
    .join(
      'UserOrganization_Capability',
      'UserOrganization_Capability.user_organization_id',
      'User_Organization.id'
    )
    .whereIn('UserOrganization_Capability.name', capabilities);

// The organizations where a user whose email the ILIKE pattern matches holds the capability, as a subquery.
export const selectOrganizationIdsWithCapabilityUserEmailLike = (
  capability: OrganizationCapability,
  pattern: string
): Knex.QueryBuilder =>
  getUsersWithCapabilitiesInOrganizationsQuery([capability])
    .whereILike('User.email', pattern)
    .select('User_Organization.organization_id');

export const UserDomain = {
  loadUsers: async (userIds: UserId[]): Promise<User[]> => {
    return db<User[]>('User').whereIn('id', userIds);
  },

  loadEmailsByIds: async (
    userIds: UserId[]
  ): Promise<Pick<User, 'id' | 'email'>[]> => {
    return db<User>('User').whereIn('id', userIds).select('id', 'email');
  },

  insertUser: async (initializer: UserInitializer): Promise<User> => {
    const [insertedUser] = await db<User>('User')
      .insert(initializer)
      .returning('*');

    if (!insertedUser) {
      throw UnknownError(UnknownErrorCode.AddingUserError);
    }

    return insertedUser;
  },

  loadUser: async (
    field: addPrefixToObject<UserMutator, 'User.'> | UserMutator
  ): Promise<User[]> => {
    return db<User>('User').where(field);
  },

  getOrganizations: (id: string) => {
    return db<Organization>('Organization')
      .leftJoin(
        'User_Organization',
        'Organization.id',
        'User_Organization.organization_id'
      )
      .leftJoin('User', 'User.id', 'User_Organization.user_id')
      .where('User.id', '=', id)
      .tap(restrictOrganizationToApiToken(id))
      .groupBy('Organization.id')
      .select('Organization.*');
  },

  getCapabilities: async (id: string) => {
    const capabilities = await db<UserLoadUserBy['capabilities']>(
      'CapabilityPortal'
    )
      .leftJoin(
        'RolePortal_CapabilityPortal as rolePortal_CapabilityPortal',
        'CapabilityPortal.id',
        '=',
        'rolePortal_CapabilityPortal.capability_portal_id'
      )
      .leftJoin(
        'User_RolePortal as user_RolePortal',
        'rolePortal_CapabilityPortal.role_portal_id',
        '=',
        'user_RolePortal.role_portal_id'
      )
      .leftJoin('User', 'User.id', '=', 'user_RolePortal.user_id')
      .where('User.id', '=', id)
      .tap(restrictCapabilityPortalToApiToken(id))
      .groupBy('CapabilityPortal.id')
      .select('CapabilityPortal.*');
    // A token never carries BYPASS, the platform administrator's included
    if (id === ADMIN_UUID && !ApiTokenReach.overUser(id)) {
      const capabilityIds = capabilities.map((c: CapabilityPortal) => c.id);
      if (!capabilityIds.includes(CAPABILITY_BYPASS.id)) {
        capabilities.push(CAPABILITY_BYPASS);
      }
    }
    return capabilities;
  },

  getRolesPortal: (id: string) => {
    return db<UserLoadUserBy['capabilities']>('RolePortal')
      .leftJoin(
        'User_RolePortal as user_RolePortal',
        'RolePortal.id',
        '=',
        'user_RolePortal.role_portal_id'
      )
      .leftJoin('User', 'User.id', '=', 'user_RolePortal.user_id')
      .where('User.id', '=', id)
      .tap(restrictRolePortalToApiToken(id))
      .select('RolePortal.*');
  },

  loadSimpleUserBy: async (
    field: addPrefixToObject<UserMutator, 'User.'> | UserMutator
  ): Promise<User> => {
    return db<User>('User').where(field).first();
  },

  loadUserPictureMinio: async (userId: string): Promise<string | null> => {
    const [user] = await db<User>('User')
      .where('id', userId)
      .select('picture_minio');
    return user?.picture_minio ?? null;
  },

  loadUserBy: async (
    field: LoadUserByFilter
  ): Promise<UserLoadUserBy | undefined> => {
    const { 'Organization.id': organizationId, ...userFilter } = field;

    const restrictToOrganization = (queryBuilder: Knex.QueryBuilder) => {
      if (!organizationId) {
        return;
      }
      queryBuilder.whereExists(function () {
        this.select(dbRaw('1'))
          .from('User_Organization')
          .whereRaw('"User_Organization"."user_id" = "User"."id"')
          .andWhere('User_Organization.organization_id', '=', organizationId);
      });
    };

    const [foundUser] = await db<UserLoadUserBy>('User')
      .where(userFilter)
      .modify(restrictToOrganization);
    if (!foundUser) {
      return;
    }

    if (foundUser.disabled) {
      throw new Error(ErrorCode.UserDisabled);
    }

    const userOrganizationCapabilityQuery = db<UserService>('User_Organization')
      .leftJoin(
        'UserOrganization_Capability',
        'User_Organization.id',
        'UserOrganization_Capability.user_organization_id'
      )
      .select(
        dbRaw(
          `COALESCE(
                      json_agg(DISTINCT "UserOrganization_Capability".name)
                      FILTER (WHERE "UserOrganization_Capability".name IS NOT NULL),
                      '[]'::json
      ) AS capabilities`
        )
      )
      .whereRaw(
        `"UserOrganization_Capability"."user_organization_id" = "UserOrg"."id"`
      );

    const userQuery = db<UserLoadUserBy>('User')
      .where(userFilter)
      .modify(restrictToOrganization)
      .leftJoin('User_Organization as UserOrg', 'User.id', 'UserOrg.user_id')
      .leftJoin('User_Organization as selected_user_orga', function () {
        this.on(
          'User.selected_organization_id',
          '=',
          'selected_user_orga.organization_id'
        ).andOn('User.id', '=', 'selected_user_orga.user_id');
      })
      .leftJoin(
        'UserOrganization_Capability',
        'selected_user_orga.id',
        'UserOrganization_Capability.user_organization_id'
      )
      .leftJoin('Organization as org', 'UserOrg.organization_id', '=', 'org.id')
      .leftJoin(
        'User_RolePortal as user_RolePortal',
        'User.id',
        '=',
        'user_RolePortal.user_id'
      )
      .leftJoin(
        'RolePortal_CapabilityPortal as rolePortal_CapabilityPortal',
        'user_RolePortal.role_portal_id',
        '=',
        'rolePortal_CapabilityPortal.role_portal_id'
      )
      .leftJoin(
        'CapabilityPortal as capability',
        'capability.id',
        '=',
        'rolePortal_CapabilityPortal.capability_portal_id'
      )
      .leftJoin(
        'RolePortal as rolePortal',
        'user_RolePortal.role_portal_id',
        '=',
        'rolePortal.id'
      )
      // Inspiration from https://github.com/knex/knex/issues/882
      .select([
        'User.*',
        dbRaw(
          formatRawAggObject({
            columnName: 'org',
            typename: 'Organization',
            as: 'Organizations',
          })
        ),
        dbRaw(
          formatRawAggObject({
            columnName: 'rolePortal',
            typename: 'RolePortal',
            as: 'roles_portal',
          })
        ),
        dbRaw(
          formatRawAggObject({
            columnName: 'capability',
            typename: 'CapabilityPortal',
            as: 'capabilities',
          })
        ),
        dbRaw(
          `COALESCE(
      json_agg(DISTINCT "UserOrganization_Capability".name)
      FILTER (WHERE "UserOrganization_Capability".name IS NOT NULL),
      '[]'
    )::json AS selected_org_capabilities`
        ),
        dbRaw(
          `COALESCE(
            json_agg( DISTINCT jsonb_build_object(
                '__typename', 'User_Organization',
                'id', "UserOrg".id,
                'organization', to_jsonb("org") || jsonb_build_object('__typename', 'Organization'),
                'capabilities', (${userOrganizationCapabilityQuery})
            ) )
              FILTER (WHERE "org".id IS NOT NULL), '[]'
          )::json AS organization_capabilities`
        ),
      ])
      .groupBy(['User.id'])
      .first();

    return userQuery;
  },

  loadUsersByCapabilitiesInOrganization: async (
    organizationId: string,
    capabilities: OrganizationCapability[]
  ): Promise<Pick<User, 'id' | 'email' | 'first_name' | 'last_name'>[]> => {
    if (!capabilities.length) {
      return [];
    }

    return getUsersWithCapabilitiesInOrganizationsQuery(capabilities)
      .where('User_Organization.organization_id', '=', organizationId)
      .select('User.id', 'User.email', 'User.first_name', 'User.last_name')
      .distinct();
  },

  loadUserEmailsByCapabilityInOrganizations: async (
    organizationIds: OrganizationId[],
    capability: OrganizationCapability
  ): Promise<{ organization_id: OrganizationId; email: string }[]> => {
    if (!organizationIds.length) {
      return [];
    }

    return getUsersWithCapabilitiesInOrganizationsQuery([capability])
      .whereIn('User_Organization.organization_id', organizationIds)
      .select('User_Organization.organization_id', 'User.email')
      .distinct()
      .orderBy('User.email', 'asc');
  },

  // No status filter: an invited, expired, waiting or disabled user is still a member, a pending request is not
  loadOrganizationMemberConnection: (
    organizationId: OrganizationId,
    {
      first,
      after,
      searchTerm,
    }: Omit<QueryOrganizationMembersArgs, 'organizationId'>
  ) => {
    const query = db<User>('User')
      .innerJoin('User_Organization as memberUserOrganization', function () {
        this.on('memberUserOrganization.user_id', '=', 'User.id').andOnVal(
          'memberUserOrganization.organization_id',
          '=',
          organizationId
        );
      })
      .innerJoin(
        'Organization',
        'Organization.id',
        'memberUserOrganization.organization_id'
      )
      .leftJoin(
        'UserOrganization_Capability as memberCapability',
        'memberCapability.user_organization_id',
        'memberUserOrganization.id'
      )
      .tap(restrictOrganizationToProfessionalSpace)
      .tap(restrictOrganizationToMembersReadable);
    if (searchTerm) {
      whereUserMatchesUnguardedColumns(query, searchTerm);
    }
    query
      .select(
        dbRaw(
          `COALESCE(array_agg(DISTINCT ??.name) FILTER (WHERE ??.name IS NOT NULL), '{}') AS capabilities`,
          ['memberCapability', 'memberCapability']
        )
      )
      .groupBy('User.id')
      // bool_or is NULL for a member without capability: COALESCE keeps them after the administrators
      .orderByRaw(
        'COALESCE(bool_or(??.name = ?), false) DESC, ??.email ASC, ??.id ASC',
        [
          'memberCapability',
          OrganizationCapability.AdministrateOrganization,
          'User',
          'User',
        ]
      );
    // searchTerm not passed to paginate: its applySearch would also match the country, which any member may list
    // here (see whereUserMatchesUnguardedColumns)
    return paginate<OrganizationMember, OrganizationMemberConnection>(
      'User',
      { first, after },
      undefined,
      query
    );
  },

  loadUserConnection: (opts: QueryUsersArgs) => {
    const loadUserQuery = db<UserGenerated>('User');

    const userOrganizationCapabilityQuery = db<UserService>('User_Organization')
      .leftJoin(
        'UserOrganization_Capability',
        'User_Organization.id',
        'UserOrganization_Capability.user_organization_id'
      )
      .select(
        dbRaw(
          `COALESCE(
                      json_agg(DISTINCT "UserOrganization_Capability".name)
                      FILTER (WHERE "UserOrganization_Capability".name IS NOT NULL),
                      '[]'::json
      ) AS capabilities`
        )
      )
      .whereRaw(
        `"UserOrganization_Capability"."user_organization_id" = "UserOrg"."id"`
      );
    loadUserQuery
      .leftJoin('User_Organization as UserOrg', 'User.id', 'UserOrg.user_id')
      .leftJoin('Organization as org', 'UserOrg.organization_id', '=', 'org.id')
      // Inspiration from https://github.com/knex/knex/issues/882
      .select([
        'User.*',
        dbRaw(
          `COALESCE(
            json_agg( DISTINCT jsonb_build_object(
                '__typename', 'User_Organization',
                'id', "UserOrg".id,
                'organization', to_jsonb("org") || jsonb_build_object('__typename', 'Organization'),
                'capabilities', (${userOrganizationCapabilityQuery})
            ) )
             FILTER (WHERE "org".id IS NOT NULL), '[]'
          )::json AS organization_capabilities`
        ),
      ])
      .groupBy(['User.id']);

    const caller = requestContext.requireUser();
    if (!RolePortalDomain.isAdmin()) {
      loadUserQuery.where(
        'UserOrg.organization_id',
        caller.selected_organization_id
      );
    }
    // A match on a guarded field would give its value away: a caller who may not read them searches the other
    // columns only (the users resolver refuses the ordering on them)
    const searchesGuardedFields = canReadGuardedUserFields(caller);
    if (opts.searchTerm && !searchesGuardedFields) {
      whereUserMatchesUnguardedColumns(loadUserQuery, opts.searchTerm);
    }
    return paginate<UserGenerated, UserConnection>(
      'User',
      searchesGuardedFields ? opts : { ...opts, searchTerm: undefined },
      undefined,
      loadUserQuery
    );
  },

  resetPassword: async (): Promise<void> => {
    const user = requestContext.requireUser();
    await auth0Client.resetPassword(user.email);
  },

  updateUser: async (
    id: UserId,
    input: UserMutator,
    expected: Omit<UserMutator, 'id'> = {}
  ): Promise<User | undefined> => {
    if (isEmpty(input)) {
      return;
    }

    const [updatedUser] = await db<User>('User')
      .where({ ...expected, id })
      .update(input)
      .returning('*');

    return updatedUser;
  },

  loadUsersToSyncAccountStatus: async (
    limit: number
  ): Promise<UserToSyncAccountStatus[]> => {
    const users = await db<User[]>('User')
      .whereIn('status', [UserAccountStatus.Waiting, UserAccountStatus.Invited])
      .where((builder) =>
        builder.whereNull('disabled').orWhere('disabled', false)
      )
      .orderByRaw('invitation_date asc nulls last')
      .limit(limit)
      .select('*');
    return users as UserToSyncAccountStatus[];
  },

  deleteUserBy: async (field: UserMutator): Promise<User | undefined> => {
    const [deletedUser] = await db<User>('User')
      .where(field)
      .delete('*')
      .returning('*');

    return deletedUser;
  },

  loadUserCapabilitiesByOrganization: async (
    user_id: UserId,
    organization_id: OrganizationId
  ): Promise<{ capabilities?: string[] }> => {
    return db<UserOrganization>('User_Organization')
      .leftJoin(
        'UserOrganization_Capability',
        'User_Organization.id',
        'UserOrganization_Capability.user_organization_id'
      )
      .where({ user_id, organization_id })
      .select([
        dbRaw('json_agg("UserOrganization_Capability".name) as capabilities'),
      ])
      .first();
  },

  loadUserDetails: async (
    field: addPrefixToObject<UserMutator, 'User.'> | UserMutator
  ): Promise<UserWithOrganizationsAndRole> => {
    const userOrganizationCapabilityQuery = db<UserService>('User_Organization')
      .leftJoin(
        'UserOrganization_Capability',
        'User_Organization.id',
        'UserOrganization_Capability.user_organization_id'
      )
      .select(
        dbRaw(
          `COALESCE(
                      json_agg(DISTINCT "UserOrganization_Capability".name)
                      FILTER (WHERE "UserOrganization_Capability".name IS NOT NULL),
                      '[]'::json
      ) AS capabilities`
        )
      )
      .whereRaw(
        `"UserOrganization_Capability"."user_organization_id" = "UserOrg"."id"`
      );
    return db<UserWithOrganizationsAndRole>('User')
      .where(field)
      .leftJoin('User_Organization as UserOrg', 'User.id', 'UserOrg.user_id')
      .leftJoin('Organization as org', 'UserOrg.organization_id', '=', 'org.id')
      .leftJoin(
        'User_RolePortal as user_RolePortal',
        'User.id',
        '=',
        'user_RolePortal.user_id'
      )
      .leftJoin(
        'RolePortal as rolePortal',
        'user_RolePortal.role_portal_id',
        '=',
        'rolePortal.id'
      )
      .select([
        'User.*',
        dbRaw(
          `COALESCE(
            json_agg( DISTINCT jsonb_build_object(
                '__typename', 'User_Organization',
                'id', "UserOrg".id,
                'organization', to_jsonb("org") || jsonb_build_object('__typename', 'Organization'),
                'capabilities', (${userOrganizationCapabilityQuery})
            ) )
              FILTER (WHERE "org".id IS NOT NULL), '[]'
          )::json AS organization_capabilities`
        ),
        dbRaw(
          formatRawAggObject({
            columnName: 'rolePortal',
            typename: 'RolePortal',
            as: 'roles_portal',
          })
        ),
      ])
      .groupBy(['User.id'])
      .first();
  },

  updateUserAtLogin: async (user: UserLoadUserBy): Promise<UserLoadUserBy> => {
    await hubspotLoginHook(user.id);

    const organizations = user.organizations.filter((o) => !o.personal_space);
    const fields: UserMutator = { last_login: new Date() };
    if (organizations.length === 1) {
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      fields.selected_organization_id = organizations[0]!.id;
    }

    const [updatedUser] = await db<User>('User')
      .where({ id: user.id })
      .update(fields)
      .returning('*');
    if (!updatedUser) {
      throw new Error(ErrorCode.UserNotFound);
    }

    try {
      const selectedOrga = user.organizations.find(
        (org) => org.id === updatedUser.selected_organization_id
      );
      if (selectedOrga) {
        const loginEvent = TelemetryHelper.buildLoginEvent(
          selectedOrga,
          user.id
        );
        await TelemetryApp.sendTelemetryEvent(loginEvent);
      }
    } catch (error) {
      logApp.error('Unable to send telemetry event for login', {
        error,
      });
    }
    const reloadedUser = await UserDomain.loadUserBy({ 'User.id': user.id });
    if (!reloadedUser) {
      throw new Error(ErrorCode.UserNotFound);
    }
    return reloadedUser;
  },

  loadUsersWithDeploymentServiceGroups: async (
    parentDeploymentRequestId: DeploymentRequestId
  ): Promise<UserServiceGroupRow[]> => {
    return db<UserServiceGroupRow>('User')
      .innerJoin(
        'ServiceGroup_User',
        'ServiceGroup_User.user_id',
        '=',
        'User.id'
      )
      .innerJoin(
        'ServiceGroup',
        'ServiceGroup.id',
        '=',
        'ServiceGroup_User.group_id'
      )
      .innerJoin(
        'DeploymentRequest',
        'DeploymentRequest.service_instance_id',
        '=',
        'ServiceGroup.service_instance_id'
      )
      .where('DeploymentRequest.parent_id', '=', parentDeploymentRequestId)
      .select(
        'User.*',
        'DeploymentRequest.platform_identifier as platform_identifier',
        'ServiceGroup.name as group_name'
      );
  },
};

export type UserServiceGroupRow = User & {
  platform_identifier: PlatformIdentifier | null;
  group_name: ServiceGroupName;
};
