export const locales = ['en', 'fr', 'ja'] as const;
export type Locale = (typeof locales)[number];

export const publicLocales = ['en', 'fr', 'ja'] as const;
export type PublicLocale = (typeof publicLocales)[number];

export const defaultLocale: PublicLocale = 'en';

// Anything that is not a supported locale (unknown, empty, not a string)
// resolves to the default one, so an untrusted value never selects a
// messages file.
export const resolveLocale = (value: unknown): Locale =>
  locales.find((locale) => locale === value) ?? defaultLocale;

export type UseTranslationsProps = (
  key: string,
  values?: Record<string, string | number | Date>
) => string;
