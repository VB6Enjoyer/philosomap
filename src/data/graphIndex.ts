import type { Era, Graph, MapConcept, MapSchool, MapThinker } from './schema.ts';

/** Lookups over the compiled graph, built once after it loads. */
export interface GraphIndex {
  graph: Graph;
  thinkers: Map<string, MapThinker>;
  schools: Map<string, MapSchool>;
  concepts: Map<string, MapConcept>;
  eras: Map<string, Era>;
  /** Position of each era in chronological order, used for colour. */
  eraOrder: Map<string, number>;
}

export function indexGraph(graph: Graph): GraphIndex {
  return {
    graph,
    thinkers: new Map(graph.thinkers.map((thinker) => [thinker.id, thinker])),
    schools: new Map(graph.schools.map((school) => [school.id, school])),
    concepts: new Map(graph.concepts.map((concept) => [concept.id, concept])),
    eras: new Map(graph.eras.map((era) => [era.id, era])),
    eraOrder: new Map(graph.eras.map((era, index) => [era.id, index])),
  };
}
