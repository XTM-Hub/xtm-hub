import { describe, expect, it } from 'vitest';
import { defaultLocale, resolveLocale } from './config';

describe('resolveLocale', () => {
  it.each(['en', 'fr', 'ja'])(
    'should keep the supported locale %s',
    (locale) => {
      // When
      const resolved = resolveLocale(locale);

      // Then
      expect(resolved).toBe(locale);
    }
  );

  it.each([
    ['an unknown locale', 'de'],
    ['a different case', 'FR'],
    ['a path traversal', '../../etc/passwd'],
    ['an inherited object key', 'constructor'],
    ['an empty string', ''],
    ['undefined', undefined],
    ['null', null],
    ['a non-string value', 42],
  ])('should fall back to the default locale for %s', (_label, value) => {
    // When
    const resolved = resolveLocale(value);

    // Then
    expect(resolved).toBe(defaultLocale);
  });
});
