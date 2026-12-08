import { describe, expect, it } from 'vitest';
import { TestHelper } from '../../../../../tests/helper/test.helper';
import { PortalCapability } from '../../../../__generated__/resolvers-types';
import { ForbiddenErrorCode } from '../../../../utils/error/error.code';
import { sessionOrPlatformCallerGuard } from './session-or-platform.guard';

const {
  ANONYMOUS,
  buildPlatformPrincipalWithoutCapabilities,
  buildSystemPrincipal,
  buildUserPrincipal,
} = TestHelper.guardFixtures;

describe('sessionOrPlatformCallerGuard', () => {
  it.each([
    {
      label: 'an anonymous visitor',
      principal: ANONYMOUS,
      expected: {
        allowed: false,
        code: ForbiddenErrorCode.InvalidPlatformToken,
      },
    },
    {
      label: 'a system caller',
      principal: buildSystemPrincipal([PortalCapability.GenerateManifest]),
      expected: {
        allowed: false,
        code: ForbiddenErrorCode.InvalidPlatformToken,
      },
    },
    {
      label: 'a user',
      principal: buildUserPrincipal(),
      expected: { allowed: true },
    },
    {
      label: 'a platform that holds no capability',
      principal: buildPlatformPrincipalWithoutCapabilities(),
      expected: { allowed: true },
    },
  ])('should answer $label', async ({ principal, expected }) => {
    // Given
    const guard = sessionOrPlatformCallerGuard();

    // When
    const result = await guard.check(principal, {});

    // Then
    expect(result).toEqual(expected);
  });
});
