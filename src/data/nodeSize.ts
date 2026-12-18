/**
 * Node radius in screen pixels. Lives with the data because the build-time
 * layout keeps nodes of these sizes from overlapping; the map draws them.
 */

/** Index = tier (1 = canonical … 4 = minor); canonical thinkers are drawn largest. */
const NODE_SIZE_BY_TIER = [0, 22, 16, 12, 9] as const;

export function nodeSize(tier: number): number {
  return NODE_SIZE_BY_TIER[tier] ?? NODE_SIZE_BY_TIER[4];
}

/** A concept's square, from its centre to a corner: about the width of a tier-2 circle. */
export const CONCEPT_NODE_SIZE = 16;
