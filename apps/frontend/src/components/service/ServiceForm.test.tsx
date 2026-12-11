import { ServiceForm } from '@/components/service/ServiceForm';
import { SheetWithPreventingDialog } from '@/components/ui/SheetWithPreventingDialog';
import testRender from '@/utils/test/test-render';
import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const TITLE = 'Edit pictures';

describe('ServiceForm', () => {
  it('should render the form as the scrolling body, a direct child of the panel below its header', () => {
    // Given / When
    testRender(
      <SheetWithPreventingDialog
        open
        setOpen={vi.fn()}
        title={TITLE}>
        <ServiceForm handleSubmit={vi.fn()} />
      </SheetWithPreventingDialog>
    );

    // Then
    const dialog = screen.getByRole('dialog', { name: TITLE });
    const form = dialog.querySelector('form');
    expect(form?.parentElement).toBe(dialog);
    expect(form).toHaveClass('overflow-y-auto');
    expect(form?.previousElementSibling).toContainElement(
      screen.getByRole('button', { name: 'Utils.Close' })
    );
  });
});
