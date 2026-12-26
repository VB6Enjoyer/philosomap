import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { indexedPng } from './indexedPng.ts';

const RED = [255, 0, 0, 255];
const BLUE = [0, 0, 255, 255];

/** The data of each chunk of a PNG, by type. */
function chunksOf(png: Buffer): Record<string, Buffer> {
  const chunks: Record<string, Buffer> = {};
  for (let at = 8; at < png.length;) {
    const length = png.readUInt32BE(at);
    const type = png.toString('latin1', at + 4, at + 8);
    chunks[type] = png.subarray(at + 8, at + 8 + length);
    at += length + 12;
  }
  return chunks;
}

describe('indexedPng', () => {
  const png = indexedPng({
    width: 2,
    height: 2,
    pixels: Uint8Array.from([...RED, ...BLUE, ...BLUE, ...RED]),
  })!;
  const { IHDR, PLTE, IDAT } = chunksOf(png);

  it('gives the size of the image', () => {
    expect([IHDR!.readUInt32BE(0), IHDR!.readUInt32BE(4)]).toEqual([2, 2]);
  });

  it('lists each colour once and points every pixel to its own', () => {
    expect([...PLTE!]).toEqual([255, 0, 0, 0, 0, 255]);
    expect([...inflateSync(IDAT!)]).toEqual([0, 0, 1, 0, 1, 0]);
  });

  it('refuses an image with more colours than the table holds', () => {
    const pixels = Array.from({ length: 257 }, (_, index) => [index % 256, index >> 8, 0, 255]);

    expect(
      indexedPng({ width: 257, height: 1, pixels: Uint8Array.from(pixels.flat()) }),
    ).toBeUndefined();
  });

  it('refuses an image with transparency, which the table leaves out', () => {
    expect(
      indexedPng({ width: 1, height: 1, pixels: Uint8Array.from([0, 0, 0, 0]) }),
    ).toBeUndefined();
  });
});
