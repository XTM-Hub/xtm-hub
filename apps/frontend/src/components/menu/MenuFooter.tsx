'use client';

import { EditTranslationsButton } from '@/components/menu/EditTranslationsButton';
import { useTranslate } from '@/hooks/use-translate';
import { useNavbarCollapsed } from '@filigran/design-system';
import { LogoFiligranIcon } from '@filigran/icon';

const BRAND_NAME = 'Filigran';

export const MenuFooter = () => {
  const t = useTranslate();
  const collapsed = useNavbarCollapsed();

  return (
    <div>
      <EditTranslationsButton />
      {collapsed ? (
        <div className="flex justify-center pb-2 text-icon-subtle">
          <span className="sr-only">
            {t('App.MadeByBrand', { brand: BRAND_NAME })}
          </span>
          <LogoFiligranIcon
            aria-hidden={true}
            className="min-h-4 size-3"
          />
        </div>
      ) : (
        <div className="flex items-center px-3 pb-2 gap-1 text-default-secondary text-[10px] whitespace-nowrap">
          {t('App.MadeBy')}
          <LogoFiligranIcon
            aria-hidden={true}
            className="min-h-4 size-3 shrink-0"
          />
          {BRAND_NAME}
        </div>
      )}
    </div>
  );
};
