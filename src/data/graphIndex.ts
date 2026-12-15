import type { Era, Graph, School, Thinker } from './schema.ts';

/** Lookups over the compiled graph, built once after it loads. */
export interface GraphIndex {
  graph: Graph;
  thinkers: Map<string, Omit<Thinker, 'relations'>>;
  schools: Map<string, Omit<School, 'relations'>>;
  eras: Map<string, Era>;
  /** Position of each era in chronological order, used for colour. */
  eraOrder: Map<string, number>;
}

export function indexGraph(graph: Graph): GraphIndex {
  return {
    graph,
    thinkers: new Map(graph.thinkers.map((thinker) => [thinker.id, thinker])),
    schools: new Map(graph.schools.map((school) => [school.id, school])),
    eras: new Map(graph.eras.map((era) => [era.id, era])),
    eraOrder: new Map(graph.eras.map((era, index) => [era.id, index])),
  };
}
