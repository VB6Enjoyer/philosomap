/** The player's best scores and daily results, kept in localStorage on their own device. */
import { createStoredState, type StoredState } from '../storedState.ts';
import {
  GAMES,
  challengeHash,
  isDay,
  isOneOf,
  parseChallenge,
  type Challenge,
  type GameId,
} from './challenge.ts';
import { DIFFICULTIES, type Difficulty } from './world.ts';

const STORAGE_KEY = 'philosomap-games';
export const BEST_SCORES_KEPT = 5;

export interface Score {
  points: number;
  /** The day it was played. */
  day: string;
  /** Hash of the challenge; playing the same one again is no new score, as its answers are known. */
  challenge: string;
}

export interface Scores {
  /** The difficulty last played, to start from. */
  difficulty: Difficulty;
  /** Best first, by game and difficulty, such as `connect/easy`. */
  best: Readonly<Record<string, readonly Score[]>>;
  /** The last daily challenge played, by game and difficulty. */
  daily: Readonly<Record<string, Pick<Score, 'points' | 'day'>>>;
}

const NONE: Scores = { difficulty: 'easy', best: {}, daily: {} };

export function scoresKey(game: GameId, difficulty: Difficulty): string {
  return `${game}/${difficulty}`;
}

const KEYS = GAMES.flatMap((game) => DIFFICULTIES.map((difficulty) => scoresKey(game, difficulty)));

export interface ScoreStore extends Omit<StoredState<Scores>, 'change'> {
  chooseDifficulty: (difficulty: Difficulty) => void;
  /** Keeps the score of a finished game, played on `today`, if it is one to keep. */
  record: (challenge: Challenge, points: number, today: string) => void;
}

/** @param storage Called rather than read, since browsers that block storage throw on access. */
export function createScoreStore(storage: () => Pick<Storage, 'getItem' | 'setItem'>): ScoreStore {
  const { change, ...state } = createStoredState<Scores>({
    key: STORAGE_KEY,
    initial: NONE,
    parse: parseScores,
    storage,
  });
  return {
    ...state,
    chooseDifficulty: (difficulty) => change((scores) => ({ ...scores, difficulty })),
    record: (challenge, points, today) =>
      change((scores) => withScore(scores, challenge, points, today)),
  };
}

function withScore(scores: Scores, challenge: Challenge, points: number, today: string): Scores {
  const key = scoresKey(challenge.game, challenge.difficulty);
  const hash = challengeHash(challenge);
  const best = scores.best[key] ?? [];
  const isRepeat = best.some((score) => score.challenge === hash);
  const isTodays = challenge.seed === today && scores.daily[key]?.day !== today;
  return {
    ...scores,
    best:
      isRepeat || points <= 0
        ? scores.best
        : { ...scores.best, [key]: ranked([...best, { points, day: today, challenge: hash }]) },
    daily: isTodays ? { ...scores.daily, [key]: { points, day: today } } : scores.daily,
  };
}

/** Of equal scores, the first one made stays ahead. */
function ranked(scores: readonly Score[]): Score[] {
  return scores.toSorted((left, right) => right.points - left.points).slice(0, BEST_SCORES_KEPT);
}

function parseScores(saved: { difficulty?: unknown; best?: unknown; daily?: unknown }): Scores {
  return {
    difficulty: isOneOf(DIFFICULTIES, saved.difficulty) ? saved.difficulty : NONE.difficulty,
    best: byKey(saved.best, (scores) =>
      Array.isArray(scores) ? ranked(scores.filter(isScore)) : undefined,
    ),
    daily: byKey(saved.daily, (score) => (isDayScore(score) ? score : undefined)),
  };
}

function byKey<T>(saved: unknown, parse: (value: unknown) => T | undefined): Record<string, T> {
  if (typeof saved !== 'object' || saved === null) return {};
  return Object.fromEntries(
    KEYS.flatMap((key) => {
      const value = parse((saved as Record<string, unknown>)[key]);
      return value === undefined ? [] : [[key, value]];
    }),
  );
}

function isDayScore(value: unknown): value is Pick<Score, 'points' | 'day'> {
  if (typeof value !== 'object' || value === null) return false;
  const { points, day } = value as Partial<Record<keyof Score, unknown>>;
  return Number.isSafeInteger(points) && (points as number) >= 0 && isDay(day);
}

function isScore(value: unknown): value is Score {
  if (!isDayScore(value)) return false;
  const { challenge } = value as Partial<Record<keyof Score, unknown>>;
  return typeof challenge === 'string' && parseChallenge(challenge) !== null;
}
