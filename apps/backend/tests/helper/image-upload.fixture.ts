import { FileUpload } from 'graphql-upload/processRequest.mjs';
import { Readable } from 'stream';
import { Upload } from '../../src/modules/document/document.uploads.helper';

// The leading bytes of a real picture of each type, and of a page that is not a picture.
export const PNG_CONTENT = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
export const JPEG_CONTENT = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
export const GIF87_CONTENT = Buffer.from('GIF87a\x01\x00\x01\x00', 'latin1');
export const GIF_CONTENT = Buffer.from('GIF89a\x01\x00\x01\x00', 'latin1');
export const WEBP_CONTENT = Buffer.concat([
  Buffer.from('RIFF', 'latin1'),
  Buffer.from([0x24, 0x00, 0x00, 0x00]),
  Buffer.from('WEBPVP8 ', 'latin1'),
]);
export const SVG_CONTENT = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>'
);
export const HTML_CONTENT = Buffer.from(
  '<html><body>not a picture</body></html>'
);

// An upload as the multipart middleware gives it: a file whose stream can be created again, and its promise.
export const buildImageUpload = ({
  content = PNG_CONTENT,
  mimetype = 'image/png',
  filename = 'picture.png',
}: {
  content?: Buffer;
  mimetype?: string;
  filename?: string;
} = {}) => {
  const file: FileUpload = {
    filename,
    mimetype,
    encoding: '7bit',
    createReadStream: () => Readable.from(content),
  };
  return { file, promise: Promise.resolve(file) };
};

// An upload as the real Upload instance is while its file part is still being received: `file` is set, and `promise`
// resolved, only once `receive` is called.
export const buildPendingImageUpload = (
  options: Parameters<typeof buildImageUpload>[0] = {}
) => {
  const received = buildImageUpload(options);
  let resolvePromise: (file: FileUpload) => void = () => {};
  const promise = new Promise<FileUpload>((resolve) => {
    resolvePromise = resolve;
  });
  const pending: { file?: FileUpload; promise: Promise<FileUpload> } = {
    file: undefined,
    promise,
  };
  const receive = () => {
    pending.file = received.file;
    resolvePromise(received.file);
  };
  // The Upload interface of the app says the file is always set, the real instance only sets it on receipt
  return { upload: pending as Upload, receive };
};
