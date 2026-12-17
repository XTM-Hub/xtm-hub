'use client';

import { usePrivateNavigation } from '@/components/menu/navigation/private/use-private-navigation';
import { SharedNavigation } from '@/components/menu/navigation/shared/SharedNavigation';

const PrivateNavigation = () => {
  const { sections, bottomLinks, footerSections } = usePrivateNavigation();

  return (
    <SharedNavigation
      sections={sections}
      bottomLinks={bottomLinks}
      footerSections={footerSections}
    />
  );
};

export default PrivateNavigation;
