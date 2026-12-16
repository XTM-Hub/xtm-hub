import SolutionCategoryForm from '@/components/admin/solution-category/SolutionCategoryForm';
import { SheetWithPreventingDialog } from '@/components/ui/SheetWithPreventingDialog';
import testRender from '@/utils/test/test-render';
import { FiligranProduct } from '@graphql/generated';
import { screen, waitFor } from '@testing-library/react';
import { type ReactNode } from 'react';
import { type Mock } from 'vitest';

// The form runs in a panel: Cancel closes it through the panel
const renderInSheet = (
  form: ReactNode,
  { busy = false, setOpen = vi.fn() }: { busy?: boolean; setOpen?: Mock } = {}
) =>
  testRender(
    <SheetWithPreventingDialog
      open
      busy={busy}
      setOpen={setOpen}
      title="SolutionCategory">
      {form}
    </SheetWithPreventingDialog>
  );

describe('SolutionCategoryForm', () => {
  describe('form validation', () => {
    const mockHandleSubmit = vi.fn();

    beforeEach(() => {
      vi.clearAllMocks();
    });

    it('should reject name shorter than 2 characters', async () => {
      const { user } = renderInSheet(
        <SolutionCategoryForm handleSubmit={mockHandleSubmit} />
      );

      await user.type(
        screen.getByLabelText(/SolutionCategory.Form.Name/i),
        'A'
      );
      await user.click(screen.getByRole('button', { name: /Utils.Validate/i }));

      expect(mockHandleSubmit).not.toHaveBeenCalled();
    });

    it('should submit form when values are valid', async () => {
      const { user } = renderInSheet(
        <SolutionCategoryForm handleSubmit={mockHandleSubmit} />
      );

      await user.type(
        screen.getByLabelText(/SolutionCategory.Form.Name/i),
        'Threat hunting'
      );
      await user.click(screen.getByRole('button', { name: /Utils.Validate/i }));

      await waitFor(() => {
        expect(mockHandleSubmit).toHaveBeenCalledTimes(1);
        expect(mockHandleSubmit.mock.calls[0]?.[0]).toEqual({
          name: 'Threat hunting',
          product: [],
        });
      });
    });
  });

  describe('actions', () => {
    const mockHandleSubmit = vi.fn();
    const mockHandleDelete = vi.fn();

    beforeEach(() => {
      vi.clearAllMocks();
    });

    it('should close the panel when clicking cancel', async () => {
      const setOpen = vi.fn();
      const { user } = renderInSheet(
        <SolutionCategoryForm handleSubmit={mockHandleSubmit} />,
        { setOpen }
      );

      await user.click(screen.getByRole('button', { name: 'Utils.Cancel' }));

      expect(setOpen).toHaveBeenCalledWith(false);
    });

    it('should not close the panel when clicking cancel while the save is in flight', async () => {
      const setOpen = vi.fn();
      const { user } = renderInSheet(
        <SolutionCategoryForm handleSubmit={mockHandleSubmit} />,
        { busy: true, setOpen }
      );

      await user.click(screen.getByRole('button', { name: 'Utils.Cancel' }));

      expect(setOpen).not.toHaveBeenCalled();
    });

    it('should call handleDelete on delete confirmation', async () => {
      const { user } = renderInSheet(
        <SolutionCategoryForm
          solutionCategory={{
            id: 'solution-category-id',
            name: 'Threat hunting',
            product: [FiligranProduct.Opencti],
          }}
          handleSubmit={mockHandleSubmit}
          handleDelete={mockHandleDelete}
        />
      );

      await user.click(
        screen.getByRole('button', { name: 'MenuActions.Delete' })
      );
      await user.click(
        screen.getByRole('button', { name: 'MenuActions.Delete' })
      );

      expect(mockHandleDelete).toHaveBeenCalledTimes(1);
    });
  });
});
