/** Drawing shared by the site's pictures: discs, names, the foot with its credits, and the image file itself. */
import { initials, textColorOn } from '../map/avatar.ts';
import { reportBrokenPortrait } from '../map/portrait.ts';
import { textWidth } from '../map/textWidth.ts';
import { wrapText } from './text.ts';

/** The colours of the page the reader has on screen. */
export interface PageColors {
  background: string;
  text: string;
  muted: string;
  land: string;
  landOutline: string;
  gridLine: string;
  link: string;
}

export function pageColors(): PageColors {
  const style = getComputedStyle(document.documentElement);
  const color = (name: string) => style.getPropertyValue(`--${name}`).trim();
  return {
    background: color('background'),
    text: color('text'),
    muted: color('text-muted'),
    land: color('land'),
    landOutline: color('land-outline'),
    gridLine: color('grid-line'),
    link: color('link'),
  };
}

export interface Shape {
  x: number;
  y: number;
  radius: number;
  color: string;
  shape: 'circle' | 'square';
  /** Whose initials stand on a disc without a portrait. */
  name?: string;
}

const INITIALS_FONT = "Georgia, 'Times New Roman', serif";
/** Size of the letters, as a share of the disc's radius; the same as on the map (avatar.ts). */
const INITIALS_SHARE = 0.8;

/** Draws a disc or square, with the portrait over it if there is one and it has loaded. */
export function drawShape(
  context: CanvasRenderingContext2D,
  { x, y, radius, color, shape, name }: Shape,
  image?: HTMLImageElement,
): void {
  context.beginPath();
  if (shape === 'circle') context.arc(x, y, radius, 0, 2 * Math.PI);
  else context.rect(x - radius, y - radius, 2 * radius, 2 * radius);
  context.fillStyle = color;
  context.fill();
  context.save();
  if (!image) {
    if (shape === 'circle' && name) {
      context.font = `${INITIALS_SHARE * radius}px ${INITIALS_FONT}`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillStyle = textColorOn(color);
      context.fillText(initials(name), x, y);
    }
    context.restore();
    return;
  }
  context.clip();
  // Covers the disc, cut off evenly at both ends, as on the map.
  const side = Math.min(image.naturalWidth, image.naturalHeight);
  const left = (image.naturalWidth - side) / 2;
  const top = (image.naturalHeight - side) / 2;
  context.drawImage(image, left, top, side, side, x - radius, y - radius, 2 * radius, 2 * radius);
  context.restore();
}

/** Writes text with a rim of the background's colour, to be read over the lines it crosses. */
export function drawText(
  context: CanvasRenderingContext2D,
  text: string,
  { x, y, font, color, rim }: { x: number; y: number; font: string; color: string; rim: string },
): void {
  context.font = font;
  context.lineJoin = 'round';
  context.lineWidth = TEXT_RIM;
  context.strokeStyle = rim;
  context.strokeText(text, x, y);
  context.fillStyle = color;
  context.fillText(text, x, y);
}
const TEXT_RIM = 4;

/** Loads portraits by address, leaving out, and logging, those that cannot be shown. */
export async function loadImages(urls: readonly string[]): Promise<Map<string, HTMLImageElement>> {
  const loaded = await Promise.all(
    [...new Set(urls)].map(async (url) => {
      try {
        return [[url, await loadImage(url)] as const];
      } catch {
        reportBrokenPortrait(url);
        return [];
      }
    }),
  );
  return new Map(loaded.flat());
}

async function loadImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

export interface LegendItem {
  label: string;
  color: string;
  /** What stands before the label. */
  sign: 'line' | 'circle' | 'square';
  /** Lengths of the line's dash and gap; without them it is solid. */
  dash?: readonly number[];
}

export interface Foot {
  /** What the picture shows and where it comes from. */
  title: string;
  address: string;
  legend: readonly LegendItem[];
  credits: string;
}

const FOOT_SIZE = 14;
/** Of the address too, which is not wrapped: a picture must be wide enough for it. */
export const FOOT_FONT = `${FOOT_SIZE}px system-ui, sans-serif`;
const CREDIT_SIZE = 9;
const CREDIT_LINE_HEIGHT = 12;
const LEGEND_LINE = 28;
const LEGEND_DOT = 12;
const LEGEND_GAP = 18;
const ROW_HEIGHT = 24;
/** Pixels kept clear at the edges of a picture. */
export const PICTURE_MARGIN = 28;

export interface PlacedFoot {
  height: number;
  /** Draws it with its top at `top`. */
  draw: (context: CanvasRenderingContext2D, top: number) => void;
}

/** Lays out what stands at the foot of every picture, `width` pixels wide with its margins. */
export function layoutFoot(
  { title, address, legend, credits }: Foot,
  width: number,
  colors: PageColors,
): PlacedFoot {
  const inner = width - 2 * PICTURE_MARGIN;
  const titleFont = `600 ${FOOT_SIZE}px system-ui, sans-serif`;
  const creditFont = `${CREDIT_SIZE}px system-ui, sans-serif`;
  const titles = wrapText(title, inner, titleFont);
  const creditLines = wrapText(credits, inner, creditFont);

  let left = 0;
  let row = 0;
  const items = legend.map((item) => {
    const itemWidth = signWidthOf(item) + LEGEND_GAP / 2 + textWidth(item.label, FOOT_FONT);
    if (left > 0 && left + itemWidth > inner) {
      left = 0;
      row++;
    }
    const placed = { ...item, left, row };
    left += itemWidth + LEGEND_GAP;
    return placed;
  });
  const legendTop = (titles.length + 1) * ROW_HEIGHT;
  const creditTop = legendTop + (items.length > 0 ? (row + 1) * ROW_HEIGHT : 0);
  const height = creditTop + creditLines.length * CREDIT_LINE_HEIGHT + PICTURE_MARGIN;

  const draw = (context: CanvasRenderingContext2D, top: number) => {
    context.save();
    context.translate(PICTURE_MARGIN, top);
    context.textAlign = 'left';
    context.textBaseline = 'middle';
    const write = (text: string, x: number, y: number, style: string, color: string) => {
      context.font = style;
      context.fillStyle = color;
      context.fillText(text, x, y);
    };
    titles.forEach((line, index) =>
      write(line, 0, (index + 0.5) * ROW_HEIGHT, titleFont, colors.text),
    );
    write(address, 0, (titles.length + 0.5) * ROW_HEIGHT, FOOT_FONT, colors.muted);
    context.lineWidth = 2;
    for (const item of items) {
      const y = legendTop + (item.row + 0.5) * ROW_HEIGHT;
      const signWidth = signWidthOf(item);
      if (item.sign === 'line') {
        context.beginPath();
        context.setLineDash(item.dash ?? []);
        context.strokeStyle = item.color;
        context.moveTo(item.left, y);
        context.lineTo(item.left + signWidth, y);
        context.stroke();
      } else {
        const radius = signWidth / 2;
        drawShape(context, { ...item, x: item.left + radius, y, radius, shape: item.sign });
      }
      write(item.label, item.left + signWidth + LEGEND_GAP / 2, y, FOOT_FONT, colors.muted);
    }
    context.setLineDash([]);
    creditLines.forEach((line, index) =>
      write(line, 0, creditTop + (index + 0.5) * CREDIT_LINE_HEIGHT, creditFont, colors.muted),
    );
    context.restore();
  };
  return { height, draw };
}

function signWidthOf({ sign }: LegendItem): number {
  return sign === 'line' ? LEGEND_LINE : LEGEND_DOT;
}

/** Twice the size it is laid out at, so that it stays sharp when zoomed or printed. */
const BEST_SCALE = 2;
/** Pixels a picture may have: as many as keep the file easy to send, then what every phone can draw. */
const PIXEL_LIMITS = [32_000_000, 16_000_000] as const;

/** Over this many pixels a picture is a JPEG, a fraction of the size of the PNG and hard to tell from it. */
const MAX_PNG_PIXELS = 12_000_000;
const JPEG_QUALITY = 0.9;

/**
 * Draws a picture and returns it as a PNG or, a large one, as a JPEG, as sharp
 * as the browser lets it be.
 *
 * @param paint Called with a context scaled to `width` by `height`, once for each size tried.
 * @throws Error when the browser cannot make a picture even at the smallest size.
 */
export async function drawImage(
  { width, height }: { width: number; height: number },
  background: string,
  paint: (context: CanvasRenderingContext2D) => void,
): Promise<Blob> {
  for (const limit of PIXEL_LIMITS) {
    const scale = Math.min(BEST_SCALE, Math.sqrt(limit / (width * height)));
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(width * scale);
    canvas.height = Math.floor(height * scale);
    const context = canvas.getContext('2d');
    if (!context) continue;
    context.scale(scale, scale);
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);
    paint(context);
    // Browsers give nothing, rather than an error, for a canvas larger than they allow.
    const type = canvas.width * canvas.height > MAX_PNG_PIXELS ? 'image/jpeg' : 'image/png';
    const image = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, type, JPEG_QUALITY),
    );
    if (image) return image;
  }
  throw new Error('This browser could not make a picture of that size.');
}
