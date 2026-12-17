import type { useTranslate } from '@/hooks/use-translate';
import { getMarkdownFieldLabels } from '@/utils/design-system/markdown-field';
import { describe, expect, it } from 'vitest';

const t = ((key: string) => key) as unknown as ReturnType<typeof useTranslate>;

const LABEL_KEYS = [
  'heading',
  'bold',
  'italic',
  'strikethrough',
  'link',
  'quote',
  'code',
  'image',
  'list',
  'listOrdered',
  'listCheck',
  'askAi',
  'write',
  'preview',
  'viewMode',
  'more',
  'toolbar',
  'addImages',
  'dropImages',
  'uploading',
  'limitWarning',
  'limitExceeded',
  'urlPlaceholder',
];

describe('getMarkdownFieldLabels', () => {
  it('should translate every label of the markdown field', () => {
    // Given / When
    const result = getMarkdownFieldLabels(t);

    // Then
    expect(Object.keys(result).sort()).toEqual([...LABEL_KEYS].sort());
    Object.entries(result).forEach(([key, label]) =>
      expect(label, key).toMatch(/^DesignSystem\.MarkdownField\.\w+$/)
    );
  });

  it('should name the preview control after its translation', () => {
    // Given / When
    const { preview } = getMarkdownFieldLabels(t);

    // Then
    expect(preview).toBe('DesignSystem.MarkdownField.Preview');
  });
});
