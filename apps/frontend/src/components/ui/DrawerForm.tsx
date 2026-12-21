import { DrawerBody } from '@filigran/design-system';
import { type ComponentProps } from 'react';

// A Drawer panel whose body is its own `<form>`, so the footer sits inside the
// form and stays pinned to the bottom of the panel: use it in place of a `<form>`
export const DrawerForm = (props: ComponentProps<'form'>) => (
  <DrawerBody asChild>
    <form {...props} />
  </DrawerBody>
);
