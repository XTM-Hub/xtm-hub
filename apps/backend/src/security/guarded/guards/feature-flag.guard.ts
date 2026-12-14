import { FeatureFlag } from '../../../__generated__/resolvers-types';
import { NotFoundErrorCode } from '../../../utils/error/error.code';
import { isFeatureEnabled } from '../../../utils/feature-flag.util';
import { allow, deny, Guard } from '../guard.types';
import { buildPrincipal } from '../principal';

export const featureFlagGuard = (flag: FeatureFlag): Guard => ({
  principalFrom: buildPrincipal,
  check: () =>
    isFeatureEnabled(flag) ? allow() : deny(NotFoundErrorCode.NotFound),
});
