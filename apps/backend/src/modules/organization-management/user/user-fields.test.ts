import { toGlobalId } from 'graphql-relay/node/node.js';
import { describe, expect, it } from 'vitest';
import { TestHelper } from '../../../../tests/helper/test.helper';
import {
  contextAdminSecondOrga,
  contextManageAccessSecondOrga,
  contextRegistererUserSecondOrga,
  contextSimpleUserSecondOrga,
  TEST_ORGANIZATIONS,
} from '../../../../tests/tests.const';
import { ErrorType } from '../../../utils/error/error.type';

// Issue #4558: country, disabled, last_login, status and invitation_date are the 5 User fields the UsersList admin
// screen shows but a plain organization member must not read of a colleague. country has no @auth directive (it is
// self-or-capability, resolved manually in user.resolver.ts); the other 4 carry @auth(orgaCapa: [...]).
const SIMPLE_ID = TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.SIMPLE.ID;
const ADMIN_ORGA_ID =
  TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.ADMIN_ORGA.ID;
const REGISTERER_ID =
  TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID;

const SENSITIVE_FIELDS_QUERY = `query {
  users(first: 50, orderBy: email, orderMode: asc) {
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
  last_login: unknown;
  disabled: boolean | null;
  status: string | null;
  invitation_date: unknown;
};
type SensitiveFieldsData = { users: { edges: { node: SensitiveNode }[] } };
type IdEmailData = {
  users: { edges: { node: { id: string; email: string } }[] };
};

// Edge order is whatever orderBy/orderMode sends, never assumed: a node is found by its relay id
const nodeIndexOf = (edges: { node: SensitiveNode }[], userId: string) =>
  edges.findIndex(({ node }) => node.id === toGlobalId('User', userId));

const forbiddenFieldError = (path: (string | number)[]) =>
  expect.objectContaining({
    message:
      'Not authorized: The provided role does not meet schema requirements',
    path,
    extensions: { code: ErrorType.ForbiddenAccess },
  });

describe('users query - access to the sensitive User fields', () => {
  const executeAsContext = TestHelper.useGraphqlAsContext();

  it('should answer the id/email-only query with no errors for a member without any organization capability', async () => {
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

  it('should let a member without any organization capability read their own country, but refuse disabled, last_login, status and invitation_date on self and on a colleague, and country on the colleague', async () => {
    // Given
    const realSimple = await TestHelper.user.load({ id: SIMPLE_ID });

    // When
    const { data, errors } = await executeAsContext(
      contextSimpleUserSecondOrga,
      SENSITIVE_FIELDS_QUERY
    );

    // Then
    const typed = data as unknown as SensitiveFieldsData;
    const edges = typed.users.edges;
    const selfIndex = nodeIndexOf(edges, SIMPLE_ID);
    const colleagueIndex = nodeIndexOf(edges, ADMIN_ORGA_ID);
    expect(selfIndex).toBeGreaterThanOrEqual(0);
    expect(colleagueIndex).toBeGreaterThanOrEqual(0);

    expect(edges[selfIndex]!.node).toMatchObject({
      country: realSimple.country,
      last_login: null,
      disabled: null,
      status: null,
      invitation_date: null,
    });
    expect(edges[colleagueIndex]!.node).toMatchObject({
      country: null,
      last_login: null,
      disabled: null,
      status: null,
      invitation_date: null,
    });
    expect(errors).toEqual(
      expect.arrayContaining([
        forbiddenFieldError([
          'users',
          'edges',
          selfIndex,
          'node',
          'last_login',
        ]),
        forbiddenFieldError(['users', 'edges', selfIndex, 'node', 'disabled']),
        forbiddenFieldError(['users', 'edges', selfIndex, 'node', 'status']),
        forbiddenFieldError([
          'users',
          'edges',
          selfIndex,
          'node',
          'invitation_date',
        ]),
        forbiddenFieldError([
          'users',
          'edges',
          colleagueIndex,
          'node',
          'country',
        ]),
        forbiddenFieldError([
          'users',
          'edges',
          colleagueIndex,
          'node',
          'last_login',
        ]),
        forbiddenFieldError([
          'users',
          'edges',
          colleagueIndex,
          'node',
          'disabled',
        ]),
        forbiddenFieldError([
          'users',
          'edges',
          colleagueIndex,
          'node',
          'status',
        ]),
        forbiddenFieldError([
          'users',
          'edges',
          colleagueIndex,
          'node',
          'invitation_date',
        ]),
      ])
    );
  });

  it.each([
    {
      context: contextManageAccessSecondOrga,
      callerId: REGISTERER_ID,
      label: 'a caller holding MANAGE_ACCESS',
    },
    {
      context: contextAdminSecondOrga,
      callerId: ADMIN_ORGA_ID,
      label: 'a caller holding ADMINISTRATE_ORGANIZATION',
    },
  ])(
    'should answer every sensitive field with no error, on self and on a colleague, for $label',
    async ({ context, callerId }) => {
      // Given
      const colleagueId = callerId === SIMPLE_ID ? ADMIN_ORGA_ID : SIMPLE_ID;
      const realCaller = await TestHelper.user.load({ id: callerId });
      const realColleague = await TestHelper.user.load({ id: colleagueId });

      // When
      const { data, errors } = await executeAsContext(
        context,
        SENSITIVE_FIELDS_QUERY
      );

      // Then
      expect(errors).toBeUndefined();
      const typed = data as unknown as SensitiveFieldsData;
      const edges = typed.users.edges;
      const selfIndex = nodeIndexOf(edges, callerId);
      const colleagueIndex = nodeIndexOf(edges, colleagueId);
      expect(selfIndex).toBeGreaterThanOrEqual(0);
      expect(colleagueIndex).toBeGreaterThanOrEqual(0);

      expect(edges[selfIndex]!.node).toMatchObject({
        country: realCaller.country,
        last_login: realCaller.last_login,
        disabled: realCaller.disabled,
        status: realCaller.status,
        invitation_date: realCaller.invitation_date,
      });
      expect(edges[colleagueIndex]!.node).toMatchObject({
        country: realColleague.country,
        last_login: realColleague.last_login,
        disabled: realColleague.disabled,
        status: realColleague.status,
        invitation_date: realColleague.invitation_date,
      });
    }
  );

  it('should let a caller holding only MANAGE_PLATFORM_REGISTRATION read status everywhere, but refuse disabled, last_login and invitation_date on self and on a colleague, and country on the colleague only', async () => {
    // Given
    const realRegisterer = await TestHelper.user.load({ id: REGISTERER_ID });
    const realAdminOrga = await TestHelper.user.load({ id: ADMIN_ORGA_ID });

    // When
    const { data, errors } = await executeAsContext(
      contextRegistererUserSecondOrga,
      SENSITIVE_FIELDS_QUERY
    );

    // Then
    const typed = data as unknown as SensitiveFieldsData;
    const edges = typed.users.edges;
    const selfIndex = nodeIndexOf(edges, REGISTERER_ID);
    const colleagueIndex = nodeIndexOf(edges, ADMIN_ORGA_ID);
    expect(selfIndex).toBeGreaterThanOrEqual(0);
    expect(colleagueIndex).toBeGreaterThanOrEqual(0);

    expect(edges[selfIndex]!.node).toMatchObject({
      country: realRegisterer.country,
      status: realRegisterer.status,
      last_login: null,
      disabled: null,
      invitation_date: null,
    });
    expect(edges[colleagueIndex]!.node).toMatchObject({
      country: null,
      status: realAdminOrga.status,
      last_login: null,
      disabled: null,
      invitation_date: null,
    });
    expect(errors).toEqual(
      expect.arrayContaining([
        forbiddenFieldError([
          'users',
          'edges',
          selfIndex,
          'node',
          'last_login',
        ]),
        forbiddenFieldError(['users', 'edges', selfIndex, 'node', 'disabled']),
        forbiddenFieldError([
          'users',
          'edges',
          selfIndex,
          'node',
          'invitation_date',
        ]),
        forbiddenFieldError([
          'users',
          'edges',
          colleagueIndex,
          'node',
          'country',
        ]),
        forbiddenFieldError([
          'users',
          'edges',
          colleagueIndex,
          'node',
          'last_login',
        ]),
        forbiddenFieldError([
          'users',
          'edges',
          colleagueIndex,
          'node',
          'disabled',
        ]),
        forbiddenFieldError([
          'users',
          'edges',
          colleagueIndex,
          'node',
          'invitation_date',
        ]),
      ])
    );
  });
});
