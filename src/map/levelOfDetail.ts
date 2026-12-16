/**
 * Level of detail for the network: zoomed out, only the more important tiers
 * are drawn, and minor thinkers appear as the camera moves in. Without this the
 * whole map is a mass of overlapping circles and names.
 */

/**
 * Camera ratio (1 shows the whole network; smaller is closer) at or below which
 * each tier is drawn. Tiers 1 and 2 are always drawn.
 */
const TIER_ZOOM_RATIOS: readonly { tier: number; ratio: number }[] = [
  { tier: 3, ratio: 0.6 },
  { tier: 4, ratio: 0.3 },
];
const ALWAYS_SHOWN_TIER = 2;
const LOWEST_TIER = 4;

/** With this many thinkers or fewer on the map, as after filtering or focusing, all are drawn. */
export const SPARSE_MAP_SIZE = 120;

/** The highest tier drawn at `cameraRatio` when `shownCount` thinkers are on the map. */
export function maxTierShown(cameraRatio: number, shownCount: number): number {
  if (shownCount <= SPARSE_MAP_SIZE) return LOWEST_TIER;
  let maxTier = ALWAYS_SHOWN_TIER;
  for (const { tier, ratio } of TIER_ZOOM_RATIOS) {
    if (cameraRatio <= ratio) maxTier = tier;
  }
  return maxTier;
}

/** IDs of the thinkers whose tier is above `maxTier`. */
export function hiddenByZoom(
  thinkers: Iterable<{ id: string; tier: number }>,
  maxTier: number,
): Set<string> {
  const hidden = new Set<string>();
  for (const { id, tier } of thinkers) if (tier > maxTier) hidden.add(id);
  return hidden;
}
