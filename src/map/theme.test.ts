import { describe, expect, it } from 'vitest';
import { BACKGROUND_COLOR, ERA_COLORS } from './theme.ts';

/** Initials on a node are drawn in white (see avatar.ts). */
const INITIALS_COLOR = '#ffffff';
/**
 * Smallest OKLab distance between two era colours. About 0.02 is barely
 * noticeable side by side; 0.1 keeps small nodes apart at a glance.
 */
const MIN_ERA_COLOR_DIFFERENCE = 0.1;
/** WCAG's minimum for large text and for graphics against their surroundings. */
const MIN_CONTRAST = 3;

describe('era colours', () => {
  it('differ clearly from one another', () => {
    for (const [index, first] of ERA_COLORS.entries()) {
      for (const second of ERA_COLORS.slice(index + 1)) {
        expect(
          oklabDistance(first, second),
          `${first} and ${second} look alike`,
        ).toBeGreaterThanOrEqual(MIN_ERA_COLOR_DIFFERENCE);
      }
    }
  });

  it('keep white initials readable', () => {
    for (const color of ERA_COLORS) {
      expect(contrastRatio(color, INITIALS_COLOR), color).toBeGreaterThanOrEqual(MIN_CONTRAST);
    }
  });

  it('stand out from the background', () => {
    for (const color of ERA_COLORS) {
      expect(contrastRatio(color, BACKGROUND_COLOR), color).toBeGreaterThanOrEqual(MIN_CONTRAST);
    }
  });
});

function linearChannels(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((channel) => {
    const srgb = channel / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return channels as [number, number, number];
}

/** WCAG 2 contrast ratio between two colours. */
function contrastRatio(first: string, second: string): number {
  const [lighter, darker] = [relativeLuminance(first), relativeLuminance(second)].sort(
    (left, right) => right - left,
  ) as [number, number];
  return (lighter + 0.05) / (darker + 0.05);
}

function relativeLuminance(hex: string): number {
  const [red, green, blue] = linearChannels(hex);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** Distance in OKLab (Björn Ottosson, 2020), a space where equal distances look about equally different. */
function oklabDistance(first: string, second: string): number {
  const [l1, a1, b1] = toOklab(first);
  const [l2, a2, b2] = toOklab(second);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

function toOklab(hex: string): [number, number, number] {
  const [red, green, blue] = linearChannels(hex);
  const long = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
  const medium = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
  const short = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
  return [
    0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
    1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short,
    0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short,
  ];
}
