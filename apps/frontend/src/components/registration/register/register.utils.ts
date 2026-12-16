import {
  PlatformPublicKeyInput,
  RegisterPlatformMutation,
} from '@graphql/generated';

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0;

// An optional member is absent, or a non-empty string: any other value makes the key unreadable, never dropped.
const isAbsentOrNonEmptyString = (
  value: unknown
): value is string | undefined =>
  value === undefined || isNonEmptyString(value);

const isJsonObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Reads the public key a platform puts in its register link: the JSON of its public JWK. Returns null when the link
 * carries none, undefined when it carries one that cannot be read. Only the members the API accepts are kept; the API
 * checks the key itself.
 */
export const parsePublicKeyParameter = (
  value: string | null | undefined
): PlatformPublicKeyInput | null | undefined => {
  if (value === null || value === undefined) {
    return null;
  }
  let jwk: unknown;
  try {
    jwk = JSON.parse(value);
  } catch {
    return undefined;
  }
  if (!isJsonObject(jwk)) {
    return undefined;
  }
  const { kty, crv, x, kid, alg, use } = jwk;
  if (
    !isNonEmptyString(kty) ||
    !isNonEmptyString(crv) ||
    !isNonEmptyString(x) ||
    !isNonEmptyString(kid) ||
    !isAbsentOrNonEmptyString(alg) ||
    !isAbsentOrNonEmptyString(use)
  ) {
    return undefined;
  }
  return {
    kty,
    crv,
    x,
    kid,
    alg: alg ?? null,
    use: use ?? null,
  };
};

/**
 * What the register page tells the platform once registered. A platform that registered with its public key gets
 * `registered`, with no secret: it signs its calls. Any other gets `register` with its token, as before.
 */
export const buildRegistrationMessage = ({
  token,
  organizationName,
}: RegisterPlatformMutation['registerPlatform']): Record<string, unknown> =>
  token
    ? { action: 'register', token, organizationName }
    : { action: 'registered', organizationName };
