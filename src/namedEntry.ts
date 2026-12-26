/** A thinker, school or concept with its name, as the buttons under that name act on it. */
import { parseHash, type Selection } from './route.ts';

export interface NamedEntry extends Selection {
  name: string;
}

/**
 * The entry whose text page's buttons hold `target`: the nearest `data-entry`,
 * such as `thinker/plato`, with its name in `data-entry-name`. Null for none.
 */
export function entryAround(target: Element): NamedEntry | null {
  const { entry, entryName } = target.closest<HTMLElement>('[data-entry]')?.dataset ?? {};
  const selection = entry ? parseHash(`#/${entry}`) : null;
  return selection && { ...selection, name: entryName ?? selection.id };
}
