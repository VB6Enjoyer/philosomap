/** How a finished game went, in a form that every game's result page, text and picture can show. */
import { challengeHash, type Challenge } from './challenge.ts';
import { GAME_INFO, challengeLabel } from './gameInfo.ts';

export interface ResultRow {
  /** Null once hidden. */
  thinkerId: string | null;
  name: string;
  /** What the row says of the thinker, such as "3 clues, 75 points", or how the one before relates to them. */
  note: string;
  /** Whether the game was to find them, so that naming them gives the answer away. */
  isAnswer: boolean;
}

export interface ResultSection {
  heading: string;
  /** Whether each row leads to the next, as in a route. */
  isRoute: boolean;
  rows: ResultRow[];
}

export interface GameResult {
  points: number;
  /** The most points there were to win. */
  maxPoints: number;
  sections: ResultSection[];
}

const HIDDEN_NAME = '?';

/** "1 clue", "3 clues". */
export function countOf(count: number, one: string): string {
  return `${count} ${one}${count === 1 ? '' : 's'}`;
}

export function pointsText({ points, maxPoints }: GameResult): string {
  return `${points} of ${countOf(maxPoints, 'point')}`;
}

/** The same result for someone who has yet to play, with the answers hidden. */
export function withoutAnswers(result: GameResult): GameResult {
  const sections = result.sections.map((section) => ({
    ...section,
    rows: section.rows.map((row) => {
      // In a route, how anyone relates to a hidden thinker is a hint of who that is.
      const shown = section.isRoute ? { ...row, note: '' } : row;
      return row.isAnswer ? { ...shown, thinkerId: null, name: HIDDEN_NAME } : shown;
    }),
  }));
  return { ...result, sections };
}

/** Where the very same game can be played. */
export function challengeAddress(challenge: Challenge, origin: string): string {
  return `${origin}/games/${challengeHash(challenge)}`;
}

/** The result as text to paste in a message. */
export function resultText(challenge: Challenge, result: GameResult, origin: string): string {
  return [
    `Philosomap: ${GAME_INFO[challenge.game].title} (${challengeLabel(challenge)})`,
    pointsText(result),
    ...result.sections.flatMap(sectionLines),
    challengeAddress(challenge, origin),
  ].join('\n');
}

function sectionLines({ heading, isRoute, rows }: ResultSection): string[] {
  if (isRoute) return [`${heading}: ${rows.map(({ name }) => name).join(' → ')}`];
  return rows.map(({ name, note }, index) => `${index + 1}. ${name}: ${note}`);
}
