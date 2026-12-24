import { productReleaseElementId } from '@/components/product-release/product-release.utils';
import { useCallback, useLayoutEffect, useRef } from 'react';

interface ScrollAnchor {
  releaseId: string;
  offsetTop: number;
}

const findScrollContainer = (element: HTMLElement): Element => {
  for (
    let parent = element.parentElement;
    parent;
    parent = parent.parentElement
  ) {
    const { overflowY } = getComputedStyle(parent);
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      parent.scrollHeight > parent.clientHeight
    ) {
      return parent;
    }
  }
  return document.scrollingElement ?? document.documentElement;
};

export const usePrependScrollAnchor = (
  releases: readonly { id: string }[]
): (() => void) => {
  const anchorRef = useRef<ScrollAnchor | null>(null);
  const firstReleaseId = releases[0]?.id;

  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    if (!anchor || anchor.releaseId === firstReleaseId) {
      return;
    }
    anchorRef.current = null;
    const element = document.getElementById(
      productReleaseElementId(anchor.releaseId)
    );
    if (element) {
      findScrollContainer(element).scrollTop +=
        element.offsetTop - anchor.offsetTop;
    }
  }, [firstReleaseId]);

  return useCallback(() => {
    const element = firstReleaseId
      ? document.getElementById(productReleaseElementId(firstReleaseId))
      : null;
    anchorRef.current =
      firstReleaseId && element
        ? { releaseId: firstReleaseId, offsetTop: element.offsetTop }
        : null;
  }, [firstReleaseId]);
};
