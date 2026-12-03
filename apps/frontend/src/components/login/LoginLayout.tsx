import { TestEnvBanner } from '@/components/admin/TestEnvBanner';
import { MAIN_CONTENT_ID, SkipLink } from '@/components/layout/SkipLink';
import LoginForm from '@/components/login/LoginForm';
import LoginMessage from '@/components/login/LoginMessage';
import LoginTitleForm from '@/components/login/LoginTitle';
import { SettingsContext } from '@/components/settings/EnvPortalContext';
import { showSnackbar } from '@/components/ui/snackbar/snackbar-store';
import useDecodedQuery from '@/hooks/use-decoded-query';
import { useTranslate } from '@/hooks/use-translate';
import { usePathname, useRouter } from 'next/navigation';
import { useContext, useEffect } from 'react';

export const LoginLayout = ({}) => {
  const { settings } = useContext(SettingsContext);
  const router = useRouter();

  const { error, redirect } = useDecodedQuery();
  const currentPath = usePathname();
  const t = useTranslate();

  const localProvider = settings?.platform_providers?.find(
    (p) => p.provider === 'local'
  );

  useEffect(() => {
    if (!localProvider) {
      const target = redirect
        ? `/sign-up?redirect=${encodeURIComponent(redirect)}`
        : '/sign-up';
      router.replace(target);
    }
  }, [localProvider, redirect, router]);

  useEffect(() => {
    if (error) {
      showSnackbar({
        severity: 'error',
        title: t('UnexpectedErrorDialog.Title'),
        description: t('UnexpectedErrorDialog.Description'),
      });
    }
  }, [currentPath, error, t]);

  if (!localProvider) {
    return null;
  }

  return (
    <>
      <SkipLink />
      <main
        id={MAIN_CONTENT_ID}
        tabIndex={-1}
        className="focus:outline-none absolute inset-x-0 top-0 bottom-[var(--cookie-banner-height,0px)] z-0 m-auto flex max-w-[450px] flex-col justify-center">
        <TestEnvBanner />
        <div className="flex flex-col items-center p-6 sm:p-0">
          <LoginTitleForm />
          <div className="space-y-4 mt-4 w-full flex flex-col items-center">
            <LoginMessage />
            <LoginForm />
          </div>
        </div>
      </main>
    </>
  );
};
