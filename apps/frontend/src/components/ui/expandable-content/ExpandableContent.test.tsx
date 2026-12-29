import testRender from '@/utils/test/test-render';
import { act, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExpandableContent } from './ExpandableContent';

const TITLE = 'Release notes';
const BODY = 'The whole content';
const ANALYTICS_ID = 'release_item_toggle';
const CLIENT_HEIGHT = 84;
const CUT_SCROLL_HEIGHT = 300;
const FADE_MASK_CLASS =
  '[mask-image:linear-gradient(to_bottom,black_calc(100%-35px),transparent)]';

let scrollHeight = CLIENT_HEIGHT;
let clientWidth = 400;
let resizeCallbacks: (() => void)[] = [];
const originalResizeObserver = globalThis.ResizeObserver;

const renderContent = (
  props: Partial<ComponentProps<typeof ExpandableContent>> = {}
) =>
  testRender(
    <ExpandableContent
      title={TITLE}
      toggleAnalyticsId={ANALYTICS_ID}
      {...props}>
      {props.children ?? BODY}
    </ExpandableContent>
  );

const region = () => screen.getByText(BODY).closest('[id]');

describe('ExpandableContent', () => {
  beforeEach(() => {
    scrollHeight = CLIENT_HEIGHT;
    clientWidth = 400;
    resizeCallbacks = [];
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
      configurable: true,
      get: () => scrollHeight,
    });
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      get: () => clientWidth,
    });
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
      configurable: true,
      get: () => CLIENT_HEIGHT,
    });
    globalThis.ResizeObserver = class {
      constructor(callback: () => void) {
        resizeCallbacks.push(callback);
      }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    } as unknown as typeof ResizeObserver;
  });

  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollHeight');
    Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight');
    Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth');
    globalThis.ResizeObserver = originalResizeObserver;
  });

  it('should show the title in a heading of the requested level, h3 by default', () => {
    // When
    renderContent();

    // Then
    expect(
      screen.getByRole('heading', { level: 3, name: TITLE })
    ).toBeVisible();
  });

  it('should use the heading level given', () => {
    // When
    renderContent({ level: 'h2' });

    // Then
    expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument();
  });

  it('should show the meta and the actions next to the title', () => {
    // When
    renderContent({
      meta: <span>Draft</span>,
      actions: <button type="button">Update</button>,
    });

    // Then
    expect(screen.getByText('Draft')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Update' })).toBeInTheDocument();
  });

  describe('when the content fits in four lines', () => {
    it('should show the whole content, neither inert nor faded, with no toggle', () => {
      // When
      renderContent();

      // Then
      expect(region()).not.toHaveAttribute('inert');
      expect(region()).not.toHaveClass(FADE_MASK_CLASS);
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });
  });

  describe('when the content is cut', () => {
    beforeEach(() => {
      scrollHeight = CUT_SCROLL_HEIGHT;
    });

    it('should cut the content at four lines, fade it and make it inert', () => {
      // When
      renderContent();

      // Then
      expect(region()).toHaveClass('max-h-[4lh]', 'overflow-hidden');
      expect(region()).toHaveClass(FADE_MASK_CLASS);
      expect(region()).toHaveAttribute('inert');
      expect(
        screen.getByRole('button', { name: `SeeMore ${TITLE}` })
      ).toHaveAttribute('aria-expanded', 'false');
    });

    it('should link the toggle to the content region', () => {
      // When
      renderContent();

      // Then
      expect(screen.getByRole('button')).toHaveAttribute(
        'aria-controls',
        region()?.id
      );
    });

    it('should show the whole content and "See less" once expanded', async () => {
      // Given
      const { user } = renderContent();

      // When
      await user.click(
        screen.getByRole('button', { name: `SeeMore ${TITLE}` })
      );

      // Then
      expect(region()).not.toHaveClass('max-h-[4lh]');
      expect(region()).not.toHaveAttribute('inert');
      expect(
        screen.getByRole('button', { name: `SeeLess ${TITLE}` })
      ).toHaveAttribute('aria-expanded', 'true');
    });

    it('should give the expanded and cut states to a content function', async () => {
      // Given
      const { user } = renderContent({
        children: ({ expanded, cut }) =>
          `${expanded ? 'open' : 'closed'} ${cut ? 'cut' : 'whole'}`,
      });
      expect(screen.getByText('closed cut')).toBeInTheDocument();

      // When
      await user.click(screen.getByRole('button'));

      // Then
      expect(screen.getByText('open cut')).toBeInTheDocument();
    });

    it('should move the focus to the toggle when it collapses with the focus inside the content', async () => {
      // Given
      const { user } = renderContent({
        children: <button type="button">Inside</button>,
      });
      await user.click(
        screen.getByRole('button', { name: `SeeMore ${TITLE}` })
      );
      screen.getByRole('button', { name: 'Inside' }).focus();
      const toggle = screen.getByRole('button', { name: `SeeLess ${TITLE}` });

      // When
      await user.click(toggle);

      // Then
      expect(toggle).toHaveFocus();
    });

    it('should carry the analytics id of the toggle', () => {
      // When
      renderContent();

      // Then
      expect(screen.getByRole('button')).toHaveAttribute(
        'data-analytics-id',
        ANALYTICS_ID
      );
    });
  });

  it('should be expanded at mount when defaultExpanded is set', () => {
    // When
    renderContent({ defaultExpanded: true });

    // Then
    expect(
      screen.getByRole('button', { name: `SeeLess ${TITLE}` })
    ).toBeVisible();
  });

  it('should cut the content once a resize makes it overflow, and keep it cut after', () => {
    // Given
    renderContent();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();

    // When
    scrollHeight = CUT_SCROLL_HEIGHT;
    act(() => resizeCallbacks.forEach((callback) => callback()));

    // Then
    expect(region()).toHaveClass(FADE_MASK_CLASS);
    expect(screen.getByRole('button')).toBeVisible();

    // When
    scrollHeight = CLIENT_HEIGHT;
    act(() => resizeCallbacks.forEach((callback) => callback()));

    // Then
    expect(screen.getByRole('button')).toBeVisible();
  });

  it('should show the fade and the toggle right after the first render', () => {
    // Given
    scrollHeight = CUT_SCROLL_HEIGHT;

    // When
    act(() => {
      renderContent();
    });

    // Then
    expect(region()).toHaveClass(FADE_MASK_CLASS);
    expect(screen.getByRole('button')).toBeVisible();
  });

  it('should measure afresh when the width changes, so widening the region lifts the cut', () => {
    // Given
    scrollHeight = CUT_SCROLL_HEIGHT;
    renderContent();
    expect(region()).toHaveClass(FADE_MASK_CLASS);

    // When
    clientWidth = 900;
    scrollHeight = CLIENT_HEIGHT;
    act(() => resizeCallbacks.forEach((callback) => callback()));

    // Then
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(region()).not.toHaveClass(FADE_MASK_CLASS);
    expect(region()).not.toHaveAttribute('inert');
  });

  it('should measure the content without a ResizeObserver', () => {
    // Given
    globalThis.ResizeObserver = undefined as unknown as typeof ResizeObserver;
    scrollHeight = CUT_SCROLL_HEIGHT;

    // When
    renderContent();

    // Then
    expect(screen.getByRole('button')).toBeVisible();
  });
});
