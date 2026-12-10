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
  OrganizationCapability,
  UserOrdering,
} from '../../../__generated__/resolvers-types';
import { OrganizationId } from '../../../model/kanel/public/Organization';
import User from '../../../model/kanel/public/User';
import { PortalContext } from '../../../model/portal-context';
import { ROLE_REQUIREMENTS_NOT_MET_MESSAGE } from '../../../security/directive-graphql/directive.model';
import { ForbiddenErrorCode } from '../../../utils/error/error.code';
import { ErrorType } from '../../../utils/error/error.type';
import { UserDomain } from './user-domain/user.domain';

// Issue #4558: country, disabled, last_login, status and invitation_date are the 5 User fields the UsersList admin
// screen shows but a plain organization member must not read of a colleague. country has no @auth directive (it is
// self-or-capability, resolved manually in user.resolver.ts); the other 4 carry @auth(orgaCapa: [...]).
//
// Not an access matrix: the matrix proves who may call an operation, with one refusal per call and no data. Here the
// users query is open to every member, and each field is refused on its own, in a partial answer (data and errors
// together) that depends on the row (self or colleague). The SECOND_ORGANIZATION contexts also hold capabilities
// (MANAGE_PLATFORM_REGISTRATION, MANAGE_ACCESS outside the selected organization) no persona holds. The users query
// itself keeps its @auth directive until it moves to @Guarded: until then, its sort and search are tested with
// useGraphqlAs below.
const SECOND_ORGANIZATION_ID = TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID;
const SIMPLE_ID = TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.SIMPLE.ID;
const REGISTERER_ID =
  TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID;
const REGISTERER_PERSONAL_SPACE_ID =
  TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.PERSONAL_SPACE_ID;
const ADMIN_ORGA_ID =
  TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.ADMIN_ORGA.ID;
const ALL_GUARDED_FIELDS = [
  'country',
  'last_login',
  'disabled',
  'status',
  'invitation_date',
];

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

// Matches the frontend's reduced Users operation (SelectUsers/UserServiceForm/TrialsManageUsersForm/UploaderIdField)
const ID_EMAIL_QUERY = `query {
  users(first: 50, orderBy: email, orderMode: asc) {
    edges {
      node {
        id
        email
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
type IdEmailData = {
  users: { edges: { node: { id: string; email: string } }[] };
};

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

const forbiddenFieldError = (path: (string | number)[]) =>
  expect.objectContaining({
    message: ROLE_REQUIREMENTS_NOT_MET_MESSAGE,
    path,
    extensions: { code: ErrorType.ForbiddenAccess },
  });

type FormattedErrors = readonly { path?: readonly (string | number)[] }[];

// Row by row, so that the test does not depend on how many members the organization has: each row answers exactly
// the refusals expectedOn gives it, and no error falls outside a row
const expectRefusedFieldsByRow = (
  errors: FormattedErrors | undefined,
  edges: SensitiveEdges,
  expectedOn: (index: number) => string[]
) => {
  edges.forEach((_edge, index) => {
    const fields = expectedOn(index);
    const onRow = (errors ?? []).filter(({ path }) => path?.[2] === index);
    expect(onRow).toHaveLength(fields.length);
    expect(onRow).toEqual(
      expect.arrayContaining(
        fields.map((field) =>
          forbiddenFieldError(['users', 'edges', index, 'node', field])
        )
      )
    );
  });
  const rowsTotal = edges.reduce(
    (total, _edge, index) => total + expectedOn(index).length,
    0
  );
  expect(errors ?? []).toHaveLength(rowsTotal);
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
  const executeAsUser = TestHelper.useGraphqlAsUser();
  let colleague: User;
  let cleanupColleague: () => Promise<void>;

  beforeEach(async () => {
    ({ colleague, cleanup: cleanupColleague } = await insertColleague(
      SECOND_ORGANIZATION_ID
    ));
  });

  afterEach(async () => {
    await cleanupColleague();
  });

  it('should answer with no errors when a member without any organization capability asks for the id and email only', async () => {
    // Given contextSimpleUserSecondOrga: a member of SECOND ORGA without any organization capability

    // When
    const { data, errors } = await executeAsContext(
      contextSimpleUserSecondOrga,
      ID_EMAIL_QUERY
    );

    // Then
    expect(errors).toBeUndefined();
    const typed = data as unknown as IdEmailData;
    expect(typed.users.edges).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          node: expect.objectContaining({ id: toGlobalId('User', SIMPLE_ID) }),
        }),
      ])
    );
  });

  it('should answer their own country, and refuse their 4 other fields, when a member without any organization capability reads their own row', async () => {
    // Given a member of SECOND ORGA of its own, without any organization capability, with a country
    const { colleague: caller, cleanup } = await insertColleague(
      SECOND_ORGANIZATION_ID
    );
    try {
      // When
      const { data, errors } = await executeAsUser(
        caller.id,
        SENSITIVE_FIELDS_QUERY,
        { searchTerm: caller.email }
      );

      // Then
      const { edges } = (data as unknown as SensitiveFieldsData).users;
      expect(edges).toHaveLength(1);
      expect(edgeOf(edges, caller.id).node).toMatchObject({
        country: caller.country,
        last_login: null,
        disabled: null,
        status: null,
        invitation_date: null,
      });
      expectRefusedFieldsByRow(errors, edges, () => [
        'last_login',
        'disabled',
        'status',
        'invitation_date',
      ]);
    } finally {
      await cleanup();
    }
  });

  it.each([
    {
      label: 'has no organization capability',
      context: contextSimpleUserSecondOrga,
      callerId: SIMPLE_ID,
    },
    {
      label:
        'holds MANAGE_ACCESS on an organization that is not the selected one',
      context: contextManageAccessOutsideSelectedOrga,
      callerId: REGISTERER_ID,
    },
    {
      label:
        'holds MANAGE_PLATFORM_REGISTRATION on an organization that is not the selected one',
      context: contextRegistrationOutsideSelectedOrga,
      callerId: REGISTERER_ID,
    },
  ])(
    'should refuse the 5 fields of a colleague and all but country on self when the caller $label',
    async ({ context, callerId }) => {
      // Given
      const caller = await TestHelper.user.load({ id: callerId });

      // When
      const { data, errors } = await executeAsContext(
        context,
        SENSITIVE_FIELDS_QUERY
      );

      // Then
      const { edges } = (data as unknown as SensitiveFieldsData).users;
      const self = edgeOf(edges, callerId);
      const other = edgeOf(edges, colleague.id);
      expect(self.node).toMatchObject({
        country: caller.country,
        last_login: null,
        disabled: null,
        status: null,
        invitation_date: null,
      });
      expect(other.node).toMatchObject({
        country: null,
        last_login: null,
        disabled: null,
        status: null,
        invitation_date: null,
      });
      // Every field but country on self, the 5 on any other row
      expectRefusedFieldsByRow(errors, edges, (index) =>
        index === self.index
          ? ['last_login', 'disabled', 'status', 'invitation_date']
          : ALL_GUARDED_FIELDS
      );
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

  it('should answer status but refuse disabled, last_login and invitation_date everywhere, and country on a colleague, when the caller holds only MANAGE_PLATFORM_REGISTRATION', async () => {
    // Given
    const registerer = await TestHelper.user.load({ id: REGISTERER_ID });

    // When
    const { data, errors } = await executeAsContext(
      contextRegistererUserSecondOrga,
      SENSITIVE_FIELDS_QUERY
    );

    // Then
    const { edges } = (data as unknown as SensitiveFieldsData).users;
    const self = edgeOf(edges, REGISTERER_ID);
    const other = edgeOf(edges, colleague.id);
    expect(self.node).toMatchObject({
      country: registerer.country,
      status: registerer.status,
      last_login: null,
      disabled: null,
      invitation_date: null,
    });
    expect(other.node).toMatchObject({
      country: null,
      status: colleague.status,
      last_login: null,
      disabled: null,
      invitation_date: null,
    });
    // status is readable everywhere, country on self only
    expectRefusedFieldsByRow(errors, edges, (index) =>
      index === self.index
        ? ['last_login', 'disabled', 'invitation_date']
        : ['country', 'last_login', 'disabled', 'invitation_date']
    );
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

const expectOrderingRefused = (
  errors: FormattedErrors | undefined,
  loadSpy: ReturnType<typeof vi.spyOn>
) => {
  expect(errors).toMatchObject([
    {
      message: ForbiddenErrorCode.ForbiddenAccess,
      extensions: { code: ErrorType.ForbiddenAccess },
    },
  ]);
  expect(loadSpy).not.toHaveBeenCalled();
};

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
    { persona: 'filigranMember', orderBy: UserOrdering.Disabled },
    { persona: 'filigranMember', orderBy: UserOrdering.Country },
    { persona: 'filigranMember', orderBy: UserOrdering.LastLogin },
    { persona: 'filigranMember', orderBy: UserOrdering.InvitationDate },
    {
      persona: 'otherOrganizationCapabilitiesHolder',
      orderBy: UserOrdering.LastLogin,
    },
  ] as const)(
    'should refuse with FORBIDDEN_ACCESS and load no user when $persona orders by $orderBy',
    async ({ persona, orderBy }) => {
      // Given
      const loadSpy = vi.spyOn(UserDomain, 'loadUserConnection');

      // When
      const { errors } = await executeAs(persona, ORDERED_USERS_QUERY, {
        orderBy,
      });

      // Then
      expectOrderingRefused(errors, loadSpy);
    }
  );

  it.each(GUARDED_ORDERINGS)(
    'should refuse with FORBIDDEN_ACCESS and load no user when a caller holding MANAGE_ACCESS outside the selected organization orders by %s',
    async (orderBy) => {
      // Given contextManageAccessOutsideSelectedOrga: MANAGE_ACCESS on its personal space, SECOND ORGA selected
      const loadSpy = vi.spyOn(UserDomain, 'loadUserConnection');

      // When
      const { errors } = await executeAsContext(
        contextManageAccessOutsideSelectedOrga,
        ORDERED_USERS_QUERY,
        { orderBy }
      );

      // Then
      expectOrderingRefused(errors, loadSpy);
    }
  );

  it.each([
    { persona: 'filigranMember', orderBy: UserOrdering.Email },
    { persona: 'filigranMember', orderBy: UserOrdering.LastName },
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
  });

  it('should not find the colleague when a member without the capabilities searches by its country', async () => {
    // Given filigranMember, without the capabilities, and a Filigran colleague with a unique country

    // When
    const { data, errors } = await executeAs(
      'filigranMember',
      SEARCHED_USERS_QUERY,
      { searchTerm: colleague.country }
    );

    // Then
    expect(errors).toBeUndefined();
    expect(data).toEqual({ users: { edges: [] } });
  });

  it('should not find the colleague when a caller holding MANAGE_ACCESS outside the selected organization searches by its country', async () => {
    // Given contextManageAccessOutsideSelectedOrga, and a colleague in SECOND ORGA, the organization it selects
    const { colleague: secondOrgaColleague, cleanup } = await insertColleague(
      SECOND_ORGANIZATION_ID
    );
    try {
      // When
      const { data, errors } = await executeAsContext(
        contextManageAccessOutsideSelectedOrga,
        SEARCHED_USERS_QUERY,
        { searchTerm: secondOrgaColleague.country }
      );

      // Then
      expect(errors).toBeUndefined();
      expect(data).toEqual({ users: { edges: [] } });
    } finally {
      await cleanup();
    }
  });

  it.each([
    { persona: 'filigranMember', searchedBy: 'email' },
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
