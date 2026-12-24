import type { useTranslate } from '@/hooks/use-translate';
import { requestGraphqlWithUploads } from '@/lib/graphql-upload-client';
import {
  UploadProductReleaseMarketingImageDocument,
  type UploadProductReleaseMarketingImageMutation,
  type UploadProductReleaseMarketingImageMutationVariables,
  UploadProductReleaseSectionImageDocument,
  type UploadProductReleaseSectionImageMutation,
  type UploadProductReleaseSectionImageMutationVariables,
} from '@graphql/generated';

const BytesPerMegabyte = 1024 * 1024;

const ProductReleaseImageMaxSizeInMegabytes = 5;

export const ProductReleaseImageAcceptTypes = 'image/png,image/jpeg,image/gif';

export const ProductReleaseImageMaxSize =
  ProductReleaseImageMaxSizeInMegabytes * BytesPerMegabyte;

export type ProductReleaseImageRejectionReason =
  'accept' | 'maxSize' | 'upload' | 'maxLength';

export const getProductReleaseImageRejectionMessage = (
  t: ReturnType<typeof useTranslate>,
  reason: ProductReleaseImageRejectionReason
): string => {
  switch (reason) {
    case 'accept':
      return t('ProductRelease.Form.ImageRejectedFormat');
    case 'maxSize':
      return t('DesignSystem.RichTextField.ImageRejectedSize', {
        size: ProductReleaseImageMaxSizeInMegabytes,
      });
    case 'maxLength':
      return t('Error.Server.PRODUCT_RELEASE_DESCRIPTION_TOO_LONG');
    case 'upload':
      return t('DesignSystem.RichTextField.ImageRejectedUpload');
  }
};

export type TrackImageUpload = <T>(startUpload: () => Promise<T>) => Promise<T>;

export const uploadProductReleaseSectionImage = async (
  sectionId: string,
  file: File
): Promise<string> => {
  const { uploadProductReleaseSectionImage: url } =
    await requestGraphqlWithUploads<
      UploadProductReleaseSectionImageMutation,
      UploadProductReleaseSectionImageMutationVariables
    >(
      UploadProductReleaseSectionImageDocument,
      { id: sectionId, document: null },
      { document: file }
    );
  return url;
};

export const uploadProductReleaseMarketingImage = async (
  productReleaseId: string,
  file: File
): Promise<string> => {
  const { uploadProductReleaseMarketingImage: url } =
    await requestGraphqlWithUploads<
      UploadProductReleaseMarketingImageMutation,
      UploadProductReleaseMarketingImageMutationVariables
    >(
      UploadProductReleaseMarketingImageDocument,
      { id: productReleaseId, document: null },
      { document: file }
    );
  return url;
};
