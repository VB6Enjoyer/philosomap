/** A thinker, school or concept with its name, as the buttons under that name act on it. */
import type { GraphIndex } from './data/graphIndex.ts';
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

/** The entry with this ID, whatever its kind; undefined when the data has none. */
export function findEntry(
  { thinkers, schools, concepts }: Pick<GraphIndex, 'thinkers' | 'schools' | 'concepts'>,
  id: string,
): NamedEntry | undefined {
  const thinker = thinkers.get(id);
  if (thinker) return { kind: 'thinker', id, name: thinker.name };
  const school = schools.get(id);
  if (school) return { kind: 'school', id, name: school.name };
  const concept = concepts.get(id);
  return concept && { kind: 'concept', id, name: concept.name };
}
