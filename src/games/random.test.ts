import { describe, expect, it } from 'vitest';
import { pickOne, seededRandom, shuffled } from './random.ts';

const drawn = (seed: string) => Array.from({ length: 5 }, seededRandom(seed));

describe('seededRandom', () => {
  it('gives the same numbers for the same seed, and others for another', () => {
    expect(drawn('2026-12-26')).toEqual(drawn('2026-12-26'));
    expect(drawn('2026-12-26')).not.toEqual(drawn('2026-12-27'));
  });

  it('spreads evenly from 0 to 1', () => {
    const random = seededRandom('spread');
    const tenths = new Array<number>(10).fill(0);
    for (let count = 0; count < 10_000; count++) tenths[Math.floor(random() * 10)]!++;
    for (const count of tenths) expect(Math.abs(count - 1000)).toBeLessThan(150);
  });
});

describe('shuffled', () => {
  it('keeps every item, and leaves the list it was given alone', () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    const result = shuffled(items, seededRandom('x'));
    expect(result).not.toEqual(items);
    expect(result.toSorted()).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(items).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});

describe('pickOne', () => {
  it('finds nothing in an empty list', () => {
    expect(pickOne([], seededRandom('x'))).toBeUndefined();
  });
});
