import { describe, expect, it } from 'vitest';
import type { Challenge } from './challenge.ts';
import { BEST_SCORES_KEPT, createScoreStore } from './scores.ts';

const TODAY = '2026-12-26';
const challenge = (seed: string): Challenge => ({ game: 'connect', difficulty: 'easy', seed });

function setUp(saved?: string) {
  let text = saved ?? null;
  const storage = {
    getItem: () => text,
    setItem: (_key: string, value: string) => void (text = value),
  };
  return { store: createScoreStore(() => storage), reopen: () => createScoreStore(() => storage) };
}

describe('the score store', () => {
  it('keeps the best scores, best first, for the next visit', () => {
    const { store, reopen } = setUp();
    [10, 60, 30, 50, 20, 40].forEach((points, index) =>
      store.record(challenge(`abcde${index + 2}`), points, TODAY),
    );
    const best = reopen().current().best['connect/easy']!;
    expect(best.map(({ points }) => points)).toEqual([60, 50, 40, 30, 20]);
    expect(best).toHaveLength(BEST_SCORES_KEPT);
  });

  it('counts a challenge once, as its answers are known the second time', () => {
    const { store } = setUp();
    store.record(challenge('abcdef'), 100, TODAY);
    store.record(challenge('abcdef'), 300, TODAY);
    expect(store.current().best['connect/easy']!.map(({ points }) => points)).toEqual([100]);
  });

  it('keeps the first result of today’s challenge, and none of another day’s', () => {
    const { store } = setUp();
    store.record(challenge('2026-12-25'), 90, TODAY);
    expect(store.current().daily).toEqual({});
    store.record(challenge(TODAY), 0, TODAY);
    store.record(challenge(TODAY), 200, TODAY);
    expect(store.current().daily['connect/easy']).toEqual({ points: 0, day: TODAY });
  });

  it('has no place for a score of nothing among the best', () => {
    const { store } = setUp();
    store.record(challenge('abcdef'), 0, TODAY);
    expect(store.current().best).toEqual({});
  });

  it('leaves out what is malformed in what was saved', () => {
    const good = { points: 80, day: TODAY, challenge: '#/connect/easy/abcdef' };
    const { store } = setUp(
      JSON.stringify({
        difficulty: 'godlike',
        best: {
          'connect/easy': [good, { ...good, points: 'many' }, { ...good, challenge: 'x' }, null],
          'who-am-i/hard': 'none',
          'chess/easy': [good],
        },
        daily: { 'connect/easy': { points: 5, day: 'yesterday' } },
      }),
    );
    expect(store.current()).toEqual({
      difficulty: 'easy',
      best: { 'connect/easy': [good] },
      daily: {},
    });
  });
});
