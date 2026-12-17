/** Where the static text pages written by `build:data` are served; see scripts/pages. */
import type { Selection } from './route.ts';

export const INDEX_PAGE_PATH = '/thinkers/';
export const ABOUT_PAGE_PATH = '/about/';

export function thinkerPagePath(id: string): string {
  return `/thinkers/${id}/`;
}

export function schoolPagePath(id: string): string {
  return `/schools/${id}/`;
}

/** The text page showing what a map link selects, or the index of thinkers for none. */
export function textPagePath(selection: Selection | null): string {
  if (!selection) return INDEX_PAGE_PATH;
  return selection.kind === 'thinker'
    ? thinkerPagePath(selection.id)
    : schoolPagePath(selection.id);
}
