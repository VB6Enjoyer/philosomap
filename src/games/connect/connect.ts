/** Connect two thinkers: go from one to the other, step by step, along the relations between them. */
import type { GraphIndex } from '../../data/graphIndex.ts';
import { shortestPath, type PathStep } from '../../explore/path.ts';
import { neighboursOf, thinkersByDistance } from '../connections.ts';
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

export interface Pair {
  startId: string;
  goalId: string;
  /** A route no other is shorter than. */
  shortest: PathStep[];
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

function numbersBetween(min: number, max: number): number[] {
  return Array.from({ length: max - min + 1 }, (_, index) => min + index);
}
