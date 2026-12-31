import {
  NavigationHighlightLink,
  NavigationLink,
} from '@/components/menu/navigation/shared/NavigationLinks';
import { renderSection } from '@/components/menu/navigation/shared/NavigationSections';
import {
  findActiveSectionKey,
  isNavigationPathActive,
} from '@/components/menu/navigation/shared/navigation-path.utils';
import {
  BottomLink,
  SectionConfig,
} from '@/components/menu/navigation/shared/navigation.type';
import { useActiveAccordionItem } from '@/components/menu/navigation/shared/use-active-accordion-item';
import { NavbarSeparator, useNavbarCollapsed } from '@filigran/design-system';
import { usePathname } from 'next/navigation';

interface SharedNavigationProps {
  sections: SectionConfig[];
  bottomLinks: BottomLink[];
  footerSections?: SectionConfig[];
}

// Only the rows: the landmark is the one of the `Navbar`, or of the `nav` of a mobile sheet.
export const SharedNavigation = ({
  sections,
  bottomLinks,
  footerSections = [],
}: SharedNavigationProps) => {
  const currentPath = usePathname();
  const collapsed = useNavbarCollapsed();
  // One open section per list: opening a section closes the others.
  const [openSection, setOpenSection] = useActiveAccordionItem(
    findActiveSectionKey(sections, currentPath),
    collapsed
  );
  const [openFooterSection, setOpenFooterSection] = useActiveAccordionItem(
    findActiveSectionKey(footerSections, currentPath),
    collapsed
  );

  const renderSections = (
    list: SectionConfig[],
    openKey: string,
    setOpenKey: (update: (previousKey: string) => string) => void
  ) =>
    list.map((section) =>
      renderSection(section, {
        currentPath,
        open: openKey === section.key,
        // A late close of a flyout must not close the one that opened since.
        onOpenChange: (open) =>
          setOpenKey((previousKey) =>
            open ? section.key : previousKey === section.key ? '' : previousKey
          ),
      })
    );

  return (
    <>
      {renderSections(sections, openSection, setOpenSection)}
      <NavbarSeparator />
      {bottomLinks.map((link) =>
        link.highlight ? (
          <NavigationHighlightLink
            key={link.key}
            href={link.href}
            icon={link.icon}
            label={link.label}
            external={link.external}
            analyticsId={link.analyticsId}
          />
        ) : (
          <NavigationLink
            key={link.key}
            href={link.href}
            icon={link.icon}
            label={link.label}
            external={link.external}
            active={isNavigationPathActive(currentPath, link.href)}
            analyticsId={link.analyticsId}
          />
        )
      )}
      {footerSections.length > 0 && (
        <>
          <NavbarSeparator />
          {renderSections(
            footerSections,
            openFooterSection,
            setOpenFooterSection
          )}
        </>
      )}
    </>
  );
};
