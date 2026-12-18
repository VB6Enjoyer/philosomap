/**
 * A thinker's lineage: who they learned from, who learned from them, and so on
 * for a few generations each way. Only teaching and influence count; critiques,
 * collaborations and debates pass no ideas down a line.
 */
import type { RelationType } from '../data/schema.ts';
import { LEARNING_RELATION_TYPES } from '../data/vocabulary.ts';
import type { Visible } from './filters.ts';

export interface Lineage extends Visible {
  /**
   * Generation of each thinker in the lineage: 0 for the thinker, -1 for those
   * they learned from, -2 for those those learned from, 1 for those who learned
   * from them, and so on.
   */
  generations: Map<string, number>;
}

const LEARNED_FROM: ReadonlySet<RelationType> = new Set(LEARNING_RELATION_TYPES);

/**
 * The lineage of `thinkerId` within `visible`, up to `maxGenerations` each way.
 * A thinker reached both ways, as when two influenced each other, counts as an
 * ancestor.
 */
export function lineage(visible: Visible, thinkerId: string, maxGenerations: number): Lineage {
  const learning = visible.edges.filter(
    ({ type, source, target }) =>
      LEARNED_FROM.has(type) && visible.thinkers.has(source) && visible.thinkers.has(target),
  );
  const teachersOf = adjacency(learning.map(({ source, target }) => [source, target]));
  const learnersOf = adjacency(learning.map(({ source, target }) => [target, source]));

  const generations = new Map([[thinkerId, 0]]);
  walk(generations, thinkerId, teachersOf, -1, maxGenerations);
  walk(generations, thinkerId, learnersOf, 1, maxGenerations);
  return {
    generations,
    thinkers: new Set(generations.keys()),
    edges: learning.filter(
      ({ source, target }) => generations.has(source) && generations.has(target),
    ),
  };
}

function adjacency(pairs: readonly (readonly [string, string])[]): Map<string, string[]> {
  const next = new Map<string, string[]>();
  for (const [from, to] of pairs) next.set(from, [...(next.get(from) ?? []), to]);
  return next;
}

/** Breadth-first from `start`, numbering each newly reached generation `step`, `2 × step`, … */
function walk(
  generations: Map<string, number>,
  start: string,
  next: ReadonlyMap<string, readonly string[]>,
  step: 1 | -1,
  maxGenerations: number,
): void {
  let frontier = [start];
  for (let distance = 1; distance <= maxGenerations && frontier.length > 0; distance++) {
    const reached: string[] = [];
    for (const id of frontier) {
      for (const neighbour of next.get(id) ?? []) {
        if (generations.has(neighbour)) continue;
        generations.set(neighbour, distance * step);
        reached.push(neighbour);
      }
    }
    frontier = reached;
  }
}
