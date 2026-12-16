/** Measures text as the browser will draw it, so labels can be kept from overlapping. */

/** Used where no canvas is available: a rough average glyph width for serif text. */
const FALLBACK_EM_PER_CHARACTER = 0.5;

let context: CanvasRenderingContext2D | null | undefined;
const cache = new Map<string, number>();

/**
 * Width of `text` in pixels when drawn in `font`, a CSS font shorthand whose
 * size is in pixels, such as `"14px Georgia, serif"`.
 */
export function textWidth(text: string, font: string): number {
  const key = `${font}\u0000${text}`;
  const cached = cache.get(key);
  if (cached !== undefined) return cached;
  context ??=
    typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
  let width: number;
  if (context) {
    context.font = font;
    width = context.measureText(text).width;
  } else {
    width = text.length * fontSize(font) * FALLBACK_EM_PER_CHARACTER;
  }
  cache.set(key, width);
  return width;
}

function fontSize(font: string): number {
  const match = /(\d+(?:\.\d+)?)px/.exec(font);
  return match ? Number(match[1]) : 16;
}
