import type { GraphIndex } from './data/graphIndex.ts';
import type { Selection } from './route.ts';

const SITE_NAME = 'Philosomap';

/** The browser tab's title: the open thinker, school or concept, so bookmarks and history name it. */
export function pageTitle(index: GraphIndex, selection: Selection | null): string {
  if (!selection) return SITE_NAME;
  const entities = { thinker: index.thinkers, school: index.schools, concept: index.concepts };
  const entity = entities[selection.kind].get(selection.id);
  return entity ? `${entity.name} · ${SITE_NAME}` : SITE_NAME;
}
