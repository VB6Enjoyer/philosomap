/** Guess the connection: say what two thinkers had to do with each other, if anything. */
import type { GraphIndex } from '../../data/graphIndex.ts';
import type { GraphEdge, RelationType } from '../../data/schema.ts';
import { RELATION_TYPES } from '../../data/vocabulary.ts';
import { neighboursOf, relationsBetween, thinkersByDistance } from '../connections.ts';
import { pickOne, shuffled, type Random } from '../random.ts';

export const ROUNDS = 10;
export const POINTS_PER_ROUND = 10;

export type ConnectionKind = RelationType | 'none';

/** The answers to choose from, in the order they are shown. */
export const CONNECTION_LABELS: Record<ConnectionKind, string> = {
  studied_under: 'Teacher and student',
  influenced_by: 'One influenced the other',
  critiqued: 'One criticized the other',
  collaborated: 'They worked together',
  debated: 'They debated each other',
  none: 'No connection on the map',
};
export const CONNECTION_KINDS = Object.keys(CONNECTION_LABELS) as ConnectionKind[];

/** One round in so many is on average about two thinkers who are not connected. */
const ROUNDS_PER_UNCONNECTED = 6;
/**
 * Steps between unconnected thinkers, from the best. Those two steps apart move
 * in the same circles, and may have had to do with each other after all.
 */
const UNCONNECTED_DISTANCES = [3, 4, 2];

export interface ConnectionRound {
  ids: readonly [string, string];
  /** Every answer that is right: two thinkers can share several relations. */
  kinds: readonly ConnectionKind[];
}

/** Pairs of thinkers, none of whom comes up twice while there are others. */
export function pickConnections(world: GraphIndex, random: Random): ConnectionRound[] {
  const neighbours = neighboursOf(world.graph.edges);
  // What is in dispute makes no fair question.
  const settled = world.graph.edges.filter(({ confidence }) => confidence !== 'contested');
  const edgesByType = RELATION_TYPES.map((kind) => settled.filter(({ type }) => type === kind));
  const used = new Set<string>();
  const isNew = (ids: readonly string[]) => !ids.some((id) => used.has(id));
  const rounds: ConnectionRound[] = [];
  for (let round = 0; round < ROUNDS; round++) {
    const ids =
      random() < 1 / ROUNDS_PER_UNCONNECTED
        ? pickUnconnected(world, neighbours, isNew, random)
        : pickConnected(edgesByType, isNew, random);
    if (!ids) continue;
    ids.forEach((id) => used.add(id));
    rounds.push({ ids, kinds: kindsBetween(world, ids) });
  }
  return rounds;
}

function kindsBetween(
  world: GraphIndex,
  [one, other]: readonly [string, string],
): ConnectionKind[] {
  const kinds = new Set(relationsBetween(world, one, other).map(({ type }) => type));
  return kinds.size > 0 ? [...kinds] : ['none'];
}

type IdPair = [string, string];

/**
 * Two related thinkers. The rarer kinds of relation come up more often than
 * their share, but not as often as the others, or their few pairs would soon
 * be known by heart.
 */
function pickConnected(
  edgesByType: readonly GraphEdge[][],
  isNew: (ids: readonly string[]) => boolean,
  random: Random,
): IdPair | null {
  const pools = edgesByType
    .map((edges) => edges.filter(({ source, target }) => isNew([source, target])))
    .filter(({ length }) => length > 0);
  const total = pools.reduce((sum, { length }) => sum + Math.sqrt(length), 0);
  let left = random() * total;
  const pool = pools.find(({ length }) => (left -= Math.sqrt(length)) < 0);
  const edge = pool && pickOne(pool, random);
  if (!edge) return null;
  // Whoever's file has the relation would otherwise always stand first.
  return random() < 0.5 ? [edge.source, edge.target] : [edge.target, edge.source];
}

/** Two thinkers of the same era where possible, as dates would give away most others. */
function pickUnconnected(
  world: GraphIndex,
  neighbours: ReturnType<typeof neighboursOf>,
  isNew: (ids: readonly string[]) => boolean,
  random: Random,
): IdPair | null {
  for (const id of shuffled([...neighbours.keys()], random)) {
    if (!isNew([id])) continue;
    const rings = thinkersByDistance(neighbours, id, Math.max(...UNCONNECTED_DISTANCES));
    const eras = world.thinkers.get(id)?.eras ?? [];
    for (const distance of UNCONNECTED_DISTANCES) {
      const others = rings[distance]!.filter((other) => isNew([other]));
      const peers = others.filter((other) =>
        world.thinkers.get(other)?.eras.some((era) => eras.includes(era)),
      );
      const other = pickOne(peers.length > 0 ? peers : others, random);
      if (other) return [id, other];
    }
  }
  return null;
}

export function connectionPoints({ kinds }: ConnectionRound, answer: ConnectionKind): number {
  return kinds.includes(answer) ? POINTS_PER_ROUND : 0;
}
