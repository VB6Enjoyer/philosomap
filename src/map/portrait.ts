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

/** Tells whoever opens the console that a portrait could not be shown. */
export function reportBrokenPortrait(url: string): void {
  console.warn(`Philosomap: the portrait ${url} could not be shown`);
}
