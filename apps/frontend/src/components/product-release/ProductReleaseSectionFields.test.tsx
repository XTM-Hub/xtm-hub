import testRender from '@/utils/test/test-render';
import {
  FiligranProduct,
  useActiveUnfinishedEpicsQuery,
} from '@graphql/generated';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FormProvider, useForm } from 'react-hook-form';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProductReleaseFormValues } from './product-release-form.schema';
import { makeSection } from './product-release.fixtures';
import { ProductReleaseSectionFields } from './ProductReleaseSectionFields';

const { uploadSectionImageMock, richTextFieldMock } = vi.hoisted(() => ({
  uploadSectionImageMock:
    vi.fn<(sectionId: string, file: File) => Promise<string>>(),
  richTextFieldMock: vi.fn(),
}));

vi.mock('./product-release-image-upload', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('./product-release-image-upload')>();
  return {
    ...actual,
    uploadProductReleaseSectionImage: uploadSectionImageMock,
  };
});

vi.mock('@filigran/design-system/rich-text-field', () => ({
  RichTextField: ({
    onImageUpload,
    labels,
  }: {
    onImageUpload: (file: File) => Promise<string>;
    labels: { imageRejectedFormat: string };
  }) => {
    richTextFieldMock({ labels });
    return (
      <button
        type="button"
        onClick={() => void onImageUpload(IMAGE)}>
        {UPLOAD}
      </button>
    );
  },
}));

vi.mock('@graphql/generated', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@graphql/generated')>();
  return {
    ...actual,
    useActiveUnfinishedEpicsQuery: vi.fn(),
  };
});

const UPLOAD = 'upload image';
const IMAGE = new File(['x'], 'diagram.png', { type: 'image/png' });
const IMAGE_URL = '/productRelease/images/RG9jdW1lbnQ6N2IyZTNjNGQ';
const SECTION = makeSection(FiligranProduct.Opencti);

const Host = ({
  trackImageUpload,
}: {
  trackImageUpload: <T>(startUpload: () => Promise<T>) => Promise<T>;
}) => {
  const form = useForm<ProductReleaseFormValues>({
    defaultValues: {
      title: '',
      description: '',
      sections: { [SECTION.id]: { description: '', epicIds: [] } },
    },
  });
  return (
    <FormProvider {...form}>
      <ProductReleaseSectionFields
        section={SECTION}
        editable
        trackImageUpload={trackImageUpload}
      />
    </FormProvider>
  );
};

describe('ProductReleaseSectionFields', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useActiveUnfinishedEpicsQuery).mockReturnValue({
      data: { activeUnfinishedEpics: [] },
      isLoading: false,
    } as unknown as ReturnType<typeof useActiveUnfinishedEpicsQuery>);
  });

  it('should upload the image to its section through the upload tracker when an image is added to the editor', async () => {
    // Given
    uploadSectionImageMock.mockResolvedValue(IMAGE_URL);
    const trackImageUpload = vi.fn(<T,>(startUpload: () => Promise<T>) =>
      startUpload()
    );
    testRender(<Host trackImageUpload={trackImageUpload} />);

    // When
    await userEvent.click(screen.getByRole('button', { name: UPLOAD }));

    // Then
    await waitFor(() =>
      expect(uploadSectionImageMock).toHaveBeenCalledExactlyOnceWith(
        SECTION.id,
        IMAGE
      )
    );
    expect(trackImageUpload).toHaveBeenCalledOnce();
  });

  it('should name the accepted formats in the refusal message of the editor when the section field renders', () => {
    // When
    testRender(<Host trackImageUpload={(startUpload) => startUpload()} />);

    // Then
    expect(richTextFieldMock).toHaveBeenCalledWith(
      expect.objectContaining({
        labels: expect.objectContaining({
          imageRejectedFormat: 'ProductRelease.Form.ImageRejectedFormat',
        }),
      })
    );
  });
});
