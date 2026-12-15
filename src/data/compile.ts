import { relationKey } from './integrity.ts';
import { computeLayout } from './layout.ts';
import { isSymmetricRelation, type Dataset, type Graph, type GraphEdge } from './schema.ts';

/**
 * Turns a consistent dataset into the graph the app loads: relations move out of
 * the node records into one edge list, and every thinker gets a map position.
 * Output is sorted so the generated file is the same for the same input, whatever
 * order the files were read in.
 */
export function compileGraph({ eras, thinkers, schools }: Dataset): Graph {
  const edges: GraphEdge[] = [...thinkers, ...schools].flatMap((entity) =>
    entity.relations.map((relation) => ({
      id: relationKey(entity.id, relation),
      source: entity.id,
      symmetric: isSymmetricRelation(relation.type),
      ...relation,
    })),
  );

  const sortedThinkers = sortById(thinkers.map(({ relations: _relations, ...thinker }) => thinker));
  const sortedEdges = sortById(edges);
  return {
    eras,
    thinkers: sortedThinkers,
    schools: sortById(schools.map(({ relations: _relations, ...school }) => school)),
    edges: sortedEdges,
    positions: computeLayout(sortedThinkers, sortedEdges),
  };
}

function sortById<T extends { id: string }>(items: T[]): T[] {
  // Plain code-unit order: localeCompare would make the output depend on the machine's locale.
  return [...items].sort((left, right) => (left.id < right.id ? -1 : left.id > right.id ? 1 : 0));
}
