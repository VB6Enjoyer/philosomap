/** Where a thinker's portrait is served from, with the initials avatar as the fallback. */
import type { Thinker } from '../data/schema.ts';
import { avatarDataUrl, initials } from './avatar.ts';

/** Public path that `npm run build:data` copies `data/images/` into. */
export const IMAGES_PATH = '/images/';

/**
 * Folder inside the images folder holding a small copy of each portrait. The
 * map loads every portrait at once, so it draws these rather than the full
 * size the drawer and the pages show.
 */
export const SMALL_IMAGES_FOLDER = 'small';

/** The thinker's portrait, or their initials on a disc of `color` when there is none. */
export function portraitUrl(thinker: Pick<Thinker, 'name' | 'image'>, color: string): string {
  if (thinker.image) return `${IMAGES_PATH}${thinker.image.file}`;
  return avatarDataUrl(initials(thinker.name), color);
}

/** The small copy of the thinker's portrait for the map, or their initials like {@link portraitUrl}. */
export function mapPortraitUrl(thinker: Pick<Thinker, 'name' | 'image'>, color: string): string {
  if (thinker.image) return `${IMAGES_PATH}${SMALL_IMAGES_FOLDER}/${thinker.image.file}`;
  return avatarDataUrl(initials(thinker.name), color);
}
