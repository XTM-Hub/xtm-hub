import { toGlobalId } from 'graphql-relay/node/node.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../../tests/helper/test.helper';
import {
  contextSimpleUserFiligran2,
  GRAPHQL_RESOLVE_INFO,
  TEST_DATA_LOADERS,
  TEST_ORGANIZATIONS,
} from '../../../../tests/tests.const';
import { OrganizationCapability } from '../../../__generated__/resolvers-types';
import { OrganizationId } from '../../../model/kanel/public/Organization';
import { UserId } from '../../../model/kanel/public/User';
import { ROLE_REQUIREMENTS_NOT_MET_MESSAGE } from '../../../security/directive-graphql/directive.model';
import { SubscriptionDataLoader } from '../../subscription/subscription.dataloader';
import { UserDomain } from './user-domain/user.domain';
import { UserAuthApp } from './user.auth.app';
import usersResolver from './user.resolver';

// Who reads organizations, organization_capabilities, capabilities, roles_portal and selected_org_capabilities: the user
// themselves, BYPASS, or a reader who manages the users of an organization the user is a member of
const FILIGRAN_ID = TEST_ORGANIZATIONS.FILIGRAN.ID;
const SECOND_ORGANIZATION_ID = TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID;
const NOT_AUTHENTICATED_MESSAGE = 'Not authorized: You are not authenticated';

const MEMBERSHIP_FIELDS = [
  'organizations',
  'organization_capabilities',
  'capabilities',
  'roles_portal',
  'selected_org_capabilities',
] as const;

const GUARDED_FIELDS = [
  ...MEMBERSHIP_FIELDS,
  'country',
  'disabled',
  'last_login',
  'status',
  'invitation_date',
  'selected_organization_id',
  'pending_organization_id',
  'has_replied_satisfaction',
] as const;

const USER_SELECTION = `email organizations { id } organization_capabilities { id }
  capabilities { name } roles_portal { name } selected_org_capabilities`;

type UserNode = { email: string; organizations: { id: string }[] | null };
type ErrorPath = (string | number)[];
type FormattedErrors = readonly { message: string; path?: ErrorPath }[];

// A member of its own, so that no seeded user is changed, with the organization capabilities given
const insertMember = async (
  organizationId: OrganizationId,
  capabilities: OrganizationCapability[] = []
) => {
  const { user, userOrganization } = await TestHelper.user.insertInOrganization(
    organizationId,
    { selected_organization_id: organizationId, country: 'FR' }
  );
  for (const name of capabilities) {
    await TestHelper.user_OrganizationCapability.create({
      user_organization_id: userOrganization.id,
      name,
    });
  }
  return {
    user,
    cleanup: async () => {
      await TestHelper.user_OrganizationCapability.delete({
        user_organization_id: userOrganization.id,
      });
      await TestHelper.user_Organization.delete({ user_id: user.id });
      await TestHelper.user.delete({ id: user.id });
    },
  };
};

const userAt = (data: unknown, path: ErrorPath) =>
  path.reduce<unknown>(
    (node, step) => (node as Record<string, unknown>)[step],
    data
  ) as UserNode;

// The path of the user of this email in a list of the answer: the order of the lists is not part of the rule
const pathInList = (
  data: unknown,
  listPath: ErrorPath,
  userPath: ErrorPath,
  email: string
): ErrorPath => {
  const list = userAt(data, listPath) as unknown as unknown[];
  const index = list.findIndex(
    (_, position) =>
      userAt(data, [...listPath, position, ...userPath]).email === email
  );
  expect(index).toBeGreaterThanOrEqual(0);
  return [...listPath, index, ...userPath];
};

const refusalsUnder = (errors: FormattedErrors | undefined, path: ErrorPath) =>
  (errors ?? [])
    .filter(({ path: errorPath }) =>
      path.every((step, index) => errorPath?.[index] === step)
    )
    .map(({ message, path: errorPath }) => ({
      message,
      field: errorPath?.[path.length],
    }));

const refusalOf = (fields: readonly string[], message: string) =>
  expect.arrayContaining(fields.map((field) => ({ message, field })));

// A user service and a service group of Filigran, to reach another user
const createPaths = async (targetUserId: UserId, readerIds: UserId[]) => {
  const service = await TestHelper.userServiceScene.create();
  const group = await TestHelper.serviceInstanceWithGroup.createSubscribed();
  for (const user_id of [targetUserId, ...readerIds]) {
    await TestHelper.serviceGroupUser.create({
      group_id: group.serviceGroup.id,
      user_id,
    });
  }
  return {
    service,
    group,
    cleanup: async () => {
      await group.cleanup();
      await service.cleanup();
    },
  };
};

type Paths = Awaited<ReturnType<typeof createPaths>>;

// The paths to another user open to any member of its organization
const MEMBER_PATHS = [
  {
    name: 'userServiceFromSubscription',
    operation: `query ($id: SubscriptionId!) {
      userServiceFromSubscription(first: 50, orderBy: email, orderMode: asc, subscription_id: $id) {
        edges { node { user { ${USER_SELECTION} } } }
      }
    }`,
    variables: ({ service }: Paths) => ({ id: service.subscription.id }),
    pathOf: () => ['userServiceFromSubscription', 'edges', 0, 'node', 'user'],
  },
  {
    name: 'subscriptionById.user_service',
    operation: `query ($id: SubscriptionId) {
      subscriptionById(subscription_id: $id) { user_service { user { ${USER_SELECTION} } } }
    }`,
    variables: ({ service }: Paths) => ({ id: service.subscription.id }),
    pathOf: () => ['subscriptionById', 'user_service', 0, 'user'],
  },
  {
    name: 'registeredPlatform.myGroups.users',
    operation: `query ($id: ServiceInstanceId!) {
      registeredPlatform(input: { service_instance_id: $id }) { myGroups { users { ${USER_SELECTION} } } }
    }`,
    variables: ({ group }: Paths) => ({ id: group.serviceInstanceId }),
    pathOf: (data: unknown, email: string) =>
      pathInList(
        data,
        ['registeredPlatform', 'myGroups', 0, 'users'],
        [],
        email
      ),
  },
];

describe('membership fields of another User', () => {
  const executeAsUser = TestHelper.useGraphqlAsUser();
  const executeAs = TestHelper.useGraphqlAs();
  const stubbedSubscriptionLoaders = TEST_DATA_LOADERS.subscription;
  let target: Awaited<ReturnType<typeof insertMember>>;

  beforeAll(async () => {
    // The test context stubs this loader
    TEST_DATA_LOADERS.subscription = SubscriptionDataLoader.create();
    target = await insertMember(FILIGRAN_ID);
  });

  afterAll(async () => {
    await target.cleanup();
    TEST_DATA_LOADERS.subscription = stubbedSubscriptionLoaders;
  });

  const readPath = async (
    path: (typeof MEMBER_PATHS)[number],
    readerCapabilities: OrganizationCapability[]
  ) => {
    const reader = await insertMember(FILIGRAN_ID, readerCapabilities);
    const paths = await createPaths(target.user.id, [reader.user.id]);
    try {
      const { data, errors } = await executeAsUser(
        reader.user.id,
        path.operation,
        path.variables(paths)
      );
      // The user service paths hold one user, the one of the scene: only a group list is searched by email
      const userPath = path.pathOf(data, target.user.email);
      return {
        user: userAt(data, userPath),
        errors: errors as unknown as FormattedErrors | undefined,
        userPath,
      };
    } finally {
      await paths.cleanup();
      await reader.cleanup();
    }
  };

  it.each(MEMBER_PATHS)(
    'should refuse the membership fields when a member without capability reads another member through $name',
    async (path) => {
      // Given a member of Filigran without any organization capability

      // When
      const { errors, userPath } = await readPath(path, []);

      // Then
      expect(refusalsUnder(errors, userPath)).toEqual(
        refusalOf(MEMBERSHIP_FIELDS, ROLE_REQUIREMENTS_NOT_MET_MESSAGE)
      );
    }
  );

  it.each(
    MEMBER_PATHS.flatMap((path) =>
      [
        OrganizationCapability.ManageAccess,
        OrganizationCapability.AdministrateOrganization,
      ].map((capability) => ({ ...path, capability }))
    )
  )(
    'should answer the membership fields when a member holding $capability reads another member through $name',
    async ({ capability, ...path }) => {
      // Given a reader who manages the users of Filigran

      // When
      const { user, errors } = await readPath(path, [capability]);

      // Then
      expect({ errors, organizations: user.organizations }).toEqual({
        errors: undefined,
        organizations: [{ id: toGlobalId('Organization', FILIGRAN_ID) }],
      });
    }
  );

  it('should answer the membership fields when the reader holds BYPASS and is a member of no organization of the user', async () => {
    // Given platformAdmin
    const paths = await createPaths(target.user.id, []);
    try {
      // When
      const { data, errors } = await executeAs(
        'platformAdmin',
        MEMBER_PATHS[0]!.operation,
        MEMBER_PATHS[0]!.variables(paths)
      );

      // Then
      expect({
        errors,
        organizations: userAt(data, MEMBER_PATHS[0]!.pathOf(data, ''))
          .organizations,
      }).toEqual({
        errors: undefined,
        organizations: [{ id: toGlobalId('Organization', FILIGRAN_ID) }],
      });
    } finally {
      await paths.cleanup();
    }
  });

  it('should answer the membership fields when a member without capability reads their own account', async () => {
    // Given
    const reader = await insertMember(FILIGRAN_ID);
    try {
      // When
      const { data, errors } = await executeAsUser(
        reader.user.id,
        `query { me { ${USER_SELECTION} } }`,
        {}
      );

      // Then
      expect({
        errors,
        organizations: userAt(data, ['me']).organizations,
      }).toEqual({
        errors: undefined,
        organizations: [{ id: toGlobalId('Organization', FILIGRAN_ID) }],
      });
    } finally {
      await reader.cleanup();
    }
  });

  it('should refuse the membership fields when the answer of login is read without a session', async () => {
    // Given a login that answers the account, on a request that carries no session
    vi.spyOn(UserAuthApp, 'login').mockResolvedValue(
      await UserDomain.loadUserDetails({ 'User.id': target.user.id })
    );

    // When
    const { errors } = await executeAs(
      'anonymous',
      `mutation { login(email: "member@filigran.io", password: "x") { ${USER_SELECTION} } }`,
      {}
    );

    // Then
    expect(
      refusalsUnder(errors as unknown as FormattedErrors, ['login'])
    ).toEqual(refusalOf(MEMBERSHIP_FIELDS, NOT_AUTHENTICATED_MESSAGE));
  });
});

// These operations require MANAGE_PLATFORM_REGISTRATION, which does not manage users
describe('membership fields of a User read through the service group operations', () => {
  const executeAsUser = TestHelper.useGraphqlAsUser();

  const read = async (operation: 'serviceGroups' | 'bundle') => {
    const reader = await insertMember(FILIGRAN_ID, [
      OrganizationCapability.ManagePlatformRegistration,
    ]);
    const target = await insertMember(FILIGRAN_ID);
    const { bundle, children } =
      await TestHelper.deploymentRequest.createBundle({
        children: [{}],
      });
    const serviceInstanceId = children[0]!.service_instance_id;
    const group = await TestHelper.serviceGroup.create({
      service_instance_id: serviceInstanceId,
    });
    await TestHelper.serviceGroupUser.create({
      group_id: group.id,
      user_id: target.user.id,
    });
    try {
      const { data, errors } = await executeAsUser(
        reader.user.id,
        operation === 'serviceGroups'
          ? `query ($id: ServiceInstanceId!) { serviceGroups(serviceInstanceId: $id) { users { ${USER_SELECTION} } } }`
          : `query ($id: ServiceInstanceId!) { bundleUserServiceGroups(serviceInstanceId: $id) { user { ${USER_SELECTION} } } }`,
        {
          id:
            operation === 'serviceGroups'
              ? serviceInstanceId
              : bundle.service_instance_id,
        }
      );
      const userPath =
        operation === 'serviceGroups'
          ? pathInList(
              data,
              ['serviceGroups', 0, 'users'],
              [],
              target.user.email
            )
          : pathInList(
              data,
              ['bundleUserServiceGroups'],
              ['user'],
              target.user.email
            );
      return refusalsUnder(errors as unknown as FormattedErrors, userPath);
    } finally {
      await TestHelper.deploymentRequest.deleteBundle(bundle.id);
      await target.cleanup();
      await reader.cleanup();
    }
  };

  it.each(['serviceGroups', 'bundle'] as const)(
    'should refuse the membership fields when the reader does not manage users and lists the %s members',
    async (operation) => {
      // Given a member of Filigran holding MANAGE_PLATFORM_REGISTRATION only

      // When
      const refusals = await read(operation);

      // Then
      expect(refusals).toEqual(
        refusalOf(MEMBERSHIP_FIELDS, ROLE_REQUIREMENTS_NOT_MET_MESSAGE)
      );
    }
  );
});

// A direct call reaches a user the reader may share no organization with
describe('guarded User field resolvers - organization of the user', () => {
  type FieldResolver = (
    parent: unknown,
    args: unknown,
    context: unknown,
    info: unknown
  ) => Promise<unknown>;

  const resolveAsAdminOf = async (
    organizationId: OrganizationId,
    field: (typeof GUARDED_FIELDS)[number]
  ) => {
    const reader = await insertMember(organizationId, [
      OrganizationCapability.AdministrateOrganization,
    ]);
    const target = await insertMember(FILIGRAN_ID);
    try {
      const context = {
        ...contextSimpleUserFiligran2,
        user: await UserDomain.loadUserBy({ 'User.id': reader.user.id }),
      };
      const resolve = usersResolver.User![field] as unknown as FieldResolver;
      return await resolve(target.user, {}, context, GRAPHQL_RESOLVE_INFO).then(
        () => 'answered',
        (error: Error) => error.message
      );
    } finally {
      await target.cleanup();
      await reader.cleanup();
    }
  };

  it.each(GUARDED_FIELDS)(
    'should refuse %s when the reader administers another organization than those of the user',
    async (field) => {
      // Given an administrator of SECOND ORGA and a member of Filigran only

      // When
      const outcome = await resolveAsAdminOf(SECOND_ORGANIZATION_ID, field);

      // Then
      expect(outcome).toBe(ROLE_REQUIREMENTS_NOT_MET_MESSAGE);
    }
  );

  it.each(GUARDED_FIELDS)(
    'should answer %s when the reader administers an organization of the user',
    async (field) => {
      // Given an administrator of Filigran and a member of Filigran

      // When
      const outcome = await resolveAsAdminOf(FILIGRAN_ID, field);

      // Then
      expect(outcome).toBe('answered');
    }
  );
});

describe('guarded User fields of a pending user', () => {
  const executeAsUser = TestHelper.useGraphqlAsUser();

  it('should refuse the guarded fields when an administrator of the organization lists a pending user', async () => {
    // Given a member of SECOND ORGA waiting to join Filigran, and an administrator of Filigran
    const reader = await insertMember(FILIGRAN_ID, [
      OrganizationCapability.AdministrateOrganization,
    ]);
    const pending = await insertMember(SECOND_ORGANIZATION_ID);
    const request = {
      user_id: pending.user.id,
      organization_id: FILIGRAN_ID,
    };
    await TestHelper.user_OrganizationPending.create(request);

    try {
      // When
      const { errors } = await executeAsUser(
        reader.user.id,
        `query ($searchTerm: String) {
          pendingUsers(first: 1, orderBy: email, orderMode: asc, searchTerm: $searchTerm) {
            edges { node { ${USER_SELECTION} country disabled last_login status invitation_date selected_organization_id pending_organization_id has_replied_satisfaction } }
          }
        }`,
        { searchTerm: pending.user.email }
      );

      // Then
      const userPath = ['pendingUsers', 'edges', 0, 'node'];
      expect(
        refusalsUnder(errors as unknown as FormattedErrors, userPath)
      ).toEqual(refusalOf(GUARDED_FIELDS, ROLE_REQUIREMENTS_NOT_MET_MESSAGE));
    } finally {
      await TestHelper.user_OrganizationPending.delete(request);
      await pending.cleanup();
      await reader.cleanup();
    }
  });
});
