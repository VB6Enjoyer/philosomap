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
  order: {
    title: 'Put them in order',
    rules:
      'Drag five thinkers into the order they were born, three times over. Every two of them the right way round earn points.',
  },
  quiz: {
    title: 'Quiz',
    rules:
      'Ten questions on who taught, influenced or criticized whom, and on countries, schools, works and ideas. Half of them have answers to choose from. The others, where you type a name, earn more.',
  },
  'quick-fire': {
    title: 'Quick-fire',
    rules:
      'Name as many thinkers as you can in a minute: from a country, of a school, or influenced or criticized by someone. There are three rounds, and anyone on the map counts, whatever the difficulty.',
  },
  connection: {
    title: 'Guess the connection',
    rules:
      'See two thinkers, ten times over, and say what they had to do with each other, if anything. You have one try for each.',
  },
  guessr: {
    title: 'PhilosoGuessr',
    rules:
      'Ten times over, get only a name and a face, and put a pin on the world map where the thinker was born. The closer the pin, the more points.',
  },
};

/** "Easy, 26 December 2026" for a daily challenge, or just "Easy". */
export function challengeLabel({ difficulty, seed }: Challenge): string {
  const { label } = DIFFICULTY_RULES[difficulty];
  return isDay(seed) ? `${label}, ${formatDay(seed)}` : label;
}
