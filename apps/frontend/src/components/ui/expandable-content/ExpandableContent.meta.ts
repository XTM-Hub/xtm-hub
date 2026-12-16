import type { ComponentMeta } from '@filigran/design-system/meta';

export const ExpandableContentMeta: ComponentMeta = {
  name: 'ExpandableContent',
  description:
    'A titled block: the title (wraps, title-md) on the left, a read-only meta slot and an actions slot on the right, then the content cut at four lines with its last line faded (max-h-[4lh]). A toggle line under it, a brand-coloured chevron and "See more" or "See less" between two thin lines (border-elevation-subtle), shows the whole content. The content region is inert while cut.',
  status: 'beta',
  category: 'data-display',
  version: '0.1.0',
  radixPrimitive: 'none',
  variants: ['collapsed', 'expanded'],
  sizes: [],
  examples: [
    '<ExpandableContent title="Release 2026.01" meta={<Chip label="Draft" severity="info" />}>{({ expanded }) => <p>…</p>}</ExpandableContent>',
  ],
  props: {
    title: 'ReactNode (required) - the title, wraps on several lines.',
    level:
      "'h2' | 'h3' | 'h4' | 'h5' | 'h6' (optional, default h3) - the heading element of the title.",
    meta: 'ReactNode (optional) - read-only content before the actions, never interactive.',
    actions: 'ReactNode (optional) - the buttons, after the meta.',
    children:
      'ReactNode | ({ expanded }) => ReactNode (required) - the content; a function receives the state.',
    defaultExpanded: 'boolean (optional, default false) - open at mount.',
    id: 'string (optional) - id of the root; the content region id derives from it.',
    toggleAnalyticsId:
      'AnalyticsElementId (optional) - analytics id of the toggle button.',
    className: 'string (optional) - extra classes on the root.',
  },
  accessibility: {
    wcag: '2.1 AA',
    wcagStatus: 'pending',
    contrastPairs: [
      {
        id: 'toggle label on default elevation',
        fg: '--color-filigran-brand-primary',
        bg: '--bg-elevation-default',
        minRatio: 4.5,
      },
    ],
    notes:
      'The toggle is a button with aria-expanded and aria-controls pointing to the content region. The cut content is inert, so its links and buttons leave the tab order; when it is cut while focus is inside, focus moves to the toggle. The chevron is decorative. The chevron turn is not animated under prefers-reduced-motion.',
  },
};
