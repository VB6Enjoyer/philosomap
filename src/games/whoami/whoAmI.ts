/** Who am I?: guess a thinker from clues, given one at a time from the vaguest to the plainest. */
import { countryOf } from '../../data/country.ts';
import type { GraphIndex } from '../../data/graphIndex.ts';
import type { Details, MapThinker, ThinkerText } from '../../data/schema.ts';
import { kindLabel } from '../../format/kind.ts';
import { initials } from '../../map/avatar.ts';
import { connectionsOf } from '../connect/connect.ts';
import { pickOne, shuffled, type Random } from '../random.ts';
import { namesThinker, withoutName } from './redact.ts';

export const ROUNDS = 5;
export const MAX_ROUND_POINTS = 100;

export interface Clue {
  label: string;
  text: string;
}

export interface Riddle {
  thinkerId: string;
  clues: Clue[];
}

/** Thinkers to guess with their clues: fewer than `ROUNDS` only when too few have enough of them. */
export function pickRiddles(
  world: GraphIndex,
  texts: Details['thinkers'],
  random: Random,
): Riddle[] {
  const riddles: Riddle[] = [];
  for (const thinker of shuffled(world.graph.thinkers, random)) {
    if (riddles.length === ROUNDS) break;
    const text = texts[thinker.id];
    const clues = text && cluesTo(world, thinker, text, random);
    if (clues) riddles.push({ thinkerId: thinker.id, clues });
  }
  return riddles;
}

/** The clues to a thinker, or null when too little is known of them to be guessed. */
function cluesTo(
  world: GraphIndex,
  thinker: MapThinker,
  { key_ideas, works }: ThinkerText,
  random: Random,
): Clue[] | null {
  const country = countryOf(thinker);
  const idea = pickOne(key_ideas, random);
  const work = pickOne(
    works.filter(({ title }) => !namesThinker(title, thinker)),
    random,
  );
  const connection = connectionClue(world, thinker, random);
  if (!country || !idea || !work || !connection) return null;

  const schools = thinker.schools
    .map((id) => world.schools.get(id)?.name)
    .filter((name) => name !== undefined)
    .filter((name) => !namesThinker(name, thinker));
  const eras = thinker.eras.map((id) => world.eras.get(id)?.name ?? id);
  return [
    { label: eras.length > 1 ? 'Eras' : 'Era', text: eras.join(', ') },
    { label: thinker.origin ? 'Born in today’s' : 'Country', text: country },
    { label: 'Known as', text: occupation(thinker) },
    ...(schools.length > 0
      ? [{ label: schools.length > 1 ? 'Schools' : 'School', text: schools.join(', ') }]
      : []),
    { label: 'Key idea', text: withoutName(`${idea.title}: ${idea.text}`, thinker) },
    { label: 'Connection', text: connection },
    { label: 'Work', text: work.title },
    { label: 'Initials', text: initials(thinker.name) },
  ];
}

/** Such as "Philosopher; ethics, politics". */
function occupation({ kind, fields }: MapThinker): string {
  const names = fields.map((field) => field.replaceAll('-', ' '));
  return [kindLabel(kind), names.join(', ')].filter(Boolean).join('; ');
}

/** What they had to do with one of the best-known thinkers related to them. */
function connectionClue(world: GraphIndex, thinker: MapThinker, random: Random): string | null {
  const others = connectionsOf(world, thinker.id).filter(
    ({ name }) => !namesThinker(name, thinker),
  );
  const bestKnown = others.filter(({ tier }) => tier === others[0]?.tier);
  const other = pickOne(bestKnown, random);
  if (!other) return null;
  const phrase = `${other.relation} ${other.name}`;
  return phrase[0]!.toUpperCase() + phrase.slice(1);
}

export interface RiddleState {
  /** How many clues are out. */
  shown: number;
  wrongIds: readonly string[];
  outcome: 'guessing' | 'found' | 'missed';
}

export const NEW_RIDDLE: RiddleState = { shown: 1, wrongIds: [], outcome: 'guessing' };

/** A wrong guess costs a clue, or the round when there are none left. */
export function guess(state: RiddleState, riddle: Riddle, id: string): RiddleState {
  if (state.outcome !== 'guessing') return state;
  if (id === riddle.thinkerId) return { ...state, outcome: 'found' };
  if (state.wrongIds.includes(id)) return state;
  return nextClue({ ...state, wrongIds: [...state.wrongIds, id] }, riddle);
}

/** Shows another clue; asked for more than there are, gives up. */
export function nextClue(state: RiddleState, { clues }: Riddle): RiddleState {
  if (state.shown >= clues.length) return { ...state, outcome: 'missed' };
  return { ...state, shown: state.shown + 1 };
}

/** All of the points on the first clue, and an equal share less for each one after it. */
export function riddlePoints({ outcome, shown }: RiddleState, { clues }: Riddle): number {
  if (outcome !== 'found') return 0;
  return Math.round((MAX_ROUND_POINTS * (clues.length - shown + 1)) / clues.length);
}
