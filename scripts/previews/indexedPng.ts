/**
 * Writes an image of few colours as a PNG with a colour table. A preview card has
 * under 150 colours, so this loses nothing, and one byte a pixel instead of four
 * makes files less than half the size in less than half the time.
 */
import { crc32, deflateSync } from 'node:zlib';

/** Red, green, blue and alpha, a byte each, row by row from the top. */
export interface RgbaImage {
  width: number;
  height: number;
  pixels: Uint8Array;
}

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const BYTES_PER_PIXEL = 4;
/** The most a colour table holds. */
const MAX_COLORS = 256;
const OPAQUE = 255;
const BIT_DEPTH = 8;
const INDEXED_COLOR = 3;
/** Higher levels take far longer to save a few per cent. */
const COMPRESSION_LEVEL = 4;

/** The image as PNG, or undefined when it has too many colours or any transparency. */
export function indexedPng({ width, height, pixels }: RgbaImage): Buffer | undefined {
  const palette: number[] = [];
  const indexOfColor = new Map<number, number>();
  // Each row starts with a byte naming its filter; 0 is none, which suits flat colour.
  const rows = Buffer.alloc((width + 1) * height);
  let lastColor = -1;
  let lastIndex = 0;
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const at = (row * width + column) * BYTES_PER_PIXEL;
      const red = pixels[at]!;
      const green = pixels[at + 1]!;
      const blue = pixels[at + 2]!;
      if (pixels[at + 3] !== OPAQUE) return undefined;
      const color = (red << 16) | (green << 8) | blue;
      // Most pixels repeat the one before, which saves looking them up.
      if (color !== lastColor) {
        let index = indexOfColor.get(color);
        if (index === undefined) {
          index = indexOfColor.size;
          if (index === MAX_COLORS) return undefined;
          indexOfColor.set(color, index);
          palette.push(red, green, blue);
        }
        lastColor = color;
        lastIndex = index;
      }
      rows[row * (width + 1) + 1 + column] = lastIndex;
    }
  }
  return Buffer.concat([
    SIGNATURE,
    chunk('IHDR', header(width, height)),
    chunk('PLTE', Buffer.from(palette)),
    chunk('IDAT', deflateSync(rows, { level: COMPRESSION_LEVEL })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function header(width: number, height: number): Buffer {
  const data = Buffer.alloc(13);
  data.writeUInt32BE(width, 0);
  data.writeUInt32BE(height, 4);
  data[8] = BIT_DEPTH;
  data[9] = INDEXED_COLOR;
  // The remaining bytes, compression, filtering and interlacing, stay at 0: the standard ones.
  return data;
}

/** A PNG chunk: its length, type and data, and a checksum of the last two. */
function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, checksum]);
}
