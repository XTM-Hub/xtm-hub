import { v4 as uuidv4 } from 'uuid';
import { afterEach, describe, expect, it } from 'vitest';
import { TestHelper } from '../../../../../tests/helper/test.helper';
import {
  contextSimpleUserFiligran2,
  SERVICES,
  TEST_ORGANIZATIONS,
} from '../../../../../tests/tests.const';
import {
  PLATFORM_ID_HEADER,
  PLATFORM_TOKEN_HEADER,
} from '../../../../modules/security-management/token/platform-headers.const';
import { PLATFORM_USER_UUID } from '../../../../portal.const';
import { ForbiddenErrorCode } from '../../../../utils/error/error.code';
import { GuardedContext } from '../../principal';
import { sessionOrPlatformCallerGuard } from './session-or-platform.guard';
import { buildSessionOrPlatformPrincipal } from './session-or-platform.principal';

const withHeaders = (
  headers: Record<string, string>,
  user: GuardedContext['user'] = undefined
): GuardedContext => ({ user, req: { headers } });

describe('buildSessionOrPlatformPrincipal', () => {
  afterEach(async () => {
    await TestHelper.deploymentRequest.deleteAllWithServiceInstanceAndSubscription();
  });

  it('should build the principal of the session user, whatever the platform headers', async () => {
    // Given
    const platformCaller = await TestHelper.platformCaller.create();

    try {
      // When
      const principal = await buildSessionOrPlatformPrincipal(
        withHeaders(platformCaller.headers, contextSimpleUserFiligran2.user)
      );

      // Then
      expect(principal).toMatchObject({
        kind: 'user',
        actorId: contextSimpleUserFiligran2.user.id,
      });
    } finally {
      await platformCaller.cleanup();
    }
  });

  it('should build a platform principal without capability in the subscribed organization for a registered platform', async () => {
    // Given
    const platformCaller = await TestHelper.platformCaller.create();

    try {
      // When
      const principal = await buildSessionOrPlatformPrincipal(
        withHeaders(platformCaller.headers)
      );

      // Then
      expect(principal).toMatchObject({
        kind: 'platform',
        actorId: PLATFORM_USER_UUID,
        credential: 'registration',
        organizationCapabilities: [],
        platformId: platformCaller.platformId,
        organization: { id: platformCaller.organizationId },
      });
    } finally {
      await platformCaller.cleanup();
    }
  });

  it('should build a platform principal without capability for the platform of a trial deployment request', async () => {
    // Given
    const platformId = uuidv4();
    const token = uuidv4();
    await TestHelper.deploymentRequest.createWithServiceInstanceAndSubscription(
      { platform_id: platformId, platform_token: token }
    );

    // When
    const principal = await buildSessionOrPlatformPrincipal(
      withHeaders({
        [PLATFORM_ID_HEADER]: platformId,
        [PLATFORM_TOKEN_HEADER]: token,
      })
    );

    // Then
    expect(principal).toMatchObject({
      kind: 'platform',
      credential: 'deploymentRequest',
      organizationCapabilities: [],
      platformId,
      organization: { id: TEST_ORGANIZATIONS.FILIGRAN.ID },
    });
  });

  it('should refuse with INVALID_PLATFORM_TOKEN an active registration whose service instance has no subscribed organization', async () => {
    // Given
    const serviceInstance = await TestHelper.serviceInstance.create({
      service_definition_id: SERVICES.DEFINITIONS.OPENCTI_REGISTRATION.ID,
    });
    const registration = await TestHelper.platformConfiguration.create({
      service_instance_id: serviceInstance.id,
      platform_version: '7.260529.0',
    });

    try {
      // When
      const principal = await buildSessionOrPlatformPrincipal(
        withHeaders({
          [PLATFORM_ID_HEADER]: registration.platform_id,
          [PLATFORM_TOKEN_HEADER]: registration.token!,
        })
      );
      const result = await sessionOrPlatformCallerGuard().check(principal, {});

      // Then
      expect(principal).toEqual({ kind: 'anonymous' });
      expect(result).toEqual({
        allowed: false,
        code: ForbiddenErrorCode.InvalidPlatformToken,
      });
    } finally {
      await TestHelper.platformConfiguration.delete({
        service_instance_id: serviceInstance.id,
      });
      await TestHelper.serviceInstance.delete({ id: serviceInstance.id });
    }
  });

  it('should build a platform principal without capability for a platform that sends a disabled session user', async () => {
    // Given
    const platformCaller = await TestHelper.platformCaller.create();

    try {
      // When
      const principal = await buildSessionOrPlatformPrincipal(
        withHeaders(platformCaller.headers, {
          ...contextSimpleUserFiligran2.user,
          disabled: true,
        })
      );

      // Then
      expect(principal).toMatchObject({
        kind: 'platform',
        organizationCapabilities: [],
      });
    } finally {
      await platformCaller.cleanup();
    }
  });

  it('should refuse with INVALID_PLATFORM_TOKEN a disabled session user who sends no platform headers', async () => {
    // Given
    const context = withHeaders(
      {},
      { ...contextSimpleUserFiligran2.user, disabled: true }
    );

    // When
    const principal = await buildSessionOrPlatformPrincipal(context);
    const result = await sessionOrPlatformCallerGuard().check(principal, {});

    // Then
    expect(principal).toEqual({ kind: 'anonymous' });
    expect(result).toEqual({
      allowed: false,
      code: ForbiddenErrorCode.InvalidPlatformToken,
    });
  });

  it.each<{ description: string; headers: Record<string, string> }>([
    { description: 'no header', headers: {} },
    {
      description: 'a token without platform id',
      headers: { [PLATFORM_TOKEN_HEADER]: uuidv4() },
    },
    {
      description: 'a platform id without token',
      headers: { [PLATFORM_ID_HEADER]: uuidv4() },
    },
    {
      description: 'a platform that matches nothing',
      headers: {
        [PLATFORM_ID_HEADER]: uuidv4(),
        [PLATFORM_TOKEN_HEADER]: uuidv4(),
      },
    },
  ])(
    'should build an anonymous principal for $description',
    async ({ headers }) => {
      // When
      const principal = await buildSessionOrPlatformPrincipal(
        withHeaders(headers)
      );

      // Then
      expect(principal).toEqual({ kind: 'anonymous' });
    }
  );
});
