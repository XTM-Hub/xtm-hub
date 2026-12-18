import { cookies } from 'next/headers';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getUserLocale } from './locale';

vi.mock('next/headers', () => ({ cookies: vi.fn() }));

const givenLocaleCookie = (value: string | undefined) =>
  vi.mocked(cookies).mockResolvedValue({
    get: vi.fn((name: string) =>
      name === 'NEXT_LOCALE' && value !== undefined
        ? { name, value }
        : undefined
    ),
  } as unknown as Awaited<ReturnType<typeof cookies>>);

describe('getUserLocale', () => {
  beforeEach(() => {
    vi.mocked(cookies).mockReset();
  });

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
