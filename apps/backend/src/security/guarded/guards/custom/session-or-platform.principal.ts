import { NO_ORGANIZATION_CAPABILITIES } from '../../../machine-user';
import {
  authenticatePlatformPrincipal,
  buildPrincipal,
  PrincipalBuilder,
} from '../../principal';

// A session user, else a platform that authenticates, which holds no capability: for an operation the Hub and the
// platforms both call. A platform of either credential gets in: an active registration, or a deployment request in any hub status.
// Without either the caller is anonymous
export const buildSessionOrPlatformPrincipal: PrincipalBuilder = async (
  context
) => {
  const sessionPrincipal = await buildPrincipal(context);
  if (sessionPrincipal.kind !== 'anonymous') {
    return sessionPrincipal;
  }
  return authenticatePlatformPrincipal(
    context.req,
    { activeOnly: true, allowUnboundTrial: true },
    NO_ORGANIZATION_CAPABILITIES
  );
};
