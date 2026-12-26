import { describe, expect, it } from 'vitest';
import { resultText, withoutAnswers, type GameResult } from './result.ts';

const ORIGIN = 'https://example.org';
const row = (name: string, note: string, isAnswer: boolean) => ({
  ...{ thinkerId: name.toLowerCase(), name, note, isAnswer },
});

const ROUTE: GameResult = {
  points: 200,
  maxPoints: 200,
  sections: [
    {
      heading: 'My route (2 steps)',
      isRoute: true,
      rows: [
        row('Kant', '', false),
        row('Hegel', 'influenced', true),
        row('Marx', 'influenced', false),
      ],
    },
  ],
};
const LIST: GameResult = {
  points: 75,
  maxPoints: 200,
  sections: [
    {
      heading: 'Thinkers',
      isRoute: false,
      rows: [row('Kant', '3 clues, 75 points', true), row('Hume', 'not found', true)],
    },
  ],
};
const DAILY = { game: 'connect', difficulty: 'easy', seed: '2026-12-26' } as const;

describe('resultText', () => {
  it('gives the score, the route and a link to the same challenge', () => {
    expect(resultText(DAILY, ROUTE, ORIGIN)).toBe(
      [
        'Philosomap: Connect two thinkers (Easy, 26 December 2026)',
        '200 of 200 points',
        'My route (2 steps): Kant → Hegel → Marx',
        'https://example.org/games/#/connect/easy/2026-12-26',
      ].join('\n'),
    );
  });

  it('numbers thinkers guessed one by one, and names no day for a free game', () => {
    const text = resultText({ game: 'who-am-i', difficulty: 'hard', seed: 'abcdef' }, LIST, ORIGIN);
    expect(text).toContain('Philosomap: Who am I? (Hard)\n');
    expect(text).toContain('1. Kant: 3 clues, 75 points\n2. Hume: not found\n');
  });
});

describe('withoutAnswers', () => {
  it('hides what was to be found, but not the question', () => {
    expect(resultText(DAILY, withoutAnswers(ROUTE), ORIGIN)).toContain('Kant → ? → Marx');
    expect(resultText(DAILY, withoutAnswers(LIST), ORIGIN)).toContain('1. ?: 3 clues, 75 points');
  });

  it('gives no hint of how a hidden thinker relates to the others', () => {
    const [{ rows }] = withoutAnswers(ROUTE).sections as [GameResult['sections'][number]];
    expect(rows.map(({ note }) => note)).toEqual(['', '', '']);
  });
});
