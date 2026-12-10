import {
  PlatformPublicKeyInput,
  RegisterPlatformMutation,
} from '@graphql/generated';

const REQUIRED_PUBLIC_KEY_MEMBERS = ['kty', 'crv', 'x', 'kid'] as const;

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0;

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
  if (typeof jwk !== 'object' || jwk === null || Array.isArray(jwk)) {
    return undefined;
  }
  const members = jwk as Record<string, unknown>;
  const [kty, crv, x, kid] = REQUIRED_PUBLIC_KEY_MEMBERS.map(
    (member) => members[member]
  );
  if (
    !isNonEmptyString(kty) ||
    !isNonEmptyString(crv) ||
    !isNonEmptyString(x) ||
    !isNonEmptyString(kid)
  ) {
    return undefined;
  }
  const { alg, use } = members;
  return {
    kty,
    crv,
    x,
    kid,
    alg: isNonEmptyString(alg) ? alg : null,
    use: isNonEmptyString(use) ? use : null,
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
