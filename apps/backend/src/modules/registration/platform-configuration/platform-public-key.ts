import { PlatformPublicKeyInput } from '../../../__generated__/resolvers-types';
import { BadRequestErrorCode } from '../../../utils/error/error.code';
import {
  isValidPublicJwk,
  PlatformPublicJwk,
} from '../../security-management/token/platform-assertion.util';
import { PlatformPublicKey } from './platform-configuration.domain';

// A GraphQL input sends an omitted optional field as undefined, an explicit one as null: the JWK has no null member.
export const toPublicJwk = (
  publicKey: PlatformPublicKeyInput
): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(publicKey).filter(([, value]) => value != null)
  );

// What the Hub stores: the key material and its id, with the only algorithm and use it accepts.
export const toStoredPublicKey = ({
  x,
  kid,
}: PlatformPublicJwk): PlatformPublicKey => ({
  kty: 'OKP',
  crv: 'Ed25519',
  x,
  kid,
  alg: 'EdDSA',
  use: 'sig',
});

// The key a platform registers with: a public Ed25519 JWK, or the registration is refused.
export const parsePlatformPublicKey = (
  publicKey: PlatformPublicKeyInput
): PlatformPublicKey => {
  const jwk = toPublicJwk(publicKey);
  if (!isValidPublicJwk(jwk)) {
    throw new Error(BadRequestErrorCode.InvalidPlatformPublicKey);
  }
  return toStoredPublicKey(jwk);
};
