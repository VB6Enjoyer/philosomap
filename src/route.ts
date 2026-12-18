/**
 * Deep links: the URL hash names what the drawer shows, e.g. `#/thinker/plato`,
 * and optionally how the map is viewed, e.g. `#/thinker/plato?layout=timeline`
 * (see view.ts), so any view can be shared or bookmarked.
 */
import { ID_PATTERN } from './data/vocabulary.ts';
import { parseView, viewQuery, type MapViewState } from './view.ts';

export type EntityKind = 'thinker' | 'school' | 'concept';

export interface Selection {
  kind: EntityKind;
  id: string;
}

const HASH_PATTERN = /^#\/(thinker|school|concept)\/([^/]+)$/;

export interface MapLocation {
  selection: Selection | null;
  /** The view the link names, or null for a link that names none. */
  view: MapViewState | null;
}

const QUERY_SEPARATOR = '?';

export function parseLocation(hash: string): MapLocation {
  const separatorAt = hash.indexOf(QUERY_SEPARATOR);
  const route = separatorAt === -1 ? hash : hash.slice(0, separatorAt);
  const query = separatorAt === -1 ? '' : hash.slice(separatorAt + 1);
  return { selection: parseRoute(route), view: parseView(query) };
}

/** Returns the selection a hash points to, or null for an empty or malformed hash. */
export function parseHash(hash: string): Selection | null {
  return parseLocation(hash).selection;
}

function parseRoute(route: string): Selection | null {
  const match = HASH_PATTERN.exec(route);
  if (!match) return null;
  const [, kind, id] = match;
  if (!ID_PATTERN.test(id ?? '')) return null;
  return { kind: kind as EntityKind, id: id as string };
}

/** The hash for `selection`, followed by how `view` differs from the default view, if at all. */
export function toHash(selection: Selection | null, view?: MapViewState): string {
  const route = selection ? `#/${selection.kind}/${selection.id}` : '#/';
  const query = view ? viewQuery(view) : '';
  return query ? `${route}${QUERY_SEPARATOR}${query}` : route;
}
