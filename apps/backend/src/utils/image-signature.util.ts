import { Readable } from 'stream';
import { BadRequestErrorCode } from './error/error.code';

// The picture types every upload accepts, whatever the frontend input allows.
export const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/svg+xml',
] as const;

type AllowedImageType = (typeof ALLOWED_IMAGE_TYPES)[number];

// How many leading bytes are read from an upload, never more: 4 KiB. For an SVG, the root element must start within
// them; a first comment or doctype that long is not met in a real picture, and an upload without a root there is refused.
export const IMAGE_PEEK_SIZE = 4 * 1024;

const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);
const JPEG_SIGNATURE = Buffer.from([0xff, 0xd8, 0xff]);
const GIF87A_SIGNATURE = Buffer.from('GIF87a', 'latin1');
const GIF89A_SIGNATURE = Buffer.from('GIF89a', 'latin1');
const RIFF_SIGNATURE = Buffer.from('RIFF', 'latin1');
const WEBP_SIGNATURE = Buffer.from('WEBP', 'latin1');
const WEBP_FORMAT_OFFSET = 8;

const UTF16LE_BOM = Buffer.from([0xff, 0xfe]);
const UTF16BE_BOM = Buffer.from([0xfe, 0xff]);
const BOM = 0xfeff;
const XML_WHITESPACE = new Set([' ', '\t', '\n', '\r']);
const DOCTYPE_KEYWORD = '<!DOCTYPE';
const SVG_ROOT_NAME = 'svg';

const startsWithBytes = (head: Buffer, signature: Buffer, offset = 0) =>
  head.length >= offset + signature.length &&
  head.subarray(offset, offset + signature.length).equals(signature);

const skipWhitespace = (text: string, from: number): number => {
  let position = from;
  while (position < text.length && XML_WHITESPACE.has(text.charAt(position))) {
    position += 1;
  }
  return position;
};

// Position after `closing`, looked for from `from`, or -1 when the head is cut before it.
const findAfter = (text: string, closing: string, from: number): number => {
  const end = text.indexOf(closing, from);
  return end === -1 ? -1 : end + closing.length;
};

// End of a `<!DOCTYPE ...>` or -1 when the head is cut before. A `>` or a `]` only closes something outside a quoted
// value, and, inside the `[ ... ]` internal subset, outside a comment or a processing instruction.
const findDoctypeEnd = (text: string, from: number): number => {
  let inSubset = false;
  let position = from;
  while (position < text.length) {
    const char = text.charAt(position);
    let next = position + 1;
    if (char === '"' || char === "'") {
      next = findAfter(text, char, position + 1);
    } else if (inSubset && text.startsWith('<!--', position)) {
      next = findAfter(text, '-->', position + 4);
    } else if (inSubset && text.startsWith('<?', position)) {
      next = findAfter(text, '?>', position + 2);
    } else if (char === '[') {
      inSubset = true;
    } else if (char === ']') {
      inSubset = false;
    } else if (char === '>' && !inSubset) {
      return position + 1;
    }
    if (next === -1) return -1;
    position = next;
  }
  return -1;
};

// A doctype is only part of an SVG when it names `svg` as the root, as XML is case-sensitive.
const skipDoctype = (text: string, position: number): number => {
  const keywordEnd = position + DOCTYPE_KEYWORD.length;
  const nameStart = skipWhitespace(text, keywordEnd);
  const nameEnd = nameStart + SVG_ROOT_NAME.length;
  const afterName = text.charAt(nameEnd);
  if (
    nameStart === keywordEnd ||
    !text.startsWith(SVG_ROOT_NAME, nameStart) ||
    !(afterName === '>' || afterName === '[' || XML_WHITESPACE.has(afterName))
  ) {
    return -1;
  }
  return findDoctypeEnd(text, nameEnd);
};

// Position after one XML prolog item (declaration, comment or doctype) starting at `position`, or -1 when none starts there.
const skipPrologItem = (text: string, position: number): number => {
  if (text.startsWith('<?xml', position)) {
    return findAfter(text, '?>', position);
  }
  if (text.startsWith('<!--', position)) {
    return findAfter(text, '-->', position + 4);
  }
  if (text.startsWith(DOCTYPE_KEYWORD, position)) {
    return skipDoctype(text, position);
  }
  return -1;
};

// The head as text: UTF-16 when it starts with a UTF-16 BOM, UTF-8 otherwise (a UTF-8 BOM is skipped by the scan).
const decodeHead = (head: Buffer): string => {
  if (startsWithBytes(head, UTF16LE_BOM)) {
    return head.subarray(UTF16LE_BOM.length).toString('utf16le');
  }
  if (startsWithBytes(head, UTF16BE_BOM)) {
    const body = head.subarray(UTF16BE_BOM.length);
    // swap16 works in place and needs an even length: swap a copy
    const evenCopy = Buffer.from(
      body.subarray(0, body.length - (body.length % 2))
    );
    return evenCopy.swap16().toString('utf16le');
  }
  return head.toString('utf8');
};

// SVG has no magic bytes: it is XML whose root element is `<svg`, after an optional BOM, prolog, comments and doctype.
// The scan only sees the first IMAGE_PEEK_SIZE bytes: a longer prolog fails closed.
const isSvg = (head: Buffer): boolean => {
  const text = decodeHead(head);
  let position = text.charCodeAt(0) === BOM ? 1 : 0;
  for (;;) {
    position = skipWhitespace(text, position);
    const next = skipPrologItem(text, position);
    if (next === -1) break;
    position = next;
  }
  if (!text.startsWith('<svg', position)) return false;
  const following = text[position + 4];
  return (
    following !== undefined &&
    (following === '>' || following === '/' || XML_WHITESPACE.has(following))
  );
};

export const detectImageType = (head: Buffer): AllowedImageType | null => {
  if (startsWithBytes(head, PNG_SIGNATURE)) return 'image/png';
  if (startsWithBytes(head, JPEG_SIGNATURE)) return 'image/jpeg';
  if (
    startsWithBytes(head, GIF87A_SIGNATURE) ||
    startsWithBytes(head, GIF89A_SIGNATURE)
  ) {
    return 'image/gif';
  }
  if (
    startsWithBytes(head, RIFF_SIGNATURE) &&
    startsWithBytes(head, WEBP_SIGNATURE, WEBP_FORMAT_OFFSET)
  ) {
    return 'image/webp';
  }
  if (isSvg(head)) return 'image/svg+xml';
  return null;
};

const isAllowedImageType = (type: string): type is AllowedImageType =>
  (ALLOWED_IMAGE_TYPES as readonly string[]).includes(type);

// Reads the first IMAGE_PEEK_SIZE bytes and destroys the stream, so a valid picture is never loaded in memory.
// Each chunk is cut to what is still needed before it is kept: the result copies at most IMAGE_PEEK_SIZE bytes and
// never keeps a bigger chunk alive.
const readHead = async (stream: Readable): Promise<Buffer> => {
  const chunks: Buffer[] = [];
  let length = 0;
  try {
    for await (const chunk of stream) {
      const data: Buffer | string = chunk;
      const buffer = typeof data === 'string' ? Buffer.from(data) : data;
      const needed = buffer.subarray(0, IMAGE_PEEK_SIZE - length);
      chunks.push(needed);
      length += needed.length;
      if (length >= IMAGE_PEEK_SIZE) break;
    }
  } finally {
    stream.destroy();
  }
  return Buffer.concat(chunks, length);
};

/**
 * Throws InvalidImageFile unless the first bytes of the upload are a picture of the type it declares.
 * The upload stream can be created again afterwards to store the file.
 */
export const assertImageMatchesDeclaredType = async (file: {
  createReadStream: () => Readable;
  mimetype: string;
}): Promise<void> => {
  // The declared type must be exactly one of the allowed ones: no case folding, no parameter, no padding
  const declaredType = file.mimetype;
  if (!isAllowedImageType(declaredType)) {
    throw new Error(BadRequestErrorCode.InvalidImageFile);
  }
  const head = await readHead(file.createReadStream());
  if (detectImageType(head) !== declaredType) {
    throw new Error(BadRequestErrorCode.InvalidImageFile);
  }
};
