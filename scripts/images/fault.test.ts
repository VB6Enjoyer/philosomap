import { describe, expect, it } from 'vitest';
import { imageFault } from './fault.ts';

const PICTURE = Buffer.alloc(200, 1);
const JPEG_BYTES = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
  PICTURE,
  Buffer.from([0xff, 0xd9]),
]);
const PNG_BYTES = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  PICTURE,
  Buffer.from('IEND'),
  Buffer.alloc(4),
]);
const WEBP_BYTES = Buffer.concat([
  Buffer.from('RIFF'),
  Buffer.alloc(4),
  Buffer.from('WEBP'),
  PICTURE,
]);
WEBP_BYTES.writeUInt32LE(WEBP_BYTES.length - 8, 4);

const EXAMPLES: [string, Buffer][] = [
  ['plato.jpg', JPEG_BYTES],
  ['plato.png', PNG_BYTES],
  ['plato.webp', WEBP_BYTES],
];

describe('imageFault', () => {
  it.each(EXAMPLES)('finds nothing wrong with a whole %s', (fileName, bytes) => {
    expect(imageFault(fileName, bytes)).toBeUndefined();
  });

  it.each(EXAMPLES)('tells a %s that was cut short', (fileName, bytes) => {
    expect(imageFault(fileName, bytes.subarray(0, 100))).toBe('is cut short');
  });

  it('allows a few bytes after the end of a picture', () => {
    expect(imageFault('plato.jpg', Buffer.concat([JPEG_BYTES, Buffer.alloc(2)]))).toBeUndefined();
  });

  it('tells one format named as another', () => {
    expect(imageFault('plato.jpg', PNG_BYTES)).toBe('is a PNG image, not the JPEG its name says');
  });

  it('tells a web page saved as a picture', () => {
    expect(imageFault('plato.jpg', Buffer.from('<html>Not found</html>'))).toBe('is not an image');
  });

  it('tells an empty file', () => {
    expect(imageFault('plato.jpg', Buffer.alloc(0))).toBe('is empty');
  });
});
