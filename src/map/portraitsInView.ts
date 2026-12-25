/**
 * Which portraits to load. The map holds thousands, most of them out of view or
 * left out at the current zoom, so each is fetched only once its thinker shows.
 */

/** How far outside the map, in pixels, a portrait is already loaded, so that a short drag finds it ready. */
const PRELOAD_MARGIN = 200;

/** A node as last drawn, in viewport pixels. */
export interface DrawnNode {
  id: string;
  /** 1 = canonical … 4 = minor. */
  tier: number;
  x: number;
  y: number;
  radius: number;
}

/** IDs of the nodes within or just outside the viewport, the most important first. */
export function portraitsInView(
  nodes: readonly DrawnNode[],
  viewport: { width: number; height: number },
): string[] {
  return nodes
    .filter(({ x, y, radius }) => {
      const reach = radius + PRELOAD_MARGIN;
      return x > -reach && x < viewport.width + reach && y > -reach && y < viewport.height + reach;
    })
    .sort((left, right) => left.tier - right.tier)
    .map(({ id }) => id);
}
