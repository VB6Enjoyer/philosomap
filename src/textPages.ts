/** Where the static text pages written by `build:data` are served; see scripts/pages. */
import type { Selection } from './route.ts';

export const INDEX_PAGE_PATH = '/thinkers/';
export const STATS_PAGE_PATH = '/stats/';
export const ABOUT_PAGE_PATH = '/about/';
/** A question answered with the map, as an example of research with it. */
export const GREEK_TEACHERS_PAGE_PATH = '/studies/greek-teachers/';
/** Not one of them: games/index.html, which looks like them. */
export const GAMES_PAGE_PATH = '/games/';

export function thinkerPagePath(id: string): string {
  return `/thinkers/${id}/`;
}

export function schoolPagePath(id: string): string {
  return `/schools/${id}/`;
}

export function conceptPagePath(id: string): string {
  return `/concepts/${id}/`;
}

const PAGE_PATHS = { thinker: thinkerPagePath, school: schoolPagePath, concept: conceptPagePath };

/** The text page showing what a map link selects, or the index of thinkers for none. */
export function textPagePath(selection: Selection | null): string {
  if (!selection) return INDEX_PAGE_PATH;
  return PAGE_PATHS[selection.kind](selection.id);
}
