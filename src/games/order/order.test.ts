import { describe, expect, it } from 'vitest';
import { compileGraph } from '../../data/compile.ts';
import { indexGraph } from '../../data/graphIndex.ts';
import type { Thinker } from '../../data/schema.ts';
import { makeDataset, makeThinker } from '../../data/testing/factories.ts';
import { seededRandom } from '../random.ts';
import { ROUNDS, inOrder, maxOrderPoints, moveTo, orderPoints, pickOrders } from './order.ts';
import { orderResult } from './orderResult.ts';

const worldOf = (thinkers: Thinker[]) => indexGraph(compileGraph(makeDataset({ thinkers })));
const bornIn = (year: number, overrides: Partial<Thinker> = {}) =>
  makeThinker(`y${Math.abs(year)}`, { born: { year }, ...overrides });

/** Twenty thinkers, one every fifty years. */
const CENTURIES = Array.from({ length: 20 }, (_, index) => bornIn(1000 + index * 50));
const FIVE = worldOf([-400, 100, 1200, 1700, 1900].map((year) => bornIn(year)));
const RIGHT = ['y400', 'y100', 'y1200', 'y1700', 'y1900'];

describe('pickOrders', () => {
  it('gives different thinkers in every round, never already in order', () => {
    const world = worldOf(CENTURIES);
    for (let seed = 0; seed < 50; seed++) {
      const rounds = pickOrders(world, 'easy', seededRandom(String(seed)));
      expect(rounds).toHaveLength(ROUNDS);
      expect(new Set(rounds.flat()).size).toBe(15);
      for (const ids of rounds) expect(ids).not.toEqual(inOrder(world, ids));
    }
  });

  it('leaves out births too close together, or too uncertain, to tell which came first', () => {
    const isAskedOnEasy = (thinkers: Thinker[]) =>
      pickOrders(worldOf(thinkers), 'easy', seededRandom('x')).length > 0;
    const four = CENTURIES.slice(0, 4);
    expect(isAskedOnEasy([...four, bornIn(1200)])).toBe(true);
    expect(isAskedOnEasy([...four, bornIn(1180)])).toBe(false);
    expect(isAskedOnEasy([...four, bornIn(1200, { born: { year: 1200, circa: true } })])).toBe(
      false,
    );
  });

  it('leaves out bands, which are not born, and thinkers whose birth is not known', () => {
    const four = CENTURIES.slice(0, 4);
    const others = [bornIn(1900, { kind: 'band' }), makeThinker('unknown')];
    expect(pickOrders(worldOf([...four, ...others]), 'easy', seededRandom('x'))).toEqual([]);
  });
});

describe('orderPoints', () => {
  it('counts years before our era as earlier', () => {
    expect(inOrder(FIVE, RIGHT.toReversed())).toEqual(RIGHT);
  });

  it('gives points for every two thinkers the right way round', () => {
    expect(orderPoints(FIVE, RIGHT)).toBe(maxOrderPoints(5));
    expect(orderPoints(FIVE, RIGHT.toReversed())).toBe(0);
    expect(orderPoints(FIVE, ['y100', 'y400', 'y1200', 'y1700', 'y1900'])).toBe(90);
  });
});

describe('orderResult', () => {
  it('lists the right order, with the date and how far off each was', () => {
    const result = orderResult(FIVE, [['y1200', 'y100', 'y400', 'y1700', 'y1900']]);
    expect(result).toMatchObject({ points: 70, maxPoints: 100 });
    expect(result.sections[0]!.rows.slice(0, 2)).toMatchObject([
      { name: 'y400', secret: 'born 400 BCE', note: '2 places off', mark: 'wrong' },
      { name: 'y100', secret: 'born 100 CE', note: 'right place', mark: 'right' },
    ]);
  });
});

describe('moveTo', () => {
  it('moves an item forwards and backwards, without leaving the list', () => {
    expect(moveTo(['a', 'b', 'c'], 'a', 1)).toEqual(['b', 'a', 'c']);
    expect(moveTo(['a', 'b', 'c'], 'c', 0)).toEqual(['c', 'a', 'b']);
    expect(moveTo(['a', 'b', 'c'], 'a', 9)).toEqual(['b', 'c', 'a']);
    expect(moveTo(['a', 'b', 'c'], 'c', -1)).toEqual(['c', 'a', 'b']);
  });
});
