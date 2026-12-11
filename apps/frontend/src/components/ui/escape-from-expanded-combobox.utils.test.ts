import { describe, expect, it } from 'vitest';
import { isEscapeFromExpandedCombobox } from './escape-from-expanded-combobox.utils';

const escapeFrom = (target: EventTarget) => {
  const event = new KeyboardEvent('keydown', { key: 'Escape' });
  Object.defineProperty(event, 'target', { value: target });
  return event;
};

const buildElement = (attributes: Record<string, string>) => {
  const element = document.createElement('input');
  Object.entries(attributes).forEach(([name, value]) =>
    element.setAttribute(name, value)
  );
  return element;
};

describe('isEscapeFromExpandedCombobox', () => {
  it('should be true when Escape comes from an expanded combobox', () => {
    // Given
    const combobox = buildElement({
      role: 'combobox',
      'aria-expanded': 'true',
    });

    // When / Then
    expect(isEscapeFromExpandedCombobox(escapeFrom(combobox))).toBe(true);
  });

  it('should be false when the combobox is collapsed', () => {
    // Given
    const combobox = buildElement({
      role: 'combobox',
      'aria-expanded': 'false',
    });

    // When / Then
    expect(isEscapeFromExpandedCombobox(escapeFrom(combobox))).toBe(false);
  });

  it('should be false when Escape comes from a plain input', () => {
    // Given
    const input = buildElement({ type: 'text' });

    // When / Then
    expect(isEscapeFromExpandedCombobox(escapeFrom(input))).toBe(false);
  });

  it('should be false when the target is not an element', () => {
    // When / Then
    expect(isEscapeFromExpandedCombobox(escapeFrom(window))).toBe(false);
  });
});
