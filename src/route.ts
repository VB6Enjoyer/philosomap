/**
 * Deep links: the URL hash names what the drawer shows, e.g. `#/thinker/plato`,
 * so any view can be shared or bookmarked.
 */
import { ID_PATTERN } from './data/vocabulary.ts';

export type EntityKind = 'thinker' | 'school';

export interface Selection {
  kind: EntityKind;
  id: string;
}

const HASH_PATTERN = /^#\/(thinker|school)\/([^/]+)$/;

/** Returns the selection a hash points to, or null for an empty or malformed hash. */
export function parseHash(hash: string): Selection | null {
  const match = HASH_PATTERN.exec(hash);
  if (!match) return null;
  const [, kind, id] = match;
  if (!ID_PATTERN.test(id ?? '')) return null;
  return { kind: kind as EntityKind, id: id as string };
}

export function toHash(selection: Selection | null): string {
  return selection ? `#/${selection.kind}/${selection.id}` : '#/';
}
