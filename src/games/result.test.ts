import { describe, expect, it } from 'vitest';
import { resultText, withoutAnswers, type GameResult } from './result.ts';

const ORIGIN = 'https://example.org';
const row = (name: string, note: string, isAnswer: boolean) => ({
  ...{ thinkerIds: [name.toLowerCase()], name, note, isAnswer },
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
const QUESTIONS: GameResult = {
  points: 5,
  maxPoints: 20,
  sections: [
    {
      heading: 'Questions',
      isRoute: false,
      rows: [
        { ...row('Who taught Aristotle?', 'right', false), secret: 'Plato', mark: 'right' },
        {
          ...row('Born in Canada', 'wrong', false),
          ...{ secret: 'Charles Taylor', mark: 'wrong', areFacesSecret: true },
        },
      ],
    },
  ],
};
const ANSWERS = { hasAnswers: true };
const NO_ANSWERS = { hasAnswers: false };
const DAILY = { game: 'connect', difficulty: 'easy', seed: '2026-12-26' } as const;

describe('resultText', () => {
  it('gives the score, the route and a link to the same challenge', () => {
    expect(resultText(DAILY, ROUTE, ORIGIN, ANSWERS)).toBe(
      [
        'Philosomap: Connect two thinkers (Easy, 26 December 2026)',
        '200 of 200 points',
        'My route (2 steps): Kant → Hegel → Marx',
        'https://example.org/games/#/connect/easy/2026-12-26',
      ].join('\n'),
    );
  });

  it('numbers thinkers guessed one by one, and names no day for a free game', () => {
    const text = resultText(
      { game: 'who-am-i', difficulty: 'hard', seed: 'abcdef' },
      LIST,
      ORIGIN,
      ANSWERS,
    );
    expect(text).toContain('Philosomap: Who am I? (Hard)\n');
    expect(text).toContain('1. Kant: 3 clues, 75 points\n2. Hume: not found\n');
  });
});

describe('withoutAnswers', () => {
  it('sums up questions in coloured squares, as the questions alone would say little', () => {
    const text = resultText(DAILY, QUESTIONS, ORIGIN, NO_ANSWERS);
    expect(text).toContain('Questions: 🟩🟥');
    expect(text).not.toMatch(/Plato|Taylor/);
    expect(resultText(DAILY, QUESTIONS, ORIGIN, ANSWERS)).toContain(
      '1. Who taught Aristotle? Plato, right\n2. Born in Canada: Charles Taylor, wrong',
    );
  });

  it('keeps what was asked, without the answer or the faces that show it', () => {
    const [{ rows }] = withoutAnswers(QUESTIONS).sections as [GameResult['sections'][number]];
    expect(rows.map(({ name }) => name)).toEqual(['Who taught Aristotle?', 'Born in Canada']);
    expect(rows.map(({ secret }) => secret)).toEqual([undefined, undefined]);
    expect(rows[1]!.thinkerIds).toEqual([]);
  });

  it('hides what was to be found, but not the question', () => {
    expect(resultText(DAILY, ROUTE, ORIGIN, NO_ANSWERS)).toContain('Kant → ? → Marx');
    expect(resultText(DAILY, LIST, ORIGIN, NO_ANSWERS)).toContain('1. ?: 3 clues, 75 points');
  });

  it('gives no hint of how a hidden thinker relates to the others', () => {
    const [{ rows }] = withoutAnswers(ROUTE).sections as [GameResult['sections'][number]];
    expect(rows.map(({ note }) => note)).toEqual(['', '', '']);
  });
});
