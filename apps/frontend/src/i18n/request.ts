import { resolveLocale } from '@/i18n/config';
import { withContentTranslationOverrides } from '@/i18n/content-translation-overrides';
import { getUserLocale } from '@/i18n/locale';
import { getRequestConfig } from 'next-intl/server';

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale =
    requested === undefined ? await getUserLocale() : resolveLocale(requested);
  return {
    locale,
    messages: await withContentTranslationOverrides(
      locale,
      (await import(`../../messages/${locale}.json`)).default
    ),
  };
});
