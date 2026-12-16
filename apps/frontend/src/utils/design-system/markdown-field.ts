import type { useTranslate } from '@/hooks/use-translate';
import type { MarkdownFieldLabels } from '@filigran/design-system';

// The design system names its own controls and messages in English unless given these.
export const getMarkdownFieldLabels = (
  t: ReturnType<typeof useTranslate>
): Partial<MarkdownFieldLabels> => ({
  heading: t('DesignSystem.MarkdownField.Heading'),
  bold: t('DesignSystem.MarkdownField.Bold'),
  italic: t('DesignSystem.MarkdownField.Italic'),
  strikethrough: t('DesignSystem.MarkdownField.Strikethrough'),
  link: t('DesignSystem.MarkdownField.Link'),
  quote: t('DesignSystem.MarkdownField.Quote'),
  code: t('DesignSystem.MarkdownField.Code'),
  image: t('DesignSystem.MarkdownField.Image'),
  list: t('DesignSystem.MarkdownField.List'),
  listOrdered: t('DesignSystem.MarkdownField.ListOrdered'),
  listCheck: t('DesignSystem.MarkdownField.ListCheck'),
  askAi: t('DesignSystem.MarkdownField.AskAi'),
  write: t('DesignSystem.MarkdownField.Write'),
  preview: t('DesignSystem.MarkdownField.Preview'),
  viewMode: t('DesignSystem.MarkdownField.ViewMode'),
  more: t('DesignSystem.MarkdownField.More'),
  toolbar: t('DesignSystem.MarkdownField.Toolbar'),
  addImages: t('DesignSystem.MarkdownField.AddImages'),
  dropImages: t('DesignSystem.MarkdownField.DropImages'),
  uploading: t('DesignSystem.MarkdownField.Uploading'),
  limitWarning: t('DesignSystem.MarkdownField.LimitWarning'),
  limitExceeded: t('DesignSystem.MarkdownField.LimitExceeded'),
  urlPlaceholder: t('DesignSystem.MarkdownField.UrlPlaceholder'),
});
