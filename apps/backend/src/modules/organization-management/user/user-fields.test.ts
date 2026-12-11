import { toGlobalId } from 'graphql-relay/node/node.js';
import { v4 as uuidv4 } from 'uuid';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../../tests/helper/test.helper';
import {
  contextAdminSecondOrga,
  contextManageAccessSecondOrga,
  contextRegistererUserSecondOrga,
  contextSimpleUserSecondOrga,
  TEST_ORGANIZATIONS,
} from '../../../../tests/tests.const';
import {
  OrderingMode,
  OrganizationCapability,
  ServiceRestriction,
  UserOrdering,
  UserServiceOrdering,
} from '../../../__generated__/resolvers-types';
import { OrganizationId } from '../../../model/kanel/public/Organization';
import User from '../../../model/kanel/public/User';
import { PortalContext } from '../../../model/portal-context';
import { ROLE_REQUIREMENTS_NOT_MET_MESSAGE } from '../../../security/directive-graphql/directive.model';
import { ErrorType } from '../../../utils/error/error.type';
import { UserDomain } from './user-domain/user.domain';

// Issue #4558: country, disabled, last_login, status and invitation_date are the 5 User fields the UsersList admin
// screen shows. country has no @auth directive (it is self-or-capability, resolved manually in user.resolver.ts); the
// other 4 carry @auth(orgaCapa: [...]).
//
// The users query is restricted to organization administrators (ADMINISTRATE_ORGANIZATION or MANAGE_ACCESS on the
// selected organization, or BYPASS): who may call it is tested per persona in users-query.test.ts. This file covers
// what the personas cannot hold: the SECOND_ORGANIZATION contexts, whose capabilities (MANAGE_PLATFORM_REGISTRATION,
// MANAGE_ACCESS outside the selected organization) are refused the whole query, and the answer of the 5 fields, of the
// sort and of the search to the callers it allows. The refusal of each field to a caller without capability is tested
// through the paths open to such callers: me, for the own row, and userServiceFromSubscription, for a colleague.
const SECOND_ORGANIZATION_ID = TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID;
const REGISTERER_ID =
  TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID;
const REGISTERER_PERSONAL_SPACE_ID =
  TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.PERSONAL_SPACE_ID;
const ADMIN_ORGA_ID =
  TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.ADMIN_ORGA.ID;

const COLLEAGUE_LAST_LOGIN = new Date('2026-03-04T05:06:07.000Z');
const COLLEAGUE_INVITATION_DATE = new Date('2026-01-02T03:04:05.000Z');

const SENSITIVE_FIELDS_QUERY = `query ($searchTerm: String) {
  users(first: 50, orderBy: email, orderMode: asc, searchTerm: $searchTerm) {
    edges {
      node {
        id
        email
        country
        last_login
        disabled
        status
        invitation_date
      }
    }
  }
}`;

type SensitiveNode = {
  id: string;
  email: string;
  country: string | null;
  last_login: Date | string | null;
  disabled: boolean | null;
  status: string | null;
  invitation_date: Date | string | null;
};
type SensitiveEdges = { node: SensitiveNode }[];
type SensitiveFieldsData = { users: { edges: SensitiveEdges } };

// A member of its own, so that no seeded user is changed: its guarded fields are all set, its country unique to it,
// and it selects the organization, so that it can also be the caller
const insertColleague = async (organizationId: OrganizationId) => {
  const { user } = await TestHelper.user.insertInOrganization(organizationId, {
    selected_organization_id: organizationId,
    country: `country-${uuidv4()}`,
    disabled: false,
    last_login: COLLEAGUE_LAST_LOGIN,
    invitation_date: COLLEAGUE_INVITATION_DATE,
  });
  return {
    colleague: user,
    cleanup: async () => {
      await TestHelper.user_Organization.delete({ user_id: user.id });
      await TestHelper.user.delete({ id: user.id });
    },
  };
};

// Edge order is whatever orderBy/orderMode sends, never assumed: a node is found by its relay id
const edgeOf = (edges: SensitiveEdges, userId: string) => {
  const index = edges.findIndex(
    ({ node }) => node.id === toGlobalId('User', userId)
  );
  const edge = edges[index];
  if (!edge) {
    throw new Error(`No edge for the user ${userId}`);
  }
  return { index, node: edge.node };
};

// The Date scalar answers the value as the resolver returns it: compared as an instant
const asInstant = (value: Date | string | null) =>
  value === null ? null : new Date(value);

const expectGuardedFieldsOf = (node: SensitiveNode, user: User) => {
  expect(node).toMatchObject({
    country: user.country,
    disabled: user.disabled,
    status: user.status,
  });
  expect(asInstant(node.last_login)).toEqual(user.last_login);
  expect(asInstant(node.invitation_date)).toEqual(user.invitation_date);
};

type FormattedErrors = readonly {
  message: string;
  path?: readonly (string | number)[];
}[];

const forbiddenFieldError = (path: (string | number)[]) =>
  expect.objectContaining({
    message: ROLE_REQUIREMENTS_NOT_MET_MESSAGE,
    path,
    extensions: { code: ErrorType.ForbiddenAccess },
  });

// Exactly these fields refused under this path: each is answered null with its own refusal, and no other error falls
// under the path
const expectFieldsRefusedUnder = (
  errors: FormattedErrors | undefined,
  path: (string | number)[],
  fields: string[]
) => {
  const under = (errors ?? []).filter(({ path: errorPath }) =>
    path.every((step, index) => errorPath?.[index] === step)
  );
  expect(under).toHaveLength(fields.length);
  expect(under).toEqual(
    expect.arrayContaining(
      fields.map((field) => forbiddenFieldError([...path, field]))
    )
  );
};

// The refusal of the @auth directive of the users query: the whole query, with no row, and no user loaded
const expectQueryRefused = (
  { data, errors }: { data?: unknown; errors?: FormattedErrors },
  loadSpy: ReturnType<typeof vi.spyOn>
) => {
  expect(data).toBeNull();
  expect(errors).toMatchObject([
    {
      message: ROLE_REQUIREMENTS_NOT_MET_MESSAGE,
      extensions: { code: ErrorType.ForbiddenAccess },
    },
  ]);
  expect(loadSpy).not.toHaveBeenCalled();
};

// The same caller, with the capabilities it holds on SECOND ORGA moved to its personal space while SECOND ORGA stays
// selected: the @auth directive and canReadGuardedUserFields read the capabilities of the selected organization only
const withCapabilitiesOutsideSelectedOrga = (
  context: PortalContext
): PortalContext =>
  ({
    ...context,
    user: {
      ...context.user,
      selected_org_capabilities: [],
      organization_capabilities: [
        {
          id: 'personal-space',
          organization: { id: REGISTERER_PERSONAL_SPACE_ID },
          capabilities: context.user.selected_org_capabilities,
        },
      ],
    },
  }) as unknown as PortalContext;

// Both contexts are the seeded REGISTERER of SECOND ORGA
const contextManageAccessOutsideSelectedOrga =
  withCapabilitiesOutsideSelectedOrga(contextManageAccessSecondOrga);
const contextRegistrationOutsideSelectedOrga =
  withCapabilitiesOutsideSelectedOrga(contextRegistererUserSecondOrga);

describe('users query - access to the sensitive User fields', () => {
  const executeAsContext = TestHelper.useGraphqlAsContext();
  const executeAs = TestHelper.useGraphqlAs();
  let colleague: User;
  let cleanupColleague: () => Promise<void>;

  beforeEach(async () => {
    ({ colleague, cleanup: cleanupColleague } = await insertColleague(
      SECOND_ORGANIZATION_ID
    ));
  });

  afterEach(async () => {
    await cleanupColleague();
    vi.restoreAllMocks();
  });

  it.each([
    {
      label: 'has no organization capability',
      context: contextSimpleUserSecondOrga,
    },
    {
      label: 'holds only MANAGE_PLATFORM_REGISTRATION',
      context: contextRegistererUserSecondOrga,
    },
    {
      label:
        'holds MANAGE_ACCESS on an organization that is not the selected one',
      context: contextManageAccessOutsideSelectedOrga,
    },
    {
      label:
        'holds MANAGE_PLATFORM_REGISTRATION on an organization that is not the selected one',
      context: contextRegistrationOutsideSelectedOrga,
    },
  ])(
    'should refuse the whole query and load no user when the caller $label',
    async ({ context }) => {
      // Given
      const loadSpy = vi.spyOn(UserDomain, 'loadUserConnection');

      // When
      const response = await executeAsContext(context, SENSITIVE_FIELDS_QUERY);

      // Then
      expectQueryRefused(response, loadSpy);
    }
  );

  it.each([
    {
      label: 'MANAGE_ACCESS',
      context: contextManageAccessSecondOrga,
      callerId: REGISTERER_ID,
    },
    {
      label: 'ADMINISTRATE_ORGANIZATION',
      context: contextAdminSecondOrga,
      callerId: ADMIN_ORGA_ID,
    },
  ])(
    'should answer every sensitive field with no error, on self and on a colleague, when the caller holds $label',
    async ({ context, callerId }) => {
      // Given
      const caller = await TestHelper.user.load({ id: callerId });

      // When
      const { data, errors } = await executeAsContext(
        context,
        SENSITIVE_FIELDS_QUERY
      );

      // Then
      expect(errors).toBeUndefined();
      const { edges } = (data as unknown as SensitiveFieldsData).users;
      expectGuardedFieldsOf(edgeOf(edges, callerId).node, caller);
      expectGuardedFieldsOf(edgeOf(edges, colleague.id).node, colleague);
    }
  );

  it('should answer every sensitive field of a colleague with no error when the caller holds BYPASS', async () => {
    // Given platformAdmin: BYPASS, a member of no organization, who sees every user

    // When
    const { data, errors } = await executeAs(
      'platformAdmin',
      SENSITIVE_FIELDS_QUERY,
      { searchTerm: colleague.email }
    );

    // Then
    expect(errors).toBeUndefined();
    const { edges } = (data as unknown as SensitiveFieldsData).users;
    expect(edges).toHaveLength(1);
    expectGuardedFieldsOf(edgeOf(edges, colleague.id).node, colleague);
  });
});

const ORDERED_USERS_QUERY = `query ($orderBy: UserOrdering!) {
  users(first: 1, orderBy: $orderBy, orderMode: desc) {
    edges { node { id } }
  }
}`;

type IdEdgesData = { users: { edges: { node: { id: string } }[] } };

const GUARDED_ORDERINGS = [
  UserOrdering.Disabled,
  UserOrdering.Country,
  UserOrdering.LastLogin,
  UserOrdering.InvitationDate,
];

const CAPABILITIES = {
  organization: [
    OrganizationCapability.AdministrateOrganization,
    OrganizationCapability.ManageAccess,
  ],
};

describe('users query - sort on a sensitive User field', () => {
  const executeAs = TestHelper.useGraphqlAs({ capabilities: CAPABILITIES });
  const executeAsContext = TestHelper.useGraphqlAsContext();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    ...GUARDED_ORDERINGS.map((orderBy) => ({
      persona: 'filigranMember' as const,
      orderBy,
    })),
    { persona: 'filigranMember', orderBy: UserOrdering.Email },
    { persona: 'filigranMember', orderBy: UserOrdering.LastName },
    {
      persona: 'otherOrganizationCapabilitiesHolder',
      orderBy: UserOrdering.LastLogin,
    },
  ] as const)(
    'should refuse the whole query and load no user when $persona orders by $orderBy',
    async ({ persona, orderBy }) => {
      // Given
      const loadSpy = vi.spyOn(UserDomain, 'loadUserConnection');

      // When
      const response = await executeAs(persona, ORDERED_USERS_QUERY, {
        orderBy,
      });

      // Then
      expectQueryRefused(response, loadSpy);
    }
  );

  it.each(GUARDED_ORDERINGS)(
    'should refuse the whole query and load no user when a caller holding MANAGE_ACCESS outside the selected organization orders by %s',
    async (orderBy) => {
      // Given contextManageAccessOutsideSelectedOrga: MANAGE_ACCESS on its personal space, SECOND ORGA selected
      const loadSpy = vi.spyOn(UserDomain, 'loadUserConnection');

      // When
      const response = await executeAsContext(
        contextManageAccessOutsideSelectedOrga,
        ORDERED_USERS_QUERY,
        { orderBy }
      );

      // Then
      expectQueryRefused(response, loadSpy);
    }
  );

  it.each([
    {
      persona: 'holds:organization:ADMINISTRATE_ORGANIZATION',
      orderBy: UserOrdering.LastLogin,
    },
    {
      persona: 'holds:organization:MANAGE_ACCESS',
      orderBy: UserOrdering.LastLogin,
    },
    { persona: 'platformAdmin', orderBy: UserOrdering.LastLogin },
  ] as const)(
    'should answer the users when $persona orders by $orderBy',
    async ({ persona, orderBy }) => {
      // Given
      const loadSpy = vi.spyOn(UserDomain, 'loadUserConnection');

      // When
      const { data, errors } = await executeAs(persona, ORDERED_USERS_QUERY, {
        orderBy,
      });

      // Then
      expect(errors).toBeUndefined();
      expect((data as unknown as IdEdgesData).users.edges).toHaveLength(1);
      expect(loadSpy).toHaveBeenCalledTimes(1);
    }
  );
});

const SEARCHED_USERS_QUERY = `query ($searchTerm: String) {
  users(first: 10, orderBy: email, orderMode: asc, searchTerm: $searchTerm) {
    edges { node { id } }
  }
}`;

describe('users query - search on a sensitive User field', () => {
  const executeAs = TestHelper.useGraphqlAs({ capabilities: CAPABILITIES });
  const executeAsContext = TestHelper.useGraphqlAsContext();
  let colleague: User;
  let cleanupColleague: () => Promise<void>;

  beforeEach(async () => {
    ({ colleague, cleanup: cleanupColleague } = await insertColleague(
      TEST_ORGANIZATIONS.FILIGRAN.ID
    ));
  });

  afterEach(async () => {
    await cleanupColleague();
    vi.restoreAllMocks();
  });

  it.each([
    { persona: 'filigranMember', searchedBy: 'country' },
    { persona: 'filigranMember', searchedBy: 'email' },
  ] as const)(
    'should refuse the whole query and load no user when $persona searches by the $searchedBy of a colleague',
    async ({ persona, searchedBy }) => {
      // Given filigranMember, without the capabilities, and a Filigran colleague with a unique country
      const loadSpy = vi.spyOn(UserDomain, 'loadUserConnection');

      // When
      const response = await executeAs(persona, SEARCHED_USERS_QUERY, {
        searchTerm: colleague[searchedBy],
      });

      // Then
      expectQueryRefused(response, loadSpy);
    }
  );

  it('should refuse the whole query and load no user when a caller holding MANAGE_ACCESS outside the selected organization searches by the country of a colleague', async () => {
    // Given contextManageAccessOutsideSelectedOrga, and a colleague in SECOND ORGA, the organization it selects
    const { colleague: secondOrgaColleague, cleanup } = await insertColleague(
      SECOND_ORGANIZATION_ID
    );
    const loadSpy = vi.spyOn(UserDomain, 'loadUserConnection');
    try {
      // When
      const response = await executeAsContext(
        contextManageAccessOutsideSelectedOrga,
        SEARCHED_USERS_QUERY,
        { searchTerm: secondOrgaColleague.country }
      );

      // Then
      expectQueryRefused(response, loadSpy);
    } finally {
      await cleanup();
    }
  });

  it.each([
    { persona: 'holds:organization:MANAGE_ACCESS', searchedBy: 'country' },
    {
      persona: 'holds:organization:ADMINISTRATE_ORGANIZATION',
      searchedBy: 'country',
    },
    { persona: 'platformAdmin', searchedBy: 'country' },
  ] as const)(
    'should find the colleague when $persona searches by its $searchedBy',
    async ({ persona, searchedBy }) => {
      // Given a Filigran colleague with a unique country, which the persona may list

      // When
      const { data, errors } = await executeAs(persona, SEARCHED_USERS_QUERY, {
        searchTerm: colleague[searchedBy],
      });

      // Then
      expect(errors).toBeUndefined();
      expect(data).toEqual({
        users: { edges: [{ node: { id: toGlobalId('User', colleague.id) } }] },
      });
    }
  );
});

const ME_QUERY = `query {
  me { id country last_login disabled status invitation_date }
}`;

describe('me query - sensitive User fields of the caller', () => {
  const executeAsUser = TestHelper.useGraphqlAsUser();

  it('should answer their own country, and refuse their 4 other fields, when a member without any organization capability reads their own account', async () => {
    // Given a member of SECOND ORGA of its own, without any organization capability, its 5 fields set
    const { colleague: caller, cleanup } = await insertColleague(
      SECOND_ORGANIZATION_ID
    );
    try {
      // When
      const { data, errors } = await executeAsUser(caller.id, ME_QUERY, {});

      // Then
      expect((data as unknown as { me: SensitiveNode }).me).toMatchObject({
        country: caller.country,
        last_login: null,
        disabled: null,
        status: null,
        invitation_date: null,
      });
      expectFieldsRefusedUnder(
        errors,
        ['me'],
        ['last_login', 'disabled', 'status', 'invitation_date']
      );
      expect(errors).toHaveLength(4);
    } finally {
      await cleanup();
    }
  });
});

const USER_SERVICES_QUERY = `query ($subscriptionId: SubscriptionId!) {
  userServiceFromSubscription(
    first: 50
    orderBy: ${UserServiceOrdering.Email}
    orderMode: ${OrderingMode.Asc}
    subscription_id: $subscriptionId
  ) {
    edges {
      node {
        user { id country last_login disabled status invitation_date }
      }
    }
  }
}`;

type UserServicesData = {
  userServiceFromSubscription: {
    edges: { node: { user: SensitiveNode } }[];
  };
};

describe('userServiceFromSubscription query - sensitive User fields of a colleague', () => {
  const executeAs = TestHelper.useGraphqlAs({
    capabilities: { service: [ServiceRestriction.ManageAccess] },
  });

  it('should refuse the 5 fields of a colleague when a service manager without organization capability lists the users of the service', async () => {
    // Given a service of Filigran the persona manages, where a Filigran colleague has a user service, its 5 fields set
    const scene = await TestHelper.userServiceScene.create();
    try {
      await TestHelper.user.update(
        { id: scene.targetUserId },
        {
          country: `country-${uuidv4()}`,
          disabled: false,
          last_login: COLLEAGUE_LAST_LOGIN,
          invitation_date: COLLEAGUE_INVITATION_DATE,
        }
      );

      // When
      const { data, errors } = await executeAs(
        'holds:service:MANAGE_ACCESS',
        USER_SERVICES_QUERY,
        { subscriptionId: scene.subscription.id },
        { serviceInstanceId: scene.serviceInstance.id }
      );

      // Then
      const { edges } = (data as unknown as UserServicesData)
        .userServiceFromSubscription;
      const index = edges.findIndex(
        ({ node }) => node.user.id === toGlobalId('User', scene.targetUserId)
      );
      expect(index).toBeGreaterThanOrEqual(0);
      expect(edges[index]?.node.user).toMatchObject({
        country: null,
        last_login: null,
        disabled: null,
        status: null,
        invitation_date: null,
      });
      expectFieldsRefusedUnder(
        errors,
        ['userServiceFromSubscription', 'edges', index, 'node', 'user'],
        ['country', 'last_login', 'disabled', 'status', 'invitation_date']
      );
    } finally {
      await scene.cleanup();
    }
  });
});
