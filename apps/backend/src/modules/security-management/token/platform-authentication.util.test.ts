import { type CryptoKey, generateKeyPair } from 'jose';
import { v4 as uuidv4 } from 'uuid';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../../tests/helper/test.helper';
import { SERVICES, TEST_ORGANIZATIONS } from '../../../../tests/tests.const';
import {
  PlatformConfigurationStatus,
  PlatformIdentifier,
} from '../../../__generated__/resolvers-types';
import { logApp } from '../../../utils/app-logger.util';
import { UnauthenticatedErrorCode } from '../../../utils/error/error.code';
import { PlatformConfigurationDomain } from '../../registration/platform-configuration/platform-configuration.domain';
import {
  authenticatePlatform,
  PlatformAuthenticationMethod,
  PlatformAuthenticationOptions,
  PlatformAuthenticationOutcome,
} from './platform-authentication.util';
import {
  PLATFORM_ASSERTION_HEADER,
  PLATFORM_ID_HEADER,
  PLATFORM_TOKEN_HEADER,
} from './platform-headers.const';

type Caller = Awaited<ReturnType<typeof TestHelper.keyedPlatformCaller.create>>;

const DOCUMENT_PATH = `/document/get/${uuidv4()}/${uuidv4()}`;
const OTHER_DOCUMENT_PATH = `/document/get/${uuidv4()}/${uuidv4()}`;
const NOW_SECONDS = () => Math.floor(Date.now() / 1000);

const cleanups: (() => Promise<void>)[] = [];
const track = <T extends { cleanup: () => Promise<void> }>(caller: T): T => {
  cleanups.push(caller.cleanup);
  return caller;
};

const keyedCaller = (
  options: Parameters<typeof TestHelper.keyedPlatformCaller.create>[0] = {}
) => TestHelper.keyedPlatformCaller.create(options).then(track);

const tokenCaller = (
  options: Parameters<typeof TestHelper.platformCaller.create>[0] = {}
) => TestHelper.platformCaller.create(options).then(track);

const requestWith = (headers: Record<string, string>) => ({ headers });

const assertionRequest = (assertion: string) =>
  requestWith(TestHelper.keyedPlatformCaller.assertionHeaders(assertion));

let otherPrivateKey: CryptoKey;

beforeAll(async () => {
  ({ privateKey: otherPrivateKey } = await generateKeyPair('Ed25519'));
});

afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(cleanups.splice(0).map((cleanup) => cleanup()));
});

describe('authenticatePlatform with a token', () => {
  it('should return the registration that matches the platform id and token headers', async () => {
    // Given
    const caller = await tokenCaller();

    // When
    const authentication = await authenticatePlatform(
      requestWith(caller.headers)
    );

    // Then
    expect(authentication).toMatchObject({
      outcome: PlatformAuthenticationOutcome.AUTHENTICATED,
      method: PlatformAuthenticationMethod.TOKEN,
      match: {
        credential: 'registration',
        platformId: caller.platformId,
        organization: { id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID },
      },
    });
  });

  describe('of a trial', () => {
    const trialHeaders = (platformId: string, token: string) => ({
      [PLATFORM_ID_HEADER]: platformId,
      [PLATFORM_TOKEN_HEADER]: token,
    });

    const givenTrial = async (platform_id: string | null) => {
      const trial =
        await TestHelper.deploymentRequest.createWithServiceInstanceAndSubscription(
          { platform_id }
        );
      cleanups.push(async () => {
        await TestHelper.platformConfiguration.delete({
          service_instance_id: trial.service_instance_id,
        });
        await TestHelper.deploymentRequest.deleteAllWithServiceInstanceAndSubscription();
      });
      return trial;
    };

    it('should refuse the deployment request token of a trial once its registration enrolled a key', async () => {
      // Given
      const platformId = uuidv4();
      const trial = await givenTrial(platformId);
      const registration = await tokenCaller({
        platformConfiguration: {
          platform_id: platformId,
          service_instance_id: trial.service_instance_id,
        },
      });
      await PlatformConfigurationDomain.enrollKey({
        platform_id: platformId,
        tenant_id: null,
        token: registration.token,
        publicKey: {
          kty: 'OKP',
          crv: 'Ed25519',
          x: '11qYAYKxCrfVS_7TyWQHOg7hcvPapiMlrwIaaPcHURo',
          kid: 'trial-key',
          alg: 'EdDSA',
          use: 'sig',
        },
      });

      // When
      const authentication = await authenticatePlatform(
        requestWith(trialHeaders(platformId, trial.platform_token))
      );

      // Then
      expect(authentication).toEqual({
        outcome: PlatformAuthenticationOutcome.REFUSED,
        method: PlatformAuthenticationMethod.TOKEN,
        code: UnauthenticatedErrorCode.PlatformTokenRefused,
      });
    });

    it('should authenticate the deployment request of a trial that has no key', async () => {
      // Given
      const platformId = uuidv4();
      const trial = await givenTrial(platformId);

      // When
      const authentication = await authenticatePlatform(
        requestWith(trialHeaders(platformId, trial.platform_token))
      );

      // Then
      expect(authentication).toMatchObject({
        outcome: PlatformAuthenticationOutcome.AUTHENTICATED,
        method: PlatformAuthenticationMethod.TOKEN,
        match: { credential: 'deploymentRequest', platformId },
      });
    });

    it('should reject the token of a trial used with another platform id', async () => {
      // Given
      const trial = await givenTrial(uuidv4());

      // When
      const authentication = await authenticatePlatform(
        requestWith(trialHeaders(uuidv4(), trial.platform_token))
      );

      // Then
      expect(authentication).toEqual({
        outcome: PlatformAuthenticationOutcome.REJECTED,
      });
    });

    it.each([
      { label: 'refuses', allowUnboundTrial: false },
      { label: 'accepts', allowUnboundTrial: true },
    ])(
      'should $label the token of a trial bound to no platform when allowUnboundTrial is $allowUnboundTrial',
      async ({ allowUnboundTrial }) => {
        // Given
        const trial = await givenTrial(null);
        const platformId = uuidv4();

        // When
        const authentication = await authenticatePlatform(
          requestWith(trialHeaders(platformId, trial.platform_token)),
          { allowUnboundTrial }
        );

        // Then
        expect(authentication.outcome).toBe(
          allowUnboundTrial
            ? PlatformAuthenticationOutcome.AUTHENTICATED
            : PlatformAuthenticationOutcome.REJECTED
        );
      }
    );

    it('should not take the platform id of the caller for the one of an unbound trial it authenticates', async () => {
      // Given
      const trial = await givenTrial(null);

      // When
      const authentication = await authenticatePlatform(
        requestWith(trialHeaders(uuidv4(), trial.platform_token)),
        { allowUnboundTrial: true }
      );

      // Then
      expect(authentication).toMatchObject({
        outcome: PlatformAuthenticationOutcome.AUTHENTICATED,
        match: { credential: 'deploymentRequest', platformId: undefined },
      });
    });
  });

  it('should reject a credential other than the one the call accepts', async () => {
    // Given
    const caller = await tokenCaller();

    // When
    const authentication = await authenticatePlatform(
      requestWith(caller.headers),
      { credential: 'deploymentRequest' }
    );

    // Then
    expect(authentication).toEqual({
      outcome: PlatformAuthenticationOutcome.REJECTED,
    });
  });

  it('should reject an unregistered registration when the call accepts only the accepted statuses', async () => {
    // Given
    const caller = await tokenCaller({
      platformConfiguration: { status: PlatformConfigurationStatus.Inactive },
    });

    // When
    const authentication = await authenticatePlatform(
      requestWith(caller.headers),
      { acceptedStatusesOnly: true }
    );

    // Then
    expect(authentication).toEqual({
      outcome: PlatformAuthenticationOutcome.REJECTED,
    });
  });

  it.each([
    { label: 'no header', headers: {} },
    {
      label: 'only the platform id header',
      headers: { [PLATFORM_ID_HEADER]: uuidv4() },
    },
    {
      label: 'an empty token header',
      headers: { [PLATFORM_ID_HEADER]: uuidv4(), [PLATFORM_TOKEN_HEADER]: '' },
    },
  ])(
    'should answer missing when the request has $label',
    async ({ headers }) => {
      // When
      const authentication = await authenticatePlatform(requestWith(headers));

      // Then
      expect(authentication).toEqual({
        outcome: PlatformAuthenticationOutcome.MISSING,
      });
    }
  );

  it('should reject a token that matches nothing', async () => {
    // When
    const authentication = await authenticatePlatform(
      requestWith({
        [PLATFORM_ID_HEADER]: uuidv4(),
        [PLATFORM_TOKEN_HEADER]: uuidv4(),
      })
    );

    // Then
    expect(authentication).toEqual({
      outcome: PlatformAuthenticationOutcome.REJECTED,
    });
  });

  it('should refuse a revoked token of a platform whose active registration enrolled a key', async () => {
    // Given
    const caller = await keyedCaller();

    // When
    const authentication = await authenticatePlatform(
      requestWith({
        [PLATFORM_ID_HEADER]: caller.platformId,
        [PLATFORM_TOKEN_HEADER]: uuidv4(),
      })
    );

    // Then
    expect(authentication).toEqual({
      outcome: PlatformAuthenticationOutcome.REFUSED,
      method: PlatformAuthenticationMethod.TOKEN,
      code: UnauthenticatedErrorCode.PlatformTokenRefused,
    });
  });

  it('should accept the token of an OpenAEV tenant still on its token when another tenant of the instance enrolled a key', async () => {
    // Given
    const platformId = uuidv4();
    await keyedCaller({
      serviceDefinitionId: SERVICES.DEFINITIONS.OPENAEV_REGISTRATION.ID,
      platformConfiguration: { platform_id: platformId, tenant_id: uuidv4() },
    });
    const tenantOnToken = await tokenCaller({
      serviceDefinitionId: SERVICES.DEFINITIONS.OPENAEV_REGISTRATION.ID,
      platformConfiguration: { platform_id: platformId, tenant_id: uuidv4() },
    });

    // When
    const authentication = await authenticatePlatform(
      requestWith(tenantOnToken.headers)
    );

    // Then
    expect(authentication).toMatchObject({
      outcome: PlatformAuthenticationOutcome.AUTHENTICATED,
      method: PlatformAuthenticationMethod.TOKEN,
      match: {
        credential: 'registration',
        registration: {
          platformConfiguration: {
            service_instance_id: tenantOnToken.serviceInstanceId,
          },
        },
      },
    });
  });
});

describe('authenticatePlatform with an assertion', () => {
  it('should authenticate the registration of the key and consume the jti of the assertion', async () => {
    // Given
    const caller = await keyedCaller();
    const jti = uuidv4();
    const assertion = await caller.sign({ claims: { jti } });

    // When
    const authentication = await authenticatePlatform(
      assertionRequest(assertion)
    );

    // Then
    expect(authentication).toMatchObject({
      outcome: PlatformAuthenticationOutcome.AUTHENTICATED,
      method: PlatformAuthenticationMethod.ASSERTION,
      match: {
        credential: 'registration',
        platformId: caller.platformId,
        organization: { id: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID },
        registration: {
          platformIdentifier: PlatformIdentifier.Opencti,
          platformConfiguration: {
            service_instance_id: caller.serviceInstanceId,
          },
        },
      },
      claims: { iss: caller.platformId, jti },
    });
    expect(await TestHelper.platformAssertionJti.loadAll([jti])).toMatchObject([
      { jti },
    ]);
    await TestHelper.platformAssertionJti.deleteAll([jti]);
  });

  it.each([
    PlatformIdentifier.Opencti,
    PlatformIdentifier.Openaev,
    PlatformIdentifier.Xtmone,
  ])(
    'should authenticate an assertion of a %s registration',
    async (identifier) => {
      // Given
      const serviceDefinitionId = {
        [PlatformIdentifier.Opencti]:
          SERVICES.DEFINITIONS.OPENCTI_REGISTRATION.ID,
        [PlatformIdentifier.Openaev]:
          SERVICES.DEFINITIONS.OPENAEV_REGISTRATION.ID,
        [PlatformIdentifier.Xtmone]:
          SERVICES.DEFINITIONS.XTMONE_REGISTRATION.ID,
      }[identifier];
      const tenantId =
        identifier === PlatformIdentifier.Openaev ? uuidv4() : null;
      const caller = await keyedCaller({
        serviceDefinitionId,
        platformConfiguration: { tenant_id: tenantId },
      });

      // When
      const authentication = await authenticatePlatform(
        assertionRequest(await caller.sign())
      );

      // Then
      expect(authentication).toMatchObject({
        outcome: PlatformAuthenticationOutcome.AUTHENTICATED,
        match: { registration: { platformIdentifier: identifier } },
      });
    }
  );

  it('should refuse an assertion sent a second time', async () => {
    // Given
    const caller = await keyedCaller();
    const assertion = await caller.sign();
    await authenticatePlatform(assertionRequest(assertion));

    // When
    const replay = await authenticatePlatform(assertionRequest(assertion));

    // Then
    expect(replay).toEqual({
      outcome: PlatformAuthenticationOutcome.REFUSED,
      method: PlatformAuthenticationMethod.ASSERTION,
      code: UnauthenticatedErrorCode.PlatformAssertionInvalid,
    });
  });

  it('should authenticate every check of the same request with its single assertion', async () => {
    // Given
    const caller = await keyedCaller();
    const req = assertionRequest(await caller.sign());
    await authenticatePlatform(req);

    // When
    const secondCheck = await authenticatePlatform(req, {
      input: { platformId: caller.platformId },
    });

    // Then
    expect(secondCheck).toMatchObject({
      outcome: PlatformAuthenticationOutcome.AUTHENTICATED,
      match: { platformId: caller.platformId },
    });
  });

  it('should refuse the platform id one field names in a request whose other field was authenticated', async () => {
    // Given
    const caller = await keyedCaller();
    const req = assertionRequest(await caller.sign());
    await authenticatePlatform(req);

    // When
    const otherField = await authenticatePlatform(req, {
      input: { platformId: uuidv4() },
    });

    // Then
    expect(otherField).toEqual({
      outcome: PlatformAuthenticationOutcome.REFUSED,
      method: PlatformAuthenticationMethod.ASSERTION,
      code: UnauthenticatedErrorCode.PlatformAssertionInvalid,
    });
  });

  it('should reject an assertion before its jti is consumed when the call accepts another credential', async () => {
    // Given
    const caller = await keyedCaller();
    const jti = uuidv4();
    const assertion = await caller.sign({ claims: { jti } });

    // When
    const authentication = await authenticatePlatform(
      assertionRequest(assertion),
      { credential: 'deploymentRequest' }
    );

    // Then
    expect(authentication).toEqual({
      outcome: PlatformAuthenticationOutcome.REJECTED,
    });
    expect(await TestHelper.platformAssertionJti.loadAll([jti])).toEqual([]);
  });

  it('should refuse a failed assertion even when a valid token comes with it', async () => {
    // Given
    const tokenPlatform = await tokenCaller();

    // When
    const authentication = await authenticatePlatform(
      requestWith({
        ...tokenPlatform.headers,
        [PLATFORM_ASSERTION_HEADER]: 'not-an-assertion',
      })
    );

    // Then
    expect(authentication).toEqual({
      outcome: PlatformAuthenticationOutcome.REFUSED,
      method: PlatformAuthenticationMethod.ASSERTION,
      code: UnauthenticatedErrorCode.PlatformAssertionInvalid,
    });
  });

  type RefusalCase = {
    label: string;
    sign: (caller: Caller) => Promise<string>;
    options?: (caller: Caller) => PlatformAuthenticationOptions;
    headers?: (caller: Caller) => Record<string, string>;
    code: UnauthenticatedErrorCode;
  };

  it.each<RefusalCase>([
    {
      label: 'it names another product',
      sign: (caller) =>
        caller.sign({ claims: { identifier: PlatformIdentifier.Xtmone } }),
      code: UnauthenticatedErrorCode.PlatformAssertionInvalid,
    },
    {
      label: 'it names no product',
      sign: (caller) => caller.sign({ claims: { identifier: undefined } }),
      code: UnauthenticatedErrorCode.PlatformAssertionInvalid,
    },
    {
      label: 'its key id is unknown',
      sign: (caller) => caller.sign({ header: { kid: 'unknown-key-id' } }),
      code: UnauthenticatedErrorCode.PlatformKeyMismatch,
    },
    {
      label: 'another key signed it',
      sign: (caller) => caller.sign({ key: otherPrivateKey }),
      code: UnauthenticatedErrorCode.PlatformKeyMismatch,
    },
    {
      label: 'it has expired',
      sign: (caller) =>
        caller.sign({
          claims: { iat: NOW_SECONDS() - 600, exp: NOW_SECONDS() - 540 },
        }),
      code: UnauthenticatedErrorCode.PlatformAssertionInvalid,
    },
    {
      label: 'its issuer is another platform',
      sign: (caller) => caller.sign({ claims: { iss: uuidv4() } }),
      code: UnauthenticatedErrorCode.PlatformKeyMismatch,
    },
    {
      label: 'the operation names another platform id',
      sign: (caller) => caller.sign(),
      options: () => ({ input: { platformId: uuidv4() } }),
      code: UnauthenticatedErrorCode.PlatformAssertionInvalid,
    },
    {
      label: 'the platform id header names another platform',
      sign: (caller) => caller.sign(),
      headers: () => ({ [PLATFORM_ID_HEADER]: uuidv4() }),
      code: UnauthenticatedErrorCode.PlatformAssertionInvalid,
    },
    {
      label: 'it is signed for another document',
      sign: (caller) => caller.sign({ claims: { htu: OTHER_DOCUMENT_PATH } }),
      options: () => ({ htu: DOCUMENT_PATH }),
      code: UnauthenticatedErrorCode.PlatformAssertionInvalid,
    },
    {
      label: 'it is signed for no document when the request reads one',
      sign: (caller) => caller.sign(),
      options: () => ({ htu: DOCUMENT_PATH }),
      code: UnauthenticatedErrorCode.PlatformAssertionInvalid,
    },
    {
      label: 'it is signed for a document and the request names none',
      sign: (caller) => caller.sign({ claims: { htu: DOCUMENT_PATH } }),
      code: UnauthenticatedErrorCode.PlatformAssertionInvalid,
    },
    {
      label: 'it is not a signed assertion',
      sign: () => Promise.resolve('not-an-assertion'),
      code: UnauthenticatedErrorCode.PlatformAssertionInvalid,
    },
    {
      label: 'it is empty',
      sign: () => Promise.resolve(''),
      code: UnauthenticatedErrorCode.PlatformAssertionInvalid,
    },
  ])(
    'should refuse an assertion with $code when $label',
    async ({ sign, options, headers, code }) => {
      // Given
      const caller = await keyedCaller();
      const req = requestWith({
        ...headers?.(caller),
        [PLATFORM_ASSERTION_HEADER]: await sign(caller),
      });

      // When
      const authentication = await authenticatePlatform(req, options?.(caller));

      // Then
      expect(authentication).toEqual({
        outcome: PlatformAuthenticationOutcome.REFUSED,
        method: PlatformAuthenticationMethod.ASSERTION,
        code,
      });
    }
  );

  it('should authenticate an assertion signed for the document the request reads', async () => {
    // Given
    const caller = await keyedCaller();
    const assertion = await caller.sign({ claims: { htu: DOCUMENT_PATH } });

    // When
    const authentication = await authenticatePlatform(
      assertionRequest(assertion),
      { htu: DOCUMENT_PATH }
    );

    // Then
    expect(authentication).toMatchObject({
      outcome: PlatformAuthenticationOutcome.AUTHENTICATED,
      claims: { htu: DOCUMENT_PATH },
    });
  });

  it('should refuse the assertion of an unregistered platform', async () => {
    // Given
    const caller = await keyedCaller({
      platformConfiguration: { status: PlatformConfigurationStatus.Inactive },
    });

    // When
    const authentication = await authenticatePlatform(
      assertionRequest(await caller.sign())
    );

    // Then
    expect(authentication).toEqual({
      outcome: PlatformAuthenticationOutcome.REFUSED,
      method: PlatformAuthenticationMethod.ASSERTION,
      code: UnauthenticatedErrorCode.PlatformKeyMismatch,
    });
  });

  it('should keep the jti of a refused assertion so the platform can still send it', async () => {
    // Given
    const caller = await keyedCaller({
      platformConfiguration: { status: PlatformConfigurationStatus.Inactive },
    });
    const jti = uuidv4();
    await authenticatePlatform(
      assertionRequest(await caller.sign({ claims: { jti } }))
    );

    // When
    const consumed = await TestHelper.platformAssertionJti.loadAll([jti]);

    // Then
    expect(consumed).toEqual([]);
  });

  describe('of an OpenAEV tenant', () => {
    const openaevCaller = (platformId: string, tenantId: string | null) =>
      keyedCaller({
        serviceDefinitionId: SERVICES.DEFINITIONS.OPENAEV_REGISTRATION.ID,
        platformConfiguration: { platform_id: platformId, tenant_id: tenantId },
      });

    it('should authenticate the registration of the tenant it names', async () => {
      // Given
      const platformId = uuidv4();
      const tenant = await openaevCaller(platformId, uuidv4());
      await openaevCaller(platformId, uuidv4());

      // When
      const authentication = await authenticatePlatform(
        assertionRequest(await tenant.sign())
      );

      // Then
      expect(authentication).toMatchObject({
        outcome: PlatformAuthenticationOutcome.AUTHENTICATED,
        match: {
          registration: {
            platformConfiguration: { tenant_id: tenant.tenantId },
          },
        },
      });
    });

    it('should refuse an assertion of one tenant that names another tenant of the instance', async () => {
      // Given
      const platformId = uuidv4();
      const tenant = await openaevCaller(platformId, uuidv4());
      const otherTenant = await openaevCaller(platformId, uuidv4());

      // When
      const authentication = await authenticatePlatform(
        assertionRequest(
          await tenant.sign({ claims: { tenant_id: otherTenant.tenantId } })
        )
      );

      // Then
      expect(authentication).toEqual({
        outcome: PlatformAuthenticationOutcome.REFUSED,
        method: PlatformAuthenticationMethod.ASSERTION,
        code: UnauthenticatedErrorCode.PlatformKeyMismatch,
      });
    });

    it('should refuse an assertion of one tenant signed under the key id of another tenant', async () => {
      // Given
      const platformId = uuidv4();
      const tenant = await openaevCaller(platformId, uuidv4());
      const otherTenant = await openaevCaller(platformId, uuidv4());

      // When
      const authentication = await authenticatePlatform(
        assertionRequest(
          await tenant.sign({
            header: { kid: otherTenant.kid },
            claims: { tenant_id: otherTenant.tenantId },
          })
        )
      );

      // Then
      expect(authentication).toEqual({
        outcome: PlatformAuthenticationOutcome.REFUSED,
        method: PlatformAuthenticationMethod.ASSERTION,
        code: UnauthenticatedErrorCode.PlatformKeyMismatch,
      });
    });

    it('should refuse an OpenAEV assertion without tenant', async () => {
      // Given
      const caller = await openaevCaller(uuidv4(), null);

      // When
      const authentication = await authenticatePlatform(
        assertionRequest(await caller.sign())
      );

      // Then
      expect(authentication).toEqual({
        outcome: PlatformAuthenticationOutcome.REFUSED,
        method: PlatformAuthenticationMethod.ASSERTION,
        code: UnauthenticatedErrorCode.PlatformAssertionInvalid,
      });
    });

    it('should refuse an assertion of a tenant registration that leaves its tenant out', async () => {
      // Given
      const caller = await openaevCaller(uuidv4(), uuidv4());

      // When
      const authentication = await authenticatePlatform(
        assertionRequest(
          await caller.sign({ claims: { tenant_id: undefined } })
        )
      );

      // Then
      expect(authentication).toEqual({
        outcome: PlatformAuthenticationOutcome.REFUSED,
        method: PlatformAuthenticationMethod.ASSERTION,
        code: UnauthenticatedErrorCode.PlatformKeyMismatch,
      });
    });
  });

  it('should log the refusal with its reason but never the assertion nor the token', async () => {
    // Given
    const logWarn = vi
      .spyOn(logApp, 'warn')
      .mockImplementation(() => undefined);
    const caller = await keyedCaller();
    const token = uuidv4();
    const assertion = await caller.sign({ key: otherPrivateKey });

    // When
    await authenticatePlatform(
      requestWith({
        [PLATFORM_ASSERTION_HEADER]: assertion,
        [PLATFORM_TOKEN_HEADER]: token,
      })
    );

    // Then
    expect(logWarn).toHaveBeenCalledWith('Platform authentication refused', {
      method: PlatformAuthenticationMethod.ASSERTION,
      platformId: caller.platformId,
      code: UnauthenticatedErrorCode.PlatformKeyMismatch,
      reason: 'INVALID_SIGNATURE',
    });
    const logged = JSON.stringify(logWarn.mock.calls);
    expect(logged).not.toContain(assertion.split('.')[2]);
    expect(logged).not.toContain(token);
  });

  it('should not log an issuer that is not a platform id', async () => {
    // Given
    const logWarn = vi
      .spyOn(logApp, 'warn')
      .mockImplementation(() => undefined);
    const caller = await keyedCaller();
    const issuer = 'line one\nforged log line';
    const assertion = await caller.sign({ claims: { iss: issuer } });

    // When
    const authentication = await authenticatePlatform(
      assertionRequest(assertion)
    );

    // Then
    expect(authentication).toMatchObject({
      outcome: PlatformAuthenticationOutcome.REFUSED,
    });
    expect(logWarn).toHaveBeenCalledWith('Platform authentication refused', {
      method: PlatformAuthenticationMethod.ASSERTION,
      code: UnauthenticatedErrorCode.PlatformKeyMismatch,
      reason: 'UNKNOWN_KEY',
    });
    expect(JSON.stringify(logWarn.mock.calls)).not.toContain('forged');
  });
});
