import { v4 as uuidv4 } from 'uuid';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import {
  requestContextAdminSecondOrga,
  requestContextSimpleUserSecondOrga,
  TEST_ORGANIZATIONS,
} from '../../../tests/tests.const';
import {
  PlatformConfigurationStatus,
  PlatformContract,
  PlatformIdentifier,
  PlatformKeyEnrollmentStatus,
  PlatformPublicKeyInput,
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

  // An administrator unregistered the platform: it may connect again.
  const unregister = (platformId: string) =>
    TestHelper.platformConfiguration.update(
      { platform_id: platformId },
      {
        status: PlatformConfigurationStatus.Inactive,
        unregistered_at: new Date(),
      }
    );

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

    it.each([
      {
        name: 'connected with its key, with a new key',
        connectWithKey: true,
        registerWithKey: true,
      },
      {
        name: 'connected with its key, without a key',
        connectWithKey: true,
        registerWithKey: false,
      },
      {
        name: 'connected with a token, with a key',
        connectWithKey: false,
        registerWithKey: true,
      },
    ])(
      'should refuse to register again a platform $name, and keep its credential',
      async ({ connectWithKey, registerWithKey }) => {
        // Given
        const platformId = newPlatformId();
        const key = await createKey(platformId);
        const newKey = await createKey(platformId);
        await register({
          platformId,
          publicKey: connectWithKey ? key.publicJwk : undefined,
        });
        const [before] = await loadRegistrations(platformId);

        // When
        const call = register({
          platformId,
          publicKey: registerWithKey ? newKey.publicJwk : undefined,
        });

        // Then
        await expect(call).rejects.toThrow(
          AlreadyExistsErrorCode.PlatformAlreadyRegistered
        );
        expect(await loadRegistrations(platformId)).toEqual([
          expect.objectContaining({
            token: before?.token,
            public_key_id: before?.public_key_id,
            status: PlatformConfigurationStatus.Active,
          }),
        ]);
      }
    );

    it.each([
      {
        name: 'with its key, with a new key',
        connectWithKey: true,
        registerWithKey: true,
      },
      {
        name: 'with its key, without a key',
        connectWithKey: true,
        registerWithKey: false,
      },
      {
        name: 'with a token, with a key',
        connectWithKey: false,
        registerWithKey: true,
      },
    ])(
      'should register again in place an unregistered platform once connected $name',
      async ({ connectWithKey, registerWithKey }) => {
        // Given
        const platformId = newPlatformId();
        const key = await createKey(platformId);
        const newKey = await createKey(platformId);
        await register({
          platformId,
          publicKey: connectWithKey ? key.publicJwk : undefined,
        });
        const [before] = await loadRegistrations(platformId);
        await unregister(platformId);

        // When
        const { token } = await register({
          platformId,
          publicKey: registerWithKey ? newKey.publicJwk : undefined,
        });

        // Then
        expect(await loadRegistrations(platformId)).toEqual([
          expect.objectContaining({
            service_instance_id: before?.service_instance_id,
            status: PlatformConfigurationStatus.Active,
            token: registerWithKey ? null : token,
            public_key: registerWithKey ? storedKeyOf(newKey.publicJwk) : null,
            public_key_id: registerWithKey ? newKey.publicJwk.kid : null,
          }),
        ]);
        expect(token === null).toBe(registerWithKey);
      }
    );

    it('should keep the key of an unregistered platform when a user without the capability registers it again', async () => {
      // Given
      const platformId = newPlatformId();
      const key = await createKey(platformId);
      const newKey = await createKey(platformId);
      await register({ platformId, publicKey: key.publicJwk });
      await unregister(platformId);

      // When
      const call = register({
        platformId,
        publicKey: newKey.publicJwk,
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
          status: PlatformConfigurationStatus.Inactive,
        }),
      ]);
    });

    it('should refuse a user without the capability on a connected platform with the capability error, not that it is connected', async () => {
      // Given
      const platformId = newPlatformId();
      const key = await createKey(platformId);
      const newKey = await createKey(platformId);
      await register({ platformId, publicKey: key.publicJwk });

      // When
      const call = register({
        platformId,
        publicKey: newKey.publicJwk,
        context: requestContextSimpleUserSecondOrga,
      });

      // Then
      await expect(call).rejects.toThrow(
        ErrorCode.MissingCapabilityOnOrganization
      );
      expect(await loadRegistrations(platformId)).toEqual([
        expect.objectContaining({
          public_key_id: key.publicJwk.kid,
          status: PlatformConfigurationStatus.Active,
        }),
      ]);
    });

    it('should consume the token of the trial deployment request when its unregistered trial registers again with a key', async () => {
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
      await unregister(platformId);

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

    it('should create one registration and refuse the other when two first registrations of a platform race, one with a key and one without', async () => {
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
      expect(results.map(({ status }) => status).sort()).toEqual([
        'fulfilled',
        'rejected',
      ]);
      const refused = results.find(({ status }) => status === 'rejected');
      expect(refused).toMatchObject({
        reason: new Error(AlreadyExistsErrorCode.PlatformAlreadyRegistered),
      });
      const registrations = await loadRegistrations(platformId);
      expect(registrations).toHaveLength(1);
      const [registration] = registrations;
      expect(
        (registration?.token === null) !==
          (registration?.public_key_id === null)
      ).toBe(true);
    });

    it('should create one registration when two first registrations of a platform race with its id in different cases', async () => {
      // Given
      const platformId = newPlatformId();
      const key = await createKey(platformId);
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
        register({ platformId: platformId.toUpperCase() }),
      ]);

      // Then
      expect(results.map(({ status }) => status).sort()).toEqual([
        'fulfilled',
        'rejected',
      ]);
      expect(await loadRegistrations(platformId)).toHaveLength(1);
    });

    it('should refuse an OpenAEV registration with a key and no tenant, whatever its version', async () => {
      // Given
      const platformId = newPlatformId();
      const key = await createKey(platformId);
      requestContext.set(requestContextAdminSecondOrga);

      // When
      const call = RegistrationApp.registerPlatform({
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
        platform: { ...openctiPlatform(platformId), version: '1.0.0' },
        identifier: PlatformIdentifier.Openaev,
        publicKey: key.publicJwk,
      });

      // Then
      await expect(call).rejects.toThrow(BadRequestErrorCode.TenantIdMandatory);
      expect(await loadRegistrations(platformId)).toEqual([]);
    });
  });

  describe('registerPlatform, after the Hub deactivated the registration', () => {
    // An omitted OpenAEV tenant or a removed trial: inactive, but nobody unregistered it, and it keeps its credential.
    const deactivateByHub = (platformId: string) =>
      TestHelper.platformConfiguration.update(
        { platform_id: platformId },
        { status: PlatformConfigurationStatus.Inactive }
      );

    it.each([
      { name: 'with a new key', registerWithKey: true },
      { name: 'without a key', registerWithKey: false },
    ])(
      'should refuse to register again $name a platform holding its key, and keep its key',
      async ({ registerWithKey }) => {
        // Given
        const platformId = newPlatformId();
        const key = await createKey(platformId);
        const newKey = await createKey(platformId);
        await register({ platformId, publicKey: key.publicJwk });
        await deactivateByHub(platformId);

        // When
        const call = register({
          platformId,
          publicKey: registerWithKey ? newKey.publicJwk : undefined,
        });

        // Then
        await expect(call).rejects.toThrow(
          AlreadyExistsErrorCode.PlatformAlreadyRegistered
        );
        expect(await loadRegistrations(platformId)).toEqual([
          expect.objectContaining({
            token: null,
            public_key_id: key.publicJwk.kid,
            status: PlatformConfigurationStatus.Inactive,
            unregistered_at: null,
          }),
        ]);
      }
    );

    it('should refuse a key from a platform holding a token', async () => {
      // Given
      const platformId = newPlatformId();
      const key = await createKey(platformId);
      await register({ platformId });
      const [before] = await loadRegistrations(platformId);
      await deactivateByHub(platformId);

      // When
      const call = register({ platformId, publicKey: key.publicJwk });

      // Then
      await expect(call).rejects.toThrow(
        AlreadyExistsErrorCode.PlatformAlreadyRegistered
      );
      expect(await loadRegistrations(platformId)).toEqual([
        expect.objectContaining({
          token: before?.token,
          public_key_id: null,
          status: PlatformConfigurationStatus.Inactive,
        }),
      ]);
    });

    it('should connect again in place, with a new token, a platform holding a token registered again without a key', async () => {
      // Given
      const platformId = newPlatformId();
      await register({ platformId });
      const [before] = await loadRegistrations(platformId);
      await deactivateByHub(platformId);

      // When
      const { token } = await register({ platformId });

      // Then
      expect(token).not.toEqual(before?.token);
      expect(await loadRegistrations(platformId)).toEqual([
        expect.objectContaining({
          service_instance_id: before?.service_instance_id,
          token,
          public_key_id: null,
          status: PlatformConfigurationStatus.Active,
        }),
      ]);
    });

    it.each([
      {
        name: 'the owner organization',
        unregisterAgain: (platformId: string) => {
          requestContext.set(requestContextAdminSecondOrga);
          return RegistrationApp.unregisterPlatform({
            platformId,
            identifier: PlatformIdentifier.Opencti,
          });
        },
      },
      {
        name: 'a platform admin',
        unregisterAgain: async (platformId: string) => {
          const [registration] = await loadRegistrations(platformId);
          return RegistrationApp.adminUnregisterPlatform(
            registration!.service_instance_id
          );
        },
      },
    ])(
      'should let $name unregister it, then connect it again with a new key',
      async ({ unregisterAgain }) => {
        // Given
        const platformId = newPlatformId();
        const key = await createKey(platformId);
        const newKey = await createKey(platformId);
        await register({ platformId, publicKey: key.publicJwk });
        await deactivateByHub(platformId);
        await unregisterAgain(platformId);

        // When
        const { token } = await register({
          platformId,
          publicKey: newKey.publicJwk,
        });

        // Then
        expect(token).toBeNull();
        expect(await loadRegistrations(platformId)).toEqual([
          expect.objectContaining({
            public_key_id: newKey.publicJwk.kid,
            status: PlatformConfigurationStatus.Active,
            unregistered_at: null,
          }),
        ]);
      }
    );

    it('should tell an administrator of the organization that it can be unregistered', async () => {
      // Given
      const platformId = newPlatformId();
      const key = await createKey(platformId);
      await register({ platformId, publicKey: key.publicJwk });
      await deactivateByHub(platformId);
      requestContext.set(requestContextAdminSecondOrga);

      // When
      const result = await RegistrationApp.canUnregisterPlatform({
        platformId,
      });

      // Then
      expect(result).toMatchObject({
        isAllowed: true,
        organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
      });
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
      'should answer $name once an unregistered platform registered again with a new key',
      async ({ enrolledKey, status }) => {
        // Given
        const platformId = newPlatformId();
        const replacedKey = await createKey(platformId);
        const newKey = await createKey(platformId);
        await register({ platformId, publicKey: replacedKey.publicJwk });
        await unregister(platformId);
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

    it('should enroll a key with the token of an unregistered platform that registered again without a key', async () => {
      // Given
      const platformId = newPlatformId();
      const firstKey = await createKey(platformId);
      const newKey = await createKey(platformId);
      await register({ platformId, publicKey: firstKey.publicJwk });
      await unregister(platformId);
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
  });

  describe('autoRegisterPlatform', () => {
    // A trial deployed by the Hub, waiting for its platform to register with the deployment token.
    const createTrial = async (
      platformIdentifier: PlatformIdentifier = PlatformIdentifier.Opencti
    ) => {
      const trial =
        await TestHelper.deploymentRequest.createWithServiceInstanceAndSubscription(
          {
            platform_identifier: platformIdentifier,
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

    it.each([
      { name: 'both with a key', pageWithKey: true, trialWithKey: true },
      {
        name: 'with a key, the trial with a token',
        pageWithKey: true,
        trialWithKey: false,
      },
      {
        name: 'with a token, the trial with a key',
        pageWithKey: false,
        trialWithKey: true,
      },
    ])(
      'should refuse a trial whose platform registered from its register page first, $name, and keep the deployment token',
      async ({ pageWithKey, trialWithKey }) => {
        // Given
        const trial = await createTrial();
        const platformId = newPlatformId();
        const key = await createKey(platformId);
        await register({
          platformId,
          publicKey: pageWithKey ? key.publicJwk : undefined,
        });

        // When
        const call = autoRegister(
          trial,
          platformId,
          trialWithKey ? key.publicJwk : undefined
        );

        // Then
        await expect(call).rejects.toThrow(
          AlreadyExistsErrorCode.PlatformAlreadyRegistered
        );
        const registrations = await loadRegistrations(platformId);
        expect(registrations).toHaveLength(1);
        expect(registrations[0]?.service_instance_id).not.toEqual(
          trial.service_instance_id
        );
        const [deploymentRequest] = await TestHelper.deploymentRequest.loadMany(
          { id: trial.id }
        );
        expect(deploymentRequest?.platform_token_consumed_at).toBeNull();
      }
    );

    it('should register a trial with a token whose platform registered from its register page first with a token, as before', async () => {
      // Given
      const trial = await createTrial();
      const platformId = newPlatformId();
      const { token } = await register({ platformId });

      // When
      await autoRegister(trial, platformId);

      // Then
      const registrations = await loadRegistrations(platformId);
      expect(registrations).toHaveLength(2);
      expect(registrations).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ token, public_key_id: null }),
          expect.objectContaining({
            service_instance_id: trial.service_instance_id,
            token: trial.platform_token,
            public_key_id: null,
          }),
        ])
      );
    });

    it.each([
      { name: 'with a key', trialWithKey: true },
      { name: 'with a token', trialWithKey: false },
    ])(
      'should refuse a register page registration with a key of a trial registered first $name',
      async ({ trialWithKey }) => {
        // Given
        const trial = await createTrial();
        const platformId = newPlatformId();
        const trialKey = await createKey(platformId);
        const pageKey = await createKey(platformId);
        await autoRegister(
          trial,
          platformId,
          trialWithKey ? trialKey.publicJwk : undefined
        );

        // When
        const call = register({ platformId, publicKey: pageKey.publicJwk });

        // Then
        await expect(call).rejects.toThrow(
          AlreadyExistsErrorCode.PlatformAlreadyRegistered
        );
        expect(await loadRegistrations(platformId)).toEqual([
          expect.objectContaining({
            service_instance_id: trial.service_instance_id,
            public_key_id: trialWithKey ? trialKey.publicJwk.kid : null,
          }),
        ]);
      }
    );

    it('should refuse an OpenAEV trial registering with a key and no tenant, and keep the deployment token', async () => {
      // Given
      const trial = await createTrial(PlatformIdentifier.Openaev);
      const platformId = newPlatformId();
      const key = await createKey(platformId);

      // When
      const call = RegistrationApp.autoRegisterPlatform(trial.platform_token, {
        platform: {
          ...openctiPlatform(platformId),
          version: '1.0.0',
          contract: PlatformContract.Trial,
        },
        publicKey: key.publicJwk,
      });

      // Then
      await expect(call).rejects.toThrow(BadRequestErrorCode.TenantIdMandatory);
      expect(await loadRegistrations(platformId)).toEqual([]);
      const [deploymentRequest] = await TestHelper.deploymentRequest.loadMany({
        id: trial.id,
      });
      expect(deploymentRequest?.platform_token_consumed_at).toBeNull();
    });

    it.each([
      {
        name: 'with another key',
        withKey: true,
        error: AlreadyExistsErrorCode.PlatformAlreadyRegistered,
      },
      {
        name: 'without a key',
        withKey: false,
        error: NotFoundErrorCode.DeploymentRequestNotFound,
      },
    ])(
      'should refuse a registration $name of a trial whose registration already holds a key, and keep the deployment token',
      async ({ withKey, error }) => {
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
        await expect(call).rejects.toThrow(error);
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

    it('should refuse a key from a trial connected with its token, which moves to its key by enrolling it', async () => {
      // Given
      const trial = await createTrial();
      const platformId = newPlatformId();
      const key = await createKey(platformId);
      await autoRegister(trial, platformId);

      // When
      const call = autoRegister(trial, platformId, key.publicJwk);

      // Then
      await expect(call).rejects.toThrow(
        AlreadyExistsErrorCode.PlatformAlreadyRegistered
      );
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
