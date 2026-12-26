/** Tells files that browsers could not show as the image their name promises. */
import path from 'node:path';

interface Format {
  name: string;
  isStart: (bytes: Buffer) => boolean;
  /** Whether the file runs to its end; a download cut short does not. */
  isWhole: (bytes: Buffer) => boolean;
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PNG_END = Buffer.from('IEND');
const JPEG_START = Buffer.from([0xff, 0xd8, 0xff]);
const JPEG_END = Buffer.from([0xff, 0xd9]);
/** How far from the end the closing mark may be: some programs leave a few bytes after it. */
const MAX_TRAILING_BYTES = 64;
/** A WebP file's header: `RIFF`, the size of what follows it, `WEBP`. */
const RIFF_HEADER_BYTES = 8;

const JPEG: Format = {
  name: 'JPEG',
  isStart: (bytes) => startsWith(bytes, JPEG_START),
  isWhole: (bytes) => endsWithin(bytes, JPEG_END),
};
const PNG: Format = {
  name: 'PNG',
  isStart: (bytes) => startsWith(bytes, PNG_SIGNATURE),
  isWhole: (bytes) => endsWithin(bytes, PNG_END),
};
const WEBP: Format = {
  name: 'WebP',
  isStart: (bytes) =>
    bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP',
  isWhole: (bytes) => bytes.length >= RIFF_HEADER_BYTES + bytes.readUInt32LE(4),
};

const FORMAT_BY_EXTENSION: Record<string, Format> = { '.jpg': JPEG, '.png': PNG, '.webp': WEBP };

/** @returns what is wrong with the image, or undefined when it has the right form from start to end. */
export function imageFault(fileName: string, bytes: Buffer): string | undefined {
  const expected = FORMAT_BY_EXTENSION[path.extname(fileName)];
  if (!expected) return 'has none of the extensions .jpg, .png and .webp';
  if (bytes.length === 0) return 'is empty';
  if (!expected.isStart(bytes)) {
    const actual = [JPEG, PNG, WEBP].find((format) => format.isStart(bytes));
    return actual
      ? `is a ${actual.name} image, not the ${expected.name} its name says`
      : 'is not an image';
  }
  return expected.isWhole(bytes) ? undefined : 'is cut short';
}

function startsWith(bytes: Buffer, mark: Buffer): boolean {
  return bytes.subarray(0, mark.length).equals(mark);
}

function endsWithin(bytes: Buffer, mark: Buffer): boolean {
  return bytes.subarray(-(MAX_TRAILING_BYTES + mark.length)).includes(mark);
}
