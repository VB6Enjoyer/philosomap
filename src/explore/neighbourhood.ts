/** Focus mode: a thinker and everyone within a few relations of them. */
import type { GraphEdge } from '../data/schema.ts';
import type { Visible } from './filters.ts';

/**
 * Thinkers reachable from `startId` in at most `depth` relations, in either
 * direction, and the relations among them. Only walks `visible.edges`, so it
 * respects the active filters.
 */
export function neighbourhood(visible: Visible, startId: string, depth: number): Visible {
  const adjacency = buildAdjacency(visible.edges);
  const reached = new Set([startId]);
  let frontier = [startId];
  for (let step = 0; step < depth && frontier.length > 0; step++) {
    frontier = frontier.flatMap((id) =>
      (adjacency.get(id) ?? []).filter((next) => !reached.has(next)),
    );
    for (const id of frontier) reached.add(id);
  }
  return {
    thinkers: reached,
    edges: visible.edges.filter((edge) => reached.has(edge.source) && reached.has(edge.target)),
  };
}

/** Undirected neighbour lists. */
export function buildAdjacency(edges: readonly GraphEdge[]): Map<string, string[]> {
  const adjacency = new Map<string, string[]>();
  const link = (from: string, to: string) => {
    const neighbours = adjacency.get(from) ?? [];
    if (!neighbours.includes(to)) neighbours.push(to);
    adjacency.set(from, neighbours);
  };
  for (const edge of edges) {
    link(edge.source, edge.target);
    link(edge.target, edge.source);
  }
  return adjacency;
}
