import { useActiveAccordionItem } from '@/components/menu/navigation/shared/use-active-accordion-item';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

type Props = { activeKey?: string; collapsed?: boolean };

const renderItem = (initialProps: Props) =>
  renderHook(
    ({ activeKey, collapsed }: Props) =>
      useActiveAccordionItem(activeKey, collapsed),
    { initialProps }
  );

describe('useActiveAccordionItem', () => {
  it('should open the active item on load', () => {
    // When
    const { result } = renderItem({ activeKey: 'opencti' });

    // Then
    expect(result.current[0]).toBe('opencti');
  });

  it('should open no item on load when there is no active one', () => {
    // When
    const { result } = renderItem({});

    // Then
    expect(result.current[0]).toBe('');
  });

  it('should open the item the navigation moves into', () => {
    // Given
    const { result, rerender } = renderItem({ activeKey: 'opencti' });

    // When
    rerender({ activeKey: 'openaev' });

    // Then
    expect(result.current[0]).toBe('openaev');
  });

  it('should keep the open item when the navigation leaves every item', () => {
    // Given
    const { result, rerender } = renderItem({ activeKey: 'opencti' });

    // When
    rerender({ activeKey: undefined });

    // Then
    expect(result.current[0]).toBe('opencti');
  });

  it('should keep the item the user closed closed when the navigation stays inside it', () => {
    // Given
    const { result, rerender } = renderItem({ activeKey: 'opencti' });
    act(() => result.current[1](''));

    // When
    rerender({ activeKey: 'opencti' });

    // Then
    expect(result.current[0]).toBe('');
  });

  it('should open no item on load when the navigation is collapsed', () => {
    // When
    const { result } = renderItem({ activeKey: 'opencti', collapsed: true });

    // Then
    expect(result.current[0]).toBe('');
  });

  it('should close the open item when the navigation collapses', () => {
    // Given
    const { result, rerender } = renderItem({ activeKey: 'opencti' });

    // When
    rerender({ activeKey: 'opencti', collapsed: true });

    // Then
    expect(result.current[0]).toBe('');
  });

  it('should not open the item the navigation moves into while collapsed', () => {
    // Given
    const { result, rerender } = renderItem({ collapsed: true });

    // When
    rerender({ activeKey: 'openaev', collapsed: true });

    // Then
    expect(result.current[0]).toBe('');
  });

  it('should show the active item open when the navigation expands', () => {
    // Given
    const { result, rerender } = renderItem({
      activeKey: 'opencti',
      collapsed: true,
    });

    // When
    rerender({ activeKey: 'opencti', collapsed: false });

    // Then
    expect(result.current[0]).toBe('opencti');
  });
});
