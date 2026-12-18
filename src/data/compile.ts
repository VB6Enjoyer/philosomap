import { relationKey } from './integrity.ts';
import { computeLayout } from './layout.ts';
import {
  isDraft,
  isSymmetricRelation,
  type Dataset,
  type Details,
  type Graph,
  type GraphEdge,
  type Relation,
  type RelationText,
  type SchoolText,
  type ThinkerText,
} from './schema.ts';

/**
 * Turns a consistent dataset into the graph the app loads: relations move out of
 * the node records into one edge list, and every thinker gets a map position.
 * The text only the drawer shows is left out; `compileDetails` collects it.
 * Drafts, and relations to or from them, are left out.
 * Output is sorted so the generated file is the same for the same input, whatever
 * order the files were read in.
 */
export function compileGraph(dataset: Dataset): Graph {
  const edges: GraphEdge[] = publishedRelations(dataset).map(
    ({ id, source, relation: { note: _note, sources: _sources, ...relation } }) => ({
      id,
      source,
      symmetric: isSymmetricRelation(relation.type),
      ...relation,
    }),
  );
  const thinkers = sortById(
    publishedThinkers(dataset).map(
      ({
        relations: _relations,
        summary: _summary,
        key_ideas: _keyIdeas,
        works: _works,
        ...thinker
      }) => thinker,
    ),
  );
  const sortedEdges = sortById(edges);
  return {
    eras: dataset.eras,
    thinkers,
    schools: sortById(
      dataset.schools.map(({ relations: _relations, summary: _summary, ...school }) => school),
    ),
    edges: sortedEdges,
    positions: computeLayout(thinkers, sortedEdges),
    tours: sortById(dataset.tours),
  };
}

/**
 * Collects the text only the drawer shows, keyed by the IDs `compileGraph`
 * gives thinkers, schools and edges, so the app can load it after the map.
 */
export function compileDetails(dataset: Dataset): Details {
  const thinkers: Record<string, ThinkerText> = {};
  for (const { id, summary, key_ideas, works } of sortById(publishedThinkers(dataset))) {
    thinkers[id] = { summary, key_ideas, works };
  }
  const schools: Record<string, SchoolText> = {};
  for (const { id, summary } of sortById(dataset.schools)) schools[id] = { summary };
  const edges: Record<string, RelationText> = {};
  for (const { id, relation } of sortById(publishedRelations(dataset))) {
    edges[id] = { note: relation.note, sources: relation.sources };
  }
  return { thinkers, schools, edges };
}

function publishedThinkers({ thinkers }: Dataset): Dataset['thinkers'] {
  return thinkers.filter((thinker) => !isDraft(thinker));
}

/** Every relation recorded on a published thinker or a school that does not point at a draft. */
function publishedRelations(
  dataset: Dataset,
): { id: string; source: string; relation: Relation }[] {
  const draftIds = new Set(dataset.thinkers.filter(isDraft).map((thinker) => thinker.id));
  return [...publishedThinkers(dataset), ...dataset.schools].flatMap((entity) =>
    entity.relations
      .filter((relation) => !draftIds.has(relation.target))
      .map((relation) => ({ id: relationKey(entity.id, relation), source: entity.id, relation })),
  );
}

function sortById<T extends { id: string }>(items: T[]): T[] {
  // Plain code-unit order: localeCompare would make the output depend on the machine's locale.
  return [...items].sort((left, right) => (left.id < right.id ? -1 : left.id > right.id ? 1 : 0));
}
