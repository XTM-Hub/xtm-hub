import { describe, expect, it } from 'vitest';
import { BadRequestErrorCode } from './error/error.code';
import { assertUuid, isUuid } from './uuid.util';

describe('isUuid', () => {
  it.each`
    name                                    | value                                     | expected
    ${'a version 4 UUID'}                   | ${'1b4e28ba-2fa1-41d2-883f-0016d3cca427'} | ${true}
    ${'a UUID without an RFC 4122 version'} | ${'00000000-0000-0000-0000-000000000001'} | ${false}
    ${'an uppercase UUID'}                  | ${'1B4E28BA-2FA1-41D2-883F-0016D3CCA427'} | ${true}
    ${'a free text'}                        | ${'not-a-uuid'}                           | ${false}
    ${'an empty string'}                    | ${''}                                     | ${false}
  `('should return $expected when given $name', ({ value, expected }) => {
    // When
    const result = isUuid(value);

    // Then
    expect(result).toBe(expected);
  });
});

describe('assertUuid', () => {
  const uuid = '1b4e28ba-2fa1-41d2-883f-0016d3cca427';

  it('should return the identifier when it is a UUID', () => {
    // When
    const result = assertUuid(uuid);

    // Then
    expect(result).toBe(uuid);
  });

  it.each`
    name                            | value
    ${'a type-prefixed identifier'} | ${`ServiceInstance:${uuid}`}
    ${'an identifier with a tail'}  | ${`${uuid}\n`}
    ${'a free text'}                | ${'not-a-uuid'}
    ${'a number'}                   | ${42}
    ${'null'}                       | ${null}
  `(
    'should throw the invalid identifier code without echoing $name',
    ({ value }) => {
      // When / Then
      expect(() => assertUuid(value)).toThrow(
        new Error(BadRequestErrorCode.InvalidIdentifier)
      );
    }
  );
});
