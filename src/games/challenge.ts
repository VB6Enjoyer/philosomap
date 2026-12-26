/**
 * What a game is about: its difficulty and the seed its questions come from.
 * The page's address names it, e.g. `#/connect/easy/2026-12-26` for a day's
 * challenge, so a link gives a friend the very same game.
 */
import { DIFFICULTIES, type Difficulty } from './world.ts';

export const GAMES = [
  'connect',
  'who-am-i',
  'order',
  'quiz',
  'quick-fire',
  'connection',
  'guessr',
] as const;
export type GameId = (typeof GAMES)[number];

export interface Challenge {
  game: GameId;
  difficulty: Difficulty;
  /** The day of a daily challenge, such as `2026-12-26`, or a random seed. */
  seed: string;
}

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const SEED_LENGTH = 6;
const SEED_LETTERS = 'abcdefghijkmnpqrstuvwxyz23456789';
const SEED_PATTERN = new RegExp(`^[${SEED_LETTERS}]{${SEED_LENGTH}}$`);

/** The challenge a hash names, or null for the list of games. */
export function parseChallenge(hash: string): Challenge | null {
  const [root, game, difficulty, seed, ...rest] = hash.split('/');
  if (root !== '#' || rest.length > 0) return null;
  if (!isOneOf(GAMES, game) || !isOneOf(DIFFICULTIES, difficulty)) return null;
  if (!seed || !(isDay(seed) || SEED_PATTERN.test(seed))) return null;
  return { game, difficulty, seed };
}

export function challengeHash({ game, difficulty, seed }: Challenge): string {
  return `#/${game}/${difficulty}/${seed}`;
}

/** A seed no one has played, made of letters that are not mistaken for one another. */
export function newSeed(random: () => number = Math.random): string {
  return Array.from(
    { length: SEED_LENGTH },
    () => SEED_LETTERS[Math.floor(random() * SEED_LETTERS.length)],
  ).join('');
}

/** The day where the player is, which is the seed of its daily challenges. */
export function dayOf(date: Date): string {
  const parts = [date.getFullYear(), date.getMonth() + 1, date.getDate()];
  return parts.map((part, index) => String(part).padStart(index === 0 ? 4 : 2, '0')).join('-');
}

/** Whether a seed, or anything saved as one, names a day there is. */
export function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !DAY_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

const DAY_FORMAT = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });

/** "26 December 2026". */
export function formatDay(day: string): string {
  return DAY_FORMAT.format(new Date(`${day}T00:00:00Z`));
}

export function isOneOf<T extends string>(values: readonly T[], value: unknown): value is T {
  return (values as readonly unknown[]).includes(value);
}
