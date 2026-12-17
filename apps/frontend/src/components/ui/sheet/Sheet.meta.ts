import type { ComponentMeta } from '@filigran/design-system/meta';

export const SheetMeta: ComponentMeta = {
  name: 'Sheet',
  description:
    'Modal side panel against the left edge of the viewport, kept for the mobile menus and the library filters until a design decision: a full-height Paper at elevation 2 (square corners, shadow-global-shadow), full width then half the viewport from md, over the Dialog scrim. SheetContent lays out a 64px heading bar (SheetHeader on bg-elevation-heading), a scrolling body around its children and the close button in the heading bar. Panels that open on the right use the design system Drawer.',
  status: 'beta',
  category: 'feedback',
  version: '0.1.0',
  radixPrimitive: '@radix-ui/react-dialog',
  variants: ['left'],
  sizes: [],
  examples: [
    '<Sheet><SheetTrigger>…</SheetTrigger><SheetContent closeLabel={t("Header.CloseMenu")}><SheetHeader className="flex-row"><SheetTitle>Menu</SheetTitle></SheetHeader><nav>…</nav></SheetContent></Sheet>',
  ],
  props: {
    open: 'boolean (optional, on Sheet) - the controlled open state.',
    onOpenChange:
      '(open: boolean) => void (optional, on Sheet) - called when the trigger, the close button, Escape or an outside press opens or closes it.',
    asChild:
      'boolean (optional, on SheetTrigger) - renders the trigger behaviour on its single child, such as a Button.',
    closeLabel:
      'string (required, on SheetContent) - the accessible name of the close button, a translation.',
    onEscapeKeyDown:
      '(event: KeyboardEvent) => void (optional, on SheetContent) - called before Escape closes the sheet, prevent it to keep the sheet open; not called for an Escape from an expanded combobox.',
    onPointerDownOutside:
      '(event: PointerDownOutsideEvent) => void (optional, on SheetContent) - called before an outside press closes the sheet, prevent it to keep the sheet open.',
    onOpenAutoFocus:
      '(event: Event) => void (optional, on SheetContent) - called when focus moves into the panel on open, prevent it to keep focus where it is.',
    className:
      'string (optional, on every part) - extra classes, merged last with tailwind-merge (a background class replaces the panel bg-elevation-default).',
    ref: 'React.Ref (optional) - forwarded to the panel <div> and the SheetTitle <h2>.',
  },
  accessibility: {
    wcag: '2.1 AA',
    wcagStatus: 'pending',
    contrastPairs: [
      {
        id: 'panel text on default elevation',
        fg: '--text-default-primary',
        bg: '--bg-elevation-default',
        minRatio: 4.5,
      },
      {
        id: 'title on heading elevation',
        fg: '--text-default-primary',
        bg: '--bg-elevation-heading',
        minRatio: 4.5,
      },
    ],
    notes:
      'Radix renders the panel as a modal role="dialog" named by SheetTitle; a caller without a description sets aria-describedby to undefined. Focus is trapped inside while open and returns to the trigger on close; Escape and an outside press close it. The close button comes last in the tab order, so focus on open lands on the first field, and is named by closeLabel. An Escape from an expanded combobox (role="combobox" with aria-expanded="true") is left to the combobox, which closes its own list.',
  },
};
