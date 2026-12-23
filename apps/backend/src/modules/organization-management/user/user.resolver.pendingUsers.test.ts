import { v4 as uuidv4 } from 'uuid';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TestHelper } from '../../../../tests/helper/test.helper';
import { TEST_ORGANIZATIONS } from '../../../../tests/tests.const';
import { OrganizationCapability } from '../../../__generated__/resolvers-types';
import User from '../../../model/kanel/public/User';
import { BadRequestErrorCode } from '../../../utils/error/error.code';

const FILIGRAN_ID = TEST_ORGANIZATIONS.FILIGRAN.ID;
const SECOND_ORGANIZATION_ID = TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID;

const PENDING_USERS_QUERY = `query ($searchTerm: String) {
  pendingUsers(first: 50, orderBy: email, orderMode: asc, searchTerm: $searchTerm) {
    totalCount
    edges { node { email } }
  }
}`;

const BULK_ACCEPT = `mutation ($input: BulkPendingUserFromOrganizationInput!) {
  bulkAcceptPendingUserInOrganization(input: $input) { success }
}`;

const BULK_REMOVE = `mutation ($input: BulkPendingUserFromOrganizationInput!) {
  bulkRemovePendingUserFromOrganization(input: $input) { success }
}`;

type PendingUsersData = {
  pendingUsers: { totalCount: number; edges: { node: { email: string } }[] };
};

describe('pendingUsers - columns a pending user does not expose', () => {
  const executeAsUser = TestHelper.useGraphqlAsUser();
  let reader: Awaited<ReturnType<typeof TestHelper.user.insertInOrganization>>;
  let pending: User;
  let country: string;

  beforeEach(async () => {
    // An administrator of Filigran, and a member of SECOND ORGA waiting to join it
    reader = await TestHelper.user.insertInOrganization(FILIGRAN_ID, {
      selected_organization_id: FILIGRAN_ID,
    });
    await TestHelper.user_OrganizationCapability.create({
      user_organization_id: reader.userOrganization.id,
      name: OrganizationCapability.AdministrateOrganization,
    });
    country = `country-${uuidv4()}`;
    ({ user: pending } = await TestHelper.user.insertInOrganization(
      SECOND_ORGANIZATION_ID,
      { country }
    ));
    await TestHelper.user_OrganizationPending.create({
      user_id: pending.id,
      organization_id: FILIGRAN_ID,
    });
  });

  afterEach(async () => {
    await TestHelper.user_OrganizationPending.delete({ user_id: pending.id });
    await TestHelper.user_OrganizationCapability.delete({
      user_organization_id: reader.userOrganization.id,
    });
    for (const user of [reader.user, pending]) {
      await TestHelper.user_Organization.delete({ user_id: user.id });
      await TestHelper.user.delete({ id: user.id });
    }
  });

  const listPending = async (searchTerm: string) => {
    const { data } = await executeAsUser(reader.user.id, PENDING_USERS_QUERY, {
      searchTerm,
    });
    return (data as unknown as PendingUsersData).pendingUsers;
  };

  const isMemberOfFiligran = async () =>
    !!(await TestHelper.user_Organization.load({
      user_id: pending.id,
      organization_id: FILIGRAN_ID,
    }));

  const isStillPending = async () =>
    (await listPending(pending.email)).totalCount === 1;

  it('should list no pending user when an administrator searches their country', async () => {
    // When
    const connection = await listPending(country);

    // Then
    expect(connection).toEqual({ totalCount: 0, edges: [] });
  });

  it('should list the pending user when an administrator searches their email', async () => {
    // When
    const connection = await listPending(pending.email);

    // Then
    expect(connection.edges).toEqual([{ node: { email: pending.email } }]);
  });

  it.each(['country', 'disabled', 'last_login', 'invitation_date'])(
    'should refuse the request when the pending users are sorted on %s',
    async (orderBy) => {
      // When
      const { errors } = await executeAsUser(
        reader.user.id,
        `query { pendingUsers(first: 1, orderBy: ${orderBy}, orderMode: asc) { totalCount } }`,
        {}
      );

      // Then
      expect(errors?.map(({ message }) => message)).toEqual([
        BadRequestErrorCode.InvalidOrderBy,
      ]);
    }
  );

  it.each([
    { by: 'email', searchTerm: () => pending.email, expected: true },
    { by: 'country', searchTerm: () => country, expected: false },
  ])(
    'should accept the pending user: $expected, when a bulk accept searches their $by',
    async ({ searchTerm, expected }) => {
      // When
      await executeAsUser(reader.user.id, BULK_ACCEPT, {
        input: { searchTerm: searchTerm() },
      });

      // Then
      expect(await isMemberOfFiligran()).toBe(expected);
    }
  );

  it.each([
    { by: 'email', searchTerm: () => pending.email, expected: false },
    { by: 'country', searchTerm: () => country, expected: true },
  ])(
    'should keep the user pending: $expected, when a bulk removal searches their $by',
    async ({ searchTerm, expected }) => {
      // When
      await executeAsUser(reader.user.id, BULK_REMOVE, {
        input: { searchTerm: searchTerm() },
      });

      // Then
      expect(await isStillPending()).toBe(expected);
    }
  );
});
