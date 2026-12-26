/** Put them in order: sort thinkers by the year they were born. */
import type { GraphIndex } from '../../data/graphIndex.ts';
import type { HistoricalDate, MapThinker } from '../../data/schema.ts';
import { shuffled, type Random } from '../random.ts';
import type { Difficulty } from '../world.ts';

export const ROUNDS = 3;
export const THINKERS_PER_ROUND = 5;
export const POINTS_PER_PAIR = 10;

/** Years there are at least between any two births of a round. */
const MIN_YEARS_APART: Record<Difficulty, number> = {
  easy: 40,
  medium: 20,
  hard: 10,
  impossible: 5,
};
/** More years are needed where one of the births is only known about, or the answer could be wrong. */
const EXTRA_YEARS_IF_CIRCA = 40;

interface Birth {
  id: string;
  born: HistoricalDate;
}

/** For each round, thinkers to sort, in the order the player gets them. */
export function pickOrders(world: GraphIndex, difficulty: Difficulty, random: Random): string[][] {
  const births = shuffled(world.graph.thinkers.flatMap(birthOf), random);
  const used = new Set<string>();
  const rounds: string[][] = [];
  while (rounds.length < ROUNDS) {
    const round: Birth[] = [];
    for (const birth of births) {
      if (round.length === THINKERS_PER_ROUND) break;
      const isFarEnough = round.every((other) => areFarApart(birth, other, difficulty));
      if (!used.has(birth.id) && isFarEnough) round.push(birth);
    }
    if (round.length < THINKERS_PER_ROUND) break;
    const ids = round.map(({ id }) => id);
    ids.forEach((id) => used.add(id));
    rounds.push(ids);
  }
  return rounds.map((ids) => unsolved(world, ids));
}

/** Bands are formed, not born. */
function birthOf({ id, kind, born }: MapThinker): Birth[] {
  return born && kind !== 'band' ? [{ id, born }] : [];
}

function areFarApart({ born: one }: Birth, { born: other }: Birth, difficulty: Difficulty) {
  const extra = one.circa || other.circa ? EXTRA_YEARS_IF_CIRCA : 0;
  return Math.abs(one.year - other.year) >= MIN_YEARS_APART[difficulty] + extra;
}

/** The same thinkers, turned round if chance has already put them in order. */
function unsolved(world: GraphIndex, ids: string[]): string[] {
  const isSolved = inOrder(world, ids).every((id, position) => id === ids[position]);
  return isSolved ? ids.toReversed() : ids;
}

/** The thinkers from the first born to the last. */
export function inOrder(world: GraphIndex, ids: readonly string[]): string[] {
  const yearOf = (id: string) => world.thinkers.get(id)?.born?.year ?? 0;
  return ids.toSorted((left, right) => yearOf(left) - yearOf(right));
}

/** Points for every two thinkers the right way round, wherever they stand. */
export function orderPoints(world: GraphIndex, ids: readonly string[]): number {
  const right = inOrder(world, ids);
  let points = 0;
  ids.forEach((id, position) => {
    for (const later of ids.slice(position + 1)) {
      if (right.indexOf(id) < right.indexOf(later)) points += POINTS_PER_PAIR;
    }
  });
  return points;
}

export function maxOrderPoints(count: number): number {
  return ((count * (count - 1)) / 2) * POINTS_PER_PAIR;
}

/** The list with one item moved to a position, kept within it. */
export function moveTo<T>(items: readonly T[], item: T, position: number): T[] {
  const others = items.filter((other) => other !== item);
  return others.toSpliced(Math.max(0, position), 0, item);
}
