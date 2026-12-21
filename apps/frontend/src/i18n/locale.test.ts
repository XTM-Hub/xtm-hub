import { cookies } from 'next/headers';
import { describe, expect, it, vi } from 'vitest';
import { getUserLocale } from './locale';

const givenLocaleCookie = (value: string | undefined) =>
  vi.mocked(cookies).mockResolvedValue({
    get: vi.fn((name: string) =>
      name === 'NEXT_LOCALE' && value !== undefined
        ? { name, value }
        : undefined
    ),
  } as unknown as Awaited<ReturnType<typeof cookies>>);

describe('getUserLocale', () => {
  it.each(['en', 'fr', 'ja'])(
    'should honour the supported locale cookie %s',
    async (locale) => {
      // Given
      givenLocaleCookie(locale);

      // When
      const resolved = await getUserLocale();

      // Then
      expect(resolved).toBe(locale);
    }
  );

  it.each([
    ['an unsupported value', 'de'],
    ['an empty value', ''],
    ['no cookie', undefined],
  ])('should fall back to the default locale for %s', async (_label, value) => {
    // Given
    givenLocaleCookie(value);

    // When
    const resolved = await getUserLocale();

    // Then
    expect(resolved).toBe('en');
  });
});
