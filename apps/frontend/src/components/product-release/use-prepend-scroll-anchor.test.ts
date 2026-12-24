import { productReleaseElementId } from '@/components/product-release/product-release.utils';
import { usePrependScrollAnchor } from '@/components/product-release/use-prepend-scroll-anchor';
import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

const SHARED_RELEASE_ID = 'shared-release';
const NEWER_RELEASE_ID = 'newer-release';
const ANCHOR_TOP = 120;
const PREPENDED_HEIGHT = 480;
const INITIAL_SCROLL_TOP = 300;

const withScrollTop = (element: Element) => {
  let scrollTop = INITIAL_SCROLL_TOP;
  Object.defineProperty(element, 'scrollTop', {
    configurable: true,
    get: () => scrollTop,
    set: (value: number) => {
      scrollTop = value;
    },
  });
  return element;
};

const givenScrollableContainer = () => {
  const container = document.createElement('div');
  container.style.overflowY = 'auto';
  Object.defineProperty(container, 'scrollHeight', { value: 2000 });
  Object.defineProperty(container, 'clientHeight', { value: 500 });
  document.body.appendChild(container);
  return { container, scroller: withScrollTop(container) };
};

const givenPageScroll = () => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  return {
    container,
    scroller: withScrollTop(
      document.scrollingElement ?? document.documentElement
    ),
  };
};

const givenRelease = (
  container: HTMLElement,
  releaseId: string,
  offsetTop: number
) => {
  const element = document.createElement('li');
  element.id = productReleaseElementId(releaseId);
  Object.defineProperty(element, 'offsetTop', {
    configurable: true,
    value: offsetTop,
  });
  container.prepend(element);
  return element;
};

describe('usePrependScrollAnchor', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    Reflect.deleteProperty(
      document.scrollingElement ?? document.documentElement,
      'scrollTop'
    );
  });

  it.each([
    { scrolled: 'a scrollable container', given: givenScrollableContainer },
    { scrolled: 'the page', given: givenPageScroll },
  ])(
    'should keep the first release in place when newer releases are added above it and $scrolled scrolls',
    ({ given }) => {
      // Given
      const { container, scroller } = given();
      const sharedRelease = givenRelease(
        container,
        SHARED_RELEASE_ID,
        ANCHOR_TOP
      );
      const { result, rerender } = renderHook(
        ({ releases }) => usePrependScrollAnchor(releases),
        { initialProps: { releases: [{ id: SHARED_RELEASE_ID }] } }
      );
      result.current();

      // When
      givenRelease(container, NEWER_RELEASE_ID, ANCHOR_TOP);
      Object.defineProperty(sharedRelease, 'offsetTop', {
        value: ANCHOR_TOP + PREPENDED_HEIGHT,
      });
      rerender({
        releases: [{ id: NEWER_RELEASE_ID }, { id: SHARED_RELEASE_ID }],
      });

      // Then
      expect(scroller.scrollTop).toBe(INITIAL_SCROLL_TOP + PREPENDED_HEIGHT);
    }
  );
});
