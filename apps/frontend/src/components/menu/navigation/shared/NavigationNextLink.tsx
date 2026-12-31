import Link from 'next/link';
import { ComponentPropsWithoutRef, forwardRef } from 'react';

type NavigationNextLinkProps = Omit<
  ComponentPropsWithoutRef<typeof Link>,
  'href'
> & { to: string };

// The design system names the destination `to`, next `Link` takes `href`: a bare `to`
// would render an anchor without a destination, a bare `href` would reload the page.
export const NavigationNextLink = forwardRef<
  HTMLAnchorElement,
  NavigationNextLinkProps
>(({ to, ...props }, ref) => (
  // eslint-disable-next-line no-restricted-syntax -- adapter: the design system row that renders it carries the analytics id
  <Link
    ref={ref}
    href={to}
    {...props}
  />
));
NavigationNextLink.displayName = 'NavigationNextLink';
