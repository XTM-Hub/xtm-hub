import { ForbiddenErrorCode } from '../../../../utils/error/error.code';
import { allow, deny, Guard } from '../../guard.types';
import { buildSessionOrPlatformPrincipal } from './session-or-platform.principal';

// A session user or a platform that sends its id and token, for an operation the Hub and the platforms both call.
// Anyone else is refused with INVALID_PLATFORM_TOKEN, the code the platforms already handle, not UNAUTHENTICATED
export const sessionOrPlatformCallerGuard = (): Guard => ({
  check: ({ kind }) =>
    kind === 'user' || kind === 'platform'
      ? allow()
      : deny(ForbiddenErrorCode.InvalidPlatformToken),
  principalFrom: buildSessionOrPlatformPrincipal,
});
