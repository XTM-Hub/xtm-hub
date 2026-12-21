import testRender from '@/utils/test/test-render';
import { screen } from '@testing-library/react';
import userEvent, {
  PointerEventsCheckLevel,
  type UserEvent,
} from '@testing-library/user-event';
import { type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  SheetWithPreventingDialog,
  useDialogContext,
  useReportBusy,
} from './SheetWithPreventingDialog';

const TITLE = 'Add user';
const EDIT_LABEL = 'Edit a field';
const UPLOAD_LABEL = 'Touch an upload';
const PREVENT_TITLE = 'DialogActions.PreventSheetTitle';
const CLOSE_LABEL = 'Utils.Close';
const BADGE_LABEL = 'Status badge';
const CANCEL_LABEL = 'Cancel';
const COMBOBOX_LABEL = 'Suggestions';

const EditButton = () => {
  const { setIsDirty } = useDialogContext();
  return (
    <button
      type="button"
      onClick={() => setIsDirty(true)}>
      {EDIT_LABEL}
    </button>
  );
};

const UploadButton = () => {
  const { setUploadsDirty } = useDialogContext();
  return (
    <button
      type="button"
      onClick={() => setUploadsDirty(true)}>
      {UPLOAD_LABEL}
    </button>
  );
};

const CancelButton = () => {
  const { handleCloseSheet } = useDialogContext();
  return (
    <button
      type="button"
      onClick={handleCloseSheet}>
      {CANCEL_LABEL}
    </button>
  );
};

const SavingForm = () => {
  useReportBusy(true);
  return <CancelButton />;
};

const FormActions = () => (
  <>
    <EditButton />
    <CancelButton />
  </>
);

const renderSheet = (children: ReactNode = <EditButton />, busy = false) => {
  const setOpen = vi.fn();
  testRender(
    <SheetWithPreventingDialog
      open
      busy={busy}
      setOpen={setOpen}
      title={TITLE}>
      {children}
    </SheetWithPreventingDialog>
  );
  // The open modal sets pointer-events: none on the body, which user-event would refuse to click through.
  const user = userEvent.setup({
    pointerEventsCheck: PointerEventsCheckLevel.Never,
  });
  return { setOpen, user };
};

const pressCross = (user: UserEvent) =>
  user.click(screen.getByRole('button', { name: CLOSE_LABEL }));

const pressEscape = (user: UserEvent) => user.keyboard('{Escape}');

const pressOutside = (user: UserEvent) =>
  user.click(
    screen.getByRole('dialog', { name: TITLE })
      .previousElementSibling as Element
  );

describe('SheetWithPreventingDialog', () => {
  it.each<[string, (user: UserEvent) => Promise<void>]>([
    ['Escape is pressed', pressEscape],
    ['an outside press happens', pressOutside],
    ['the cross is clicked', pressCross],
  ])(
    'should close the sheet when %s on a clean form',
    async (_gesture, close) => {
      // Given
      const { setOpen, user } = renderSheet();

      // When
      await close(user);

      // Then
      expect(setOpen).toHaveBeenCalledWith(false);
      expect(
        screen.queryByRole('alertdialog', { name: PREVENT_TITLE })
      ).not.toBeInTheDocument();
    }
  );

  it.each<[string, (user: UserEvent) => Promise<void>]>([
    ['Escape is pressed', pressEscape],
    ['an outside press happens', pressOutside],
    ['the cross is clicked', pressCross],
  ])(
    'should ask before closing when %s on a dirty form',
    async (_gesture, close) => {
      // Given
      const { setOpen, user } = renderSheet();
      await user.click(screen.getByRole('button', { name: EDIT_LABEL }));

      // When
      await close(user);

      // Then
      expect(
        await screen.findByRole('alertdialog', { name: PREVENT_TITLE })
      ).toBeInTheDocument();
      expect(setOpen).not.toHaveBeenCalled();
    }
  );

  it('should close the sheet when the user confirms the dialog after clicking the cross on a dirty form', async () => {
    // Given
    const { setOpen, user } = renderSheet();
    await user.click(screen.getByRole('button', { name: EDIT_LABEL }));
    await pressCross(user);

    // When
    await user.click(
      await screen.findByRole('button', { name: 'MenuActions.Continue' })
    );

    // Then
    expect(setOpen).toHaveBeenCalledWith(false);
  });

  it('should ask before closing when an upload was touched and the form itself is clean', async () => {
    // Given
    const { setOpen, user } = renderSheet(<UploadButton />);
    await user.click(screen.getByRole('button', { name: UPLOAD_LABEL }));

    // When
    await pressCross(user);

    // Then
    expect(
      await screen.findByRole('alertdialog', { name: PREVENT_TITLE })
    ).toBeInTheDocument();
    expect(setOpen).not.toHaveBeenCalled();
  });

  it('should report the exit only once the sheet has closed', () => {
    // Given
    const onExited = vi.fn();
    const sheet = (open: boolean) => (
      <SheetWithPreventingDialog
        open={open}
        setOpen={vi.fn()}
        onExited={onExited}
        title={TITLE}>
        <EditButton />
      </SheetWithPreventingDialog>
    );
    const { rerender } = testRender(sheet(true));
    expect(onExited).not.toHaveBeenCalled();

    // When
    rerender(sheet(false));

    // Then
    expect(onExited).toHaveBeenCalledTimes(1);
  });

  it('should not report an exit when an open sheet is removed with its parent', () => {
    // Given
    const onExited = vi.fn();
    const { unmount } = testRender(
      <SheetWithPreventingDialog
        open
        setOpen={vi.fn()}
        onExited={onExited}
        title={TITLE}>
        <EditButton />
      </SheetWithPreventingDialog>
    );

    // When
    unmount();

    // Then
    expect(onExited).not.toHaveBeenCalled();
  });

  it('should show the title badge next to the title when one is given', () => {
    // Given a sheet with a title badge

    // When
    testRender(
      <SheetWithPreventingDialog
        open
        setOpen={vi.fn()}
        title={TITLE}
        titleBadge={<span>{BADGE_LABEL}</span>}>
        <EditButton />
      </SheetWithPreventingDialog>
    );

    // Then
    expect(screen.getByText(BADGE_LABEL)).toBeInTheDocument();
  });

  it('should name the header close control with the translated close label', () => {
    // Given / When
    renderSheet();

    // Then
    expect(
      screen.getByRole('button', { name: CLOSE_LABEL })
    ).toBeInTheDocument();
  });

  it('should close the sheet when Cancel is clicked on a clean form', async () => {
    // Given
    const { setOpen, user } = renderSheet(<FormActions />);

    // When
    await user.click(screen.getByRole('button', { name: CANCEL_LABEL }));

    // Then
    expect(setOpen).toHaveBeenCalledWith(false);
    expect(
      screen.queryByRole('alertdialog', { name: PREVENT_TITLE })
    ).not.toBeInTheDocument();
  });

  it('should ask before closing when Cancel is clicked on a dirty form', async () => {
    // Given
    const { setOpen, user } = renderSheet(<FormActions />);
    await user.click(screen.getByRole('button', { name: EDIT_LABEL }));

    // When
    await user.click(screen.getByRole('button', { name: CANCEL_LABEL }));

    // Then
    expect(
      await screen.findByRole('alertdialog', { name: PREVENT_TITLE })
    ).toBeInTheDocument();
    expect(setOpen).not.toHaveBeenCalled();
  });

  it('should neither close nor ask when Escape comes from an expanded combobox on a dirty form', async () => {
    // Given
    const { setOpen, user } = renderSheet(
      <>
        <EditButton />
        <input
          role="combobox"
          aria-label={COMBOBOX_LABEL}
          aria-expanded="true"
          aria-controls="suggestions"
        />
      </>
    );
    await user.click(screen.getByRole('button', { name: EDIT_LABEL }));
    await user.click(screen.getByRole('combobox', { name: COMBOBOX_LABEL }));

    // When
    await pressEscape(user);

    // Then
    expect(setOpen).not.toHaveBeenCalled();
    expect(
      screen.queryByRole('alertdialog', { name: PREVENT_TITLE })
    ).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: TITLE })).toBeInTheDocument();
  });

  it.each<[string, (user: UserEvent) => Promise<void>]>([
    ['Escape is pressed', pressEscape],
    ['an outside press happens', pressOutside],
    ['the cross is clicked', pressCross],
    [
      'Cancel is clicked',
      (user) => user.click(screen.getByRole('button', { name: CANCEL_LABEL })),
    ],
  ])(
    'should not close the sheet when %s while a save is in flight',
    async (_gesture, close) => {
      // Given
      const { setOpen, user } = renderSheet(<FormActions />, true);

      // When
      await close(user);

      // Then
      expect(setOpen).not.toHaveBeenCalled();
      expect(screen.getByRole('dialog', { name: TITLE })).toHaveAttribute(
        'aria-busy',
        'true'
      );
    }
  );

  it('should not close the sheet when Cancel is clicked while the form reports a save in flight', async () => {
    // Given
    const { setOpen, user } = renderSheet(<SavingForm />);

    // When
    await user.click(screen.getByRole('button', { name: CANCEL_LABEL }));

    // Then
    expect(setOpen).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: TITLE })).toHaveAttribute(
      'aria-busy',
      'true'
    );
  });

  it('should close the sheet again once the save has settled', async () => {
    // Given
    const setOpen = vi.fn();
    const sheet = (busy: boolean) => (
      <SheetWithPreventingDialog
        open
        busy={busy}
        setOpen={setOpen}
        title={TITLE}>
        <CancelButton />
      </SheetWithPreventingDialog>
    );
    const { rerender } = testRender(sheet(true));
    const user = userEvent.setup({
      pointerEventsCheck: PointerEventsCheckLevel.Never,
    });

    // When
    rerender(sheet(false));
    await user.click(screen.getByRole('button', { name: CANCEL_LABEL }));

    // Then
    expect(setOpen).toHaveBeenCalledWith(false);
  });
});
