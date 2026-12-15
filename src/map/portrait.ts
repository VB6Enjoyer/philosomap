/** Where a thinker's portrait is served from, with the initials avatar as the fallback. */
import type { Thinker } from '../data/schema.ts';
import { avatarDataUrl, initials } from './avatar.ts';

/** Public path that `npm run build:data` copies `data/images/` into. */
export const IMAGES_PATH = '/images/';

/** The thinker's portrait, or their initials on a disc of `color` when there is none. */
export function portraitUrl(thinker: Pick<Thinker, 'name' | 'image'>, color: string): string {
  if (thinker.image) return `${IMAGES_PATH}${thinker.image.file}`;
  return avatarDataUrl(initials(thinker.name), color);
}
