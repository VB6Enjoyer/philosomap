/** What the quiz asks, and the wrong answers it offers beside the right one. */
import { countryOf } from '../../data/country.ts';
import type { GraphIndex } from '../../data/graphIndex.ts';
import type { Details, GraphEdge, MapThinker, RelationType } from '../../data/schema.ts';
import { normalizeForSearch } from '../../explore/words.ts';
import { neighboursOf, thinkersByDistance, type Neighbours } from '../connections.ts';
import { pickOne, shuffled, type Random } from '../random.ts';
import { namesThinker, withoutName } from '../whoami/redact.ts';

const WRONG_CHOICES = 3;
/** Fewer than this, and a country or school is too obscure to ask about at the difficulty. */
const MIN_MEMBERS = 3;
/** How many subjects a topic tries before it is left out of the quiz. */
const MAX_TRIES = 50;
/** Thinkers up to this many steps apart may have had more to do with each other than the map records. */
const CLOSE_STEPS = 2;

export interface Question {
  prompt: string;
  /** What the prompt asks about, such as the title of a work, where it does not say so itself. */
  about?: string;
  /** The question in a few words, for the result. */
  short: string;
  /** Whom the question names, whose relation to the answer is then told. */
  subjectId?: string;
  /** Everyone who is a right answer. */
  rightIds: ReadonlySet<string>;
  /** One right answer and some wrong ones. */
  choiceIds: readonly string[];
}

export interface QuizSource {
  world: GraphIndex;
  texts: Details['thinkers'];
  neighbours: Neighbours;
  random: Random;
}

type Topic = (source: QuizSource) => Question | null;

export function prepareQuiz(
  world: GraphIndex,
  texts: Details['thinkers'],
  random: Random,
): QuizSource {
  return { world, texts, neighbours: neighboursOf(world.graph.edges), random };
}

interface RelationQuestion {
  type: RelationType;
  /** Which end of the relation is asked for; either, where both do the same. */
  answer: 'source' | 'target' | 'either';
  ask: (name: string) => string;
}

const TEACHER: RelationQuestion = {
  type: 'studied_under',
  answer: 'target',
  ask: (name) => `Who taught ${name}?`,
};
const STUDENT: RelationQuestion = {
  type: 'studied_under',
  answer: 'source',
  ask: (name) => `Who studied under ${name}?`,
};
const INFLUENCE: RelationQuestion = {
  type: 'influenced_by',
  answer: 'target',
  ask: (name) => `Who influenced ${name}?`,
};
const INFLUENCED: RelationQuestion = {
  type: 'influenced_by',
  answer: 'source',
  ask: (name) => `Who was influenced by ${name}?`,
};
const CRITIC: RelationQuestion = {
  type: 'critiqued',
  answer: 'source',
  ask: (name) => `Who criticized ${name}?`,
};
const CRITICIZED: RelationQuestion = {
  type: 'critiqued',
  answer: 'target',
  ask: (name) => `Who was criticized by ${name}?`,
};
const PARTNER: RelationQuestion = {
  type: 'collaborated',
  answer: 'either',
  ask: (name) => `Who worked with ${name}?`,
};
const OPPONENT: RelationQuestion = {
  type: 'debated',
  answer: 'either',
  ask: (name) => `Who debated with ${name}?`,
};

/** Topics whose questions can have any number of right answers, so that a typed name can be judged. */
export const ANY_ANSWER_TOPICS: readonly Topic[] = [
  relationTopic(TEACHER, STUDENT),
  relationTopic(INFLUENCE),
  relationTopic(INFLUENCED),
  relationTopic(CRITIC),
  relationTopic(CRITICIZED),
  relationTopic(PARTNER, OPPONENT),
  countryTopic,
  schoolTopic,
  workTopic,
];
/** Topics where others may have a claim too, which only a choice of answers settles. */
export const ONE_ANSWER_TOPICS: readonly Topic[] = [ideaTopic];

/** Asks about a relation in one of the given ways. */
function relationTopic(...ways: readonly RelationQuestion[]): Topic {
  return (source) => {
    const { world, random } = source;
    const way = pickOne(ways, random)!;
    const edges = world.graph.edges.filter(({ type }) => type === way.type);
    // What is in dispute makes no fair question, though it is taken for an answer.
    const settled = edges.filter(({ confidence }) => confidence !== 'contested');
    return firstOf(source, settled, (edge) => {
      const isSourceAsked = way.answer === 'either' ? random() < 0.5 : way.answer === 'source';
      const subjectId = isSourceAsked ? edge.target : edge.source;
      const answerId = isSourceAsked ? edge.source : edge.target;
      const rightIds = new Set(edges.flatMap((other) => answersIn(other, subjectId, way)));
      const near = source.neighbours.get(subjectId) ?? new Set();
      const choiceIds = choicesFor(source, answerId, {
        isWrong: ({ id }) => id !== subjectId && !near.has(id),
        closeTo: subjectId,
      });
      const prompt = way.ask(world.thinkers.get(subjectId)?.name ?? subjectId);
      return choiceIds && { prompt, short: prompt, subjectId, rightIds, choiceIds };
    });
  };
}

/** Whom a relation gives as an answer about `subjectId`. */
function answersIn(
  { source, target }: GraphEdge,
  subjectId: string,
  { answer }: RelationQuestion,
): string[] {
  if (answer !== 'target' && target === subjectId) return [source];
  if (answer !== 'source' && source === subjectId) return [target];
  return [];
}

/** Countries that take "the". */
const ARTICLE_PATTERN =
  /^(United|Netherlands|Philippines|U\.S\.|Czech Republic|Democratic Republic|Dominican Republic)/;

function countryTopic(source: QuizSource): Question | null {
  return groupTopic(
    source,
    source.world.graph.thinkers,
    ({ origin }) => (origin?.modern_country ? [origin.modern_country] : []),
    (country, members) => {
      const place = ARTICLE_PATTERN.test(country) ? `the ${country}` : country;
      const answer = pickOne(members, source.random)!;
      const choiceIds = choicesFor(source, answer.id, {
        isWrong: (thinker) => thinker.origin !== undefined && countryOf(thinker) !== country,
      });
      // Whoever's birthplace isn't known counts by nationality.
      const right = source.world.graph.thinkers.filter((thinker) => countryOf(thinker) === country);
      return (
        choiceIds && {
          prompt: `Who was born in what is now ${place}?`,
          short: `Born in today’s ${country}`,
          rightIds: idsOf(right),
          choiceIds,
        }
      );
    },
  );
}

function schoolTopic(source: QuizSource): Question | null {
  const { world, neighbours, random } = source;
  const nameOf = (id: string) => world.schools.get(id)?.name ?? id;
  return groupTopic(
    source,
    world.graph.thinkers,
    ({ schools }) => schools,
    (school, members) => {
      const name = nameOf(school);
      const answer = pickOne(
        members.filter((thinker) => !namesThinker(name, thinker)),
        random,
      );
      if (!answer) return null;
      const memberIds = idsOf(members);
      const choiceIds = choicesFor(source, answer.id, {
        // Followers and offshoots of a school could be argued to belong to it.
        isWrong: ({ id, schools }) =>
          schools.length > 0 &&
          !schools.some((other) => shareWord(name, nameOf(other))) &&
          ![...(neighbours.get(id) ?? [])].some((neighbour) => memberIds.has(neighbour)),
      });
      return (
        choiceIds && {
          prompt: 'Who belongs to this school?',
          about: name,
          short: `School: ${name}`,
          rightIds: memberIds,
          choiceIds,
        }
      );
    },
  );
}

function workTopic(source: QuizSource): Question | null {
  const { world, texts, random } = source;
  return firstOf(source, world.graph.thinkers, (thinker) => {
    const work = pickOne(
      (texts[thinker.id]?.works ?? []).filter(({ title }) => !namesThinker(title, thinker)),
      random,
    );
    if (!work) return null;
    const title = normalizeForSearch(work.title);
    const authors = world.graph.thinkers.filter(({ id }) =>
      texts[id]?.works.some((other) => normalizeForSearch(other.title) === title),
    );
    const rightIds = idsOf(authors);
    const choiceIds = choicesFor(source, thinker.id, { isWrong: ({ id }) => !rightIds.has(id) });
    return (
      choiceIds && {
        prompt: 'Whose work is this?',
        about: work.title,
        short: `Work: ${work.title}`,
        rightIds,
        choiceIds,
      }
    );
  });
}

function ideaTopic(source: QuizSource): Question | null {
  const { world, texts, neighbours, random } = source;
  return firstOf(source, world.graph.thinkers, (thinker) => {
    const idea = pickOne(texts[thinker.id]?.key_ideas ?? [], random);
    if (!idea) return null;
    const title = withoutName(idea.title, thinker);
    const near = neighbours.get(thinker.id) ?? new Set();
    const choiceIds = choicesFor(source, thinker.id, {
      isWrong: ({ id }) => !near.has(id),
      closeTo: thinker.id,
    });
    return (
      choiceIds && {
        prompt: 'Whose idea is this?',
        about: `${title}: ${withoutName(idea.text, thinker)}`,
        short: `Idea: ${title}`,
        rightIds: new Set([thinker.id]),
        choiceIds,
      }
    );
  });
}

/** Asks about one of the groups that thinkers fall into, each as likely however large. */
function groupTopic(
  source: QuizSource,
  thinkers: readonly MapThinker[],
  groupsOf: (thinker: MapThinker) => readonly string[],
  ask: (group: string, members: MapThinker[]) => Question | null,
): Question | null {
  const groups = new Map<string, MapThinker[]>();
  for (const thinker of thinkers) {
    for (const group of groupsOf(thinker)) {
      groups.set(group, [...(groups.get(group) ?? []), thinker]);
    }
  }
  const askable = [...groups].filter(([, members]) => members.length >= MIN_MEMBERS);
  return firstOf(source, askable, ([group, members]) => ask(group, members));
}

/** The first question that can be asked about any of the subjects, taken at random. */
function firstOf<T>(
  { random }: QuizSource,
  subjects: readonly T[],
  ask: (subject: T) => Question | null,
): Question | null {
  for (const subject of shuffled(subjects, random).slice(0, MAX_TRIES)) {
    const question = ask(subject);
    if (question) return question;
  }
  return null;
}

interface WrongAnswers {
  isWrong: (thinker: MapThinker) => boolean;
  /** Someone the wrong answers should have as little as possible to do with. */
  closeTo?: string;
}

/**
 * The answer among wrong ones of its own era and fields, so that neither gives
 * it away; null when there are too few wrong ones.
 */
function choicesFor(
  { world, neighbours, random }: QuizSource,
  answerId: string,
  { isWrong, closeTo }: WrongAnswers,
): string[] | null {
  const close = new Set(closeTo ? thinkersByDistance(neighbours, closeTo, CLOSE_STEPS).flat() : []);
  const answer = world.thinkers.get(answerId);
  if (!answer) return null;
  // The lower, the better a wrong answer someone makes.
  const rankOf = ({ id, eras, fields }: MapThinker) =>
    (eras.some((era) => answer.eras.includes(era)) ? 0 : 4) +
    (fields.some((field) => answer.fields.includes(field)) ? 0 : 2) +
    (close.has(id) ? 1 : 0);
  const wrong = shuffled(world.graph.thinkers, random)
    .filter((thinker) => thinker.id !== answerId && isWrong(thinker))
    .map((thinker) => ({ id: thinker.id, rank: rankOf(thinker) }))
    .sort((left, right) => left.rank - right.rank)
    .slice(0, WRONG_CHOICES);
  if (wrong.length < WRONG_CHOICES) return null;
  return shuffled([answerId, ...wrong.map(({ id }) => id)], random);
}

const MIN_SHARED_LETTERS = 5;

/** Whether two names have words that start alike, as Marxism and Marxist do. */
function shareWord(one: string, other: string): boolean {
  const stems = (text: string) =>
    normalizeForSearch(text)
      .split(/[^\p{L}]+/u)
      .filter(({ length }) => length >= MIN_SHARED_LETTERS)
      .map((word) => word.slice(0, MIN_SHARED_LETTERS));
  const others = new Set(stems(other));
  return stems(one).some((stem) => others.has(stem));
}

function idsOf(thinkers: readonly MapThinker[]): Set<string> {
  return new Set(thinkers.map(({ id }) => id));
}
