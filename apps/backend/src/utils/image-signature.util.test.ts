import { Readable } from 'stream';
import { describe, expect, it } from 'vitest';
import {
  GIF87_CONTENT,
  GIF_CONTENT,
  HTML_CONTENT,
  JPEG_CONTENT,
  PNG_CONTENT,
  SVG_CONTENT,
  WEBP_CONTENT,
} from '../../tests/helper/image-upload.fixture';
import { BadRequestErrorCode } from './error/error.code';
import {
  ALLOWED_IMAGE_TYPES,
  assertImageMatchesDeclaredType,
  detectImageType,
  IMAGE_PEEK_SIZE,
} from './image-signature.util';

const utf16le = (text: string) =>
  Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, 'utf16le')]);
const utf16be = (text: string) =>
  Buffer.concat([
    Buffer.from([0xfe, 0xff]),
    Buffer.from(text, 'utf16le').swap16(),
  ]);
const SVG_TEXT = '<svg xmlns="http://www.w3.org/2000/svg"></svg>';
const SVG_WITH_PROLOG_TEXT = `<?xml version="1.0" encoding="UTF-16"?>\n${SVG_TEXT}`;
// A comment long enough to push the root element past the bytes that are read
const LONG_COMMENT = `<!-- ${'x'.repeat(IMAGE_PEEK_SIZE)} -->`;
const HALF_PEEK_SIZE = IMAGE_PEEK_SIZE / 2;
// A comment of exactly `length` characters, to place the root element at a chosen offset
const commentOfLength = (length: number) =>
  `<!--${'x'.repeat(length - '<!---->'.length)}-->`;

const aFile = (content: Buffer | Readable, mimetype: string) => ({
  createReadStream: () =>
    content instanceof Readable ? content : Readable.from([content]),
  mimetype,
});

const INVALID_IMAGE_FILE = new Error(BadRequestErrorCode.InvalidImageFile);

describe('detectImageType', () => {
  it.each([
    ['PNG', PNG_CONTENT, 'image/png'],
    ['JPEG', JPEG_CONTENT, 'image/jpeg'],
    ['GIF87a', GIF87_CONTENT, 'image/gif'],
    ['GIF89a', GIF_CONTENT, 'image/gif'],
    ['WebP', WEBP_CONTENT, 'image/webp'],
    ['SVG', SVG_CONTENT, 'image/svg+xml'],
    [
      'SVG after a BOM, an xml prolog and a comment',
      Buffer.from(
        '﻿  <?xml version="1.0" encoding="UTF-8"?>\n<!-- made by hand -->\n<svg\n viewBox="0 0 1 1">'
      ),
      'image/svg+xml',
    ],
    [
      'SVG after a doctype with an internal subset',
      Buffer.from(
        '<?xml version="1.0"?><!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd" [ <!ENTITY a "b"> ]><svg>'
      ),
      'image/svg+xml',
    ],
    [
      'SVG after a doctype whose entity value holds brackets',
      Buffer.from('<!DOCTYPE svg [<!ENTITY x "a]b[c>d">]><svg>'),
      'image/svg+xml',
    ],
    [
      'SVG after a doctype whose internal subset holds a comment and a processing instruction',
      Buffer.from(
        "<!DOCTYPE svg [ <!-- ] > --> <?pi ] > ?> <!ENTITY a 'b]'> ]><svg>"
      ),
      'image/svg+xml',
    ],
    ['UTF-16LE SVG', utf16le(SVG_TEXT), 'image/svg+xml'],
    [
      'UTF-16LE SVG with an xml prolog',
      utf16le(SVG_WITH_PROLOG_TEXT),
      'image/svg+xml',
    ],
    ['UTF-16BE SVG', utf16be(SVG_TEXT), 'image/svg+xml'],
    [
      'UTF-16BE SVG with an xml prolog',
      utf16be(SVG_WITH_PROLOG_TEXT),
      'image/svg+xml',
    ],
    [
      'SVG with a closing bracket right after the tag name',
      Buffer.from('<svg>'),
      'image/svg+xml',
    ],
  ])(
    'should detect %s when its leading bytes are given',
    (_name, head, expected) => {
      expect(detectImageType(head)).toBe(expected);
    }
  );

  it.each([
    ['an empty buffer', Buffer.alloc(0)],
    ['a PNG signature cut short', PNG_CONTENT.subarray(0, 4)],
    [
      'a RIFF container that is not WebP',
      Buffer.from('RIFF\x24\x00\x00\x00WAVEfmt ', 'latin1'),
    ],
    ['an html page', HTML_CONTENT],
    ['an svg-looking tag name', Buffer.from('<svgfoo>')],
    ['an svg tag cut after its name', Buffer.from('<svg')],
    ['an svg tag inside an html page', Buffer.from('<html><svg></svg></html>')],
    ['an unterminated xml prolog', Buffer.from('<?xml version="1.0"')],
    ['an unterminated comment', Buffer.from('<!-- <svg>')],
    ['an unterminated doctype', Buffer.from('<!DOCTYPE svg [ <svg>')],
    ['a text that mentions svg later', Buffer.from('hello <svg>')],
    [
      'an html doctype hiding an svg tag in a quoted entity value',
      Buffer.from('<!DOCTYPE html [<!ENTITY x "]><svg>">]><html/>'),
    ],
    [
      'an svg doctype followed by an html root',
      Buffer.from('<!DOCTYPE svg [<!ENTITY x "]><svg>">]><html/>'),
    ],
    [
      'an html doctype followed by an svg root',
      Buffer.from('<!DOCTYPE html><svg>'),
    ],
    ['a doctype named in upper case', Buffer.from('<!DOCTYPE SVG><svg>')],
    ['a doctype without a name', Buffer.from('<!DOCTYPE><svg>')],
    ['a UTF-16LE html page', utf16le('<html><body></body></html>')],
    ['a UTF-16BE html page', utf16be('<html><body></body></html>')],
    ['a UTF-16LE text with a lone BOM', Buffer.from([0xff, 0xfe])],
  ])('should return null when given %s', (_name, head) => {
    expect(detectImageType(head)).toBeNull();
  });
});

describe('assertImageMatchesDeclaredType', () => {
  it.each([
    ['image/png', PNG_CONTENT],
    ['image/jpeg', JPEG_CONTENT],
    ['image/gif', GIF_CONTENT],
    ['image/webp', WEBP_CONTENT],
    ['image/svg+xml', SVG_CONTENT],
  ])(
    'should resolve when the bytes match the declared type %s',
    async (declaredType, head) => {
      await expect(
        assertImageMatchesDeclaredType(aFile(head, declaredType))
      ).resolves.toBeUndefined();
    }
  );

  it('should cover every allowed picture type in the match dataset', () => {
    expect([...ALLOWED_IMAGE_TYPES]).toEqual([
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'image/svg+xml',
    ]);
  });

  it('should resolve for an SVG with a BOM and an xml prolog', async () => {
    const svg = Buffer.from(
      '﻿<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg"></svg>'
    );

    await expect(
      assertImageMatchesDeclaredType(aFile(svg, 'image/svg+xml'))
    ).resolves.toBeUndefined();
  });

  it.each([
    ['a JPEG declared as PNG', JPEG_CONTENT, 'image/png'],
    ['a PNG declared as JPEG', PNG_CONTENT, 'image/jpeg'],
    ['a PNG declared as SVG', PNG_CONTENT, 'image/svg+xml'],
    ['an SVG declared as PNG', SVG_CONTENT, 'image/png'],
    ['an html page declared as image/png', HTML_CONTENT, 'image/png'],
    ['an html page declared as image/svg+xml', HTML_CONTENT, 'image/svg+xml'],
  ])('should reject %s', async (_name, head, declaredType) => {
    await expect(
      assertImageMatchesDeclaredType(aFile(head, declaredType))
    ).rejects.toThrow(INVALID_IMAGE_FILE);
  });

  it.each([
    ['an empty file', Buffer.alloc(0)],
    ['a file shorter than a signature', Buffer.from([0x89, 0x50])],
  ])('should reject %s', async (_name, head) => {
    await expect(
      assertImageMatchesDeclaredType(aFile(head, 'image/png'))
    ).rejects.toThrow(INVALID_IMAGE_FILE);
  });

  it.each([
    'text/html',
    'application/pdf',
    'image/bmp',
    '',
    'image/',
    'IMAGE/PNG',
    'image/png; charset=binary',
    ' image/png',
    'image/png\r\n',
  ])(
    'should reject the declared type %j even when the bytes are a picture',
    async (declaredType) => {
      await expect(
        assertImageMatchesDeclaredType(aFile(PNG_CONTENT, declaredType))
      ).rejects.toThrow(INVALID_IMAGE_FILE);
    }
  );

  it('should resolve for a UTF-16 SVG declared as image/svg+xml', async () => {
    await expect(
      assertImageMatchesDeclaredType(
        aFile(utf16le(SVG_WITH_PROLOG_TEXT), 'image/svg+xml')
      )
    ).resolves.toBeUndefined();
  });

  it.each([
    ['in a single chunk', Readable.from([Buffer.from(`${LONG_COMMENT}<svg>`)])],
    [
      'split over several chunks',
      Readable.from([
        Buffer.from(LONG_COMMENT.slice(0, HALF_PEEK_SIZE)),
        Buffer.from(LONG_COMMENT.slice(HALF_PEEK_SIZE)),
        Buffer.from('<svg>'),
      ]),
    ],
  ])(
    'should reject an SVG whose root starts after the first bytes, %s',
    async (_name, stream) => {
      await expect(
        assertImageMatchesDeclaredType(aFile(stream, 'image/svg+xml'))
      ).rejects.toThrow(INVALID_IMAGE_FILE);
    }
  );

  it('should read the first 4 KiB of an upload', () => {
    expect(IMAGE_PEEK_SIZE).toBe(4096);
  });

  it('should accept an SVG whose root element ends exactly at the last byte read', async () => {
    const svg = `${commentOfLength(IMAGE_PEEK_SIZE - '<svg>'.length)}<svg>`;

    expect(Buffer.byteLength(svg)).toBe(IMAGE_PEEK_SIZE);
    await expect(
      assertImageMatchesDeclaredType(aFile(Buffer.from(svg), 'image/svg+xml'))
    ).resolves.toBeUndefined();
  });

  it('should reject an SVG whose root element starts at the first byte not read', async () => {
    const svg = `${commentOfLength(IMAGE_PEEK_SIZE)}<svg>`;

    await expect(
      assertImageMatchesDeclaredType(aFile(Buffer.from(svg), 'image/svg+xml'))
    ).rejects.toThrow(INVALID_IMAGE_FILE);
  });

  it('should resolve for a valid PNG whose first chunk is far larger than the bytes read', async () => {
    const hugeChunk = Buffer.concat([PNG_CONTENT, Buffer.alloc(64 * 1024)]);
    const stream = Readable.from([hugeChunk]);

    await expect(
      assertImageMatchesDeclaredType(aFile(stream, 'image/png'))
    ).resolves.toBeUndefined();

    expect(stream.destroyed).toBe(true);
  });

  it('should read a stream that gives strings', async () => {
    const stream = Readable.from(['<svg>'], { objectMode: true });

    await expect(
      assertImageMatchesDeclaredType(aFile(stream, 'image/svg+xml'))
    ).resolves.toBeUndefined();
  });

  it('should read the signature when it is split across several chunks', async () => {
    const stream = Readable.from([
      PNG_CONTENT.subarray(0, 3),
      PNG_CONTENT.subarray(3),
    ]);

    await expect(
      assertImageMatchesDeclaredType(aFile(stream, 'image/png'))
    ).resolves.toBeUndefined();
  });

  it('should destroy the stream after the peek without reading a large valid picture', async () => {
    const chunkCount = 1000;
    let produced = 0;
    const largePng = Readable.from(
      (function* () {
        yield PNG_CONTENT;
        while (produced < chunkCount) {
          produced += 1;
          yield Buffer.alloc(IMAGE_PEEK_SIZE);
        }
      })(),
      { objectMode: false }
    );

    await assertImageMatchesDeclaredType(aFile(largePng, 'image/png'));

    expect(largePng.destroyed).toBe(true);
    expect(produced).toBeLessThan(chunkCount);
  });

  it('should destroy the stream when the picture does not match', async () => {
    const stream = Readable.from([HTML_CONTENT, Buffer.alloc(IMAGE_PEEK_SIZE)]);

    await expect(
      assertImageMatchesDeclaredType(aFile(stream, 'image/png'))
    ).rejects.toThrow(INVALID_IMAGE_FILE);

    expect(stream.destroyed).toBe(true);
  });

  it('should destroy the stream and rethrow when the stream errors', async () => {
    const failure = new Error('stream broke');
    const stream = new Readable({
      read() {
        this.destroy(failure);
      },
    });

    await expect(
      assertImageMatchesDeclaredType(aFile(stream, 'image/png'))
    ).rejects.toThrow(failure);

    expect(stream.destroyed).toBe(true);
  });

  it('should not open the stream when the declared type is unsupported', async () => {
    let opened = false;
    const file = {
      mimetype: 'text/html',
      createReadStream: () => {
        opened = true;
        return Readable.from([PNG_CONTENT]);
      },
    };

    await expect(assertImageMatchesDeclaredType(file)).rejects.toThrow(
      INVALID_IMAGE_FILE
    );

    expect(opened).toBe(false);
  });
});
