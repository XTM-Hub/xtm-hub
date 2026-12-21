import { FileUpload } from 'graphql-upload/processRequest.mjs';
import { describe, expect, it, vi } from 'vitest';
import {
  buildImageUpload,
  buildPendingImageUpload,
  GIF_CONTENT,
  HTML_CONTENT,
  JPEG_CONTENT,
  PNG_CONTENT,
  SVG_CONTENT,
  WEBP_CONTENT,
} from '../../../tests/helper/image-upload.fixture';
import { BadRequestErrorCode } from '../../utils/error/error.code';
import { DocumentUploadsHelper } from './document.uploads.helper';

describe('documentUploadsHelper.assertPictureUploads', () => {
  it.each([undefined, null, []])(
    'should resolve without reading anything when given %j',
    async (uploads) => {
      await expect(
        DocumentUploadsHelper.assertPictureUploads(uploads)
      ).resolves.toBeUndefined();
    }
  );

  it.each([
    ['PNG', PNG_CONTENT, 'image/png'],
    ['JPEG', JPEG_CONTENT, 'image/jpeg'],
    ['GIF', GIF_CONTENT, 'image/gif'],
    ['WebP', WEBP_CONTENT, 'image/webp'],
    ['SVG', SVG_CONTENT, 'image/svg+xml'],
  ])(
    'should resolve when a %s upload matches its declared type',
    async (_name, content, mimetype) => {
      const upload = buildImageUpload({ content, mimetype });

      await expect(
        DocumentUploadsHelper.assertPictureUploads(upload)
      ).resolves.toBeUndefined();
    }
  );

  it('should resolve when every upload of a list matches its declared type', async () => {
    const first = buildImageUpload();
    const second = buildImageUpload({
      content: GIF_CONTENT,
      mimetype: 'image/gif',
    });

    await expect(
      DocumentUploadsHelper.assertPictureUploads([first, second])
    ).resolves.toBeUndefined();
  });

  it('should throw InvalidImageFile when a single upload does not match its declared type', async () => {
    const upload = buildImageUpload({ content: HTML_CONTENT });

    await expect(
      DocumentUploadsHelper.assertPictureUploads(upload)
    ).rejects.toThrow(BadRequestErrorCode.InvalidImageFile);
  });

  it('should throw InvalidImageFile when one upload of a list does not match its declared type', async () => {
    const valid = buildImageUpload();
    const invalid = buildImageUpload({ content: HTML_CONTENT });

    await expect(
      DocumentUploadsHelper.assertPictureUploads([valid, invalid])
    ).rejects.toThrow(BadRequestErrorCode.InvalidImageFile);
  });

  it('should throw InvalidImageFile when the declared type is not a picture type', async () => {
    const upload = buildImageUpload({ mimetype: 'text/html' });

    await expect(
      DocumentUploadsHelper.assertPictureUploads(upload)
    ).rejects.toThrow(BadRequestErrorCode.InvalidImageFile);
  });

  it('should wait for the upload to be received before reading it', async () => {
    const upload = buildImageUpload();
    const createReadStream = vi.spyOn(upload.file, 'createReadStream');
    let release: () => void = () => undefined;
    const pending = new Promise<FileUpload>((resolve) => {
      release = () => resolve(upload.file);
    });

    const call = DocumentUploadsHelper.assertPictureUploads({
      file: upload.file,
      promise: pending,
    });
    await Promise.resolve();
    expect(createReadStream).not.toHaveBeenCalled();
    release();
    await call;

    expect(createReadStream).toHaveBeenCalledOnce();
  });

  it('should refuse a file that is only received after the call, once it arrives', async () => {
    const { upload, receive } = buildPendingImageUpload({
      content: HTML_CONTENT,
    });
    expect(upload.file).toBeUndefined();

    const call = DocumentUploadsHelper.assertPictureUploads(upload);
    receive();

    await expect(call).rejects.toThrow(BadRequestErrorCode.InvalidImageFile);
  });

  it('should accept a matching file that is only received after the call', async () => {
    const { upload, receive } = buildPendingImageUpload();

    const call = DocumentUploadsHelper.assertPictureUploads(upload);
    receive();

    await expect(call).resolves.toBeUndefined();
  });

  it('should refuse an upload that has no file once its promise resolved', async () => {
    // A pending upload never received: its file is unset, whereas its promise is made to resolve
    const { upload: neverReceived } = buildPendingImageUpload();
    const resolvedWithoutFile = {
      ...neverReceived,
      promise: Promise.resolve(buildImageUpload().file),
    };

    await expect(
      DocumentUploadsHelper.assertPictureUploads(resolvedWithoutFile)
    ).rejects.toThrow(BadRequestErrorCode.InvalidImageFile);
  });
});
