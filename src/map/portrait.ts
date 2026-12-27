/** Where a thinker's portrait is served from, with the initials avatar as the fallback. */
import type { MapThinker } from '../data/schema.ts';
import { avatarDataUrl, initials } from './avatar.ts';

/** Public path that `npm run build:data` copies `data/images/` into. */
export const IMAGES_PATH = '/images/';

/**
 * Folder inside the images folder holding a small copy of each portrait. The
 * map draws many at once, so it loads these rather than the full size the
 * drawer and the pages show.
 */
export const SMALL_IMAGES_FOLDER = 'small';

/** The thinker's portrait, or their initials on a disc of `color` when there is none. */
export function portraitUrl(thinker: Pick<MapThinker, 'name' | 'image'>, color: string): string {
  if (thinker.image) return `${IMAGES_PATH}${thinker.image.file}`;
  return avatarDataUrl(initials(thinker.name), color);
}

/** The small copy of the thinker's portrait for the map, or their initials like {@link portraitUrl}. */
export function mapPortraitUrl(thinker: Pick<MapThinker, 'name' | 'image'>, color: string): string {
  if (thinker.image) return `${IMAGES_PATH}${SMALL_IMAGES_FOLDER}/${thinker.image.file}`;
  return avatarDataUrl(initials(thinker.name), color);
}

/**
 * How far down a tall portrait its square is cut, from 0 (the top) to 1; heads
 * are near the top. The drawer's `object-position` in styles.css says the same.
 */
const TALL_CROP_POSITION = 0.2;

/** The square of a portrait that its disc shows, in the portrait's own pixels. */
export function portraitCrop(
  width: number,
  height: number,
): { left: number; top: number; side: number } {
  const side = Math.min(width, height);
  return { left: (width - side) / 2, top: (height - side) * TALL_CROP_POSITION, side };
}

/** Tells whoever opens the console that a portrait could not be shown. */
export function reportBrokenPortrait(url: string): void {
  console.warn(`Philosomap: the portrait ${url} could not be shown`);
}
