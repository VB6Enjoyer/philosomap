/** Which thinkers and relations the map shows, given the user's filters. */
import type { Confidence, Graph, GraphEdge, RelationType } from '../data/schema.ts';

type ThinkerRecord = Graph['thinkers'][number];

/**
 * Each set lists the values to keep; an empty set keeps everything. A thinker
 * passes a category when any of its values is in the set (e.g. any of its eras).
 */
export interface Filters {
  eras: ReadonlySet<string>;
  schools: ReadonlySet<string>;
  fields: ReadonlySet<string>;
  kinds: ReadonlySet<string>;
  nobel: ReadonlySet<NobelStanding>;
  relationTypes: ReadonlySet<RelationType>;
  minimumCertainty: CertaintyThreshold;
}

/** Where a thinker stands with the Nobel Prizes; winners do not count as nominees. */
export const NOBEL_STANDINGS = {
  winner: 'Winner',
  nominee: 'Nominated, never won',
} as const;

export type NobelStanding = keyof typeof NOBEL_STANDINGS;

/**
 * Traditional and scholarly relations share a level: neither is more certain
 * than the other, which is also why the map draws them alike.
 */
export const CERTAINTY_THRESHOLDS = {
  any: { label: 'Any', keeps: ['documented', 'traditional', 'scholarly', 'contested'] },
  uncontested: { label: 'Not contested', keeps: ['documented', 'traditional', 'scholarly'] },
  documented: { label: 'Documented only', keeps: ['documented'] },
} as const satisfies Record<string, { label: string; keeps: readonly Confidence[] }>;

export type CertaintyThreshold = keyof typeof CERTAINTY_THRESHOLDS;

export const NO_FILTERS: Filters = {
  eras: new Set(),
  schools: new Set(),
  fields: new Set(),
  kinds: new Set(),
  nobel: new Set(),
  relationTypes: new Set(),
  minimumCertainty: 'any',
};

export interface Visible {
  thinkers: Set<string>;
  /** Relations between two visible thinkers that pass the relation filters. */
  edges: GraphEdge[];
}

export function countActiveFilters(filters: Filters): number {
  const sets = [
    filters.eras,
    filters.schools,
    filters.fields,
    filters.kinds,
    filters.nobel,
    filters.relationTypes,
  ];
  return sets.filter((set) => set.size > 0).length + (filters.minimumCertainty === 'any' ? 0 : 1);
}

export function applyFilters(graph: Graph, filters: Filters): Visible {
  const thinkers = new Set(
    graph.thinkers.filter((thinker) => thinkerPasses(thinker, filters)).map(({ id }) => id),
  );
  const keptConfidence: readonly Confidence[] =
    CERTAINTY_THRESHOLDS[filters.minimumCertainty].keeps;
  const edges = graph.edges.filter(
    (edge) =>
      thinkers.has(edge.source) &&
      thinkers.has(edge.target) &&
      keptConfidence.includes(edge.confidence) &&
      (filters.relationTypes.size === 0 || filters.relationTypes.has(edge.type)),
  );
  return { thinkers, edges };
}

function thinkerPasses(thinker: ThinkerRecord, filters: Filters): boolean {
  return (
    passes(filters.eras, thinker.eras) &&
    passes(filters.schools, thinker.schools) &&
    passes(filters.fields, thinker.fields) &&
    passes(filters.kinds, [thinker.kind]) &&
    passes(filters.nobel, nobelStandings(thinker))
  );
}

function nobelStandings({ nobel }: ThinkerRecord): NobelStanding[] {
  if (!nobel) return [];
  return [nobel.won.length > 0 ? 'winner' : 'nominee'];
}

function passes(kept: ReadonlySet<string>, values: readonly string[]): boolean {
  return kept.size === 0 || values.some((value) => kept.has(value));
}
