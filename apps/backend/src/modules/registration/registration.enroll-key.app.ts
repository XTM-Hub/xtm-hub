import { validate as isUuid } from 'uuid';
import {
  EnrollPlatformKeyInput,
  EnrollPlatformKeyResponse,
  PlatformIdentifier,
  PlatformKeyEnrollmentStatus,
  PlatformPublicKeyInput,
} from '../../__generated__/resolvers-types';
import { withSavepoint, withTransaction } from '../../context/database.context';
import { logApp } from '../../utils/app-logger.util';
import { isUniqueConstraintViolation } from '../../utils/error/error-guard.util';
import {
  BadRequestErrorCode,
  UnauthenticatedErrorCode,
} from '../../utils/error/error.code';
import {
  isValidPublicJwk,
  PLATFORM_ASSERTION_CLOCK_SKEW_SECONDS,
  PlatformAssertionClaims,
  PlatformAssertionFailureReason,
  PlatformPublicJwk,
  verifyPlatformAssertion,
} from '../security-management/token/platform-assertion.util';
import {
  buildPlatformAuthenticationError,
  readTenantId,
} from '../security-management/token/platform-authentication.util';
import { PlatformAssertionDomain } from './platform-assertion/platform-assertion.domain';
import {
  FullPlatformConfiguration,
  PLATFORM_KEY_UNIQUE_CONSTRAINT,
  PlatformConfigurationDomain,
  PlatformPublicKey,
} from './platform-configuration/platform-configuration.domain';

// An OpenAEV instance enrolls all its tenants in one call: bounded, since each tenant costs a signature check.
export const MAX_ENROLLED_TENANTS = 500;

// One registration to enroll, named by its token. The tenant is null for the key of a whole instance.
type KeyEnrollmentTarget<TenantId extends string | null> = {
  tenantId: TenantId;
  token: string | undefined;
};

// What the platform sends: the key, and the assertion that proves it holds it.
type KeyEnrollmentRequest<TenantId extends string | null> =
  KeyEnrollmentTarget<TenantId> & {
    publicKey: PlatformPublicKeyInput;
    assertion: string | undefined;
  };

// A request whose proof verified: the key is a valid JWK and the claims are the assertion's.
type ProvenKeyEnrollment<TenantId extends string | null> =
  KeyEnrollmentTarget<TenantId> & {
    publicKey: PlatformPublicJwk;
    claims: PlatformAssertionClaims;
  };

type KeyEnrollmentResult<TenantId extends string | null> = Pick<
  KeyEnrollmentTarget<TenantId>,
  'tenantId'
> & {
  status: PlatformKeyEnrollmentStatus;
};

// The refusals the enrollment decides, next to the verifier's own reasons. Logged, never returned to the caller.
enum KeyEnrollmentRefusal {
  MISSING_ASSERTION = 'MISSING_ASSERTION',
  TENANT_MISMATCH = 'TENANT_MISMATCH',
  HTU_NOT_ALLOWED = 'HTU_NOT_ALLOWED',
  IDENTIFIER_MISMATCH = 'IDENTIFIER_MISMATCH',
  TENANT_REQUIRED = 'TENANT_REQUIRED',
  REPLAYED = 'REPLAYED',
}

// A GraphQL input sends an omitted optional field as undefined, an explicit one as null: the JWK has no null member.
const toJwk = (publicKey: PlatformPublicKeyInput): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(publicKey).filter(([, value]) => value != null)
  );

const toStoredKey = ({ x, kid }: PlatformPublicJwk): PlatformPublicKey => ({
  kty: 'OKP',
  crv: 'Ed25519',
  x,
  kid,
  alg: 'EdDSA',
  use: 'sig',
});

const isSameKey = (stored: unknown, publicKey: PlatformPublicJwk): boolean =>
  isValidPublicJwk(stored) &&
  stored.kid === publicKey.kid &&
  stored.x === publicKey.x;

// Any failed proof is a refused assertion, never a key mismatch: the platform keeps its token, and nothing tells it to
// register again. The reason stays in the logs.
const refuseKeyEnrollment = (
  platformId: string,
  reason: PlatformAssertionFailureReason | KeyEnrollmentRefusal
): never => {
  logApp.warn('Platform key enrollment refused', {
    reason,
    ...(isUuid(platformId) && { platformId }),
  });
  throw buildPlatformAuthenticationError(
    UnauthenticatedErrorCode.PlatformAssertionInvalid
  );
};

// The assertion must verify with the key sent, be issued by the platform, for this tenant (none for an instance key)
// and for no path.
const proveKeyPossession = async <TenantId extends string | null>(
  platformId: string,
  { tenantId, token, publicKey, assertion }: KeyEnrollmentRequest<TenantId>
): Promise<ProvenKeyEnrollment<TenantId>> => {
  if (!assertion) {
    return refuseKeyEnrollment(
      platformId,
      KeyEnrollmentRefusal.MISSING_ASSERTION
    );
  }
  const jwk = toJwk(publicKey);
  const verification = await verifyPlatformAssertion(assertion, {
    platformId,
    publicJwk: jwk,
  });
  if (!verification.valid) {
    return refuseKeyEnrollment(platformId, verification.reason);
  }
  const { claims } = verification;
  if (readTenantId(claims.tenant_id) !== tenantId) {
    return refuseKeyEnrollment(
      platformId,
      KeyEnrollmentRefusal.TENANT_MISMATCH
    );
  }
  if (claims.htu !== undefined) {
    return refuseKeyEnrollment(
      platformId,
      KeyEnrollmentRefusal.HTU_NOT_ALLOWED
    );
  }
  // The verifier already checked the key: this only narrows its type.
  if (!isValidPublicJwk(jwk)) {
    return refuseKeyEnrollment(
      platformId,
      PlatformAssertionFailureReason.INVALID_PUBLIC_KEY
    );
  }
  return { tenantId, token, publicKey: jwk, claims };
};

// The registration the token names, when it is active: the key is enrolled there.
const loadRegistrationOfToken = async (
  platformId: string,
  { tenantId, token }: KeyEnrollmentTarget<string | null>
): Promise<FullPlatformConfiguration | undefined> =>
  token
    ? PlatformConfigurationDomain.loadResolvedConfigurationByPlatformAndToken({
        platform_id: platformId,
        token,
        tenant_id: tenantId ?? undefined,
        withoutTenantId: tenantId === null,
        activeOnly: true,
      })
    : undefined;

// The rules every signed call of the registration is held to (authenticatePlatform): checked before the key is stored,
// so the Hub never revokes a token for a key whose calls it would then refuse.
const refuseUnusableKey = (
  platformId: string,
  { tenantId, claims }: ProvenKeyEnrollment<string | null>,
  { platformIdentifier, platformConfiguration }: FullPlatformConfiguration
): void => {
  if (claims.identifier !== platformIdentifier) {
    refuseKeyEnrollment(platformId, KeyEnrollmentRefusal.IDENTIFIER_MISMATCH);
  }
  // OpenAEV signs with one key per tenant: a key of the whole instance would sign no call it accepts.
  if (platformIdentifier === PlatformIdentifier.Openaev && tenantId === null) {
    refuseKeyEnrollment(platformId, KeyEnrollmentRefusal.TENANT_REQUIRED);
  }
  // A signed call compares its tenant claim with the stored one as text: PostgreSQL matching an uppercase uuid is not
  // enough, the claim must be written as the registration stores it.
  if (tenantId !== platformConfiguration.tenant_id) {
    refuseKeyEnrollment(platformId, KeyEnrollmentRefusal.TENANT_MISMATCH);
  }
};

// Stores the key on the registration its token matched, with a conditional update: the registration must still hold
// that token, be active, and hold no key or this very key. When nothing matches (no registration of the token, the
// token is already gone, or the registration holds another key), the keys enrolled for the platform and tenant decide:
// this key answers enrolled (a retry, or the loser of two concurrent calls), another one conflict, none not_found.
const enrollRegistrationKey = async (
  platformId: string,
  { tenantId, token, publicKey }: ProvenKeyEnrollment<string | null>,
  registration: FullPlatformConfiguration | undefined
): Promise<PlatformKeyEnrollmentStatus> => {
  if (registration && token) {
    try {
      // In a savepoint: the unique index refusing the key must not abort the enrollment of the other tenants.
      const enrolled = await withSavepoint(() =>
        PlatformConfigurationDomain.enrollKey({
          platform_id: platformId,
          tenant_id: tenantId,
          token,
          publicKey: toStoredKey(publicKey),
        })
      );
      if (enrolled) {
        return PlatformKeyEnrollmentStatus.Enrolled;
      }
    } catch (error) {
      // Another registration of this platform and tenant holds the key: an active one, one that went inactive
      // without being unregistered (a stale OpenAEV tenant, a removed deployment), which may come back with its key,
      // or an unregistered one, which keeps its key until it is registered again.
      if (!isUniqueConstraintViolation(error, PLATFORM_KEY_UNIQUE_CONSTRAINT)) {
        throw error;
      }
      return PlatformKeyEnrollmentStatus.Conflict;
    }
  }
  const storedKeys = await PlatformConfigurationDomain.loadActiveEnrolledKeys({
    platform_id: platformId,
    tenant_id: tenantId,
  });
  if (storedKeys.some(({ public_key }) => isSameKey(public_key, publicKey))) {
    return PlatformKeyEnrollmentStatus.Enrolled;
  }
  return storedKeys.length > 0
    ? PlatformKeyEnrollmentStatus.Conflict
    : PlatformKeyEnrollmentStatus.NotFound;
};

// Nothing is written before every proof verified and every registration the tokens match accepts its key: one refusal
// refuses the whole call. Then, in one transaction, the jti of each proof whose token matched a registration is
// consumed (the only case that writes a key: an anonymous caller signing with a key of its own writes nothing) and each
// registration is enrolled on its own, so one answer never changes another. A refused replay, or a crash before the
// end, rolls every jti back: the platform can retry with the same proofs.
const enrollKeys = async <TenantId extends string | null>(
  platformId: string,
  requests: KeyEnrollmentRequest<TenantId>[]
): Promise<KeyEnrollmentResult<TenantId>[]> => {
  const proven: ProvenKeyEnrollment<TenantId>[] = [];
  for (const request of requests) {
    proven.push(await proveKeyPossession(platformId, request));
  }
  const registrations: (FullPlatformConfiguration | undefined)[] = [];
  for (const enrollment of proven) {
    const registration = await loadRegistrationOfToken(platformId, enrollment);
    if (registration) {
      refuseUnusableKey(platformId, enrollment, registration);
    }
    registrations.push(registration);
  }

  const results = await withTransaction(async () => {
    for (const [index, { claims }] of proven.entries()) {
      if (!registrations[index]) {
        continue;
      }
      const consumed = await PlatformAssertionDomain.consumeJti({
        jti: claims.jti,
        expiresAt: new Date(
          (claims.exp + PLATFORM_ASSERTION_CLOCK_SKEW_SECONDS) * 1000
        ),
      });
      if (!consumed) {
        refuseKeyEnrollment(platformId, KeyEnrollmentRefusal.REPLAYED);
      }
    }
    const statuses: KeyEnrollmentResult<TenantId>[] = [];
    for (const [index, enrollment] of proven.entries()) {
      statuses.push({
        tenantId: enrollment.tenantId,
        status: await enrollRegistrationKey(
          platformId,
          enrollment,
          registrations[index]
        ),
      });
    }
    return statuses;
  });

  for (const { tenantId, status } of results) {
    logApp.info('Platform key enrollment', {
      platformId,
      ...(tenantId !== null && isUuid(tenantId) && { tenantId }),
      status,
    });
  }
  return results;
};

// The platform id of the input, else of the header; both must agree when both are sent.
const resolveEnrollingPlatformId = (
  inputPlatformId: string | null | undefined,
  headerPlatformId: string | undefined
): string => {
  const platformId = inputPlatformId || headerPlatformId;
  const isConsistent =
    !inputPlatformId ||
    !headerPlatformId ||
    inputPlatformId.toLowerCase() === headerPlatformId.toLowerCase();
  if (!platformId || !isUuid(platformId) || !isConsistent) {
    throw new Error(BadRequestErrorCode.InvalidPlatformId);
  }
  return platformId;
};

export const RegistrationEnrollKeyApp = {
  /**
   * A registered platform trades the token of a registration for a public key, proving with an assertion that it holds
   * that key. Either one instance key (publicKey, with the token and the assertion from the headers) or one key per
   * OpenAEV tenant (tenants). Safe to repeat.
   */
  enrollPlatformKey: async ({
    input: { platformId: inputPlatformId, publicKey, tenants },
    credentials,
  }: {
    input: EnrollPlatformKeyInput;
    // The platform headers, read by the resolver: XTM-Hub-Platform-Id, XTM-Hub-Platform-Token and
    // XTM-Hub-Platform-Assertion.
    credentials: { platformId?: string; token?: string; assertion?: string };
  }): Promise<EnrollPlatformKeyResponse> => {
    if ((publicKey == null) === (tenants == null)) {
      throw new Error(BadRequestErrorCode.InvalidPlatformKeyEnrollment);
    }
    const platformId = resolveEnrollingPlatformId(
      inputPlatformId,
      credentials.platformId
    );

    if (publicKey) {
      const results = await enrollKeys(platformId, [
        {
          tenantId: null,
          token: credentials.token,
          publicKey,
          assertion: credentials.assertion,
        },
      ]);
      return { status: results[0]?.status };
    }

    if (
      !tenants ||
      tenants.length === 0 ||
      tenants.length > MAX_ENROLLED_TENANTS
    ) {
      throw new Error(BadRequestErrorCode.InvalidPlatformKeyEnrollment);
    }
    return { tenants: await enrollKeys(platformId, tenants) };
  },
};
