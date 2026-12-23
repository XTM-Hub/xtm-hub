import { toGlobalId } from 'graphql-relay/node/node.js';
import { v4 as uuidv4 } from 'uuid';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TestHelper } from '../../../../tests/helper/test.helper';
import { TEST_ORGANIZATIONS } from '../../../../tests/tests.const';
import {
  HasRepliedSatisfaction,
  OrderingMode,
  OrganizationCapability,
  ServiceRestriction,
  UserServiceOrdering,
} from '../../../__generated__/resolvers-types';
import { OrganizationId } from '../../../model/kanel/public/Organization';
import User from '../../../model/kanel/public/User';
import { ROLE_REQUIREMENTS_NOT_MET_MESSAGE } from '../../../security/directive-graphql/directive.model';
import { ErrorType } from '../../../utils/error/error.type';
import usersResolver from './user.resolver';

// What the guarded fields answer, and their refusals to a caller without capability
const SECOND_ORGANIZATION_ID = TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID;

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

// Not a seeded user: every guarded field is set, and it selects the organization so it can be the caller too
const insertColleague = async (
  organizationId: OrganizationId,
  capabilities: OrganizationCapability[] = []
) => {
  const { user, userOrganization } = await TestHelper.user.insertInOrganization(
    organizationId,
    {
      selected_organization_id: organizationId,
      country: `country-${uuidv4()}`,
      disabled: false,
      last_login: COLLEAGUE_LAST_LOGIN,
      invitation_date: COLLEAGUE_INVITATION_DATE,
    }
  );
  for (const name of capabilities) {
    await TestHelper.user_OrganizationCapability.create({
      user_organization_id: userOrganization.id,
      name,
    });
  }
  return {
    colleague: user,
    cleanup: async () => {
      await TestHelper.user_OrganizationCapability.delete({
        user_organization_id: userOrganization.id,
      });
      await TestHelper.user_Organization.delete({ user_id: user.id });
      await TestHelper.user.delete({ id: user.id });
    },
  };
};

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

// The Date scalar answers the value as the resolver returns it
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

// Each field has its own refusal, and no other error falls under the path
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

describe('users query - access to the sensitive User fields', () => {
  const executeAsUser = TestHelper.useGraphqlAsUser();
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
  });

  it.each([
    OrganizationCapability.ManageAccess,
    OrganizationCapability.AdministrateOrganization,
  ])(
    'should answer every sensitive field with no error, on self and on a colleague, when the caller holds %s',
    async (capability) => {
      // Given a caller of SECOND ORGA, of its own, holding the capability there, its 5 fields set
      const { colleague: caller, cleanup } = await insertColleague(
        SECOND_ORGANIZATION_ID,
        [capability]
      );
      try {
        // When
        const { data, errors } = await executeAsUser(
          caller.id,
          SENSITIVE_FIELDS_QUERY,
          {}
        );

        // Then
        expect(errors).toBeUndefined();
        const { edges } = (data as unknown as SensitiveFieldsData).users;
        expectGuardedFieldsOf(edgeOf(edges, caller.id).node, caller);
        expectGuardedFieldsOf(edgeOf(edges, colleague.id).node, colleague);
      } finally {
        await cleanup();
      }
    }
  );

  it('should answer every sensitive field of a colleague with no error when the caller holds BYPASS', async () => {
    // Given a BYPASS caller, member of no organization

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

const ACCOUNT_FIELDS = [
  'selected_organization_id',
  'pending_organization_id',
  'has_replied_satisfaction',
] as const;

describe('account fields of a User - own account, colleague and anonymous caller', () => {
  const executeAsUser = TestHelper.useGraphqlAsUser();
  const executeAs = TestHelper.useGraphqlAs({
    capabilities: { service: [ServiceRestriction.ManageAccess] },
  });

  it('should answer them when a member without capability reads their own account', async () => {
    // Given a member of SECOND ORGA; pending_organization_id is not stored, so it answers null
    const { colleague: caller, cleanup } = await insertColleague(
      SECOND_ORGANIZATION_ID
    );
    try {
      await TestHelper.user.update(
        { id: caller.id },
        { has_replied_satisfaction: HasRepliedSatisfaction.Yes }
      );

      // When
      const { data, errors } = await executeAsUser(
        caller.id,
        `query { me { ${ACCOUNT_FIELDS.join(' ')} } }`,
        {}
      );

      // Then
      expect({ data, errors }).toEqual({
        data: {
          me: {
            selected_organization_id: toGlobalId(
              'Organization',
              SECOND_ORGANIZATION_ID
            ),
            pending_organization_id: null,
            has_replied_satisfaction: HasRepliedSatisfaction.Yes,
          },
        },
        errors: undefined,
      });
    } finally {
      await cleanup();
    }
  });

  it('should refuse them when a service manager without organization capability reads a colleague', async () => {
    // Given a service of Filigran the persona manages, where a colleague has a user service
    const scene = await TestHelper.userServiceScene.create();
    try {
      // When
      const { data, errors } = await executeAs(
        'holds:service:MANAGE_ACCESS',
        `query ($subscriptionId: SubscriptionId!) {
          userServiceFromSubscription(first: 50, orderBy: email, orderMode: asc, subscription_id: $subscriptionId) {
            edges { node { user { id ${ACCOUNT_FIELDS.join(' ')} } } }
          }
        }`,
        { subscriptionId: scene.subscription.id },
        { serviceInstanceId: scene.serviceInstance.id }
      );

      // Then
      const { edges } = (data as unknown as UserServicesData)
        .userServiceFromSubscription;
      const index = edges.findIndex(
        ({ node }) => node.user.id === toGlobalId('User', scene.targetUserId)
      );
      expectFieldsRefusedUnder(
        errors,
        ['userServiceFromSubscription', 'edges', index, 'node', 'user'],
        [...ACCOUNT_FIELDS]
      );
    } finally {
      await scene.cleanup();
    }
  });

  it.each(ACCOUNT_FIELDS)(
    'should refuse %s when the caller is anonymous',
    async (field) => {
      // Given a request without a session
      const resolve = usersResolver.User![field] as unknown as (
        parent: unknown,
        args: unknown,
        context: unknown
      ) => Promise<unknown>;

      // When
      const call = resolve({ id: uuidv4() }, {}, {});

      // Then
      await expect(call).rejects.toThrow(
        'Not authorized: You are not authenticated'
      );
    }
  );
});
