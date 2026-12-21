/**
 * Node sizes and the zoom at which each tier is drawn. They live with the data
 * because the build-time layout spaces nodes so that, at the zoom where a tier
 * appears, none of the nodes drawn overlap; the map draws them by the same rules.
 */

/** Index = tier (1 = canonical … 4 = minor); canonical thinkers are drawn largest. */
const NODE_SIZE_BY_TIER = [0, 20, 14, 11, 8] as const;

export function nodeSize(tier: number): number {
  return NODE_SIZE_BY_TIER[tier] ?? NODE_SIZE_BY_TIER[4];
}

/** A concept's square, from its centre to a corner: about the width of a tier-2 circle. */
export const CONCEPT_NODE_SIZE = 16;

/**
 * Screen area, in pixels, that the whole map is fitted into when it opens (a
 * laptop window minus the panels). Node sizes are in pixels, so this sets how
 * much room they need in layout units.
 */
export const FIT_AREA = { width: 1000, height: 640 };
/**
 * Pushing nodes apart widens the map, which shrinks their room on screen a little;
 * asking for slightly more room than they need makes up for it.
 */
export const OVERLAP_SAFETY = 1.05;

/**
 * Zoom, relative to the whole map fitted into FIT_AREA (1; smaller is closer), at
 * or below which each tier is drawn. Index = tier. Canonical thinkers stay in view
 * on screens much smaller than FIT_AREA, such as phones, where the fitted map is
 * that much further out; the others appear as the reader zooms in.
 */
const TIER_SHOWN_AT_ZOOM = [0, 3, 0.9, 0.5, 0.25] as const;

/** The relative zoom (see TIER_SHOWN_AT_ZOOM) at or below which `tier` is drawn. */
export function tierShownAtZoom(tier: number): number {
  return TIER_SHOWN_AT_ZOOM[tier] ?? TIER_SHOWN_AT_ZOOM[4];
}

/**
 * How much further apart two nodes must be, as a share of the room their radii
 * need at the fitted zoom, for them not to overlap once both are drawn. Drawn
 * radii grow with the square root of the zoom while distances grow linearly, so
 * pairs that only appear when zoomed in can sit closer.
 */
export function spacingFactor(firstTier: number, secondTier: number): number {
  return Math.sqrt(Math.min(tierShownAtZoom(firstTier), tierShownAtZoom(secondTier)));
}

/**
 * Pixels per layout unit with the map fitted into FIT_AREA: the scale the layout
 * is made for. The map compares its own scale to this to know how far in it is.
 */
export function layoutPixelsPerUnit(positions: readonly { x: number; y: number }[]): number {
  return 1 / (fittedUnitsPerPixel(positions) * OVERLAP_SAFETY);
}

/** Layout units per screen pixel when all the positions are fitted into FIT_AREA. */
export function fittedUnitsPerPixel(positions: readonly { x: number; y: number }[]): number {
  if (positions.length === 0) return 1;
  const xs = positions.map(({ x }) => x);
  const ys = positions.map(({ y }) => y);
  const width = Math.max(...xs) - Math.min(...xs);
  const height = Math.max(...ys) - Math.min(...ys);
  return Math.max(width / FIT_AREA.width, height / FIT_AREA.height) || 1;
}
