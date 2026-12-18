import type { GraphIndex } from '../data/graphIndex.ts';
import { toHash } from '../route.ts';

/** A link to a thinker, school or concept by ID; plain text if the ID is unknown. */
export function EntityLink({ index, id }: { index: GraphIndex; id: string }) {
  const thinker = index.thinkers.get(id);
  if (thinker) return <a href={toHash({ kind: 'thinker', id })}>{thinker.name}</a>;
  const school = index.schools.get(id);
  if (school) return <a href={toHash({ kind: 'school', id })}>{school.name}</a>;
  const concept = index.concepts.get(id);
  if (concept) return <a href={toHash({ kind: 'concept', id })}>{concept.name}</a>;
  return <span>{id}</span>;
}
