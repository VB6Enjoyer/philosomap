/** How a finished game went, in a form that every game's result page, text and picture can show. */
import { challengeHash, type Challenge } from './challenge.ts';
import { GAME_INFO, challengeLabel } from './gameInfo.ts';

export type Mark = 'right' | 'close' | 'wrong';

export interface ResultRow {
  /** Whose faces stand beside the row; none once hidden. */
  thinkerIds: readonly string[];
  /** A thinker, or what was asked. */
  name: string;
  /** What only those who have played may read, such as the answer to what was asked. */
  secret?: string;
  /** How it went, such as "3 clues, 75 points", or how the thinker before relates to this one. */
  note: string;
  /** Whether the game was to find who `name` names, which gives the answer away. */
  isAnswer: boolean;
  /** Whether the faces give the answer away though the name does not. */
  areFacesSecret?: boolean;
  /** Stands for the row in a text without answers, where a line for each would say little. */
  mark?: Mark;
}

export interface ResultSection {
  heading: string;
  /** What was asked for, where knowing it ahead is an advantage. Its rows are then all of the answer. */
  topic?: string;
  /** Whether each row leads to the next, as in a route. */
  isRoute: boolean;
  rows: ResultRow[];
}

export interface GameResult {
  points: number;
  /** The most points there were to win; null where there is no end to them. */
  maxPoints: number | null;
  /** Why the score is not kept, such as "without a clock". */
  unrankedBecause?: string;
  sections: ResultSection[];
}

const HIDDEN_NAME = '?';
const MARK_SIGNS: Record<Mark, string> = { right: '🟩', close: '🟨', wrong: '🟥' };
export const MARK_LABELS: Record<Mark, string> = { right: 'right', close: 'close', wrong: 'wrong' };

/** "1 clue", "3 clues". */
export function countOf(count: number, one: string): string {
  return `${count} ${one}${count === 1 ? '' : 's'}`;
}

export function pointsText({ points, maxPoints, unrankedBecause }: GameResult): string {
  const text =
    maxPoints === null ? countOf(points, 'point') : `${points} of ${countOf(maxPoints, 'point')}`;
  return unrankedBecause ? `${text}, ${unrankedBecause}` : text;
}

/** The same result for someone who has yet to play, with the answers hidden. */
export function withoutAnswers(result: GameResult): GameResult {
  const sections = result.sections.map(({ topic, ...section }) => ({
    ...section,
    rows: (topic ? [] : section.rows).map((row) => {
      const { secret: _secret, ...open } = row;
      // In a route, how anyone relates to a hidden thinker is a hint of who that is.
      const shown = section.isRoute ? { ...open, note: '' } : open;
      if (row.isAnswer) return { ...shown, thinkerIds: [], name: HIDDEN_NAME };
      return row.areFacesSecret ? { ...shown, thinkerIds: [] } : shown;
    }),
  }));
  return { ...result, sections };
}

/** Where the very same game can be played. */
export function challengeAddress(challenge: Challenge, origin: string): string {
  return `${origin}/games/${challengeHash(challenge)}`;
}

/** The result as text to paste in a message, which spoils nothing without the answers. */
export function resultText(
  challenge: Challenge,
  result: GameResult,
  origin: string,
  { hasAnswers }: { hasAnswers: boolean },
): string {
  const { sections } = hasAnswers ? result : withoutAnswers(result);
  return [
    `Philosomap: ${GAME_INFO[challenge.game].title} (${challengeLabel(challenge)})`,
    pointsText(result),
    ...sections.flatMap((section) => {
      const marks = hasAnswers ? null : marksLine(section);
      return marks ?? sectionLines(section, sections.length > 1);
    }),
    challengeAddress(challenge, origin),
  ].join('\n');
}

/** The section as a row of coloured squares, or null where rows have no marks. */
function marksLine({ heading, rows }: ResultSection): string | null {
  if (rows.length === 0) return heading;
  if (!rows.every(({ mark }) => mark)) return null;
  return `${heading}: ${rows.map(({ mark }) => mark && MARK_SIGNS[mark]).join('')}`;
}

function sectionLines(
  { heading, topic, isRoute, rows }: ResultSection,
  isOneOfMany: boolean,
): string[] {
  if (topic) {
    const names = rows.map(({ name }) => name).join(', ');
    return [`${heading}. ${topic}${names && `: ${names}`}`];
  }
  if (isRoute) return [`${heading}: ${rows.map(({ name }) => name).join(' → ')}`];
  const lines = rows.map((row, index) => {
    const separator = row.name.endsWith('?') && row.secret ? '' : ':';
    return `${index + 1}. ${row.name}${separator} ${noteOf(row)}`;
  });
  return isOneOfMany ? [heading, ...lines] : lines;
}

/** Everything a row says beside its name. */
export function noteOf({ secret, note }: ResultRow): string {
  return [secret, note].filter(Boolean).join(', ');
}
