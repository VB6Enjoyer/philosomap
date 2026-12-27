/**
 * The map with its connections turned off: every thinker stays, but only the
 * relations of the thinker or concept selected, and those of a traced path, are drawn.
 */
import type { LayoutMode } from '../view.ts';
import type { ConceptOverlay } from './concepts.ts';
import type { Visible } from './filters.ts';
import type { PathStep } from './path.ts';

/**
 * The most relations the timeline draws at once. Its lanes are far apart, so each
 * line crosses the whole screen, and more of them hide the thinkers.
 */
const MAX_TIMELINE_CONNECTIONS = 300;

/** Whether a layout has too many relations to show them before a thinker is selected. */
export function areConnectionsCrowded(layout: LayoutMode, edgeCount: number): boolean {
  return layout === 'timeline' && edgeCount > MAX_TIMELINE_CONNECTIONS;
}

/**
 * `visible` keeping only the relations that touch `keptId` or lie on `path`.
 *
 * @param keptId The selected thinker or concept, whose relations still show; null for none.
 * @param path The chain of relations being traced, drawn whole; null for none.
 */
export function withoutConnections(
  visible: Visible,
  keptId: string | null,
  path: readonly PathStep[] | null,
): Visible {
  const onPath = new Set(path?.map((step) => step.edge.id));
  return {
    thinkers: visible.thinkers,
    edges: visible.edges.filter(
      (edge) => edge.source === keptId || edge.target === keptId || onPath.has(edge.id),
    ),
  };
}

/** `overlay` keeping every concept but only the links that touch `keptId`. */
export function conceptsWithoutConnections(
  overlay: ConceptOverlay,
  keptId: string | null,
): ConceptOverlay {
  return {
    concepts: overlay.concepts,
    links: overlay.links.filter((link) => link.thinker === keptId || link.concept === keptId),
  };
}
