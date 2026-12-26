/** What the list of games says of each one. */
import { formatDay, isDay, type Challenge, type GameId } from './challenge.ts';
import { DIFFICULTY_RULES } from './world.ts';

interface GameInfo {
  title: string;
  rules: string;
}

export const GAME_INFO: Record<GameId, GameInfo> = {
  connect: {
    title: 'Connect two thinkers',
    rules:
      'Get from one thinker to another through the people they taught, influenced, criticized, debated or worked with. The closer to the shortest route, the more points.',
  },
  'who-am-i': {
    title: 'Who am I?',
    rules:
      'Guess five thinkers from clues about their time, country, ideas, works and connections. The fewer clues you need, the more points.',
  },
};

/** "Easy, 26 December 2026" for a daily challenge, or just "Easy". */
export function challengeLabel({ difficulty, seed }: Challenge): string {
  const { label } = DIFFICULTY_RULES[difficulty];
  return isDay(seed) ? `${label}, ${formatDay(seed)}` : label;
}
