import { relationKey } from './integrity.ts';
import { computeLayout, type NetworkLayout } from './layout.ts';
import {
  isDraft,
  isSymmetricRelation,
  type ConceptLink,
  type ConceptText,
  type Dataset,
  type Details,
  type Graph,
  type GraphEdge,
  type PortraitSource,
  type Relation,
  type RelationText,
  type SchoolText,
  type Thinker,
  type ThinkerText,
} from './schema.ts';

/**
 * Turns a consistent dataset into the graph the app loads: relations move out of
 * the node records into one edge list, concepts' links into another, and every
 * thinker gets a map position.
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
        wikidata: _wikidata,
        image,
        native_name: nativeName,
        ...thinker
      }) => ({
        ...thinker,
        // Many thinkers' own name is the one the map uses, and need not be shown twice.
        ...(nativeName && nativeName !== thinker.name && { native_name: nativeName }),
        ...(image && { image: { file: image.file } }),
      }),
    ),
  );
  const sortedEdges = sortById(edges);
  const network = layOutNetwork(thinkers, sortedEdges, publishedConceptLinks(dataset));
  return {
    eras: dataset.eras,
    thinkers,
    schools: sortById(
      dataset.schools.map(({ relations: _relations, summary: _summary, ...school }) => school),
    ),
    edges: sortedEdges,
    concepts: sortById(
      dataset.concepts.map(({ thinkers: _thinkers, summary: _summary, ...concept }) => concept),
    ),
    conceptLinks: sortById(
      publishedConceptLinks(dataset).map(({ note: _note, sources: _sources, ...link }) => link),
    ),
    positions: network.positions,
    layoutScale: network.pixelsPerUnit,
    tours: sortById(dataset.tours),
  };
}

/**
 * Collects the text only the drawer shows, keyed by the IDs `compileGraph`
 * gives thinkers, schools and edges, so the app can load it after the map.
 */
export function compileDetails(dataset: Dataset): Details {
  const thinkers: Record<string, ThinkerText> = {};
  for (const { id, summary, key_ideas, works, image } of sortById(publishedThinkers(dataset))) {
    thinkers[id] = { summary, key_ideas, works, ...(image && { portrait: portraitSource(image) }) };
  }
  const schools: Record<string, SchoolText> = {};
  for (const { id, summary } of sortById(dataset.schools)) schools[id] = { summary };
  const edges: Record<string, RelationText> = {};
  for (const { id, relation } of sortById(publishedRelations(dataset))) {
    edges[id] = { note: relation.note, sources: relation.sources };
  }
  const concepts: Record<string, ConceptText> = {};
  for (const { id, summary } of sortById(dataset.concepts)) concepts[id] = { summary };
  const conceptLinks: Record<string, RelationText> = {};
  for (const { id, note, sources } of sortById(publishedConceptLinks(dataset))) {
    conceptLinks[id] = { note, sources };
  }
  return { thinkers, schools, edges, concepts, conceptLinks };
}

function portraitSource({
  source,
  license,
  credit,
}: NonNullable<Thinker['image']>): PortraitSource {
  return { source, license, credit };
}

/** Thinkers laid out by their relations, with each concept among its thinkers. */
function layOutNetwork(
  thinkers: Graph['thinkers'],
  edges: GraphEdge[],
  links: readonly ConceptLink[],
): NetworkLayout {
  const concepts = new Map<string, string[]>();
  for (const { concept, thinker } of links) {
    concepts.set(concept, [...(concepts.get(concept) ?? []), thinker]);
  }
  return computeLayout(
    thinkers,
    edges,
    [...concepts].map(([id, linked]) => ({ id, thinkers: linked })),
  );
}

/** Every concept's links to published thinkers, each with the ID the map gives it. */
function publishedConceptLinks(dataset: Dataset): (ConceptLink & RelationText)[] {
  const draftIds = new Set(dataset.thinkers.filter(isDraft).map((thinker) => thinker.id));
  return dataset.concepts.flatMap((concept) =>
    concept.thinkers
      .filter((link) => !draftIds.has(link.thinker))
      .map((link) => ({
        id: conceptLinkId(concept.id, link.thinker),
        concept: concept.id,
        ...link,
      })),
  );
}

export function conceptLinkId(conceptId: string, thinkerId: string): string {
  return `concept:${conceptId}:${thinkerId}`;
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
