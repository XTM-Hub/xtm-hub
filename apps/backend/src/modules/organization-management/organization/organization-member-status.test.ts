import { v4 as uuidv4 } from 'uuid';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../../tests/helper/test.helper';
import {
  CAPABILITY_READ_ORGANIZATION_MEMBERS,
  TEST_ORGANIZATIONS,
} from '../../../../tests/tests.const';
import {
  ApiTokenScope,
  OrganizationCapability,
  ServiceRestriction,
  UserAccountStatus,
} from '../../../__generated__/resolvers-types';
import { OrganizationId } from '../../../model/kanel/public/Organization';
import { UserId } from '../../../model/kanel/public/User';
import { ROLE_REQUIREMENTS_NOT_MET_MESSAGE } from '../../../security/directive-graphql/directive.model';
import { ErrorCode } from '../../../utils/error/error.code';
import { ErrorType } from '../../../utils/error/error.type';
import { AuthHelper } from '../../security-management/capability/auth.helper';
import { OrganizationHelper } from './organization.helper';

// Issue #4558: the status of the members of an organization is read with ADMINISTRATE_ORGANIZATION, MANAGE_ACCESS or
// MANAGE_PLATFORM_REGISTRATION on the listed organization, or BYPASS.
//
// Not an access matrix: the matrix proves who may call an operation, with one refusal per call and no data. Here the
// organizationMembers query is open to every member, and status is refused on its own, in a partial answer (data and
// errors together). The capability is checked on the listed organization, read from the database: the callers that
// hold it on another organization than the listed one, and the API token bound to another organization, are users this
// file creates, since a persona holds its capabilities on Filigran only.
const FILIGRAN_ID = TEST_ORGANIZATIONS.FILIGRAN.ID;
const SECOND_ID = TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID;
const PAGE_SIZE = 100;
const MEMBERS_COUNT = 3;
const MEMBER_STATUS = UserAccountStatus.Expired;

const MEMBER_STATUS_QUERY = `query ($organizationId: OrganizationId!, $first: Int!, $searchTerm: String) {
  organizationMembers(organizationId: $organizationId, first: $first, searchTerm: $searchTerm) {
    edges { node { id email status } }
  }
}`;

const MEMBER_EMAIL_QUERY = `query ($organizationId: OrganizationId!, $first: Int!, $searchTerm: String) {
  organizationMembers(organizationId: $organizationId, first: $first, searchTerm: $searchTerm) {
    edges { node { id email } }
  }
}`;

type MemberNode = { id: string; email: string; status: string | null };
type MembersData = { organizationMembers: { edges: { node: MemberNode }[] } };
type FormattedErrors = readonly {
  message: string;
  path?: readonly (string | number)[];
}[];

type Cleanup = () => Promise<void>;
const cleanups: Cleanup[] = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) {
    await cleanup();
  }
  vi.restoreAllMocks();
});

// Members of their own, with a known status and a common email prefix the search narrows the page to: no seeded user
// is changed, and the page does not depend on how many members the organization has
const insertMembers = async (organizationId: OrganizationId) => {
  const searchTerm = `member-status-${uuidv4()}`;
  const emails: string[] = [];
  for (let index = 0; index < MEMBERS_COUNT; index += 1) {
    const { user } = await TestHelper.user.insertInOrganization(
      organizationId,
      {
        email: `${searchTerm}-${index}@member-status-test.io`,
        status: MEMBER_STATUS,
      }
    );
    emails.push(user.email);
    cleanups.push(async () => {
      await TestHelper.user_Organization.delete({ user_id: user.id });
      await TestHelper.user.delete({ id: user.id });
    });
  }
  return { searchTerm, emails: emails.sort() };
};

const membershipOf = async (
  userId: UserId,
  organizationId: OrganizationId,
  capabilities: OrganizationCapability[]
) => {
  const userOrganization = await TestHelper.user_Organization.create({
    user_id: userId,
    organization_id: organizationId,
  });
  for (const name of capabilities) {
    await TestHelper.user_OrganizationCapability.create({
      user_organization_id: userOrganization!.id,
      name,
    });
  }
  cleanups.push(async () => {
    await TestHelper.user_OrganizationCapability.delete({
      user_organization_id: userOrganization!.id,
    });
    await TestHelper.user_Organization.delete({ id: userOrganization!.id });
  });
};

// A caller this file owns, member of each organization with the capabilities given there
const insertCaller = async ({
  selectedOrganizationId,
  memberships,
}: {
  selectedOrganizationId: OrganizationId;
  memberships: {
    organizationId: OrganizationId;
    capabilities: OrganizationCapability[];
  }[];
}) => {
  const user = await TestHelper.user.insert({
    email: `member-status-caller-${uuidv4()}@member-status-test.io`,
    selected_organization_id: selectedOrganizationId,
  });
  cleanups.push(async () => {
    await TestHelper.user.delete({ id: user.id });
  });
  for (const { organizationId, capabilities } of memberships) {
    await membershipOf(user.id, organizationId, capabilities);
  }
  return user;
};

// A caller whose session selects its own personal space, which it administrates, as on sign-up
const insertPersonalSpaceOwner = async () => {
  const id = uuidv4() as UserId;
  const email = `member-status-personal-${uuidv4()}@member-status-test.io`;
  const personalSpace = await TestHelper.organization.create({
    id: OrganizationHelper.personalSpaceIdOf({ id }),
    name: email,
    personal_space: true,
  });
  cleanups.push(async () => {
    await TestHelper.organization.delete({ id: personalSpace.id });
  });
  const user = await TestHelper.user.insert({
    id,
    email,
    selected_organization_id: personalSpace.id,
  });
  cleanups.push(async () => {
    await TestHelper.user.delete({ id: user.id });
  });
  await membershipOf(user.id, personalSpace.id, [
    OrganizationCapability.AdministrateOrganization,
  ]);
  return { user, personalSpaceId: personalSpace.id };
};

const grantReadOrganizationMembers = async (userId: UserId) => {
  const rolePortal = await TestHelper.rolePortal.create({});
  await TestHelper.rolePortal_CapabilityPortal.create({
    role_portal_id: rolePortal!.id,
    capability_portal_id: CAPABILITY_READ_ORGANIZATION_MEMBERS.id,
  });
  await TestHelper.user_RolePortal.create({
    user_id: userId,
    role_portal_id: rolePortal!.id,
  });
  cleanups.push(async () => {
    await TestHelper.user_RolePortal.delete({ user_id: userId });
    await TestHelper.rolePortal_CapabilityPortal.delete({
      role_portal_id: rolePortal!.id,
    });
    await TestHelper.rolePortal.delete({ id: rolePortal!.id });
  });
};

const variablesOf = (organizationId: OrganizationId, searchTerm: string) => ({
  organizationId,
  first: PAGE_SIZE,
  searchTerm,
});

const membersOf = (data: unknown) =>
  (data as MembersData).organizationMembers.edges.map(({ node }) => node);

const forbiddenStatusError = (index: number) =>
  expect.objectContaining({
    message: ROLE_REQUIREMENTS_NOT_MET_MESSAGE,
    path: ['organizationMembers', 'edges', index, 'node', 'status'],
    extensions: { code: ErrorType.ForbiddenAccess },
  });

const expectStatusAnswered = (
  { data, errors }: { data?: unknown; errors?: FormattedErrors },
  emails: string[]
) => {
  expect(errors).toBeUndefined();
  expect(
    membersOf(data)
      .map(({ email, status }) => ({ email, status }))
      .sort((a, b) => a.email.localeCompare(b.email))
  ).toEqual(emails.map((email) => ({ email, status: MEMBER_STATUS })));
};

// Every member is still answered, with a null status and a refusal on its row
const expectStatusRefused = (
  { data, errors }: { data?: unknown; errors?: FormattedErrors },
  emails: string[]
) => {
  const members = membersOf(data);
  expect({
    emails: members.map(({ email }) => email).sort(),
    statuses: members.map(({ status }) => status),
    errors,
  }).toEqual({
    emails,
    statuses: emails.map(() => null),
    errors: expect.arrayContaining(
      members.map((_member, index) => forbiddenStatusError(index))
    ),
  });
  expect(errors).toHaveLength(emails.length);
};

describe('organizationMembers query - status of the members for the organization capabilities', () => {
  const executeAs = TestHelper.useGraphqlAs({
    capabilities: {
      organization: [
        OrganizationCapability.AdministrateOrganization,
        OrganizationCapability.ManageAccess,
        OrganizationCapability.ManagePlatformRegistration,
      ],
    },
  });

  it.each([
    { persona: 'holds:organization:ADMINISTRATE_ORGANIZATION' },
    { persona: 'holds:organization:MANAGE_ACCESS' },
    { persona: 'holds:organization:MANAGE_PLATFORM_REGISTRATION' },
    { persona: 'platformAdmin' },
  ] as const)(
    'should answer the status of every member when $persona reads the members of Filigran',
    async ({ persona }) => {
      // Given members of Filigran with a known status
      const { searchTerm, emails } = await insertMembers(FILIGRAN_ID);

      // When
      const response = await executeAs(
        persona,
        MEMBER_STATUS_QUERY,
        variablesOf(FILIGRAN_ID, searchTerm)
      );

      // Then
      expectStatusAnswered(response, emails);
    }
  );

  it.each([
    { persona: 'filigranMember', label: 'a member without capability' },
    {
      persona: 'otherOrganizationCapabilitiesHolder',
      label: 'a member holding every other organization capability',
    },
  ] as const)(
    'should refuse the status of every member, and answer the rest of the page, when $label reads the members of Filigran',
    async ({ persona }) => {
      // Given members of Filigran with a known status
      const { searchTerm, emails } = await insertMembers(FILIGRAN_ID);

      // When
      const response = await executeAs(
        persona,
        MEMBER_STATUS_QUERY,
        variablesOf(FILIGRAN_ID, searchTerm)
      );

      // Then
      expectStatusRefused(response, emails);
    }
  );

  it('should check the capabilities of the caller once for the whole page when the status of several members is asked', async () => {
    // Given members of Filigran, and a caller allowed by the first capability checked
    const { searchTerm } = await insertMembers(FILIGRAN_ID);
    const checkSpy = vi.spyOn(AuthHelper, 'isUserAllowedOnOrganization');

    // When
    await executeAs(
      'holds:organization:MANAGE_ACCESS',
      MEMBER_STATUS_QUERY,
      variablesOf(FILIGRAN_ID, searchTerm)
    );

    // Then
    expect(checkSpy).toHaveBeenCalledTimes(1);
  });

  it('should not check the capabilities of the caller when the status is not asked', async () => {
    // Given members of Filigran
    const { searchTerm } = await insertMembers(FILIGRAN_ID);
    const checkSpy = vi.spyOn(AuthHelper, 'isUserAllowedOnOrganization');

    // When
    await executeAs(
      'holds:organization:MANAGE_ACCESS',
      MEMBER_EMAIL_QUERY,
      variablesOf(FILIGRAN_ID, searchTerm)
    );

    // Then
    expect(checkSpy).not.toHaveBeenCalled();
  });
});

describe('organizationMembers query - status of the members for a service manager', () => {
  const executeAs = TestHelper.useGraphqlAs({
    capabilities: { service: [ServiceRestriction.ManageAccess] },
  });

  it('should refuse the status of every member, and answer the rest of the page, when a service manager without organization capability reads the members of Filigran', async () => {
    // Given members of Filigran, and a service of Filigran the persona manages
    const { searchTerm, emails } = await insertMembers(FILIGRAN_ID);
    const scene = await TestHelper.userServiceScene.create();
    cleanups.push(scene.cleanup);

    // When
    const response = await executeAs(
      'holds:service:MANAGE_ACCESS',
      MEMBER_STATUS_QUERY,
      variablesOf(FILIGRAN_ID, searchTerm),
      { serviceInstanceId: scene.serviceInstance.id }
    );

    // Then
    expectStatusRefused(response, emails);
  });
});

describe('organizationMembers query - status of the members for a capability on another organization', () => {
  const executeAsUser = TestHelper.useGraphqlAsUser();

  it.each([
    {
      label: 'the selected one',
      selectedOrganizationId: SECOND_ID,
    },
    {
      label: 'not the selected one',
      selectedOrganizationId: FILIGRAN_ID,
    },
  ])(
    'should refuse the status of every member of Filigran when the caller holds MANAGE_ACCESS on SECOND ORGA only, $label',
    async ({ selectedOrganizationId }) => {
      // Given members of Filigran, and a caller member of Filigran without capability
      const { searchTerm, emails } = await insertMembers(FILIGRAN_ID);
      const caller = await insertCaller({
        selectedOrganizationId,
        memberships: [
          { organizationId: FILIGRAN_ID, capabilities: [] },
          {
            organizationId: SECOND_ID,
            capabilities: [OrganizationCapability.ManageAccess],
          },
        ],
      });

      // When
      const response = await executeAsUser(
        caller.id,
        MEMBER_STATUS_QUERY,
        variablesOf(FILIGRAN_ID, searchTerm)
      );

      // Then
      expectStatusRefused(response, emails);
    }
  );

  it('should answer the status of every member of SECOND ORGA when the caller holds MANAGE_ACCESS there but selects Filigran, where it holds none', async () => {
    // Given members of SECOND ORGA, and a caller who selects Filigran
    const { searchTerm, emails } = await insertMembers(SECOND_ID);
    const caller = await insertCaller({
      selectedOrganizationId: FILIGRAN_ID,
      memberships: [
        { organizationId: FILIGRAN_ID, capabilities: [] },
        {
          organizationId: SECOND_ID,
          capabilities: [OrganizationCapability.ManageAccess],
        },
      ],
    });

    // When
    const response = await executeAsUser(
      caller.id,
      MEMBER_STATUS_QUERY,
      variablesOf(SECOND_ID, searchTerm)
    );

    // Then
    expectStatusAnswered(response, emails);
  });
});

describe('organizationMembers query - status of the members for an API token', () => {
  const executeAsToken = TestHelper.useGraphqlAsToken();

  // A READ_ORGANIZATION_MEMBERS holder lists any organization, and holds MANAGE_ACCESS on both: only the reach of
  // its token, bound to Filigran, tells the two organizations apart
  const givenTokenOfFiligran = async () => {
    const caller = await insertCaller({
      selectedOrganizationId: FILIGRAN_ID,
      memberships: [
        {
          organizationId: FILIGRAN_ID,
          capabilities: [OrganizationCapability.ManageAccess],
        },
        {
          organizationId: SECOND_ID,
          capabilities: [OrganizationCapability.ManageAccess],
        },
      ],
    });
    await grantReadOrganizationMembers(caller.id);
    const sent = await TestHelper.apiToken.send({
      userId: caller.id,
      organizationId: FILIGRAN_ID,
      scope: ApiTokenScope.Admin,
    });
    cleanups.push(sent.cleanup);
    return sent;
  };

  it('should answer the status of every member of the organization of the token', async () => {
    // Given members of Filigran, and an admin token of Filigran
    const { searchTerm, emails } = await insertMembers(FILIGRAN_ID);
    const sent = await givenTokenOfFiligran();

    // When
    const response = await executeAsToken(
      sent,
      MEMBER_STATUS_QUERY,
      variablesOf(FILIGRAN_ID, searchTerm)
    );

    // Then
    expectStatusAnswered(response, emails);
  });

  it('should refuse the status of every member of another organization than the one of the token, where its user holds MANAGE_ACCESS', async () => {
    // Given members of SECOND ORGA, and an admin token of Filigran
    const { searchTerm, emails } = await insertMembers(SECOND_ID);
    const sent = await givenTokenOfFiligran();

    // When
    const response = await executeAsToken(
      sent,
      MEMBER_STATUS_QUERY,
      variablesOf(SECOND_ID, searchTerm)
    );

    // Then
    expectStatusRefused(response, emails);
  });
});

// A personal space has no member list: the whole query is refused before any status is read
describe('organizationMembers query - status of the members of a personal space', () => {
  const executeAsUser = TestHelper.useGraphqlAsUser();

  it('should refuse with ORGANIZATION_NOT_FOUND, and check no capability for the status, when the owner of a personal space reads its members', async () => {
    // Given a caller who selects its personal space, which it administrates
    const { user, personalSpaceId } = await insertPersonalSpaceOwner();
    const checkSpy = vi.spyOn(AuthHelper, 'isUserAllowedOnOrganization');

    // When
    const { data, errors } = await executeAsUser(
      user.id,
      MEMBER_STATUS_QUERY,
      variablesOf(personalSpaceId, '')
    );

    // Then
    expect(data).toBeNull();
    expect(errors).toMatchObject([
      {
        message: ErrorCode.OrganizationNotFound,
        extensions: { code: ErrorType.NotFound },
      },
    ]);
    expect(checkSpy).not.toHaveBeenCalled();
  });
});
