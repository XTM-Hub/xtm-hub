import { describe, expect, it } from 'vitest';
import {
  buildRegistrationMessage,
  parsePublicKeyParameter,
} from './register.utils';

const PUBLIC_KEY = {
  kty: 'OKP',
  crv: 'Ed25519',
  x: '11qYAYKxCrfVS_7TyWQHOg7hcvPapiMlrwIaaPcHURo',
  kid: 'instance-key',
};

describe('parsePublicKeyParameter', () => {
  it.each([
    { name: 'absent', value: null },
    { name: 'undefined', value: undefined },
  ])('should return null when the parameter is $name', ({ value }) => {
    expect(parsePublicKeyParameter(value)).toBeNull();
  });

  it('should return the JWK of the parameter', () => {
    expect(parsePublicKeyParameter(JSON.stringify(PUBLIC_KEY))).toEqual({
      ...PUBLIC_KEY,
      alg: null,
      use: null,
    });
  });

  it('should keep the optional members the API accepts and drop the others', () => {
    // Given
    const value = JSON.stringify({
      ...PUBLIC_KEY,
      alg: 'EdDSA',
      use: 'sig',
      key_ops: ['verify'],
    });

    // When
    const publicKey = parsePublicKeyParameter(value);

    // Then
    expect(publicKey).toEqual({ ...PUBLIC_KEY, alg: 'EdDSA', use: 'sig' });
  });

  it.each([
    { name: 'not JSON', value: '{not json' },
    { name: 'a string', value: '"key"' },
    { name: 'an array', value: '[]' },
    { name: 'null', value: 'null' },
    {
      name: 'without kty',
      value: JSON.stringify({ ...PUBLIC_KEY, kty: undefined }),
    },
    {
      name: 'without crv',
      value: JSON.stringify({ ...PUBLIC_KEY, crv: undefined }),
    },
    {
      name: 'without x',
      value: JSON.stringify({ ...PUBLIC_KEY, x: undefined }),
    },
    {
      name: 'with an empty kid',
      value: JSON.stringify({ ...PUBLIC_KEY, kid: '' }),
    },
    {
      name: 'with a numeric x',
      value: JSON.stringify({ ...PUBLIC_KEY, x: 1 }),
    },
    {
      name: 'with an empty alg',
      value: JSON.stringify({ ...PUBLIC_KEY, alg: '' }),
    },
    {
      name: 'with a null alg',
      value: JSON.stringify({ ...PUBLIC_KEY, alg: null }),
    },
    {
      name: 'with a numeric use',
      value: JSON.stringify({ ...PUBLIC_KEY, use: 123 }),
    },
  ])('should return undefined for a parameter $name', ({ value }) => {
    expect(parsePublicKeyParameter(value)).toBeUndefined();
  });
});

describe('buildRegistrationMessage', () => {
  it('should send the token of a registration without key', () => {
    expect(
      buildRegistrationMessage({ token: 'a-token', organizationName: 'Org' })
    ).toEqual({
      action: 'register',
      token: 'a-token',
      organizationName: 'Org',
    });
  });

  it.each([{ token: null }, { token: undefined }])(
    'should send registered with no secret when the token is $token',
    ({ token }) => {
      expect(
        buildRegistrationMessage({ token, organizationName: 'Org' })
      ).toEqual({ action: 'registered', organizationName: 'Org' });
    }
  );
});
