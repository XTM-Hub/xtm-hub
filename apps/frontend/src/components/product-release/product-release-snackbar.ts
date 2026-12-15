import { showSnackbar } from '@/components/ui/snackbar/snackbar-store';
import type { useTranslate } from '@/hooks/use-translate';

type Translate = ReturnType<typeof useTranslate>;

export const showProductReleaseError = (t: Translate, error: unknown) => {
  const errorMessage = error instanceof Error ? error.message : 'UNKNOWN_ERROR';
  showSnackbar({
    severity: 'error',
    title: t('Utils.Error'),
    description: t(`Error.Server.${errorMessage}`),
  });
};
