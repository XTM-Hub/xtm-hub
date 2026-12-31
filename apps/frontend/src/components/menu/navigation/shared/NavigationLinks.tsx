import { isNavigationPathActive } from '@/components/menu/navigation/shared/navigation-path.utils';
import { SectionSubLink } from '@/components/menu/navigation/shared/navigation.type';
import { NavigationNextLink } from '@/components/menu/navigation/shared/NavigationNextLink';
import { NewTabHint } from '@/components/ui/NewTabHint';
import { analyticsProduct } from '@/lib/analytics/analytics.context';
import {
  type AnalyticsElementId,
  analyticsId,
} from '@/lib/analytics/analytics.ids';
import { cn } from '@/lib/utils';
import {
  Button,
  NavbarItem,
  NavbarSubmenuItem,
  useNavbarCollapsed,
} from '@filigran/design-system';
import { OpenInNewIcon } from '@filigran/icon';
import { type PlatformIdentifier } from '@graphql/generated';
import Link from 'next/link';
import { ElementType } from 'react';

export const MenuItemIcon = ({ icon: Icon }: { icon: ElementType }) => (
  <Icon
    aria-hidden={true}
    focusable={false}
    className="size-4"
  />
);

interface NavigationLinkProps {
  href: string;
  icon: ElementType;
  label: string;
  active: boolean;
  external?: boolean;
  analyticsId: AnalyticsElementId;
}

// `NavbarItem asChild` leaves the icon and label markup to the link: it is rebuilt here
// as the design system's own row renders it (NavbarItem usage contract, RULE-02).
export const NavigationLink = ({
  href,
  icon,
  label,
  active,
  external,
  analyticsId: elementId,
}: NavigationLinkProps) => {
  const collapsed = useNavbarCollapsed();

  return (
    <NavbarItem
      asChild
      tooltipLabel={label}>
      <Link
        {...analyticsId(elementId)}
        href={href}
        aria-current={active ? 'page' : undefined}
        target={external ? '_blank' : undefined}
        rel={external ? 'noopener noreferrer' : undefined}>
        <span
          aria-hidden={true}
          className={cn(
            'inline-flex shrink-0',
            collapsed
              ? 'text-default-primary mr-0.5'
              : [
                  'text-default-secondary',
                  'group-hover:text-default-primary',
                  'group-focus-visible:text-default-primary',
                  'group-[[aria-current=page]]:text-default-primary',
                ]
          )}>
          <MenuItemIcon icon={icon} />
        </span>
        <span
          className={cn('flex-1 truncate text-left', collapsed && 'sr-only')}>
          {label}
        </span>
        {external && <NewTabHint />}
      </Link>
    </NavbarItem>
  );
};

interface NavigationHighlightLinkProps {
  href: string;
  icon: ElementType;
  label: string;
  external?: boolean;
  analyticsId: AnalyticsElementId;
}

// The design system has no highlighted row: the trial call to action stays a Button.
export const NavigationHighlightLink = ({
  href,
  icon: HighlightIcon,
  label,
  external,
  analyticsId: elementId,
}: NavigationHighlightLinkProps) => {
  const collapsed = useNavbarCollapsed();

  return (
    <div className={cn('pt-2', collapsed ? 'flex justify-center' : 'px-4')}>
      <Link
        {...analyticsId(elementId)}
        href={href}
        target={external ? '_blank' : undefined}
        rel={external ? 'noopener noreferrer' : undefined}
        className="block">
        <Button
          {...analyticsId(elementId)}
          variant="highlight"
          priority="secondary"
          tabIndex={-1}
          // Collapsed, only the hidden icon shows. No sr-only text here: the
          // gradient label wrapper of the button would paint its glyphs.
          aria-label={collapsed ? label : undefined}
          className={cn(
            'overflow-hidden',
            collapsed ? 'w-9 px-0' : 'w-full px-2'
          )}>
          {collapsed ? (
            <HighlightIcon
              aria-hidden={true}
              focusable={false}
              className="h-4 w-4 text-filigran-brand-primary"
            />
          ) : (
            label
          )}
        </Button>
        {external && <NewTabHint />}
      </Link>
    </div>
  );
};

// A plain function, not a component: the collapsed flyout recognises `NavbarSubmenu`
// children by type and wraps every other child in a menu item that needs the row itself.
export const renderSubLink = (
  {
    href,
    label,
    external,
    tooltip,
    analyticsId: elementId,
  }: Pick<
    SectionSubLink,
    'href' | 'label' | 'external' | 'tooltip' | 'analyticsId'
  >,
  currentPath: string,
  product?: PlatformIdentifier
) => {
  // The GA4 product sits on every row: the closest-ancestor lookup of a click does not
  // reach the submenu trigger from inside the panel.
  if (!href) {
    return (
      <NavbarSubmenuItem
        key={label}
        {...(elementId && analyticsId(elementId))}
        {...(product && analyticsProduct(product))}
        title={tooltip}
        disabled>
        {label}
      </NavbarSubmenuItem>
    );
  }

  const key = `${label}-${href}`;
  const ariaCurrent = isNavigationPathActive(currentPath, href)
    ? 'page'
    : undefined;

  if (external) {
    return (
      <NavbarSubmenuItem
        key={key}
        {...(elementId && analyticsId(elementId))}
        {...(product && analyticsProduct(product))}
        title={tooltip}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-current={ariaCurrent}
        icon={
          <OpenInNewIcon
            aria-hidden={true}
            className="size-3"
          />
        }>
        {label}
        <NewTabHint />
      </NavbarSubmenuItem>
    );
  }

  return (
    <NavbarSubmenuItem
      key={key}
      {...(elementId && analyticsId(elementId))}
      {...(product && analyticsProduct(product))}
      title={tooltip}
      to={href}
      linkComponent={NavigationNextLink}
      aria-current={ariaCurrent}>
      {label}
    </NavbarSubmenuItem>
  );
};
