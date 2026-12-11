import { isInstance as isCustomApolloError } from 'apollo-errors';
import { decodeJwt, decodeProtectedHeader } from 'jose';
import {
  PlatformConfigurationStatus,
  PlatformIdentifier,
} from '../../../__generated__/resolvers-types';
import {
  isAcceptedPlatformMatch,
  loadPlatformCredentialMatch,
  PlatformCredential,
  PlatformCredentialMatch,
} from '../../../security/platform-credential';
import { logApp } from '../../../utils/app-logger.util';
import { UnauthenticatedErrorCode } from '../../../utils/error/error.code';
import { CustomApolloError } from '../../../utils/error/error.type';
import { UnauthenticatedAccess } from '../../../utils/error/error.util';
import { isUuid } from '../../../utils/uuid.util';
import { OrganizationDomain } from '../../organization-management/organization/organization.domain';
import { PlatformAssertionDomain } from '../../registration/platform-assertion/platform-assertion.domain';
import { PlatformConfigurationDomain } from '../../registration/platform-configuration/platform-configuration.domain';
import {
  PLATFORM_ASSERTION_CLOCK_SKEW_SECONDS,
  PLATFORM_ASSERTION_KID_MAX_LENGTH,
  PLATFORM_ASSERTION_MAX_LENGTH,
  PlatformAssertionClaims,
  PlatformAssertionFailureReason,
  verifyPlatformAssertion,
} from './platform-assertion.util';
import {
  PLATFORM_ASSERTION_HEADER,
  PLATFORM_ID_HEADER,
  PLATFORM_TOKEN_HEADER,
} from './platform-headers.const';
import { HeadersOf, readHeaderValue } from './platform-token.util';

const PLATFORM_AUTHENTICATION_ERROR_CODES = [
  UnauthenticatedErrorCode.PlatformAssertionInvalid,
  UnauthenticatedErrorCode.PlatformKeyMismatch,
  UnauthenticatedErrorCode.PlatformTokenRefused,
] as const;

export type PlatformAuthenticationErrorCode =
  (typeof PLATFORM_AUTHENTICATION_ERROR_CODES)[number];

type RegistrationCredentialMatch = Extract<
  PlatformCredentialMatch,
  { credential: 'registration' }
>;

export enum PlatformAuthenticationMethod {
  ASSERTION = 'assertion',
  TOKEN = 'token',
}

export enum PlatformAuthenticationOutcome {
  MISSING = 'missing',
  REFUSED = 'refused',
  REJECTED = 'rejected',
  AUTHENTICATED = 'authenticated',
}

type MatchOf<Credential extends PlatformCredential> = Extract<
  PlatformCredentialMatch,
  { credential: Credential }
>;

export type PlatformAuthentication<
  Credential extends PlatformCredential = PlatformCredential,
> =
  // Neither an assertion nor a platform id and token: the caller keeps its own answer.
  | { outcome: PlatformAuthenticationOutcome.MISSING }
  // The platform is told why, with a code of its own.
  | {
      outcome: PlatformAuthenticationOutcome.REFUSED;
      method: PlatformAuthenticationMethod;
      code: PlatformAuthenticationErrorCode;
    }
  // A token that identifies nobody this call accepts: unknown, of another credential or in a status the call does
  // not accept. The caller keeps its own answer.
  | { outcome: PlatformAuthenticationOutcome.REJECTED }
  | {
      outcome: PlatformAuthenticationOutcome.AUTHENTICATED;
      method: PlatformAuthenticationMethod.ASSERTION;
      match: Extract<MatchOf<Credential>, RegistrationCredentialMatch>;
      claims: PlatformAssertionClaims;
    }
  | {
      outcome: PlatformAuthenticationOutcome.AUTHENTICATED;
      method: PlatformAuthenticationMethod.TOKEN;
      match: MatchOf<Credential>;
    };

type PlatformAuthenticationOf<
  Outcome extends PlatformAuthenticationOutcome,
  Credential extends PlatformCredential = PlatformCredential,
> = Extract<PlatformAuthentication<Credential>, { outcome: Outcome }>;

// One handler per outcome: a caller cannot forget one, and adding an outcome fails every caller's `check-ts`.
export type PlatformAuthenticationHandlers<
  Result,
  Credential extends PlatformCredential = PlatformCredential,
> = {
  [Outcome in PlatformAuthenticationOutcome]: (
    authentication: PlatformAuthenticationOf<Outcome, Credential>
  ) => Result;
};

export const handlePlatformAuthentication = <
  Result,
  Credential extends PlatformCredential = PlatformCredential,
>(
  authentication: PlatformAuthentication<Credential>,
  handlers: PlatformAuthenticationHandlers<Result, Credential>
): Result => {
  // TypeScript cannot correlate the outcome of `authentication` with the handler it indexes: each handler takes the
  // authentication of its own outcome, and `handlers` is typed so that every outcome has exactly that handler.
  const handler = handlers[authentication.outcome] as (
    authentication: PlatformAuthentication<Credential>
  ) => Result;
  return handler(authentication);
};

const MISSING_AUTHENTICATION: PlatformAuthentication = {
  outcome: PlatformAuthenticationOutcome.MISSING,
};

const REJECTED_AUTHENTICATION: PlatformAuthentication = {
  outcome: PlatformAuthenticationOutcome.REJECTED,
};

export type PlatformAuthenticationOptions<
  Credential extends PlatformCredential = PlatformCredential,
> = {
  // The platform id the operation itself names: an assertion must have been issued by that platform. With a token,
  // the platform id and token the operation's input carries are judged instead of the headers: only the refresh
  // mutations of the registration send them, one pair per tenant, until every platform signs its calls.
  input?: { platformId?: string | null; token?: string | null };
  // Only this credential authenticates the call: a platform of the other kind is rejected.
  credential?: Credential;
  // Only an `Active` registration, or a deployment request in a hub status `PLATFORM_ACCEPTED_HUB_STATUSES` lists.
  acceptedStatusesOnly?: boolean;
  // An unregistered (inactive) registration matches nothing, so its token can only fall back to a deployment request.
  activeOnly?: boolean;
  // A trial that is not bound to a platform yet may authenticate with its token, whatever platform id comes with it.
  allowUnboundTrial?: boolean;
  // The path the assertion must be signed for (its htu claim), for a request that reads one resource. Without it, an
  // assertion that carries an htu is refused.
  htu?: string;
  // An accepted token is logged at debug level: for a call made once per tenant on every run, such as the refresh.
  quietTokenSuccess?: boolean;
};

// The refusals this file decides, next to the verifier's own reasons. Logged, never returned to the caller.
enum PlatformAssertionRefusal {
  UNREADABLE = 'UNREADABLE',
  PLATFORM_ID_MISMATCH = 'PLATFORM_ID_MISMATCH',
  UNKNOWN_KEY = 'UNKNOWN_KEY',
  IDENTIFIER_MISMATCH = 'IDENTIFIER_MISMATCH',
  TENANT_MISMATCH = 'TENANT_MISMATCH',
  TENANT_REQUIRED = 'TENANT_REQUIRED',
  HTU_MISMATCH = 'HTU_MISMATCH',
  INACTIVE_REGISTRATION = 'INACTIVE_REGISTRATION',
  NO_SUBSCRIBED_ORGANIZATION = 'NO_SUBSCRIBED_ORGANIZATION',
  REPLAYED = 'REPLAYED',
}

type AssertionRefusalReason =
  PlatformAssertionFailureReason | PlatformAssertionRefusal;

// A key the stored JWK cannot verify, or a signature by another key, means the product must reconnect.
const CODE_OF_VERIFIER_REASON: Record<
  PlatformAssertionFailureReason,
  PlatformAuthenticationErrorCode
> = {
  [PlatformAssertionFailureReason.MALFORMED]:
    UnauthenticatedErrorCode.PlatformAssertionInvalid,
  [PlatformAssertionFailureReason.UNSUPPORTED_ALGORITHM]:
    UnauthenticatedErrorCode.PlatformAssertionInvalid,
  [PlatformAssertionFailureReason.INVALID_TYPE]:
    UnauthenticatedErrorCode.PlatformAssertionInvalid,
  [PlatformAssertionFailureReason.KEY_ID_MISMATCH]:
    UnauthenticatedErrorCode.PlatformKeyMismatch,
  [PlatformAssertionFailureReason.INVALID_PUBLIC_KEY]:
    UnauthenticatedErrorCode.PlatformKeyMismatch,
  [PlatformAssertionFailureReason.INVALID_SIGNATURE]:
    UnauthenticatedErrorCode.PlatformKeyMismatch,
  [PlatformAssertionFailureReason.INVALID_AUDIENCE]:
    UnauthenticatedErrorCode.PlatformAssertionInvalid,
  [PlatformAssertionFailureReason.INVALID_ISSUER]:
    UnauthenticatedErrorCode.PlatformAssertionInvalid,
  [PlatformAssertionFailureReason.INVALID_TIMESTAMPS]:
    UnauthenticatedErrorCode.PlatformAssertionInvalid,
  [PlatformAssertionFailureReason.EXPIRED]:
    UnauthenticatedErrorCode.PlatformAssertionInvalid,
  [PlatformAssertionFailureReason.NOT_YET_VALID]:
    UnauthenticatedErrorCode.PlatformAssertionInvalid,
  [PlatformAssertionFailureReason.LIFETIME_TOO_LONG]:
    UnauthenticatedErrorCode.PlatformAssertionInvalid,
  [PlatformAssertionFailureReason.INVALID_JTI]:
    UnauthenticatedErrorCode.PlatformAssertionInvalid,
  [PlatformAssertionFailureReason.INVALID_HTU]:
    UnauthenticatedErrorCode.PlatformAssertionInvalid,
};

type AssertionVerdict =
  | {
      accepted: false;
      code: PlatformAuthenticationErrorCode;
      reason: AssertionRefusalReason;
    }
  | {
      accepted: true;
      match: RegistrationCredentialMatch;
      claims: PlatformAssertionClaims;
    };

type UnverifiedAssertion = {
  assertion: string;
  kid: string;
  iss: string;
  tenantId: string | null;
};

/**
 * The error a platform gets when its credentials are explicitly refused. Never carries the assertion or the token.
 */
export const buildPlatformAuthenticationError = (
  code: PlatformAuthenticationErrorCode
): CustomApolloError => {
  const error = UnauthenticatedAccess(code);
  error.extensions = { code };
  return error;
};

const isPlatformAuthenticationErrorCode = (
  code: unknown
): code is PlatformAuthenticationErrorCode =>
  PLATFORM_AUTHENTICATION_ERROR_CODES.some(
    (platformCode) => platformCode === code
  );

export const isPlatformAuthenticationError = (
  error: unknown
): error is CustomApolloError =>
  isCustomApolloError(error) &&
  isPlatformAuthenticationErrorCode(
    (error as CustomApolloError).extensions?.code
  );

const refuse = (
  code: PlatformAuthenticationErrorCode,
  reason: AssertionRefusalReason
): AssertionVerdict => ({ accepted: false, code, reason });

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0;

const inputValue = (value: string | null | undefined): string | undefined =>
  isNonEmptyString(value) ? value : undefined;

// A missing tenant is the registration of the whole instance (null); any other non-string value is unreadable.
export const readTenantId = (value: unknown): string | null | undefined => {
  if (value === undefined || value === null) {
    return null;
  }
  return isNonEmptyString(value) ? value : undefined;
};

// Unverified on purpose: these values only find the keyed registration, whose key then verifies the whole assertion.
const readUnverifiedAssertion = (
  assertion: string
): UnverifiedAssertion | undefined => {
  if (assertion.length > PLATFORM_ASSERTION_MAX_LENGTH) {
    return undefined;
  }
  try {
    const { kid } = decodeProtectedHeader(assertion);
    const { iss, tenant_id } = decodeJwt(assertion);
    const tenantId = readTenantId(tenant_id);
    if (
      !isNonEmptyString(kid) ||
      kid.length > PLATFORM_ASSERTION_KID_MAX_LENGTH ||
      !isNonEmptyString(iss) ||
      tenantId === undefined
    ) {
      return undefined;
    }
    return { assertion, kid, iss, tenantId };
  } catch {
    return undefined;
  }
};

const isSamePlatformId = (left: string, right: string): boolean =>
  left.toLowerCase() === right.toLowerCase();

const verifyKeyedAssertion = async (
  { assertion, kid, iss, tenantId }: UnverifiedAssertion,
  htu: string | undefined
): Promise<AssertionVerdict> => {
  const registration =
    await PlatformConfigurationDomain.loadResolvedConfigurationByPlatformAndKeyId(
      { platform_id: iss, tenant_id: tenantId, public_key_id: kid }
    );
  if (!registration) {
    return refuse(
      UnauthenticatedErrorCode.PlatformKeyMismatch,
      PlatformAssertionRefusal.UNKNOWN_KEY
    );
  }
  const { platformConfiguration, platformIdentifier } = registration;

  const verification = await verifyPlatformAssertion(assertion, {
    platformId: iss,
    publicJwk: platformConfiguration.public_key,
  });
  if (!verification.valid) {
    return refuse(
      CODE_OF_VERIFIER_REASON[verification.reason],
      verification.reason
    );
  }
  const { claims } = verification;

  if (claims.identifier !== platformIdentifier) {
    return refuse(
      UnauthenticatedErrorCode.PlatformAssertionInvalid,
      PlatformAssertionRefusal.IDENTIFIER_MISMATCH
    );
  }
  const claimedTenantId = readTenantId(claims.tenant_id);
  if (claimedTenantId !== platformConfiguration.tenant_id) {
    return refuse(
      UnauthenticatedErrorCode.PlatformAssertionInvalid,
      PlatformAssertionRefusal.TENANT_MISMATCH
    );
  }
  // OpenAEV signs with one key per tenant: an assertion without tenant names no registration of it.
  if (
    platformIdentifier === PlatformIdentifier.Openaev &&
    claimedTenantId === null
  ) {
    return refuse(
      UnauthenticatedErrorCode.PlatformAssertionInvalid,
      PlatformAssertionRefusal.TENANT_REQUIRED
    );
  }
  // An assertion signed for a path opens that path only: a caller that names none refuses it, so a download assertion
  // cannot authenticate a GraphQL call.
  if (claims.htu !== htu) {
    return refuse(
      UnauthenticatedErrorCode.PlatformAssertionInvalid,
      PlatformAssertionRefusal.HTU_MISMATCH
    );
  }
  if (platformConfiguration.status !== PlatformConfigurationStatus.Active) {
    return refuse(
      UnauthenticatedErrorCode.PlatformKeyMismatch,
      PlatformAssertionRefusal.INACTIVE_REGISTRATION
    );
  }
  // The organization is always the one of the registration the key belongs to, never one the request names.
  const organization =
    await OrganizationDomain.loadOrganizationSubscribedToServiceInstance(
      platformConfiguration.service_instance_id
    );
  if (!organization) {
    return refuse(
      UnauthenticatedErrorCode.PlatformKeyMismatch,
      PlatformAssertionRefusal.NO_SUBSCRIBED_ORGANIZATION
    );
  }

  // Last, so a refused assertion never burns its jti: the atomic insert is the single once-only check.
  const consumed = await PlatformAssertionDomain.consumeJti({
    jti: claims.jti,
    expiresAt: new Date(
      (claims.exp + PLATFORM_ASSERTION_CLOCK_SKEW_SECONDS) * 1000
    ),
  });
  if (!consumed) {
    return refuse(
      UnauthenticatedErrorCode.PlatformAssertionInvalid,
      PlatformAssertionRefusal.REPLAYED
    );
  }

  return {
    accepted: true,
    match: {
      platformId: platformConfiguration.platform_id,
      credential: 'registration',
      registration,
      organization,
    },
    claims,
  };
};

// The caller only learns the code: the reason and the platform id stay in the logs. The id of a refused credential is
// what the caller claims, so it is logged only when it is a UUID: anything else is text the caller chose.
const logRefusal = ({
  platformId,
  ...details
}: {
  method: PlatformAuthenticationMethod;
  platformId?: string;
  code: PlatformAuthenticationErrorCode;
  reason?: AssertionRefusalReason;
}) =>
  logApp.warn('Platform authentication refused', {
    ...details,
    ...(platformId && isUuid(platformId) && { platformId }),
  });

const logAssertionVerdict = (platformId: string, verdict: AssertionVerdict) => {
  if (verdict.accepted) {
    logApp.info('Platform authenticated', {
      method: PlatformAuthenticationMethod.ASSERTION,
      platformId: verdict.match.platformId,
    });
    return;
  }
  logRefusal({
    method: PlatformAuthenticationMethod.ASSERTION,
    platformId,
    code: verdict.code,
    reason: verdict.reason,
  });
};

// GraphQL resolves every field of one request with the same request object: the directive or the guard of each
// field checks the assertion again. One assertion authenticates one HTTP request, so the verdict is kept per request
// instead of the second check failing as a replay.
const assertionVerdictsByRequest = new WeakMap<
  object,
  Map<string, Promise<AssertionVerdict>>
>();

const verifyAssertionOnce = (
  req: HeadersOf,
  unverified: UnverifiedAssertion,
  htu: string | undefined
): Promise<AssertionVerdict> => {
  const verdicts =
    assertionVerdictsByRequest.get(req) ??
    new Map<string, Promise<AssertionVerdict>>();
  assertionVerdictsByRequest.set(req, verdicts);
  const key = JSON.stringify([htu ?? null, unverified.assertion]);
  const cached = verdicts.get(key);
  if (cached) {
    return cached;
  }
  const verdict = verifyKeyedAssertion(unverified, htu).then((result) => {
    logAssertionVerdict(unverified.iss, result);
    return result;
  });
  verdicts.set(key, verdict);
  return verdict;
};

// The platform sent an assertion, even an unreadable one: the request is then judged on it alone.
export const hasPlatformAssertion = (req: HeadersOf | undefined): boolean =>
  req?.headers?.[PLATFORM_ASSERTION_HEADER] !== undefined;

const refusedAuthentication = (
  method: PlatformAuthenticationMethod,
  code: PlatformAuthenticationErrorCode
): PlatformAuthentication => ({
  outcome: PlatformAuthenticationOutcome.REFUSED,
  method,
  code,
});

// A refusal decided before the verifier ran, so the verdict cache never logged it.
const refuseAssertion = (
  code: PlatformAuthenticationErrorCode,
  reason: AssertionRefusalReason,
  platformId?: string
): PlatformAuthentication => {
  logRefusal({
    method: PlatformAuthenticationMethod.ASSERTION,
    platformId,
    code,
    reason,
  });
  return refusedAuthentication(PlatformAuthenticationMethod.ASSERTION, code);
};

const authenticateWithAssertion = async (
  req: HeadersOf,
  assertion: unknown,
  { input, htu }: PlatformAuthenticationOptions
): Promise<PlatformAuthentication> => {
  const unverified = isNonEmptyString(assertion)
    ? readUnverifiedAssertion(assertion)
    : undefined;
  if (!unverified) {
    return refuseAssertion(
      UnauthenticatedErrorCode.PlatformAssertionInvalid,
      PlatformAssertionRefusal.UNREADABLE
    );
  }

  // Checked on every call, outside the per-request verdict: each field may name its own platform id.
  const claimedPlatformIds = [
    inputValue(input?.platformId),
    readHeaderValue(req, PLATFORM_ID_HEADER),
  ].filter(isNonEmptyString);
  if (
    claimedPlatformIds.some(
      (platformId) => !isSamePlatformId(platformId, unverified.iss)
    )
  ) {
    return refuseAssertion(
      UnauthenticatedErrorCode.PlatformAssertionInvalid,
      PlatformAssertionRefusal.PLATFORM_ID_MISMATCH,
      unverified.iss
    );
  }

  const verdict = await verifyAssertionOnce(req, unverified, htu);
  if (!verdict.accepted) {
    return refusedAuthentication(
      PlatformAuthenticationMethod.ASSERTION,
      verdict.code
    );
  }
  return {
    outcome: PlatformAuthenticationOutcome.AUTHENTICATED,
    method: PlatformAuthenticationMethod.ASSERTION,
    match: verdict.match,
    claims: verdict.claims,
  };
};

// A platform that enrolled a key authenticates with assertions only: enrolling revokes its token. A token that matches
// nothing while an active registration of that platform holds a key is a revoked token, so the platform is told to
// reconnect. A registration of another OpenAEV tenant still on its token keeps working, since its token matches.
const authenticateWithToken = async (
  req: HeadersOf,
  {
    input,
    activeOnly,
    allowUnboundTrial,
    credential,
    quietTokenSuccess,
  }: PlatformAuthenticationOptions
): Promise<PlatformAuthentication> => {
  // Never mixed: the pair comes from the input when it carries a token, else from the headers.
  const inputToken = inputValue(input?.token);
  const token = inputToken ?? readHeaderValue(req, PLATFORM_TOKEN_HEADER);
  const platformId = inputToken
    ? inputValue(input?.platformId)
    : readHeaderValue(req, PLATFORM_ID_HEADER);
  if (!token || !platformId) {
    return MISSING_AUTHENTICATION;
  }

  const match = await loadPlatformCredentialMatch({
    platform_id: platformId,
    token,
    activeOnly,
    allowUnboundTrial,
    // Only the refresh sends a token in its input, and it takes a registration only: its token is never a trial's.
    // The other callers keep the trial lookup, so a trial token on them stays rejected, not refused.
    credential: inputToken ? credential : undefined,
  });
  if (!match) {
    if (!(await PlatformConfigurationDomain.hasActiveEnrolledKey(platformId))) {
      return REJECTED_AUTHENTICATION;
    }
    const code = UnauthenticatedErrorCode.PlatformTokenRefused;
    logRefusal({
      method: PlatformAuthenticationMethod.TOKEN,
      platformId,
      code,
    });
    return refusedAuthentication(PlatformAuthenticationMethod.TOKEN, code);
  }

  (quietTokenSuccess ? logApp.debug : logApp.info)('Platform authenticated', {
    method: PlatformAuthenticationMethod.TOKEN,
    platformId: match.platformId,
    credential: match.credential,
  });
  return {
    outcome: PlatformAuthenticationOutcome.AUTHENTICATED,
    method: PlatformAuthenticationMethod.TOKEN,
    match,
  };
};

const isAcceptable = (
  match: PlatformCredentialMatch,
  { credential, acceptedStatusesOnly }: PlatformAuthenticationOptions
): boolean =>
  (credential === undefined || match.credential === credential) &&
  (!acceptedStatusesOnly || isAcceptedPlatformMatch(match));

/**
 * Authenticates a platform (OpenCTI, OpenAEV, XTM One) from its request, for every call that accepts one: a signed
 * assertion when the request carries one, else its platform id and token. A request with an assertion is judged on it
 * alone: a refused assertion is never retried as a token. The organization of an accepted assertion is the one of its
 * registration. The options say which credentials the call accepts, so the answer is the verdict: the caller only
 * reacts to it, and judges nothing itself.
 */
export const authenticatePlatform = async <
  Credential extends PlatformCredential = PlatformCredential,
>(
  req: HeadersOf | undefined,
  options: PlatformAuthenticationOptions<Credential> = {}
): Promise<PlatformAuthentication<Credential>> => {
  if (!req) {
    return MISSING_AUTHENTICATION;
  }
  // An assertion always names a registration: a call that accepts another credential refuses it before the key lookup,
  // so the jti of an assertion that call cannot use is never consumed.
  if (
    hasPlatformAssertion(req) &&
    options.credential !== undefined &&
    options.credential !== 'registration'
  ) {
    return REJECTED_AUTHENTICATION;
  }
  const authentication = hasPlatformAssertion(req)
    ? await authenticateWithAssertion(
        req,
        req.headers?.[PLATFORM_ASSERTION_HEADER],
        options
      )
    : await authenticateWithToken(req, options);

  if (
    authentication.outcome === PlatformAuthenticationOutcome.AUTHENTICATED &&
    !isAcceptable(authentication.match, options)
  ) {
    return REJECTED_AUTHENTICATION;
  }
  // The cast of this function: `isAcceptable` just checked the credential the options name.
  return authentication as PlatformAuthentication<Credential>;
};
