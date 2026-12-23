import { getUserLocale } from '@/i18n/locale';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import requestConfig from './request';

vi.mock('next-intl/server', () => ({
  getRequestConfig: (callback: unknown) => callback,
}));
vi.mock('@/i18n/locale', () => ({ getUserLocale: vi.fn() }));
vi.mock('@/i18n/content-translation-overrides', () => ({
  withContentTranslationOverrides: vi.fn(
    async (_locale: string, messages: unknown) => messages
  ),
}));

const loadConfig = (requestLocale: string | undefined) =>
  (
    requestConfig as unknown as (params: {
      requestLocale: Promise<string | undefined>;
    }) => Promise<{ locale: string; messages: unknown }>
  )({ requestLocale: Promise.resolve(requestLocale) });

describe('request config', () => {
  beforeEach(() => {
    vi.mocked(getUserLocale).mockResolvedValue('en');
  });

  it('should use the request locale when it is supported', async () => {
    // When
    const config = await loadConfig('fr');

    // Then
    expect(config.locale).toBe('fr');
  });

  it('should fall back to the default locale when the request locale is unsupported', async () => {
    // When
    const config = await loadConfig('../../etc/passwd');

    // Then
    expect(config.locale).toBe('en');
    expect(config.messages).toBeDefined();
  });

  it('should use the user locale when there is no request locale', async () => {
    // Given
    vi.mocked(getUserLocale).mockResolvedValue('ja');

    // When
    const config = await loadConfig(undefined);

    // Then
    expect(config.locale).toBe('ja');
  });
});
