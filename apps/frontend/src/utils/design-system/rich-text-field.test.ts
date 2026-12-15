import type { useTranslate } from '@/hooks/use-translate';
import { getRichTextFieldLabels } from '@/utils/design-system/rich-text-field';
import { describe, expect, it } from 'vitest';

const FIVE_MEGABYTES = 5 * 1024 * 1024;

describe('getRichTextFieldLabels', () => {
  const t = ((key: string, values?: Record<string, number>) =>
    values ? `${key}:${JSON.stringify(values)}` : key) as unknown as ReturnType<
    typeof useTranslate
  >;

  it.each([
    {
      label: 'heading',
      format: () => getRichTextFieldLabels(t).heading?.(2),
      expected: 'DesignSystem.RichTextField.Heading:{"level":2}',
    },
    {
      label: 'table size',
      format: () => getRichTextFieldLabels(t).tableSize?.(4, 8),
      expected: 'DesignSystem.RichTextField.TableSize:{"rows":4,"columns":8}',
    },
    {
      label: 'image size limit',
      format: () =>
        getRichTextFieldLabels(t).imageRejectedSize?.(FIVE_MEGABYTES),
      expected: 'DesignSystem.RichTextField.ImageRejectedSize:{"size":5}',
    },
  ])(
    'should pass the values of the $label to its translation',
    ({ format, expected }) => {
      // Given / When
      const result = format();

      // Then
      expect(result).toBe(expected);
    }
  );
});
