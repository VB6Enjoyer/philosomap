/** How far in and out the camera goes to show one thinker or a group. Larger ratios are further out. */

const SINGLE_NODE_RATIO = 0.6;
const MIN_GROUP_RATIO = 0.3;
const MAX_GROUP_RATIO = 1.2;
/** The camera ratio at which sigma fits the whole map. */
const WHOLE_MAP_RATIO = 1;

export interface ZoomLimits {
  /** For one thinker. */
  single: number;
  /** Closest and furthest for a group, which gets whatever fits it in between. */
  min: number;
  max: number;
}

/**
 * @param layoutRatio The camera ratio at which the map is drawn at the scale its
 * layout is made for: the more thinkers on the map, the smaller it is. A group
 * can stretch from one end of the map to the other, so whatever it is, the
 * furthest shows the whole map.
 */
export function zoomLimits(layoutRatio: number): ZoomLimits {
  return {
    single: SINGLE_NODE_RATIO * layoutRatio,
    min: MIN_GROUP_RATIO * layoutRatio,
    max: MAX_GROUP_RATIO * Math.max(layoutRatio, WHOLE_MAP_RATIO),
  };
}
