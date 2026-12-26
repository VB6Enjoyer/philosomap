/**
 * Level of detail for the network: zoomed out, only the more important tiers
 * are drawn, and minor thinkers appear as the camera moves in. Without this the
 * whole map is a mass of overlapping circles and names.
 */
import { tierShownAtZoom } from '../data/nodeSize.ts';

const LOWEST_TIER = 4;

/** With this many thinkers or fewer on the map, as after filtering or focusing, all are drawn. */
export const SPARSE_MAP_SIZE = 120;

/**
 * The highest tier drawn at `relativeZoom` when `shownCount` thinkers are on the
 * map. `relativeZoom` is the zoom compared to the scale the layout is made for
 * (1 there, smaller when closer), so a small screen, which fits the map further
 * out, draws fewer tiers until the reader zooms in. Canonical thinkers are always drawn.
 */
export function maxTierShown(relativeZoom: number, shownCount: number): number {
  if (shownCount <= SPARSE_MAP_SIZE) return LOWEST_TIER;
  let maxTier = 1;
  for (let tier = 2; tier <= LOWEST_TIER; tier++) {
    if (relativeZoom <= tierShownAtZoom(tier)) maxTier = tier;
  }
  return maxTier;
}

/** IDs of the thinkers whose tier is above `maxTier`, but for those in `alwaysShown`. */
export function hiddenByZoom(
  thinkers: Iterable<{ id: string; tier: number }>,
  maxTier: number,
  alwaysShown: ReadonlySet<string> = new Set(),
): Set<string> {
  const hidden = new Set<string>();
  for (const { id, tier } of thinkers) if (tier > maxTier && !alwaysShown.has(id)) hidden.add(id);
  return hidden;
}
