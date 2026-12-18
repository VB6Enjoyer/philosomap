/** Name search over thinkers, schools and concepts, forgiving about case and accents. */
import type { GraphIndex } from '../data/graphIndex.ts';
import type { EntityKind } from '../route.ts';

export interface SearchResult {
  kind: EntityKind;
  id: string;
  name: string;
  /** The alternate or native name that matched, when it was not the main name. */
  matchedAlias?: string;
}

const DEFAULT_LIMIT = 8;

export interface SearchOptions {
  /** Most results to return. */
  limit?: number;
  /** Kinds of entity to include; all by default. */
  kinds?: readonly EntityKind[];
}

/** How well a name matched; lower is better. */
const MATCH_RANK = { namePrefix: 0, wordPrefix: 1, substring: 2 } as const;

/**
 * Lowercases and strips accents and breathing marks, so "Diogenes Laertius"
 * finds "Diogenes Laërtius" and "διογενης" finds "Διογένης".
 */
export function normalizeForSearch(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('ς', 'σ').trim();
}

/**
 * Thinkers, schools and concepts whose name, alternate names or native name
 * contain the query. Names that start with it come first, then names with a word that
 * starts with it, then other matches; ties go to more canonical thinkers.
 */
export function searchEntities(
  index: GraphIndex,
  query: string,
  { limit = DEFAULT_LIMIT, kinds = ['thinker', 'school', 'concept'] }: SearchOptions = {},
): SearchResult[] {
  const needle = normalizeForSearch(query);
  if (!needle) return [];

  const candidates = [
    ...index.graph.thinkers.map((thinker) => ({
      result: { kind: 'thinker' as const, id: thinker.id, name: thinker.name },
      aliases: [...thinker.alt_names, ...(thinker.native_name ? [thinker.native_name] : [])],
      tier: thinker.tier,
    })),
    ...index.graph.schools.map((school) => ({
      result: { kind: 'school' as const, id: school.id, name: school.name },
      aliases: [],
      tier: Number.POSITIVE_INFINITY,
    })),
    ...index.graph.concepts.map((concept) => ({
      result: { kind: 'concept' as const, id: concept.id, name: concept.name },
      aliases: concept.alt_names,
      tier: Number.POSITIVE_INFINITY,
    })),
  ];

  const matches = candidates.flatMap(({ result, aliases, tier }) => {
    if (!kinds.includes(result.kind)) return [];
    const best = [result.name, ...aliases]
      .map((name) => ({ name, rank: rankMatch(normalizeForSearch(name), needle) }))
      .filter((match): match is { name: string; rank: number } => match.rank !== undefined)
      .sort((left, right) => left.rank - right.rank)[0];
    if (!best) return [];
    const matchedAlias = best.name === result.name ? undefined : best.name;
    return [{ result: matchedAlias ? { ...result, matchedAlias } : result, rank: best.rank, tier }];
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

function rankMatch(name: string, needle: string): number | undefined {
  if (name.startsWith(needle)) return MATCH_RANK.namePrefix;
  if (name.split(/[\s-]+/).some((word) => word.startsWith(needle))) return MATCH_RANK.wordPrefix;
  if (name.includes(needle)) return MATCH_RANK.substring;
  return undefined;
}
