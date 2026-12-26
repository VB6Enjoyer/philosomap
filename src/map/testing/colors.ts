/** How different colours look, for tests of the map's palettes. */

export type Sight = 'full' | 'protanopia' | 'deuteranopia' | 'tritanopia';

/**
 * What each row of linear red, green and blue becomes when one kind of cone is
 * missing: Machado, Oliveira and Fernandes, "A Physiologically-based Model for
 * Simulation of Color Vision Deficiency" (2009), at full severity.
 */
const SIGHT_MATRICES: Record<Exclude<Sight, 'full'>, readonly (readonly number[])[]> = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

/** `color` as someone with this sight sees it. */
export function seenWith(sight: Sight, color: string): string {
  if (sight === 'full') return color;
  const channels = linearChannels(color);
  const seen = SIGHT_MATRICES[sight].map((row) => {
    const linear = row.reduce((sum, weight, index) => sum + weight * channels[index]!, 0);
    const share = Math.min(1, Math.max(0, linear));
    const srgb = share <= 0.0031308 ? share * 12.92 : 1.055 * share ** (1 / 2.4) - 0.055;
    return Math.round(srgb * 255)
      .toString(16)
      .padStart(2, '0');
  });
  return `#${seen.join('')}`;
}

/** The smallest OKLab distance between any two of `colors` with this sight. */
export function closestPair(colors: readonly string[], sight: Sight = 'full'): number {
  const seen = colors.map((color) => seenWith(sight, color));
  return Math.min(
    ...seen.flatMap((first, index) =>
      seen.slice(index + 1).map((second) => oklabDistance(first, second)),
    ),
  );
}

/** Linear light in each channel of `#rrggbb`, from 0 to 1. */
function linearChannels(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((channel) => {
    const srgb = channel / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return channels as [number, number, number];
}

/** WCAG 2 contrast ratio between two colours. */
export function contrastRatio(first: string, second: string): number {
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
export function oklabDistance(first: string, second: string): number {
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
