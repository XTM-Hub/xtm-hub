import {
  isNavigationPathActive,
  isSectionPathActive,
} from '@/components/menu/navigation/shared/navigation-path.utils';
import type {
  SectionConfig,
  SectionLink,
  SectionLinkGroup,
  SectionSubLink,
} from '@/components/menu/navigation/shared/navigation.type';
import {
  MenuItemIcon,
  NavigationLink,
  renderSubLink,
} from '@/components/menu/navigation/shared/NavigationLinks';
import { analyticsProduct } from '@/lib/analytics/analytics.context';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { NavbarSubmenu } from '@filigran/design-system';
import { type PlatformIdentifier } from '@graphql/generated';

interface SectionLinksGroup {
  group?: SectionLinkGroup;
  links: SectionLink[];
}

const groupSectionLinks = (links: SectionLink[]): SectionLinksGroup[] => {
  const groups: SectionLinksGroup[] = [];
  for (const link of links) {
    const lastGroup = groups.at(-1);
    if (lastGroup && lastGroup.group?.label === link.group?.label) {
      lastGroup.links.push(link);
    } else {
      groups.push({ group: link.group, links: [link] });
    }
  }
  return groups;
};

const getSectionLinkKey = (link: SectionLink) =>
  `${link.label}-${link.href ?? `group-${link.subLinks?.length ?? 0}`}`;

const isSubLinkActive = (subLink: SectionSubLink, currentPath: string) =>
  !!subLink.href && isNavigationPathActive(currentPath, subLink.href);

const isLinkActive = (link: SectionLink, currentPath: string) =>
  link.subLinks
    ? link.subLinks.some((subLink) => isSubLinkActive(subLink, currentPath))
    : isSubLinkActive(link, currentPath);

// The collapsed flyout recognises `NavbarSubmenu` children by type: rows and nested
// submenus are built by plain functions returning flat arrays, never by wrapper
// components or fragments.
const renderLink = (
  link: SectionLink,
  currentPath: string,
  product?: PlatformIdentifier
) =>
  link.subLinks ? (
    <NavbarSubmenu
      key={getSectionLinkKey(link)}
      label={link.label}
      active={isLinkActive(link, currentPath)}
      {...analyticsId(link.analyticsId)}
      {...(product && analyticsProduct(product))}>
      {link.subLinks.map((subLink) =>
        renderSubLink(subLink, currentPath, product)
      )}
    </NavbarSubmenu>
  ) : (
    renderSubLink(link, currentPath, product)
  );

// A group of several rows is a nested submenu, a lone row is rendered directly.
const renderLinks = (
  links: SectionLink[],
  currentPath: string,
  product?: PlatformIdentifier
) =>
  groupSectionLinks(links).flatMap((group) =>
    group.group && group.links.length > 1
      ? [
          <NavbarSubmenu
            key={`group-${group.group.label}`}
            label={group.group.label}
            active={group.links.some((link) => isLinkActive(link, currentPath))}
            {...analyticsId(group.group.analyticsId)}
            {...(product && analyticsProduct(product))}>
            {group.links.map((link) => renderLink(link, currentPath, product))}
          </NavbarSubmenu>,
        ]
      : group.links.map((link) => renderLink(link, currentPath, product))
  );

interface RenderSectionOptions {
  currentPath: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const renderSection = (
  section: SectionConfig,
  { currentPath, open, onOpenChange }: RenderSectionOptions
) => {
  if (section.href) {
    return (
      <NavigationLink
        key={section.key}
        href={section.href}
        icon={section.icon}
        label={section.label}
        active={currentPath === section.href}
        analyticsId={section.analyticsId}
      />
    );
  }

  return (
    <NavbarSubmenu
      key={section.key}
      label={section.label}
      icon={<MenuItemIcon icon={section.icon} />}
      active={isSectionPathActive(section, currentPath)}
      open={open}
      onOpenChange={onOpenChange}
      {...analyticsId(section.analyticsId)}
      {...(section.product && analyticsProduct(section.product))}>
      {renderLinks(section.links, currentPath, section.product)}
    </NavbarSubmenu>
  );
};
