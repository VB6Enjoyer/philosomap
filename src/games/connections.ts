/** Who is related to whom, which the games ask about. */
import type { GraphIndex } from '../data/graphIndex.ts';
import type { GraphEdge } from '../data/schema.ts';
import { describeStep } from '../explore/path.ts';

const RELATION_LIST = new Intl.ListFormat('en');

export type Neighbours = ReadonlyMap<string, ReadonlySet<string>>;

export interface Connection {
  id: string;
  name: string;
  tier: number;
  /** How the thinker one is at relates to this one, such as "taught" or "taught and influenced". */
  relation: string;
}

/** Everyone a thinker is related to, the most canonical first and then by name. */
export function connectionsOf(world: GraphIndex, id: string): Connection[] {
  const relations = new Map<string, Set<string>>();
  for (const edge of world.graph.edges) {
    if (edge.source !== id && edge.target !== id) continue;
    const to = edge.source === id ? edge.target : edge.source;
    const phrases = relations.get(to) ?? new Set();
    relations.set(to, phrases.add(describeStep({ from: id, to, edge })));
  }
  return [...relations]
    .flatMap(([otherId, phrases]) => {
      const other = world.thinkers.get(otherId);
      if (!other) return [];
      return [
        {
          id: otherId,
          name: other.name,
          tier: other.tier,
          relation: RELATION_LIST.format(phrases),
        },
      ];
    })
    .sort((left, right) => left.tier - right.tier || left.name.localeCompare(right.name));
}

/** Every relation recorded between two thinkers, in either direction. */
export function relationsBetween({ graph }: GraphIndex, one: string, other: string): GraphEdge[] {
  return graph.edges.filter(
    ({ source, target }) =>
      (source === one && target === other) || (source === other && target === one),
  );
}

/** "Plato taught Aristotle": all that two thinkers had to do with each other, or null for nothing. */
export function describeRelations(world: GraphIndex, one: string, other: string): string | null {
  const found = connectionsOf(world, one).find(({ id }) => id === other);
  return found ? `${world.thinkers.get(one)?.name} ${found.relation} ${found.name}` : null;
}

/** Whom each thinker is related to, whoever's file says so. */
export function neighboursOf(edges: readonly GraphEdge[]): Neighbours {
  const neighbours = new Map<string, Set<string>>();
  const link = (from: string, to: string) =>
    neighbours.set(from, (neighbours.get(from) ?? new Set()).add(to));
  for (const { source, target } of edges) {
    link(source, target);
    link(target, source);
  }
  return neighbours;
}

/** The thinkers 0, 1, 2… steps from `startId`, up to `max` steps. */
export function thinkersByDistance(
  neighbours: Neighbours,
  startId: string,
  max: number,
): string[][] {
  const seen = new Set([startId]);
  const rings = [[startId]];
  while (rings.length <= max) {
    const ring: string[] = [];
    for (const id of rings.at(-1)!) {
      for (const next of neighbours.get(id) ?? []) {
        if (seen.has(next)) continue;
        seen.add(next);
        ring.push(next);
      }
    }
    rings.push(ring);
  }
  return rings;
}
