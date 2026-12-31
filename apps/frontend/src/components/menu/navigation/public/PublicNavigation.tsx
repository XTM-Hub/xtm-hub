'use client';

import { SharedNavigation } from '@/components/menu/navigation/shared/SharedNavigation';
import { usePublicNavigation } from './use-public-navigation';

interface PublicNavigationProps {
  visibleServiceSlugs: string[];
}

const PublicNavigation = ({ visibleServiceSlugs }: PublicNavigationProps) => {
  const { sections, bottomLinks, footerSections } =
    usePublicNavigation(visibleServiceSlugs);

  return (
    <SharedNavigation
      sections={sections}
      bottomLinks={bottomLinks}
      footerSections={footerSections}
    />
  );
};

export default PublicNavigation;
