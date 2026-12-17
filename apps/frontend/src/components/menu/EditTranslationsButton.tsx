'use client';

import { ExitEditModeDialog } from '@/components/content-translation/ExitEditModeDialog';
import { useEditMode } from '@/context/edit-mode-context';
import { useContentEditModeToggle } from '@/hooks/use-content-edit-mode-toggle';
import { useExitEditMode } from '@/hooks/use-exit-edit-mode';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { NavbarItem } from '@filigran/design-system';
import { LanguageIcon } from '@filigran/icon';
import { useTranslations } from 'next-intl';

export const EditTranslationsButton = () => {
  const t = useTranslations('EditableText');
  const { canEditContent, isEditMode } = useEditMode();
  const { setEditMode, isPending } = useContentEditModeToggle();
  const {
    exitEditMode,
    isPending: isExiting,
    exitDialogProps,
  } = useExitEditMode();

  if (!canEditContent) {
    return null;
  }

  return (
    <div className="shrink-0">
      <NavbarItem
        {...analyticsId('admin_translation_mode_toggle')}
        icon={<LanguageIcon className="size-4" />}
        disabled={isPending || isExiting}
        aria-pressed={isEditMode}
        onClick={() => (isEditMode ? exitEditMode() : setEditMode(true))}>
        {t(isEditMode ? 'MenuButtonExit' : 'MenuButton')}
      </NavbarItem>
      <ExitEditModeDialog {...exitDialogProps} />
    </div>
  );
};
