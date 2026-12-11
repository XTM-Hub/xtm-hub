import { v4 as uuidv4 } from 'uuid';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import { TEST_ORGANIZATIONS } from '../../../tests/tests.const';
import { ServiceInstanceId } from '../../model/kanel/public/ServiceInstance';
import {
  ForbiddenErrorCode,
  NotFoundErrorCode,
} from '../../utils/error/error.code';
import { belongTo } from './ownership';
import { OwnershipDomain } from './ownership.domain';
import { fromArg } from './sources';

const { buildUserPrincipal, ORGANIZATION_ID } = TestHelper.guardFixtures;

const SERVICE_INSTANCE_ID =
  '11111111-1111-4111-8111-111111111111' as ServiceInstanceId;

const ROW_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ROW_B = '33333333-3333-4333-8333-333333333333';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('belongTo', () => {
  type TargetArgs = { ids: string[]; instanceId: ServiceInstanceId };
  const ORGANIZATION_CHECKED = {
    kind: 'organization',
    organizationId: ORGANIZATION_ID,
  } as const;
  const INSTANCE_CHECKED = {
    kind: 'serviceInstance',
    serviceInstanceId: SERVICE_INSTANCE_ID,
    organizationId: ORGANIZATION_ID,
  } as const;
  const ownedRows = () =>
    belongTo<Pick<TargetArgs, 'ids'>>('User_Service', ({ ids }) => ids);
  const ownedRowsOnInstance = () =>
    belongTo<TargetArgs>('User_Service', ({ ids }) => ids, {
      serviceInstance: fromArg('instanceId'),
    });
  const givenCount = (count: number) =>
    vi.spyOn(OwnershipDomain, 'countOwnedRows').mockResolvedValue(count);

  it('should count each id once and allow when every one is found', async () => {
    // Given
    const count = givenCount(2);

    // When
    const result = await ownedRows()(
      buildUserPrincipal(),
      { ids: [ROW_A, ROW_B, ROW_A] },
      ORGANIZATION_CHECKED
    );

    // Then
    expect(result).toEqual({ allowed: true });
    expect(count).toHaveBeenCalledExactlyOnceWith(
      'User_Service',
      [ROW_A, ROW_B],
      {
        organizationId: ORGANIZATION_ID,
        serviceInstanceId: undefined,
      }
    );
  });

  it('should count the same id in two cases as one id', async () => {
    // Given
    const count = givenCount(1);

    // When
    const result = await ownedRows()(
      buildUserPrincipal(),
      { ids: [ROW_A.toUpperCase(), ROW_A] },
      ORGANIZATION_CHECKED
    );

    // Then
    expect(result).toEqual({ allowed: true });
    expect(count).toHaveBeenCalledExactlyOnceWith('User_Service', [ROW_A], {
      organizationId: ORGANIZATION_ID,
      serviceInstanceId: undefined,
    });
  });

  it('should allow an empty list without a query, even when nothing was checked', async () => {
    // Given
    const count = givenCount(0);

    // When
    const result = await ownedRows()(
      buildUserPrincipal(),
      { ids: [] },
      undefined
    );

    // Then
    expect(result).toEqual({ allowed: true });
    expect(count).not.toHaveBeenCalled();
  });

  it('should refuse with FORBIDDEN_ACCESS without a query when the guard checked nothing', async () => {
    // Given
    const count = givenCount(1);

    // When
    const result = await ownedRows()(
      buildUserPrincipal(),
      { ids: [ROW_A] },
      undefined
    );

    // Then
    expect(result).toEqual({
      allowed: false,
      code: ForbiddenErrorCode.ForbiddenAccess,
    });
    expect(count).not.toHaveBeenCalled();
  });

  it('should refuse the whole request with NOT_FOUND when one id is missing or foreign', async () => {
    // Given
    givenCount(1);

    // When
    const result = await ownedRows()(
      buildUserPrincipal(),
      { ids: [ROW_A, ROW_B] },
      ORGANIZATION_CHECKED
    );

    // Then
    expect(result).toEqual({
      allowed: false,
      code: NotFoundErrorCode.NotFound,
    });
  });

  it.each([
    {
      label: 'any row for an admin',
      checked: { kind: 'admin' } as const,
      expected: { organizationId: undefined, serviceInstanceId: undefined },
    },
    {
      label: 'the organization for an organization guard',
      checked: ORGANIZATION_CHECKED,
      expected: {
        organizationId: ORGANIZATION_ID,
        serviceInstanceId: undefined,
      },
    },
    {
      label: 'the service instance and the organization for a service guard',
      checked: INSTANCE_CHECKED,
      expected: {
        organizationId: ORGANIZATION_ID,
        serviceInstanceId: SERVICE_INSTANCE_ID,
      },
    },
  ])('should scope the query to $label', async ({ checked, expected }) => {
    // Given
    const count = givenCount(1);

    // When
    await ownedRows()(buildUserPrincipal(), { ids: [ROW_A] }, checked);

    // Then
    expect(count).toHaveBeenCalledExactlyOnceWith(
      'User_Service',
      [ROW_A],
      expected
    );
  });

  it.each([
    { label: 'an admin', checked: { kind: 'admin' } as const },
    { label: 'an organization guard', checked: ORGANIZATION_CHECKED },
    { label: 'a service guard', checked: INSTANCE_CHECKED },
  ])(
    'should also require the service instance of the option for $label',
    async ({ checked }) => {
      // Given
      const count = givenCount(1);

      // When
      const result = await ownedRowsOnInstance()(
        buildUserPrincipal(),
        { ids: [ROW_A], instanceId: SERVICE_INSTANCE_ID },
        checked
      );

      // Then
      expect(result).toEqual({ allowed: true });
      expect(count).toHaveBeenCalledExactlyOnceWith(
        'User_Service',
        [ROW_A],
        expect.objectContaining({ serviceInstanceId: SERVICE_INSTANCE_ID })
      );
    }
  );

  it('should refuse with NOT_FOUND without a query when the option gives no service instance', async () => {
    // Given
    const count = givenCount(1);

    // When
    const result = await ownedRowsOnInstance()(
      buildUserPrincipal(),
      { ids: [ROW_A] } as TargetArgs,
      ORGANIZATION_CHECKED
    );

    // Then
    expect(result).toEqual({
      allowed: false,
      code: NotFoundErrorCode.NotFound,
    });
    expect(count).not.toHaveBeenCalled();
  });

  it('should refuse with NOT_FOUND without a query when the service instance of the option is not the one the guard checked', async () => {
    // Given
    const count = givenCount(1);

    // When
    const result = await ownedRowsOnInstance()(
      buildUserPrincipal(),
      {
        ids: [ROW_A],
        instanceId: '44444444-4444-4444-8444-444444444444' as ServiceInstanceId,
      },
      INSTANCE_CHECKED
    );

    // Then
    expect(result).toEqual({
      allowed: false,
      code: NotFoundErrorCode.NotFound,
    });
    expect(count).not.toHaveBeenCalled();
  });

  it.each([
    { label: 'an id that is not a uuid', ids: [ROW_A, 'not-a-uuid'] },
    { label: 'an empty id', ids: [''] },
  ])(
    'should refuse the whole request with NOT_FOUND, without a query, for $label',
    async ({ ids }) => {
      // Given
      const count = givenCount(1);

      // When
      const result = await ownedRows()(
        buildUserPrincipal(),
        { ids },
        ORGANIZATION_CHECKED
      );

      // Then
      expect(result).toEqual({
        allowed: false,
        code: NotFoundErrorCode.NotFound,
      });
      expect(count).not.toHaveBeenCalled();
    }
  );

  it('should refuse with NOT_FOUND, without a query, a service instance of the option that is not a uuid', async () => {
    // Given
    const count = givenCount(1);

    // When
    const result = await ownedRowsOnInstance()(
      buildUserPrincipal(),
      { ids: [ROW_A], instanceId: 'not-a-uuid' as ServiceInstanceId },
      ORGANIZATION_CHECKED
    );

    // Then
    expect(result).toEqual({
      allowed: false,
      code: NotFoundErrorCode.NotFound,
    });
    expect(count).not.toHaveBeenCalled();
  });

  it('should throw at construction for a table without an ownership mapping', () => {
    // When
    const build = () => belongTo('Epic', () => []);

    // Then
    expect(build).toThrow('No ownership is mapped for the table Epic');
  });
});

describe('belongTo on the deployment tables', () => {
  const FILIGRAN = TEST_ORGANIZATIONS.FILIGRAN.ID;
  const SECOND_ORGANIZATION = TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID;
  const ADMIN_CHECKED = { kind: 'admin' } as const;
  const checkedFor = (organizationId: typeof FILIGRAN) =>
    ({ kind: 'organization', organizationId }) as const;

  const cleanups: (() => Promise<void>)[] = [];

  afterEach(async () => {
    for (const cleanup of cleanups.splice(0)) {
      await cleanup();
    }
  });

  const givenSubscribedInstance = async () => {
    const { cleanup, ...instance } =
      await TestHelper.serviceInstanceWithGroup.createSubscribed();
    cleanups.push(cleanup);
    return instance;
  };

  const givenUnsubscribedInstance = async () => {
    const { cleanup, ...instance } =
      await TestHelper.serviceInstanceWithGroup.createUnsubscribed();
    cleanups.push(cleanup);
    return instance;
  };

  it('should allow an admin on a service instance an organization subscribes to', async () => {
    // Given
    const { serviceInstanceId } = await givenSubscribedInstance();

    // When
    const result = await belongTo<{ ids: string[] }>(
      'ServiceInstance',
      ({ ids }) => ids
    )(buildUserPrincipal(), { ids: [serviceInstanceId] }, ADMIN_CHECKED);

    // Then
    expect(result).toEqual({ allowed: true });
  });

  it('should refuse with NOT_FOUND an admin on a service instance nobody subscribes to', async () => {
    // Given
    const { serviceInstance } = await givenUnsubscribedInstance();

    // When
    const result = await belongTo<{ ids: string[] }>(
      'ServiceInstance',
      ({ ids }) => ids
    )(buildUserPrincipal(), { ids: [serviceInstance.id] }, ADMIN_CHECKED);

    // Then
    expect(result).toEqual({
      allowed: false,
      code: NotFoundErrorCode.NotFound,
    });
  });

  it('should refuse with NOT_FOUND an admin on a group of a service instance nobody subscribes to', async () => {
    // Given
    const { serviceGroup } = await givenUnsubscribedInstance();

    // When
    const result = await belongTo<{ ids: string[] }>(
      'ServiceGroup',
      ({ ids }) => ids
    )(buildUserPrincipal(), { ids: [serviceGroup.id] }, ADMIN_CHECKED);

    // Then
    expect(result).toEqual({
      allowed: false,
      code: NotFoundErrorCode.NotFound,
    });
  });

  it.each([
    { table: 'ServiceInstance', pick: 'serviceInstanceId' },
    { table: 'ServiceGroup', pick: 'serviceGroupId' },
    { table: 'DeploymentRequest', pick: 'deploymentRequestId' },
  ] as const)(
    'should allow the organization its own $table and refuse another organization with NOT_FOUND',
    async ({ table, pick }) => {
      // Given
      const scene = await givenSubscribedInstance();
      const ids = {
        serviceInstanceId: scene.serviceInstanceId,
        serviceGroupId: scene.serviceGroup.id,
        deploymentRequestId: scene.deploymentRequest.id,
      };
      const check = belongTo<typeof ids>(table, (args) => [args[pick]]);

      // When
      const owner = await check(
        buildUserPrincipal(),
        ids,
        checkedFor(FILIGRAN)
      );
      const foreign = await check(
        buildUserPrincipal(),
        ids,
        checkedFor(SECOND_ORGANIZATION)
      );

      // Then
      expect(owner).toEqual({ allowed: true });
      expect(foreign).toEqual({
        allowed: false,
        code: NotFoundErrorCode.NotFound,
      });
    }
  );

  it('should refuse with NOT_FOUND a group of another service instance than the one the request names', async () => {
    // Given
    const { serviceGroup } = await givenSubscribedInstance();

    // When
    const result = await belongTo<{
      ids: string[];
      instanceId: ServiceInstanceId;
    }>('ServiceGroup', ({ ids }) => ids, {
      serviceInstance: fromArg('instanceId'),
    })(
      buildUserPrincipal(),
      { ids: [serviceGroup.id], instanceId: uuidv4() as ServiceInstanceId },
      checkedFor(FILIGRAN)
    );

    // Then
    expect(result).toEqual({
      allowed: false,
      code: NotFoundErrorCode.NotFound,
    });
  });

  it('should refuse with NOT_FOUND an unknown request, an admin included', async () => {
    // When
    const result = await belongTo<{ ids: string[] }>(
      'DeploymentRequest',
      ({ ids }) => ids
    )(buildUserPrincipal(), { ids: [uuidv4()] }, ADMIN_CHECKED);

    // Then
    expect(result).toEqual({
      allowed: false,
      code: NotFoundErrorCode.NotFound,
    });
  });

  describe('on the User table', () => {
    const checkUsers = belongTo<{ ids: string[] }>('User', ({ ids }) => ids);

    it('should allow the users of the organization and refuse one of another organization with NOT_FOUND', async () => {
      // Given
      const member = TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.SIMPLE.ID;
      const { user: outsider } =
        await TestHelper.user.insertInOrganization(FILIGRAN);
      cleanups.push(async () => {
        await TestHelper.user_Organization.delete({ user_id: outsider.id });
        await TestHelper.user.delete({ id: outsider.id });
      });

      // When
      const members = await checkUsers(
        buildUserPrincipal(),
        { ids: [member] },
        checkedFor(SECOND_ORGANIZATION)
      );
      const withOutsider = await checkUsers(
        buildUserPrincipal(),
        { ids: [member, outsider.id] },
        checkedFor(SECOND_ORGANIZATION)
      );

      // Then
      expect(members).toEqual({ allowed: true });
      expect(withOutsider).toEqual({
        allowed: false,
        code: NotFoundErrorCode.NotFound,
      });
    });

    it('should allow an admin a user of any organization and refuse a user without organization with NOT_FOUND', async () => {
      // Given
      const member = TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.SIMPLE.ID;
      const withoutOrganization = await TestHelper.user.insert({
        email: `user-${uuidv4()}@filigran.io`,
      });
      cleanups.push(() =>
        TestHelper.user.delete({ id: withoutOrganization.id })
      );

      // When
      const anyOrganization = await checkUsers(
        buildUserPrincipal(),
        { ids: [member] },
        ADMIN_CHECKED
      );
      const noOrganization = await checkUsers(
        buildUserPrincipal(),
        { ids: [withoutOrganization.id] },
        ADMIN_CHECKED
      );

      // Then
      expect(anyOrganization).toEqual({ allowed: true });
      expect(noOrganization).toEqual({
        allowed: false,
        code: NotFoundErrorCode.NotFound,
      });
    });
  });
});
