import { SheetWithPreventingDialog } from '@/components/ui/SheetWithPreventingDialog';
import testRender from '@/utils/test/test-render';
import { type ReactNode } from 'react';
import { type Mock, vi } from 'vitest';

interface RenderInSheetOptions {
  busy?: boolean;
  setOpen?: Mock;
}

// A form that runs in a panel: it reports its save to it and Cancel closes through it
export const createRenderInSheet =
  (title: string) =>
  (
    form: ReactNode,
    { busy = false, setOpen = vi.fn() }: RenderInSheetOptions = {}
  ) =>
    testRender(
      <SheetWithPreventingDialog
        open
        busy={busy}
        setOpen={setOpen}
        title={title}>
        {form}
      </SheetWithPreventingDialog>
    );
