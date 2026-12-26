import { describe, expect, it } from 'vitest';
import { challengeHash, dayOf, formatDay, isDay, newSeed, parseChallenge } from './challenge.ts';
import { seededRandom } from './random.ts';

describe('parseChallenge', () => {
  it('reads back the address of a daily challenge and of a free game', () => {
    for (const seed of ['2026-12-26', newSeed(seededRandom('any'))]) {
      const challenge = { game: 'connect', difficulty: 'hard', seed } as const;
      expect(parseChallenge(challengeHash(challenge))).toEqual(challenge);
    }
  });

  it('takes anything else for the list of games', () => {
    const others = [
      '',
      '#/',
      '#/connect',
      '#/connect/easy',
      '#/chess/easy/abcdef',
      '#/connect/trivial/abcdef',
      '#/connect/easy/<b>abc',
      '#/connect/easy/2026-02-30',
      '#/connect/easy/abcdef/more',
    ];
    for (const hash of others) expect(parseChallenge(hash)).toBeNull();
  });
});

describe('days', () => {
  it('are those where the player is, whatever the time', () => {
    expect(dayOf(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05');
    expect(dayOf(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });

  it('are told from days there are not', () => {
    expect(isDay('2028-02-29')).toBe(true);
    expect(isDay('2026-02-29')).toBe(false);
    expect(isDay('2026-13-01')).toBe(false);
    expect(isDay(20260105)).toBe(false);
  });

  it('are written out in full', () => {
    expect(formatDay('2026-12-26')).toBe('26 December 2026');
  });
});
