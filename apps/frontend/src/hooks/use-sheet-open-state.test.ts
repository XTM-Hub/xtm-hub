import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSheetOpenState } from './use-sheet-open-state';

const OPEN = true;
const CLOSED = false;

type SheetProps = { initialOpen: boolean; onClose: () => void };

const renderSheetOpenState = (props: SheetProps) =>
  renderHook(
    ({ initialOpen, onClose }: SheetProps) =>
      useSheetOpenState(initialOpen, onClose),
    { initialProps: props }
  );

describe('useSheetOpenState', () => {
  it.each([
    ['an open sheet closes', OPEN, [CLOSED], 1],
    ['a closed sheet closes', CLOSED, [CLOSED], 0],
    ['a closed sheet opens', CLOSED, [OPEN], 0],
    ['an open sheet closes twice', OPEN, [CLOSED, CLOSED], 1],
    [
      'a sheet closes, reopens and closes again',
      OPEN,
      [CLOSED, OPEN, CLOSED],
      1,
    ],
  ])(
    'should call onClose the expected number of times when %s and the sheet exits',
    (_context, initialOpen, changes, expectedCalls) => {
      // Given
      const onClose = vi.fn();
      const { result } = renderSheetOpenState({ initialOpen, onClose });

      // When
      changes.forEach((open) => act(() => result.current.setOpen(open)));
      act(() => result.current.onExited());

      // Then
      expect(onClose).toHaveBeenCalledTimes(expectedCalls);
    }
  );

  it('should not call onClose before the sheet has exited', () => {
    // Given
    const onClose = vi.fn();
    const { result } = renderSheetOpenState({ initialOpen: OPEN, onClose });

    // When
    act(() => result.current.setOpen(CLOSED));

    // Then
    expect(onClose).not.toHaveBeenCalled();
  });

  it('should call onClose once when the sheet exits several times after one close', () => {
    // Given
    const onClose = vi.fn();
    const { result } = renderSheetOpenState({ initialOpen: OPEN, onClose });
    act(() => result.current.setOpen(CLOSED));

    // When
    act(() => result.current.onExited());
    act(() => result.current.onExited());

    // Then
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('should not call onClose when the sheet exits without having been closed', () => {
    // Given
    const onClose = vi.fn();
    const { result } = renderSheetOpenState({ initialOpen: OPEN, onClose });

    // When
    act(() => result.current.onExited());

    // Then
    expect(onClose).not.toHaveBeenCalled();
  });

  it('should call onClose again after the sheet is reopened, closed and exited', () => {
    // Given
    const onClose = vi.fn();
    const { result } = renderSheetOpenState({ initialOpen: OPEN, onClose });
    act(() => result.current.setOpen(CLOSED));
    act(() => result.current.onExited());

    // When
    act(() => result.current.setOpen(OPEN));
    act(() => result.current.setOpen(CLOSED));
    act(() => result.current.onExited());

    // Then
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('should not call onClose when the owner unmounts before the sheet exits', () => {
    // Given
    const onClose = vi.fn();
    const { result, unmount } = renderSheetOpenState({
      initialOpen: OPEN,
      onClose,
    });
    const handleExited = result.current.onExited;
    act(() => result.current.setOpen(CLOSED));

    // When
    unmount();
    handleExited();

    // Then
    expect(onClose).not.toHaveBeenCalled();
  });

  it('should report the last requested open state when the sheet changes', () => {
    // Given
    const { result } = renderSheetOpenState({
      initialOpen: OPEN,
      onClose: vi.fn(),
    });

    // When
    act(() => result.current.setOpen(CLOSED));

    // Then
    expect(result.current.open).toBe(CLOSED);
  });

  it('should call the latest onClose when the sheet exits after a re-render with a new callback', () => {
    // Given
    const notified: string[] = [];
    const { result, rerender } = renderSheetOpenState({
      initialOpen: OPEN,
      onClose: () => notified.push('first'),
    });
    const handleOpenSheet = result.current.setOpen;
    const handleExited = result.current.onExited;
    rerender({ initialOpen: OPEN, onClose: () => notified.push('latest') });

    // When
    act(() => handleOpenSheet(CLOSED));
    act(() => handleExited());

    // Then
    expect(notified).toEqual(['latest']);
  });
});
