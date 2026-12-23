import type { useTranslate } from '@/hooks/use-translate';
import { describe, expect, it } from 'vitest';
import {
  getProductReleaseImageRejectionMessage,
  type ProductReleaseImageRejectionReason,
} from './product-release-image-upload';

describe('getProductReleaseImageRejectionMessage', () => {
  const t = ((key: string, values?: { size?: number }) =>
    values?.size === undefined
      ? key
      : `${key}:${values.size}`) as unknown as ReturnType<typeof useTranslate>;

  it.each([
    {
      reason: 'accept',
      expected: 'ProductRelease.Form.ImageRejectedFormat',
    },
    {
      reason: 'maxSize',
      expected: 'DesignSystem.RichTextField.ImageRejectedSize:5',
    },
    {
      reason: 'maxLength',
      expected: 'Error.Server.PRODUCT_RELEASE_DESCRIPTION_TOO_LONG',
    },
    {
      reason: 'upload',
      expected: 'DesignSystem.RichTextField.ImageRejectedUpload',
    },
  ] satisfies {
    reason: ProductReleaseImageRejectionReason;
    expected: string;
  }[])(
    'should answer its message when the refusal reason is $reason',
    ({ reason, expected }) => {
      // When
      const message = getProductReleaseImageRejectionMessage(t, reason);

      // Then
      expect(message).toBe(expected);
    }
  );
});
