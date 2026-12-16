/** Path finder: the shortest chain of relations between two thinkers. */
import type { GraphEdge } from '../data/schema.ts';
import { CONFIDENCE_LEVELS } from '../data/vocabulary.ts';

export interface PathStep {
  from: string;
  to: string;
  edge: GraphEdge;
}

/**
 * The fewest relations linking `fromId` to `toId`, walking edges in either
 * direction. When two thinkers share several relations, the step uses the most
 * certain one. Returns [] when both IDs are the same and null when no chain
 * exists. Ties between equally short chains are broken by ID, so the result is
 * stable.
 */
export function shortestPath(
  edges: readonly GraphEdge[],
  fromId: string,
  toId: string,
): PathStep[] | null {
  if (fromId === toId) return [];
  const links = buildLinks(edges);
  const cameFrom = new Map<string, PathStep>();
  const seen = new Set([fromId]);
  let frontier = [fromId];

  while (frontier.length > 0) {
    const next: string[] = [];
    for (const id of frontier) {
      for (const [neighbour, edge] of links.get(id) ?? []) {
        if (seen.has(neighbour)) continue;
        seen.add(neighbour);
        cameFrom.set(neighbour, { from: id, to: neighbour, edge });
        if (neighbour === toId) return unwind(cameFrom, toId);
        next.push(neighbour);
      }
    }
    frontier = next;
  }
  return null;
}

/** The step's relation as a phrase read from `from` to `to`: "taught", "was criticized by". */
export function describeStep(step: PathStep): string {
  const forwards = step.edge.source === step.from;
  switch (step.edge.type) {
    case 'studied_under':
      return forwards ? 'studied under' : 'taught';
    case 'influenced_by':
      return forwards ? 'was influenced by' : 'influenced';
    case 'critiqued':
      return forwards ? 'critiqued' : 'was criticized by';
    case 'collaborated':
      return 'collaborated with';
    case 'debated':
      return 'debated';
  }
}

/** For each thinker, its neighbours sorted by ID, each through its most certain relation. */
function buildLinks(edges: readonly GraphEdge[]): Map<string, [string, GraphEdge][]> {
  const best = new Map<string, Map<string, GraphEdge>>();
  const offer = (from: string, to: string, edge: GraphEdge) => {
    const neighbours = best.get(from) ?? new Map<string, GraphEdge>();
    const current = neighbours.get(to);
    if (!current || certaintyRank(edge) < certaintyRank(current)) neighbours.set(to, edge);
    best.set(from, neighbours);
  };
  for (const edge of edges) {
    offer(edge.source, edge.target, edge);
    offer(edge.target, edge.source, edge);
  }
  return new Map(
    [...best].map(([id, neighbours]) => [
      id,
      [...neighbours].sort(([left], [right]) => left.localeCompare(right)),
    ]),
  );
}

/** Lower is more certain; follows the order of CONFIDENCE_LEVELS. */
function certaintyRank(edge: GraphEdge): number {
  return CONFIDENCE_LEVELS.indexOf(edge.confidence);
}

function unwind(cameFrom: Map<string, PathStep>, toId: string): PathStep[] {
  const steps: PathStep[] = [];
  for (let step = cameFrom.get(toId); step; step = cameFrom.get(step.from)) steps.unshift(step);
  return steps;
}
