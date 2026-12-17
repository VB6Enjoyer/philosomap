import type { GraphIndex } from './data/graphIndex.ts';
import type { Selection } from './route.ts';

const SITE_NAME = 'Philosomap';

/** The browser tab's title: the open thinker or school, so bookmarks and history name it. */
export function pageTitle(index: GraphIndex, selection: Selection | null): string {
  if (!selection) return SITE_NAME;
  const entity =
    selection.kind === 'thinker'
      ? index.thinkers.get(selection.id)
      : index.schools.get(selection.id);
  return entity ? `${entity.name} · ${SITE_NAME}` : SITE_NAME;
}
