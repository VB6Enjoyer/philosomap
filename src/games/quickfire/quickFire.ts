/** Quick-fire: name as many thinkers of a kind as come to mind before the clock runs out. */
import { countryOf } from '../../data/country.ts';
import type { GraphIndex } from '../../data/graphIndex.ts';
import type { MapThinker, RelationType, ThinkerKind } from '../../data/schema.ts';
import { withArticle } from '../countries.ts';
import { pickOne, shuffled, type Random } from '../random.ts';

export const SECONDS_PER_ROUND = 60;
export const POINTS_PER_NAME = 10;
/** Topics with fewer thinkers of the difficulty's ranks are too hard for it. */
const MIN_KNOWN = 4;

export interface Topic {
  /** What to name, such as "Thinkers influenced by Immanuel Kant". */
  title: string;
  /** Everyone who counts, the best known first. */
  ids: readonly string[];
}

/**
 * One topic each on a country, a relation and a school or occupation. Those with
 * enough thinkers of `world` come up, but anyone on the whole map counts:
 * naming a lesser-known one is no mistake.
 */
export function pickTopics(world: GraphIndex, index: GraphIndex, random: Random): Topic[] {
  const families = [
    [countryTopics],
    shuffled(RELATION_TOPICS, random).map(relationTopics),
    shuffled([schoolTopics, kindTopics], random),
  ];
  return shuffled(families, random).flatMap((family) => {
    for (const topicsOf of family) {
      const askable = [...topicsOf(world)].filter(([, ids]) => ids.size >= MIN_KNOWN);
      const title = pickOne(askable, random)?.[0];
      const everyone = title && topicsOf(index).get(title);
      if (title && everyone) return [{ title, ids: byTier(index, everyone) }];
    }
    return [];
  });
}

/** Topics by title, each with everyone it is about. */
type Topics = Map<string, Set<string>>;

function countryTopics({ graph }: GraphIndex): Topics {
  return group(graph.thinkers, (thinker) => {
    const country = countryOf(thinker);
    return country ? [`Thinkers from what is now ${withArticle(country)}`] : [];
  });
}

function schoolTopics({ graph, schools }: GraphIndex): Topics {
  return group(graph.thinkers, (thinker) =>
    thinker.schools.map((id) => `Thinkers of this school: ${schools.get(id)?.name ?? id}`),
  );
}

const KIND_PLURALS: Record<ThinkerKind, string> = {
  philosopher: 'Philosophers',
  theologian: 'Theologians',
  'religious-leader': 'Religious leaders',
  scientist: 'Scientists',
  mathematician: 'Mathematicians',
  economist: 'Economists',
  sociologist: 'Sociologists',
  psychologist: 'Psychologists',
  statesman: 'Statesmen and stateswomen',
  entrepreneur: 'Entrepreneurs',
  writer: 'Writers',
  artist: 'Artists',
  musician: 'Musicians',
  band: 'Bands',
};

function kindTopics({ graph, eras }: GraphIndex): Topics {
  return group(graph.thinkers, (thinker) =>
    thinker.eras.map((era) => `${KIND_PLURALS[thinker.kind]}, ${eras.get(era)?.name ?? era}`),
  );
}

interface RelationTopic {
  type: RelationType;
  /** Which end of the relation is asked for. */
  answer: 'source' | 'target';
  title: (name: string) => string;
}

const RELATION_TOPICS: readonly RelationTopic[] = [
  {
    type: 'influenced_by',
    answer: 'source',
    title: (name) => `Thinkers influenced by ${name}`,
  },
  {
    type: 'influenced_by',
    answer: 'target',
    title: (name) => `Thinkers who influenced ${name}`,
  },
  { type: 'critiqued', answer: 'source', title: (name) => `Critics of ${name}` },
  {
    type: 'critiqued',
    answer: 'target',
    title: (name) => `Thinkers whom ${name} criticized`,
  },
];

function relationTopics({ type, answer, title }: RelationTopic) {
  return ({ graph, thinkers }: GraphIndex): Topics => {
    const topics: Topics = new Map();
    for (const edge of graph.edges) {
      if (edge.type !== type || !thinkers.has(edge.source) || !thinkers.has(edge.target)) continue;
      const about = answer === 'source' ? edge.target : edge.source;
      add(topics, title(thinkers.get(about)!.name), edge[answer]);
    }
    return topics;
  };
}

function group(
  thinkers: readonly MapThinker[],
  titlesOf: (thinker: MapThinker) => readonly string[],
): Topics {
  const topics: Topics = new Map();
  for (const thinker of thinkers) {
    for (const title of titlesOf(thinker)) add(topics, title, thinker.id);
  }
  return topics;
}

function add(topics: Topics, title: string, id: string): void {
  const ids = topics.get(title) ?? new Set();
  topics.set(title, ids.add(id));
}

function byTier({ thinkers }: GraphIndex, ids: ReadonlySet<string>): string[] {
  const tierOf = (id: string) => thinkers.get(id)?.tier ?? Infinity;
  return [...ids].sort((left, right) => tierOf(left) - tierOf(right));
}

export interface QuickFireAnswer {
  /** In the order they were named. */
  namedIds: readonly string[];
  hadClock: boolean;
}

export function quickFirePoints({ namedIds }: QuickFireAnswer): number {
  return namedIds.length * POINTS_PER_NAME;
}
