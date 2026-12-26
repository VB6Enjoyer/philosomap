/**
 * Search over the names of thinkers, schools and concepts, and over thinkers'
 * works and key ideas, forgiving about case and accents.
 */
import type { GraphIndex } from '../data/graphIndex.ts';
import type { EntityKind } from '../route.ts';
import {
  TEXT_MATCH,
  bestText,
  textQuery,
  type FoundText,
  type TextIndex,
  type TextMatch,
} from './textIndex.ts';
import { normalizeForSearch, splitWords } from './words.ts';

export interface SearchResult {
  kind: EntityKind;
  id: string;
  name: string;
  /** The alternate or native name that matched, when it was not the main name. */
  matchedAlias?: string;
  /** The thinker's work or key idea that matched, when no name of theirs did better. */
  found?: FoundText;
}

const DEFAULT_LIMIT = 8;

export interface SearchOptions {
  /** Most results to return. */
  limit?: number;
  /** Kinds of entity to include; all by default. */
  kinds?: readonly EntityKind[];
  /** Thinkers' works and key ideas, to find them by those too. */
  texts?: TextIndex;
}

/** How well a result matched; lower is better. */
const NAME_RANK = { prefix: 0, wordPrefix: 1, everyWordPrefix: 3, substring: 6 } as const;
const TEXT_RANK: Record<TextMatch, number> = {
  [TEXT_MATCH.title]: 2,
  [TEXT_MATCH.titleStart]: 4,
  [TEXT_MATCH.inTitle]: 5,
  [TEXT_MATCH.inBody]: 7,
};

/**
 * Thinkers, schools and concepts whose name, alternate names or native name
 * contain the query. Names that start with it come first, then names with a word that
 * starts with it, then names where every word of the query starts some word of the name
 * (so "David Beito" finds "David T. Beito"), then other matches; ties go to more
 * canonical thinkers. Given `texts`, thinkers are also found by a work or key idea: one whose
 * title is the query comes right after names with a word like it, and other titles before names
 * that only contain it. No one is listed twice.
 */
export function searchEntities(
  index: GraphIndex,
  query: string,
  { limit = DEFAULT_LIMIT, kinds = ['thinker', 'school', 'concept'], texts }: SearchOptions = {},
): SearchResult[] {
  const needle = normalizeForSearch(query);
  if (!needle) return [];
  const needleWords = splitWords(needle);
  const wanted = texts ? textQuery(query) : null;

  const matches = candidatesOf(index).flatMap(({ result, names, tier }) => {
    if (!kinds.includes(result.kind)) return [];
    const byName = names
      .map((name) => ({ name: name.text, rank: rankMatch(name, needle, needleWords) }))
      .filter((match): match is { name: string; rank: number } => match.rank !== undefined)
      .sort((left, right) => left.rank - right.rank)[0];
    const text =
      wanted && result.kind === 'thinker' ? bestText(texts?.get(result.id) ?? [], wanted) : null;
    if (text && (!byName || TEXT_RANK[text.match] < byName.rank)) {
      return [{ result: { ...result, found: text.found }, rank: TEXT_RANK[text.match], tier }];
    }
    if (!byName) return [];
    const matchedAlias = byName.name === result.name ? undefined : byName.name;
    return [
      { result: matchedAlias ? { ...result, matchedAlias } : result, rank: byName.rank, tier },
    ];
  });

  return matches
    .sort(
      (left, right) =>
        left.rank - right.rank ||
        left.tier - right.tier ||
        left.result.name.localeCompare(right.result.name),
    )
    .slice(0, limit)
    .map((match) => match.result);
}

interface SearchableName {
  text: string;
  normalized: string;
  words: string[];
}

interface Candidate {
  result: SearchResult;
  names: SearchableName[];
  tier: number;
}

/** Each graph's names, prepared once: doing it at every key pressed would be felt on a phone. */
const preparedCandidates = new WeakMap<GraphIndex, Candidate[]>();

function candidatesOf(index: GraphIndex): Candidate[] {
  const prepared = preparedCandidates.get(index);
  if (prepared) return prepared;
  const candidates = [
    ...index.graph.thinkers.map((thinker) =>
      candidate(
        { kind: 'thinker', id: thinker.id, name: thinker.name },
        [...thinker.alt_names, ...(thinker.native_name ? [thinker.native_name] : [])],
        thinker.tier,
      ),
    ),
    ...index.graph.schools.map(({ id, name }) => candidate({ kind: 'school', id, name }, [])),
    ...index.graph.concepts.map(({ id, name, alt_names }) =>
      candidate({ kind: 'concept', id, name }, alt_names),
    ),
  ];
  preparedCandidates.set(index, candidates);
  return candidates;
}

function candidate(
  result: SearchResult,
  aliases: readonly string[],
  tier = Number.POSITIVE_INFINITY,
): Candidate {
  const names = [result.name, ...aliases].map((text) => {
    const normalized = normalizeForSearch(text);
    return { text, normalized, words: splitWords(normalized) };
  });
  return { result, names, tier };
}

function rankMatch(
  { normalized, words }: SearchableName,
  needle: string,
  needleWords: string[],
): number | undefined {
  if (normalized.startsWith(needle)) return NAME_RANK.prefix;
  if (words.some((word) => word.startsWith(needle))) return NAME_RANK.wordPrefix;
  if (
    needleWords.length > 0 &&
    needleWords.every((needleWord) => words.some((word) => word.startsWith(needleWord)))
  ) {
    return NAME_RANK.everyWordPrefix;
  }
  if (normalized.includes(needle)) return NAME_RANK.substring;
  return undefined;
}
