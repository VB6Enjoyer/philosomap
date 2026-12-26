/** How the map treats the reader's favorites. */
import type { MapThinker } from '../data/schema.ts';
import { nodeSize } from '../data/nodeSize.ts';
import type { Visible } from '../explore/filters.ts';

/** Favorites are drawn at least as large as the major thinkers, so they can be found zoomed out. */
const LEAST_PROMINENT_TIER = 2;

/** `visible` keeping only the thinkers in `ids` and the relations between them. */
export function onlyFavorites(visible: Visible, ids: ReadonlySet<string>): Visible {
  return {
    thinkers: new Set([...visible.thinkers].filter((id) => ids.has(id))),
    edges: visible.edges.filter((edge) => ids.has(edge.source) && ids.has(edge.target)),
  };
}

/**
 * Radii with those of `favorites` raised to be found when zoomed out.
 *
 * @param sizes Radius for each thinker in place of their tier's, or null for tier sizes.
 */
export function withProminentFavorites(
  sizes: Readonly<Record<string, number>> | null,
  favorites: readonly Pick<MapThinker, 'id' | 'tier'>[],
): Readonly<Record<string, number>> | null {
  if (favorites.length === 0) return sizes;
  const raised = favorites.map(({ id, tier }) => [
    id,
    Math.max(sizes?.[id] ?? nodeSize(tier), nodeSize(LEAST_PROMINENT_TIER)),
  ]);
  return { ...sizes, ...Object.fromEntries(raised) };
}
