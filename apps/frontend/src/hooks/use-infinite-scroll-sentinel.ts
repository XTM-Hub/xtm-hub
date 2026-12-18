import { RefCallback, useCallback, useEffect, useRef } from 'react';

export const useInfiniteScrollSentinel = (
  onReach: () => void,
  enabled: boolean
): RefCallback<HTMLElement> => {
  const onReachRef = useRef(onReach);
  const observerRef = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    onReachRef.current = onReach;
  });

  useEffect(() => () => observerRef.current?.disconnect(), []);

  return useCallback(
    (element: HTMLElement | null) => {
      observerRef.current?.disconnect();
      observerRef.current = null;
      if (!element || !enabled || typeof IntersectionObserver === 'undefined') {
        return;
      }
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          onReachRef.current();
        }
      });
      observer.observe(element);
      observerRef.current = observer;
    },
    [enabled]
  );
};
