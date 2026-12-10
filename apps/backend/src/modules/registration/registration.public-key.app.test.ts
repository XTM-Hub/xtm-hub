import { v4 as uuidv4 } from 'uuid';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import {
  requestContextAdminSecondOrga,
  requestContextSimpleUserSecondOrga,
  TEST_ORGANIZATIONS,
} from '../../../tests/tests.const';
import {
  PlatformContract,
  PlatformIdentifier,
  PlatformKeyEnrollmentStatus,
  PlatformPublicKeyInput,
  PlatformRegistrationConnectivityStatus,
} from '../../__generated__/resolvers-types';
import { requestContext } from '../../context/request.context';
import DeploymentRequest from '../../model/kanel/public/DeploymentRequest';
import {
  AlreadyExistsErrorCode,
  BadRequestErrorCode,
  ErrorCode,
  NotFoundErrorCode,
  UnauthenticatedErrorCode,
} from '../../utils/error/error.code';
import {
  authenticatePlatform,
  PlatformAuthenticationOutcome,
} from '../security-management/token/platform-authentication.util';
import {
  PLATFORM_ID_HEADER,
  PLATFORM_TOKEN_HEADER,
} from '../security-management/token/platform-headers.const';
import { RegistrationApp } from './registration.app';
import { RegistrationDomain } from './registration.domain';
import { RegistrationEnrollKeyApp } from './registration.enroll-key.app';

type TestPlatformKey = Awaited<
  ReturnType<typeof TestHelper.platformKey.create>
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

const openctiPlatform = (id: string) => ({
  id,
  title: 'My OpenCTI platform',
  url: 'http://example.com',
  contract: PlatformContract.Ee,
  version: '6.8.0',
});

describe('registration app, registering with a public key', () => {
  const platformIds: string[] = [];
  const keys: TestPlatformKey[] = [];
  const deploymentRequests: DeploymentRequest[] = [];

  afterEach(async () => {
    vi.restoreAllMocks();
    await TestHelper.platformAssertionJti.deleteAll(
      keys.flatMap(({ signedJtis }) => signedJtis)
    );
    keys.length = 0;
    for (const trial of deploymentRequests.splice(0)) {
      await TestHelper.platformConfiguration.delete({
        service_instance_id: trial.service_instance_id,
      });
      await TestHelper.deploymentRequest.deleteWithServiceInstanceAndSubscription(
        trial
      );
    }
    for (const platformId of platformIds.splice(0)) {
      await TestHelper.platformConfiguration.deleteRegistrationsOfPlatform(
        platformId
      );
    }
  });

  const newPlatformId = () => {
    const platformId = uuidv4();
    platformIds.push(platformId);
    return platformId;
  };

  const createKey = async (platformId: string): Promise<TestPlatformKey> => {
    const key = await TestHelper.platformKey.create({ platformId });
    keys.push(key);
    return key;
  };

  // An administrator of the organization registers the platform from its register page.
  const register = ({
    platformId,
    publicKey,
    context = requestContextAdminSecondOrga,
  }: {
    platformId: string;
    publicKey?: PlatformPublicKeyInput;
    context?: typeof requestContextAdminSecondOrga;
  }) => {
    requestContext.set(context);
    return RegistrationApp.registerPlatform({
      organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
      platform: openctiPlatform(platformId),
      identifier: PlatformIdentifier.Opencti,
      ...(publicKey && { publicKey }),
    });
  };

  const loadRegistrations = (platformId: string) =>
    TestHelper.platformConfiguration.loadMany({ platform_id: platformId });

  // An OpenCTI or XTM One enrollment, signed with the key: the token, if any, comes from the headers.
  const enroll = async ({
    platformId,
    key,
    token,
  }: {
    platformId: string;
    key: TestPlatformKey;
    token?: string;
  }) =>
    RegistrationEnrollKeyApp.enrollPlatformKey({
      input: { publicKey: key.publicJwk },
      credentials: { platformId, token, assertion: await key.sign() },
    });

  describe('registerPlatform', () => {
    it('should store the key and return no token at a first registration with a key', async () => {
      // Given
      const platformId = newPlatformId();
      const key = await createKey(platformId);

      // When
      const response = await register({ platformId, publicKey: key.publicJwk });

      // Then
      expect(response).toEqual({
        token: null,
        organizationName: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.NAME,
      });
      const registrations = await loadRegistrations(platformId);
      expect(registrations).toHaveLength(1);
      expect(registrations[0]).toMatchObject({
        token: null,
        public_key: storedKeyOf(key.publicJwk),
        public_key_id: key.publicJwk.kid,
        key_enrolled_at: expect.any(Date),
      });
    });

    it('should return a token and store no key at a first registration without a key', async () => {
      // Given
      const platformId = newPlatformId();

      // When
      const { token } = await register({ platformId });

      // Then
      expect(token).toEqual(expect.any(String));
      expect(await loadRegistrations(platformId)).toEqual([
        expect.objectContaining({
          token,
          public_key: null,
          public_key_id: null,
          key_enrolled_at: null,
        }),
      ]);
    });

    it.each([
      {
        name: 'a private key',
        publicKey: (jwk: PlatformPublicKeyInput) => ({ ...jwk, d: jwk.x }),
      },
      {
        name: 'another curve',
        publicKey: (jwk: PlatformPublicKeyInput) => ({ ...jwk, crv: 'X25519' }),
      },
      {
        name: 'a key value of the wrong length',
        publicKey: (jwk: PlatformPublicKeyInput) => ({
          ...jwk,
          x: jwk.x.slice(1),
        }),
      },
      {
        name: 'an empty key id',
        publicKey: (jwk: PlatformPublicKeyInput) => ({ ...jwk, kid: '' }),
      },
      {
        name: 'another algorithm',
        publicKey: (jwk: PlatformPublicKeyInput) => ({ ...jwk, alg: 'RS256' }),
      },
    ])('should refuse $name, and register nothing', async ({ publicKey }) => {
      // Given
      const platformId = newPlatformId();
      const key = await createKey(platformId);

      // When
      const call = register({
        platformId,
        publicKey: publicKey(key.publicJwk),
      });

      // Then
      await expect(call).rejects.toThrow(
        BadRequestErrorCode.InvalidPlatformPublicKey
      );
      expect(await loadRegistrations(platformId)).toEqual([]);
    });

    it('should replace the key of a registration in place when it registers again with a new key', async () => {
      // Given
      const platformId = newPlatformId();
      const firstKey = await createKey(platformId);
      const newKey = await createKey(platformId);
      await register({ platformId, publicKey: firstKey.publicJwk });
      const [before] = await loadRegistrations(platformId);

      // When
      const { token } = await register({
        platformId,
        publicKey: newKey.publicJwk,
      });

      // Then
      expect(token).toBeNull();
      expect(await loadRegistrations(platformId)).toEqual([
        expect.objectContaining({
          service_instance_id: before?.service_instance_id,
          token: null,
          public_key: storedKeyOf(newKey.publicJwk),
          public_key_id: newKey.publicJwk.kid,
        }),
      ]);
    });

    it('should replace the token of a registration in place by the key it registers again with', async () => {
      // Given
      const platformId = newPlatformId();
      const key = await createKey(platformId);
      const { token: oldToken } = await register({ platformId });
      const [before] = await loadRegistrations(platformId);

      // When
      await register({ platformId, publicKey: key.publicJwk });

      // Then
      expect(await loadRegistrations(platformId)).toEqual([
        expect.objectContaining({
          service_instance_id: before?.service_instance_id,
          token: null,
          public_key_id: key.publicJwk.kid,
        }),
      ]);
      expect(
        await RegistrationApp.loadPlatformRegistrationStatus({
          platformId,
          token: oldToken!,
        })
      ).toEqual({ status: PlatformRegistrationConnectivityStatus.Inactive });
    });

    it('should go back to a token in place when a downgraded platform registers again without a key', async () => {
      // Given
      const platformId = newPlatformId();
      const key = await createKey(platformId);
      await register({ platformId, publicKey: key.publicJwk });
      const [before] = await loadRegistrations(platformId);

      // When
      const { token } = await register({ platformId });

      // Then
      expect(token).toEqual(expect.any(String));
      expect(await loadRegistrations(platformId)).toEqual([
        expect.objectContaining({
          service_instance_id: before?.service_instance_id,
          token,
          public_key: null,
          public_key_id: null,
          key_enrolled_at: null,
        }),
      ]);
    });

    it.each([
      { name: 'with a new key', withKey: true },
      { name: 'without a key', withKey: false },
    ])(
      'should keep the key when a user without the capability registers the platform again $name',
      async ({ withKey }) => {
        // Given
        const platformId = newPlatformId();
        const key = await createKey(platformId);
        const newKey = await createKey(platformId);
        await register({ platformId, publicKey: key.publicJwk });

        // When
        const call = register({
          platformId,
          publicKey: withKey ? newKey.publicJwk : undefined,
          context: requestContextSimpleUserSecondOrga,
        });

        // Then
        await expect(call).rejects.toThrow(
          ErrorCode.MissingCapabilityOnOrganization
        );
        expect(await loadRegistrations(platformId)).toEqual([
          expect.objectContaining({
            token: null,
            public_key_id: key.publicJwk.kid,
          }),
        ]);
      }
    );

    it('should consume the token of the trial deployment request when the trial registers again with a key', async () => {
      // Given
      const platformId = newPlatformId();
      const key = await createKey(platformId);
      const trial =
        await TestHelper.deploymentRequest.createWithServiceInstanceAndSubscription(
          {
            platform_id: platformId,
            organization_requester_id:
              TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
          },
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
        );
      deploymentRequests.push(trial);
      await TestHelper.platformConfiguration.create({
        service_instance_id: trial.service_instance_id,
        platform_id: platformId,
        token: trial.platform_token,
      });

      // When
      await register({ platformId, publicKey: key.publicJwk });

      // Then
      const [deploymentRequest] = await TestHelper.deploymentRequest.loadMany({
        id: trial.id,
      });
      expect(deploymentRequest?.platform_token_consumed_at).toEqual(
        expect.any(Date)
      );
    });

    it('should create one registration when two first registrations of a platform race, one with a key and one without', async () => {
      // Given
      const platformId = newPlatformId();
      const key = await createKey(platformId);
      // The first registration to create the platform waits: the other one reads the registrations meanwhile.
      const registerNewPlatform = RegistrationDomain.registerNewPlatform;
      let isFirstCreation = true;
      vi.spyOn(RegistrationDomain, 'registerNewPlatform').mockImplementation(
        async (args) => {
          if (isFirstCreation) {
            isFirstCreation = false;
            await new Promise((resolve) => setTimeout(resolve, 300));
          }
          return registerNewPlatform(args);
        }
      );

      // When
      const results = await Promise.allSettled([
        register({ platformId, publicKey: key.publicJwk }),
        register({ platformId }),
      ]);

      // Then
      expect(results.map(({ status }) => status)).toEqual([
        'fulfilled',
        'fulfilled',
      ]);
      const registrations = await loadRegistrations(platformId);
      expect(registrations).toHaveLength(1);
      const [registration] = registrations;
      expect(
        (registration?.token === null) !==
          (registration?.public_key_id === null)
      ).toBe(true);
    });
  });

  describe('enrollPlatformKey, after a registration', () => {
    it.each([
      {
        name: 'enrolled for the key it registered with',
        enrolledKey: 'registered' as const,
        status: PlatformKeyEnrollmentStatus.Enrolled,
      },
      {
        name: 'conflict for another key',
        enrolledKey: 'other' as const,
        status: PlatformKeyEnrollmentStatus.Conflict,
      },
    ])('should answer $name', async ({ enrolledKey, status }) => {
      // Given
      const platformId = newPlatformId();
      const key = await createKey(platformId);
      const otherKey = await createKey(platformId);
      await register({ platformId, publicKey: key.publicJwk });

      // When
      const result = await enroll({
        platformId,
        key: enrolledKey === 'registered' ? key : otherKey,
      });

      // Then
      expect(result).toEqual({ status });
      expect(await loadRegistrations(platformId)).toEqual([
        expect.objectContaining({ public_key_id: key.publicJwk.kid }),
      ]);
    });

    it.each([
      {
        name: 'enrolled for the new key',
        enrolledKey: 'new' as const,
        status: PlatformKeyEnrollmentStatus.Enrolled,
      },
      {
        name: 'conflict for the replaced key',
        enrolledKey: 'replaced' as const,
        status: PlatformKeyEnrollmentStatus.Conflict,
      },
    ])(
      'should answer $name once the key was replaced',
      async ({ enrolledKey, status }) => {
        // Given
        const platformId = newPlatformId();
        const replacedKey = await createKey(platformId);
        const newKey = await createKey(platformId);
        await register({ platformId, publicKey: replacedKey.publicJwk });
        await register({ platformId, publicKey: newKey.publicJwk });

        // When
        const result = await enroll({
          platformId,
          key: enrolledKey === 'new' ? newKey : replacedKey,
        });

        // Then
        expect(result).toEqual({ status });
      }
    );

    it('should enroll a key with the token of a platform that went back to a token', async () => {
      // Given
      const platformId = newPlatformId();
      const firstKey = await createKey(platformId);
      const newKey = await createKey(platformId);
      await register({ platformId, publicKey: firstKey.publicJwk });
      const { token } = await register({ platformId });

      // When
      const result = await enroll({
        platformId,
        key: newKey,
        token: token ?? undefined,
      });

      // Then
      expect(result).toEqual({ status: PlatformKeyEnrollmentStatus.Enrolled });
      expect(await loadRegistrations(platformId)).toEqual([
        expect.objectContaining({
          token: null,
          public_key: storedKeyOf(newKey.publicJwk),
        }),
      ]);
    });

    it('should never leave a key next to a token when an enrollment interleaves with a registration with a new key', async () => {
      // Given
      const platformId = newPlatformId();
      const enrolledKey = await createKey(platformId);
      const registeredKey = await createKey(platformId);
      const { token } = await register({ platformId });
      // The enrollment commits between the read of the registration and its update.
      const refreshExistingPlatform =
        RegistrationDomain.refreshExistingPlatform;
      vi.spyOn(
        RegistrationDomain,
        'refreshExistingPlatform'
      ).mockImplementation(async (args) => {
        await enroll({ platformId, key: enrolledKey, token: token! });
        return refreshExistingPlatform(args);
      });

      // When
      await register({ platformId, publicKey: registeredKey.publicJwk });

      // Then
      expect(await loadRegistrations(platformId)).toEqual([
        expect.objectContaining({
          token: null,
          public_key: storedKeyOf(registeredKey.publicJwk),
        }),
      ]);
    });
  });

  describe('autoRegisterPlatform', () => {
    // A trial deployed by the Hub, waiting for its platform to register with the deployment token.
    const createTrial = async () => {
      const trial =
        await TestHelper.deploymentRequest.createWithServiceInstanceAndSubscription(
          {
            organization_requester_id:
              TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
            user_requester_id:
              TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.REGISTERER.ID,
          },
          TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
        );
      deploymentRequests.push(trial);
      return trial;
    };

    const autoRegister = (
      trial: DeploymentRequest,
      platformId: string,
      publicKey?: PlatformPublicKeyInput
    ) =>
      RegistrationApp.autoRegisterPlatform(trial.platform_token, {
        platform: {
          ...openctiPlatform(platformId),
          contract: PlatformContract.Trial,
        },
        ...(publicKey && { publicKey }),
      });

    it('should store the key, keep no token and consume the deployment token', async () => {
      // Given
      const trial = await createTrial();
      const platformId = newPlatformId();
      const key = await createKey(platformId);

      // When
      await autoRegister(trial, platformId, key.publicJwk);

      // Then
      expect(await loadRegistrations(platformId)).toEqual([
        expect.objectContaining({
          service_instance_id: trial.service_instance_id,
          token: null,
          public_key: storedKeyOf(key.publicJwk),
          public_key_id: key.publicJwk.kid,
        }),
      ]);
      const [deploymentRequest] = await TestHelper.deploymentRequest.loadMany({
        id: trial.id,
      });
      expect(deploymentRequest).toMatchObject({
        platform_token: trial.platform_token,
        platform_token_consumed_at: expect.any(Date),
      });
    });

    it('should keep the deployment token when the trial registers without a key', async () => {
      // Given
      const trial = await createTrial();
      const platformId = newPlatformId();

      // When
      await autoRegister(trial, platformId);

      // Then
      expect(await loadRegistrations(platformId)).toEqual([
        expect.objectContaining({
          token: trial.platform_token,
          public_key_id: null,
        }),
      ]);
      const [deploymentRequest] = await TestHelper.deploymentRequest.loadMany({
        id: trial.id,
      });
      expect(deploymentRequest?.platform_token_consumed_at).toBeNull();
    });

    it.each([
      { name: 'with a key', withKey: true },
      { name: 'without a key', withKey: false },
    ])(
      'should refuse a reuse of the consumed deployment token $name',
      async ({ withKey }) => {
        // Given
        const trial = await createTrial();
        const platformId = newPlatformId();
        const key = await createKey(platformId);
        const otherKey = await createKey(platformId);
        await autoRegister(trial, platformId, key.publicJwk);

        // When
        const call = autoRegister(
          trial,
          platformId,
          withKey ? otherKey.publicJwk : undefined
        );

        // Then
        await expect(call).rejects.toThrow(
          NotFoundErrorCode.DeploymentRequestNotFound
        );
        expect(await loadRegistrations(platformId)).toEqual([
          expect.objectContaining({
            token: null,
            public_key_id: key.publicJwk.kid,
          }),
        ]);
      }
    );

    it('should refuse the consumed deployment token as a platform credential', async () => {
      // Given
      const trial = await createTrial();
      const platformId = newPlatformId();
      const key = await createKey(platformId);
      await autoRegister(trial, platformId, key.publicJwk);

      // When
      const authentication = await authenticatePlatform({
        headers: {
          [PLATFORM_ID_HEADER]: platformId,
          [PLATFORM_TOKEN_HEADER]: trial.platform_token,
        },
      });

      // Then
      expect(authentication).toMatchObject({
        outcome: PlatformAuthenticationOutcome.REFUSED,
        code: UnauthenticatedErrorCode.PlatformTokenRefused,
      });
    });

    it('should register only one of two concurrent registrations with the same deployment token and a key', async () => {
      // Given
      const trial = await createTrial();
      const platformId = newPlatformId();
      const firstKey = await createKey(platformId);
      const secondKey = await createKey(platformId);

      // When
      const results = await Promise.allSettled([
        autoRegister(trial, platformId, firstKey.publicJwk),
        autoRegister(trial, platformId, secondKey.publicJwk),
      ]);

      // Then
      expect(
        results.filter(({ status }) => status === 'fulfilled')
      ).toHaveLength(1);
      expect(
        results.filter(({ status }) => status === 'rejected')
      ).toHaveLength(1);
      const registrations = await loadRegistrations(platformId);
      expect(registrations).toHaveLength(1);
      expect(registrations[0]?.token).toBeNull();
    });

    it('should refuse a key another registration of the platform holds, and keep the deployment token', async () => {
      // Given
      const trial = await createTrial();
      const platformId = newPlatformId();
      const key = await createKey(platformId);
      await register({ platformId, publicKey: key.publicJwk });

      // When
      const call = autoRegister(trial, platformId, key.publicJwk);

      // Then
      await expect(call).rejects.toThrow(
        AlreadyExistsErrorCode.PlatformPublicKeyAlreadyEnrolled
      );
      expect(await loadRegistrations(platformId)).toEqual([
        expect.objectContaining({
          public_key_id: key.publicJwk.kid,
        }),
      ]);
      const [deploymentRequest] = await TestHelper.deploymentRequest.loadMany({
        id: trial.id,
      });
      expect(deploymentRequest?.platform_token_consumed_at).toBeNull();
    });

    it.each([
      { name: 'with another key', withKey: true },
      { name: 'without a key', withKey: false },
    ])(
      'should refuse a registration $name of a trial whose registration already holds a key, and keep the deployment token',
      async ({ withKey }) => {
        // Given
        const trial = await createTrial();
        const platformId = newPlatformId();
        const enrolledKey = await createKey(platformId);
        await TestHelper.platformConfiguration.create({
          service_instance_id: trial.service_instance_id,
          platform_id: platformId,
          token: null,
          public_key: JSON.stringify(storedKeyOf(enrolledKey.publicJwk)),
          public_key_id: enrolledKey.publicJwk.kid,
          key_enrolled_at: new Date(),
        });
        const otherKey = await createKey(platformId);

        // When
        const call = autoRegister(
          trial,
          platformId,
          withKey ? otherKey.publicJwk : undefined
        );

        // Then
        await expect(call).rejects.toThrow(
          NotFoundErrorCode.DeploymentRequestNotFound
        );
        expect(await loadRegistrations(platformId)).toEqual([
          expect.objectContaining({
            token: null,
            public_key_id: enrolledKey.publicJwk.kid,
          }),
        ]);
        const [deploymentRequest] = await TestHelper.deploymentRequest.loadMany(
          {
            id: trial.id,
          }
        );
        expect(deploymentRequest?.platform_token_consumed_at).toBeNull();
      }
    );

    it('should refuse an invalid public key, and register nothing', async () => {
      // Given
      const trial = await createTrial();
      const platformId = newPlatformId();
      const key = await createKey(platformId);

      // When
      const call = autoRegister(trial, platformId, {
        ...key.publicJwk,
        crv: 'X25519',
      });

      // Then
      await expect(call).rejects.toThrow(
        BadRequestErrorCode.InvalidPlatformPublicKey
      );
      expect(await loadRegistrations(platformId)).toEqual([]);
      const [deploymentRequest] = await TestHelper.deploymentRequest.loadMany({
        id: trial.id,
      });
      expect(deploymentRequest?.platform_token_consumed_at).toBeNull();
    });
  });
});
