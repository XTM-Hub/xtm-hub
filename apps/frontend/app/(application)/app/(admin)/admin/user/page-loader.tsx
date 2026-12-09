'use client';

import UserListPage from '@/components/admin/user/UserListPage';
import { BreadcrumbNav } from '@/components/ui/BreadcrumbNav';
import { useTranslate } from '@/hooks/use-translate';

const breadcrumbValue = [
  {
    label: 'MenuLinks.Settings',
  },
  {
    label: 'MenuLinks.Security',
  },
];
// Component
const PageLoader = () => {
  const t = useTranslate();

  return (
    // Personal data: masked in Clarity recordings. `contents` keeps the layout.
    <div
      data-clarity-mask="true"
      className="contents">
      <BreadcrumbNav value={breadcrumbValue} />
      <h1 className="sr-only">{t('MenuLinks.Security')}</h1>
      <UserListPage />
    </div>
  );
};

// Component export
export default PageLoader;
