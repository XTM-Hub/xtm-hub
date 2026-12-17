import { useInfiniteScrollSentinel } from '@/hooks/use-infinite-scroll-sentinel';
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type ObserverCallback = (entries: { isIntersecting: boolean }[]) => void;

const observers: {
  callback: ObserverCallback;
  observe: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
}[] = [];

const Sentinel = ({
  onReach,
  enabled,
}: {
  onReach: () => void;
  enabled: boolean;
}) => {
  const ref = useInfiniteScrollSentinel(onReach, enabled);
  return <div ref={ref}>sentinel</div>;
};

describe('useInfiniteScrollSentinel', () => {
  beforeEach(() => {
    observers.length = 0;
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe = vi.fn();
        disconnect = vi.fn();
        constructor(callback: ObserverCallback) {
          observers.push({
            callback,
            observe: this.observe,
            disconnect: this.disconnect,
          });
        }
      }
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should call onReach when the sentinel comes into view', () => {
    // Given
    const onReach = vi.fn();
    render(
      <Sentinel
        onReach={onReach}
        enabled
      />
    );

    // When
    observers[0].callback([{ isIntersecting: true }]);

    // Then
    expect(observers[0].observe).toHaveBeenCalled();
    expect(onReach).toHaveBeenCalledTimes(1);
  });

  it('should not call onReach while the sentinel is out of view', () => {
    // Given
    const onReach = vi.fn();
    render(
      <Sentinel
        onReach={onReach}
        enabled
      />
    );

    // When
    observers[0].callback([{ isIntersecting: false }]);

    // Then
    expect(onReach).not.toHaveBeenCalled();
  });

  it('should not observe the sentinel while disabled', () => {
    // When
    render(
      <Sentinel
        onReach={vi.fn()}
        enabled={false}
      />
    );

    // Then
    expect(observers).toHaveLength(0);
  });

  it('should stop observing when the sentinel is removed', () => {
    // Given
    const { unmount } = render(
      <Sentinel
        onReach={vi.fn()}
        enabled
      />
    );

    // When
    unmount();

    // Then
    expect(observers[0].disconnect).toHaveBeenCalled();
  });

  it('should call the latest onReach without observing again', () => {
    // Given
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(
      <Sentinel
        onReach={first}
        enabled
      />
    );
    rerender(
      <Sentinel
        onReach={second}
        enabled
      />
    );

    // When
    observers[0].callback([{ isIntersecting: true }]);

    // Then
    expect(observers).toHaveLength(1);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('should observe again with a new observer once it is enabled again', () => {
    // Given
    const { rerender } = render(
      <Sentinel
        onReach={vi.fn()}
        enabled
      />
    );

    // When
    rerender(
      <Sentinel
        onReach={vi.fn()}
        enabled={false}
      />
    );
    rerender(
      <Sentinel
        onReach={vi.fn()}
        enabled
      />
    );

    // Then
    expect(observers).toHaveLength(2);
    expect(observers[0].disconnect).toHaveBeenCalled();
    expect(observers[1].observe).toHaveBeenCalled();
  });
});
