import type { GraphIndex } from '../data/graphIndex.ts';
import { findEntry } from '../namedEntry.ts';
import { toHash } from '../route.ts';

/** A link to a thinker, school or concept by ID; plain text if the ID is unknown. */
export function EntityLink({ index, id }: { index: GraphIndex; id: string }) {
  const entry = findEntry(index, id);
  return entry ? <a href={toHash(entry)}>{entry.name}</a> : <span>{id}</span>;
}
