import { v4 as uuidv4 } from 'uuid';
import { afterEach, describe, expect, it } from 'vitest';
import { TestHelper } from '../../../../../tests/helper/test.helper';
import { SERVICES } from '../../../../../tests/tests.const';
import {
  PlatformIdentifier,
  PlatformKeyEnrollmentStatus,
} from '../../../../__generated__/resolvers-types';
import { UnauthenticatedErrorCode } from '../../../../utils/error/error.code';
import { PlatformConfigurationDomain } from '../../platform-configuration/platform-configuration.domain';

type TestPlatformKey = Awaited<
  ReturnType<typeof TestHelper.platformKey.create>
>;

// The documents the products send.
const ENROLL_PLATFORM_KEY = `mutation EnrollPlatformKey($input: EnrollPlatformKeyInput!) {
  enrollPlatformKey(input: $input) {
    status
    tenants { tenantId status }
  }
}`;

describe('enrollPlatformKey mutation', () => {
  const executeAsPlatform = TestHelper.useGraphqlAsPlatform();
  const cleanups: (() => Promise<void>)[] = [];
  const keys: TestPlatformKey[] = [];

  afterEach(async () => {
    await TestHelper.platformAssertionJti.deleteAll(
      keys.flatMap(({ signedJtis }) => signedJtis)
    );
    keys.length = 0;
    for (const cleanup of cleanups.splice(0)) {
      await cleanup();
    }
  });

  const createKey = async (
    options: Parameters<typeof TestHelper.platformKey.create>[0]
  ) => {
    const key = await TestHelper.platformKey.create(options);
    keys.push(key);
    return key;
  };

  const createCaller = async (
    options: Parameters<typeof TestHelper.platformCaller.create>[0] = {}
  ) => {
    const caller = await TestHelper.platformCaller.create(options);
    cleanups.push(caller.cleanup);
    return caller;
  };

  it('should enroll the key of an instance sent with its token headers and an assertion', async () => {
    // Given
    const caller = await createCaller();
    const key = await createKey({ platformId: caller.platformId });

    // When
    const result = await executeAsPlatform(
      {
        ...caller.headers,
        ...TestHelper.keyedPlatformCaller.assertionHeaders(await key.sign()),
      },
      ENROLL_PLATFORM_KEY,
      { input: { publicKey: key.publicJwk } }
    );

    // Then
    expect(result).toEqual({
      data: {
        enrollPlatformKey: {
          status: PlatformKeyEnrollmentStatus.Enrolled,
          tenants: null,
        },
      },
    });
    expect(
      await PlatformConfigurationDomain.loadConfigurationByPlatform(
        caller.platformId
      )
    ).toMatchObject({ token: null, public_key_id: key.publicJwk.kid });
  });

  it('should refuse with PLATFORM_ASSERTION_INVALID an assertion the key sent does not verify', async () => {
    // Given
    const caller = await createCaller();
    const key = await createKey({ platformId: caller.platformId });
    const otherKey = await createKey({ platformId: caller.platformId });

    // When
    const result = await executeAsPlatform(
      {
        ...caller.headers,
        ...TestHelper.keyedPlatformCaller.assertionHeaders(
          await otherKey.sign()
        ),
      },
      ENROLL_PLATFORM_KEY,
      { input: { publicKey: key.publicJwk } }
    );

    // Then
    expect(result.errors).toEqual([
      expect.objectContaining({
        extensions: expect.objectContaining({
          code: UnauthenticatedErrorCode.PlatformAssertionInvalid,
        }),
      }),
    ]);
    expect(JSON.stringify(result)).not.toContain(caller.token);
  });

  it('should answer each OpenAEV tenant sent in the input', async () => {
    // Given
    const platformId = uuidv4();
    const tenantId = uuidv4();
    const caller = await createCaller({
      serviceDefinitionId: SERVICES.DEFINITIONS.OPENAEV_REGISTRATION.ID,
      platformConfiguration: {
        platform_id: platformId,
        tenant_id: tenantId,
        tenant_name: 'My tenant',
      },
    });
    const key = await createKey({
      platformId,
      tenantId,
      identifier: PlatformIdentifier.Openaev,
    });

    // When
    const result = await executeAsPlatform({}, ENROLL_PLATFORM_KEY, {
      input: {
        platformId,
        tenants: [
          {
            tenantId,
            token: caller.token,
            publicKey: key.publicJwk,
            assertion: await key.sign(),
          },
        ],
      },
    });

    // Then
    expect(result).toEqual({
      data: {
        enrollPlatformKey: {
          status: null,
          tenants: [{ tenantId, status: PlatformKeyEnrollmentStatus.Enrolled }],
        },
      },
    });
  });
});
