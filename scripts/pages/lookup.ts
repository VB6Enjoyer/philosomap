/** Finds entries and relations by ID while writing pages, without walking the whole graph for each. */
import { indexGraph, type GraphIndex } from '../../src/data/graphIndex.ts';
import type { ConceptLink, Graph, GraphEdge } from '../../src/data/schema.ts';

export interface PageLookup extends GraphIndex {
  /** Every relation touching a thinker or school, in the graph's order. */
  edges: Map<string, GraphEdge[]>;
  /** Every concept link touching a thinker or concept, in the graph's order. */
  conceptLinks: Map<string, ConceptLink[]>;
}

const lookups = new WeakMap<Graph, PageLookup>();

/** The lookup of a graph, built the first time it is asked for: the graph must not change after. */
export function lookupOf(graph: Graph): PageLookup {
  const known = lookups.get(graph);
  if (known) return known;
  const lookup = {
    ...indexGraph(graph),
    edges: groupByEnds(graph.edges, ({ source, target }) => [source, target]),
    conceptLinks: groupByEnds(graph.conceptLinks, ({ concept, thinker }) => [concept, thinker]),
  };
  lookups.set(graph, lookup);
  return lookup;
}

function groupByEnds<Link>(
  links: readonly Link[],
  endsOf: (link: Link) => string[],
): Map<string, Link[]> {
  const groups = new Map<string, Link[]>();
  for (const link of links) {
    for (const end of new Set(endsOf(link))) {
      const group = groups.get(end);
      if (group) group.push(link);
      else groups.set(end, [link]);
    }
  }
  return groups;
}
