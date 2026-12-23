'use server';

import { Locale, resolveLocale } from '@/i18n/config';
import { cookies } from 'next/headers';

// In this example the locale is read from a cookie. You could alternatively
// also read it from a database, backend service, or any other source.
const COOKIE_NAME = 'NEXT_LOCALE';

export async function getUserLocale(): Promise<Locale> {
  const c = await cookies();
  return resolveLocale(c.get(COOKIE_NAME)?.value);
}

export async function setUserLocale(locale: Locale) {
  const c = await cookies();
  c.set(COOKIE_NAME, locale);
}
