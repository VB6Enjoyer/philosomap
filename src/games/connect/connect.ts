/** Connect two thinkers: go from one to the other, step by step, along the relations between them. */
import type { GraphIndex } from '../../data/graphIndex.ts';
import type { GraphEdge } from '../../data/schema.ts';
import { describeStep, shortestPath, type PathStep } from '../../explore/path.ts';
import { pickOne, shuffled, type Random } from '../random.ts';
import type { Difficulty } from '../world.ts';

/** How many steps apart the two are at the least and at the most. */
const DISTANCES: Record<Difficulty, { min: number; max: number }> = {
  easy: { min: 2, max: 3 },
  medium: { min: 3, max: 4 },
  hard: { min: 3, max: 5 },
  impossible: { min: 4, max: 6 },
};
export const POINTS_PER_STEP = 100;

const RELATION_LIST = new Intl.ListFormat('en');

export interface Pair {
  startId: string;
  goalId: string;
  /** A route no other is shorter than. */
  shortest: PathStep[];
}

export interface Connection {
  id: string;
  name: string;
  tier: number;
  /** How the thinker one is at relates to this one, such as "taught" or "taught and influenced". */
  relation: string;
}

/**
 * Two thinkers of `world` as far apart as the difficulty asks, however few such pairs there are.
 *
 * @returns null when no two are far enough apart, as in a very small world.
 */
export function pickPair(world: GraphIndex, difficulty: Difficulty, random: Random): Pair | null {
  const range = DISTANCES[difficulty];
  const neighbours = neighboursOf(world.graph.edges);
  const starts = shuffled([...neighbours.keys()].sort(), random);
  for (const startId of starts) {
    // The distance first, as there are far more thinkers a long way off than near.
    const distances = shuffled(numbersBetween(range.min, range.max), random);
    const byDistance = thinkersByDistance(neighbours, startId, range.max);
    for (const distance of distances) {
      const goalId = pickOne((byDistance[distance] ?? []).toSorted(), random);
      const shortest = goalId && shortestPath(world.graph.edges, startId, goalId);
      if (goalId && shortest) return { startId, goalId, shortest };
    }
  }
  return null;
}

/** Everyone a thinker is related to, the most canonical first and then by name. */
export function connectionsOf(world: GraphIndex, id: string): Connection[] {
  const relations = new Map<string, Set<string>>();
  for (const edge of world.graph.edges) {
    if (edge.source !== id && edge.target !== id) continue;
    const to = edge.source === id ? edge.target : edge.source;
    const phrases = relations.get(to) ?? new Set();
    relations.set(to, phrases.add(describeStep({ from: id, to, edge })));
  }
  return [...relations]
    .flatMap(([otherId, phrases]) => {
      const other = world.thinkers.get(otherId);
      if (!other) return [];
      return [
        {
          id: otherId,
          name: other.name,
          tier: other.tier,
          relation: RELATION_LIST.format(phrases),
        },
      ];
    })
    .sort((left, right) => left.tier - right.tier || left.name.localeCompare(right.name));
}

export interface ConnectState {
  /** From the start to where the player is. */
  route: readonly string[];
  /** Every step taken, going back included. */
  steps: number;
  hasGivenUp: boolean;
}

export function startConnect({ startId }: Pair): ConnectState {
  return { route: [startId], steps: 0, hasGivenUp: false };
}

export function stepTo(state: ConnectState, id: string): ConnectState {
  return { ...state, route: [...state.route, id], steps: state.steps + 1 };
}

/** Counts as a step, or trying every way out would cost nothing. */
export function stepBack(state: ConnectState): ConnectState {
  if (state.route.length < 2) return state;
  return { ...state, route: state.route.slice(0, -1), steps: state.steps + 1 };
}

export function hasArrived(state: ConnectState, { goalId }: Pair): boolean {
  return state.route.at(-1) === goalId;
}

/** 100 for each step of the shortest route, and less the more steps were taken; none for giving up. */
export function connectPoints(state: ConnectState, pair: Pair): number {
  if (!hasArrived(state, pair)) return 0;
  const { length } = pair.shortest;
  return Math.round((POINTS_PER_STEP * length * length) / state.steps);
}

function neighboursOf(edges: readonly GraphEdge[]): Map<string, Set<string>> {
  const neighbours = new Map<string, Set<string>>();
  const link = (from: string, to: string) =>
    neighbours.set(from, (neighbours.get(from) ?? new Set()).add(to));
  for (const { source, target } of edges) {
    link(source, target);
    link(target, source);
  }
  return neighbours;
}

/** The thinkers 0, 1, 2… steps from `startId`, up to `max` steps. */
function thinkersByDistance(
  neighbours: ReadonlyMap<string, ReadonlySet<string>>,
  startId: string,
  max: number,
): string[][] {
  const seen = new Set([startId]);
  const rings = [[startId]];
  while (rings.length <= max) {
    const ring: string[] = [];
    for (const id of rings.at(-1)!) {
      for (const next of neighbours.get(id) ?? []) {
        if (seen.has(next)) continue;
        seen.add(next);
        ring.push(next);
      }
    }
    rings.push(ring);
  }
  return rings;
}

function numbersBetween(min: number, max: number): number[] {
  return Array.from({ length: max - min + 1 }, (_, index) => min + index);
}
