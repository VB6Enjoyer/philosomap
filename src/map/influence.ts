/**
 * "Size by influence": each thinker's circle grows with how many of the thinkers
 * shown studied under them or were influenced by them, so the map answers who
 * mattered most within the current filters rather than overall.
 */
import type { GraphEdge, RelationType } from '../data/schema.ts';

/** No smaller than the smallest tier, so every circle stays easy to click. */
export const MIN_INFLUENCE_SIZE = 9;
export const MAX_INFLUENCE_SIZE = 28;

/** Relations recorded on the learner's side; their target is the one who passed ideas on. */
const LEARNED_FROM: ReadonlySet<RelationType> = new Set(['studied_under', 'influenced_by']);

/** How many distinct thinkers each thinker taught or influenced, over `edges`. */
export function influenceCounts(edges: Iterable<GraphEdge>): Map<string, number> {
  const learners = new Map<string, Set<string>>();
  for (const { type, source, target } of edges) {
    if (!LEARNED_FROM.has(type)) continue;
    const ofTarget = learners.get(target) ?? new Set<string>();
    ofTarget.add(source);
    learners.set(target, ofTarget);
  }
  return new Map([...learners].map(([id, learnerIds]) => [id, learnerIds.size]));
}

/**
 * Radius for each of `thinkerIds`, relative to the most influential among them.
 * The extra radius goes with the square root of the count, so a circle's area,
 * which is what the eye compares, tracks influence.
 */
export function influenceSizes(
  thinkerIds: Iterable<string>,
  edges: Iterable<GraphEdge>,
): Record<string, number> {
  const counts = influenceCounts(edges);
  const ids = [...thinkerIds];
  const maxCount = Math.max(0, ...ids.map((id) => counts.get(id) ?? 0));
  const sizes: Record<string, number> = {};
  for (const id of ids) {
    const share = maxCount === 0 ? 0 : (counts.get(id) ?? 0) / maxCount;
    sizes[id] = MIN_INFLUENCE_SIZE + (MAX_INFLUENCE_SIZE - MIN_INFLUENCE_SIZE) * Math.sqrt(share);
  }
  return sizes;
}
