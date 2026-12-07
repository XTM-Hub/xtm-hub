import { v4 as uuidv4 } from 'uuid';
import { afterEach, describe, expect, it } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import {
  requestContextAdminSecondOrga,
  SERVICES,
  TEST_ORGANIZATIONS,
} from '../../../tests/tests.const';
import {
  PlatformConfigurationStatus,
  PlatformContract,
  PlatformIdentifier,
  PlatformKeyEnrollmentStatus,
} from '../../__generated__/resolvers-types';
import { requestContext } from '../../context/request.context';
import {
  BadRequestErrorCode,
  UnauthenticatedErrorCode,
} from '../../utils/error/error.code';
import { PlatformConfigurationDomain } from './platform-configuration/platform-configuration.domain';
import { RegistrationApp } from './registration.app';

type TestPlatformKey = Awaited<
  ReturnType<typeof TestHelper.platformKey.create>
>;
type TestPlatformCaller = Awaited<
  ReturnType<typeof TestHelper.platformCaller.create>
>;

// The key as the Hub stores it, whatever optional members the platform sent.
const storedKeyOf = ({ x, kid }: TestPlatformKey['publicJwk']) => ({
  kty: 'OKP',
  crv: 'Ed25519',
  x,
  kid,
  alg: 'EdDSA',
  use: 'sig',
});

describe('registration app, enrollPlatformKey', () => {
  const cleanups: (() => Promise<void>)[] = [];
  const keys: TestPlatformKey[] = [];

  afterEach(async () => {
    await TestHelper.platformAssertionJti.deleteAll(
      keys.flatMap(({ signedJtis }) => signedJtis)
    );
    keys.length = 0;
    for (const cleanup of cleanups.splice(0).reverse()) {
      await cleanup();
    }
  });

  const createCaller = async (
    options: Parameters<typeof TestHelper.platformCaller.create>[0] = {}
  ): Promise<TestPlatformCaller> => {
    const caller = await TestHelper.platformCaller.create(options);
    cleanups.push(caller.cleanup);
    return caller;
  };

  const createKey = async (
    options: Parameters<typeof TestHelper.platformKey.create>[0]
  ): Promise<TestPlatformKey> => {
    const key = await TestHelper.platformKey.create(options);
    keys.push(key);
    return key;
  };

  // An enrollment of the key of a whole instance (OpenCTI, XTM One): the token and the proof come from the headers.
  const enrollInstanceKey = async ({
    platformId,
    token,
    key,
    assertion,
  }: {
    platformId: string;
    token?: string;
    key: TestPlatformKey;
    assertion?: string;
  }) =>
    RegistrationApp.enrollPlatformKey({
      input: { publicKey: key.publicJwk },
      credentials: {
        platformId,
        token,
        assertion: assertion ?? (await key.sign()),
      },
    });

  const loadConfiguration = (platformId: string, tenantId?: string) =>
    PlatformConfigurationDomain.loadConfigurationByPlatform(platformId, {
      tenantId: tenantId ?? null,
    });

  describe('the key of a whole instance', () => {
    it('should store the key and revoke the token at the first enrollment', async () => {
      // Given
      const caller = await createCaller();
      const key = await createKey({ platformId: caller.platformId });

      // When
      const result = await enrollInstanceKey({
        platformId: caller.platformId,
        token: caller.token,
        key,
      });

      // Then
      expect(result).toEqual({ status: PlatformKeyEnrollmentStatus.Enrolled });
      expect(await loadConfiguration(caller.platformId)).toMatchObject({
        token: null,
        public_key: storedKeyOf(key.publicJwk),
        public_key_id: key.publicJwk.kid,
        key_enrolled_at: expect.any(Date),
      });
    });

    it('should answer enrolled again when the same key is enrolled once more, its token already gone', async () => {
      // Given
      const caller = await createCaller();
      const key = await createKey({ platformId: caller.platformId });
      await enrollInstanceKey({
        platformId: caller.platformId,
        token: caller.token,
        key,
      });

      // When
      const result = await enrollInstanceKey({
        platformId: caller.platformId,
        token: caller.token,
        key,
      });

      // Then
      expect(result).toEqual({ status: PlatformKeyEnrollmentStatus.Enrolled });
      expect(await loadConfiguration(caller.platformId)).toMatchObject({
        token: null,
        public_key_id: key.publicJwk.kid,
      });
    });

    it('should answer conflict and keep the stored key when another key is enrolled', async () => {
      // Given
      const caller = await createCaller();
      const firstKey = await createKey({ platformId: caller.platformId });
      const otherKey = await createKey({ platformId: caller.platformId });
      await enrollInstanceKey({
        platformId: caller.platformId,
        token: caller.token,
        key: firstKey,
      });

      // When
      const result = await enrollInstanceKey({
        platformId: caller.platformId,
        token: caller.token,
        key: otherKey,
      });

      // Then
      expect(result).toEqual({ status: PlatformKeyEnrollmentStatus.Conflict });
      expect(await loadConfiguration(caller.platformId)).toMatchObject({
        public_key: storedKeyOf(firstKey.publicJwk),
      });
    });

    it('should answer conflict when the key of another registration of the platform is enrolled', async () => {
      // Given
      const keyed = await TestHelper.keyedPlatformCaller.create();
      cleanups.push(keyed.cleanup);
      const key = await createKey({ platformId: keyed.platformId });

      // When
      const result = await enrollInstanceKey({
        platformId: keyed.platformId,
        token: uuidv4(),
        key,
      });

      // Then
      expect(result).toEqual({ status: PlatformKeyEnrollmentStatus.Conflict });
    });

    it.each([
      { name: 'an unknown token', token: () => uuidv4() },
      { name: 'no token', token: () => undefined },
    ])(
      'should answer not_found and change nothing for $name',
      async ({ token }) => {
        // Given
        const caller = await createCaller();
        const key = await createKey({ platformId: caller.platformId });

        // When
        const result = await enrollInstanceKey({
          platformId: caller.platformId,
          token: token(),
          key,
        });

        // Then
        expect(result).toEqual({
          status: PlatformKeyEnrollmentStatus.NotFound,
        });
        expect(await loadConfiguration(caller.platformId)).toMatchObject({
          token: caller.token,
          public_key_id: null,
        });
      }
    );

    it('should answer not_found for the token of an unregistered registration', async () => {
      // Given
      const caller = await createCaller({
        platformConfiguration: { status: PlatformConfigurationStatus.Inactive },
      });
      const key = await createKey({ platformId: caller.platformId });

      // When
      const result = await enrollInstanceKey({
        platformId: caller.platformId,
        token: caller.token,
        key,
      });

      // Then
      expect(result).toEqual({ status: PlatformKeyEnrollmentStatus.NotFound });
      expect(await loadConfiguration(caller.platformId)).toMatchObject({
        token: caller.token,
        public_key_id: null,
      });
    });

    it('should answer enrolled to both of two concurrent enrollments of the same key', async () => {
      // Given
      const caller = await createCaller();
      const key = await createKey({ platformId: caller.platformId });
      const [firstAssertion, secondAssertion] = await Promise.all([
        key.sign(),
        key.sign(),
      ]);

      // When
      const results = await Promise.all([
        enrollInstanceKey({
          platformId: caller.platformId,
          token: caller.token,
          key,
          assertion: firstAssertion,
        }),
        enrollInstanceKey({
          platformId: caller.platformId,
          token: caller.token,
          key,
          assertion: secondAssertion,
        }),
      ]);

      // Then
      expect(results).toEqual([
        { status: PlatformKeyEnrollmentStatus.Enrolled },
        { status: PlatformKeyEnrollmentStatus.Enrolled },
      ]);
      expect(await loadConfiguration(caller.platformId)).toMatchObject({
        token: null,
        public_key_id: key.publicJwk.kid,
      });
    });

    it('should accept a JWK without its optional members, or with them set to null', async () => {
      // Given
      const caller = await createCaller();
      const key = await createKey({ platformId: caller.platformId });
      const { kty, crv, x, kid } = key.publicJwk;

      // When
      const result = await RegistrationApp.enrollPlatformKey({
        input: { publicKey: { kty, crv, x, kid, alg: null } },
        credentials: {
          platformId: caller.platformId,
          token: caller.token,
          assertion: await key.sign(),
        },
      });

      // Then
      expect(result).toEqual({ status: PlatformKeyEnrollmentStatus.Enrolled });
      expect(await loadConfiguration(caller.platformId)).toMatchObject({
        public_key: storedKeyOf(key.publicJwk),
      });
    });

    describe('after the platform registered again with a token', () => {
      // An administrator of the organization the platform is registered in registers it again.
      const registerAgain = (platformId: string) => {
        requestContext.set(requestContextAdminSecondOrga);
        return RegistrationApp.registerPlatform({
          organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          platform: {
            id: platformId,
            title: 'My OpenCTI platform',
            url: 'http://example.com',
            contract: PlatformContract.Ee,
            version: '6.8.0',
          },
          identifier: PlatformIdentifier.Opencti,
        });
      };

      it.each([
        { name: 'the key it enrolled before', isSameKey: true },
        { name: 'a new key', isSameKey: false },
      ])('should enroll $name', async ({ isSameKey }) => {
        // Given
        const caller = await createCaller();
        const firstKey = await createKey({ platformId: caller.platformId });
        await enrollInstanceKey({
          platformId: caller.platformId,
          token: caller.token,
          key: firstKey,
        });
        const { token } = await registerAgain(caller.platformId);
        const key = isSameKey
          ? firstKey
          : await createKey({ platformId: caller.platformId });

        // When
        const result = await enrollInstanceKey({
          platformId: caller.platformId,
          token,
          key,
        });

        // Then
        expect(result).toEqual({
          status: PlatformKeyEnrollmentStatus.Enrolled,
        });
        expect(await loadConfiguration(caller.platformId)).toMatchObject({
          token: null,
          public_key: storedKeyOf(key.publicJwk),
        });
      });
    });

    describe('a proof the Hub refuses', () => {
      it.each([
        {
          name: 'no assertion',
          assertion: async () => undefined,
        },
        {
          name: 'an assertion signed by another key',
          assertion: async (key: TestPlatformKey, other: TestPlatformKey) =>
            other.sign({ header: { kid: key.publicJwk.kid } }),
        },
        {
          name: 'an assertion of another key id',
          assertion: async (_key: TestPlatformKey, other: TestPlatformKey) =>
            other.sign(),
        },
        {
          name: 'an assertion of another platform',
          assertion: async (key: TestPlatformKey) =>
            key.sign({ claims: { iss: uuidv4() } }),
        },
        {
          name: 'an assertion naming a tenant',
          assertion: async (key: TestPlatformKey) =>
            key.sign({ claims: { tenant_id: uuidv4() } }),
        },
        {
          name: 'an assertion signed for a path',
          assertion: async (key: TestPlatformKey) =>
            key.sign({ claims: { htu: '/document/get/a/b' } }),
        },
        {
          name: 'an expired assertion',
          assertion: async (key: TestPlatformKey) => {
            const iat = Math.floor(Date.now() / 1000) - 3600;
            return key.sign({ claims: { iat, exp: iat + 60 } });
          },
        },
      ])('should refuse $name and keep the token', async ({ assertion }) => {
        // Given
        const caller = await createCaller();
        const key = await createKey({ platformId: caller.platformId });
        const other = await createKey({ platformId: caller.platformId });

        // When
        const enrollment = RegistrationApp.enrollPlatformKey({
          input: { publicKey: key.publicJwk },
          credentials: {
            platformId: caller.platformId,
            token: caller.token,
            assertion: await assertion(key, other),
          },
        });

        // Then
        await expect(enrollment).rejects.toThrow(
          UnauthenticatedErrorCode.PlatformAssertionInvalid
        );
        expect(await loadConfiguration(caller.platformId)).toMatchObject({
          token: caller.token,
          public_key_id: null,
        });
      });

      it('should refuse an assertion already used while its token still matches', async () => {
        // Given
        const caller = await createCaller();
        const key = await createKey({ platformId: caller.platformId });
        const assertion = await key.sign();
        const [jti] = key.signedJtis;
        await TestHelper.platformAssertionJti.create({
          jti: jti!,
          expires_at: new Date(Date.now() + 120_000),
        });

        // When
        const enrollment = enrollInstanceKey({
          platformId: caller.platformId,
          token: caller.token,
          key,
          assertion,
        });

        // Then
        await expect(enrollment).rejects.toThrow(
          UnauthenticatedErrorCode.PlatformAssertionInvalid
        );
        expect(await loadConfiguration(caller.platformId)).toMatchObject({
          token: caller.token,
          public_key_id: null,
        });
      });

      it.each([
        {
          name: 'an OpenCTI registration signed as another product',
          serviceDefinitionId: SERVICES.DEFINITIONS.OPENCTI_REGISTRATION.ID,
          identifier: PlatformIdentifier.Openaev,
        },
        {
          name: 'an OpenAEV registration without tenant',
          serviceDefinitionId: SERVICES.DEFINITIONS.OPENAEV_REGISTRATION.ID,
          identifier: PlatformIdentifier.Openaev,
        },
      ])(
        'should refuse a key no signed call of $name could use, and keep the token',
        async ({ serviceDefinitionId, identifier }) => {
          // Given
          const caller = await createCaller({ serviceDefinitionId });
          const key = await createKey({
            platformId: caller.platformId,
            identifier,
          });

          // When
          const enrollment = enrollInstanceKey({
            platformId: caller.platformId,
            token: caller.token,
            key,
          });

          // Then
          await expect(enrollment).rejects.toThrow(
            UnauthenticatedErrorCode.PlatformAssertionInvalid
          );
          expect(await loadConfiguration(caller.platformId)).toMatchObject({
            token: caller.token,
            public_key_id: null,
          });
        }
      );
    });

    describe('what a proof writes', () => {
      it('should record the proof when the token matches a registration', async () => {
        // Given
        const caller = await createCaller();
        const key = await createKey({ platformId: caller.platformId });

        // When
        await enrollInstanceKey({
          platformId: caller.platformId,
          token: caller.token,
          key,
        });

        // Then
        expect(
          await TestHelper.platformAssertionJti.loadAll(key.signedJtis)
        ).toHaveLength(1);
      });

      it('should write nothing for a proof whose token matches no registration', async () => {
        // Given
        const caller = await createCaller();
        const key = await createKey({ platformId: caller.platformId });

        // When
        const result = await enrollInstanceKey({
          platformId: caller.platformId,
          token: uuidv4(),
          key,
        });

        // Then
        expect(result).toEqual({
          status: PlatformKeyEnrollmentStatus.NotFound,
        });
        expect(
          await TestHelper.platformAssertionJti.loadAll(key.signedJtis)
        ).toEqual([]);
      });

      it('should answer enrolled again, writing nothing, to a proof replayed after the enrollment', async () => {
        // Given
        const caller = await createCaller();
        const key = await createKey({ platformId: caller.platformId });
        const assertion = await key.sign();
        await enrollInstanceKey({
          platformId: caller.platformId,
          token: caller.token,
          key,
          assertion,
        });

        // When
        const result = await enrollInstanceKey({
          platformId: caller.platformId,
          token: caller.token,
          key,
          assertion,
        });

        // Then
        expect(result).toEqual({
          status: PlatformKeyEnrollmentStatus.Enrolled,
        });
      });
    });
  });

  describe('the keys of OpenAEV tenants', () => {
    const createTenantCaller = (platformId: string, tenantId: string) =>
      createCaller({
        serviceDefinitionId: SERVICES.DEFINITIONS.OPENAEV_REGISTRATION.ID,
        platformConfiguration: {
          platform_id: platformId,
          tenant_id: tenantId,
          tenant_name: 'My tenant',
        },
      });

    const tenantEnrollment = async (
      tenantId: string,
      token: string,
      key: TestPlatformKey,
      claims?: Record<string, unknown>
    ) => ({
      tenantId,
      token,
      publicKey: key.publicJwk,
      assertion: await key.sign({ claims }),
    });

    const createTenantKey = (platformId: string, tenantId: string) =>
      createKey({
        platformId,
        tenantId,
        identifier: PlatformIdentifier.Openaev,
      });

    it('should answer each tenant on its own when one of three tenants is unknown', async () => {
      // Given
      const platformId = uuidv4();
      const [firstTenantId, secondTenantId, unknownTenantId] = [
        uuidv4(),
        uuidv4(),
        uuidv4(),
      ];
      const first = await createTenantCaller(platformId, firstTenantId);
      const second = await createTenantCaller(platformId, secondTenantId);
      const firstKey = await createTenantKey(platformId, firstTenantId);
      const secondKey = await createTenantKey(platformId, secondTenantId);
      const unknownKey = await createTenantKey(platformId, unknownTenantId);

      // When
      const result = await RegistrationApp.enrollPlatformKey({
        input: {
          platformId,
          tenants: [
            await tenantEnrollment(firstTenantId, first.token, firstKey),
            await tenantEnrollment(secondTenantId, second.token, secondKey),
            await tenantEnrollment(unknownTenantId, uuidv4(), unknownKey),
          ],
        },
        credentials: {},
      });

      // Then
      expect(result).toEqual({
        tenants: [
          {
            tenantId: firstTenantId,
            status: PlatformKeyEnrollmentStatus.Enrolled,
          },
          {
            tenantId: secondTenantId,
            status: PlatformKeyEnrollmentStatus.Enrolled,
          },
          {
            tenantId: unknownTenantId,
            status: PlatformKeyEnrollmentStatus.NotFound,
          },
        ],
      });
      expect(await loadConfiguration(platformId, firstTenantId)).toMatchObject({
        token: null,
        public_key: storedKeyOf(firstKey.publicJwk),
      });
      expect(await loadConfiguration(platformId, secondTenantId)).toMatchObject(
        {
          token: null,
          public_key: storedKeyOf(secondKey.publicJwk),
        }
      );
    });

    it('should refuse the whole call and enroll nothing when one proof names another tenant', async () => {
      // Given
      const platformId = uuidv4();
      const [firstTenantId, secondTenantId] = [uuidv4(), uuidv4()];
      const first = await createTenantCaller(platformId, firstTenantId);
      const second = await createTenantCaller(platformId, secondTenantId);
      const firstKey = await createTenantKey(platformId, firstTenantId);
      const secondKey = await createTenantKey(platformId, secondTenantId);

      // When
      const enrollment = RegistrationApp.enrollPlatformKey({
        input: {
          platformId,
          tenants: [
            await tenantEnrollment(firstTenantId, first.token, firstKey),
            await tenantEnrollment(secondTenantId, second.token, secondKey, {
              tenant_id: firstTenantId,
            }),
          ],
        },
        credentials: {},
      });

      // Then
      await expect(enrollment).rejects.toThrow(
        UnauthenticatedErrorCode.PlatformAssertionInvalid
      );
      expect(await loadConfiguration(platformId, firstTenantId)).toMatchObject({
        token: first.token,
        public_key_id: null,
      });
    });
  });

  describe('an input the Hub refuses', () => {
    it.each([
      { name: 'neither publicKey nor tenants', withKey: false, tenants: null },
      { name: 'both publicKey and tenants', withKey: true, tenants: [] },
      { name: 'no tenant', withKey: false, tenants: [] },
    ])('should refuse $name', async ({ withKey, tenants }) => {
      // Given
      const platformId = uuidv4();
      const key = await createKey({ platformId });

      // When
      const enrollment = RegistrationApp.enrollPlatformKey({
        input: {
          platformId,
          publicKey: withKey ? key.publicJwk : null,
          tenants,
        },
        credentials: {},
      });

      // Then
      await expect(enrollment).rejects.toThrow(
        BadRequestErrorCode.InvalidPlatformKeyEnrollment
      );
    });

    it.each([
      { name: 'no platform id', input: undefined, header: undefined },
      {
        name: 'a platform id that is no uuid',
        input: 'abc',
        header: undefined,
      },
      {
        name: 'two platform ids that differ',
        input: uuidv4(),
        header: uuidv4(),
      },
    ])('should refuse $name', async ({ input, header }) => {
      // Given
      const key = await createKey({ platformId: uuidv4() });

      // When
      const enrollment = RegistrationApp.enrollPlatformKey({
        input: { platformId: input, publicKey: key.publicJwk },
        credentials: { platformId: header },
      });

      // Then
      await expect(enrollment).rejects.toThrow(
        BadRequestErrorCode.InvalidPlatformId
      );
    });
  });
});
