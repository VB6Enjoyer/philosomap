/**
 * Build-time layout for the map: ForceAtlas2 over thinkers and the relations
 * between them, so the browser loads finished positions instead of computing them
 * (and the map looks the same on every visit).
 */
import Graph from 'graphology';
import forceAtlas2 from 'graphology-layout-forceatlas2';
import type { GraphEdge, Position, Thinker } from './schema.ts';

/** Enough for ForceAtlas2 to settle a graph of a few hundred nodes. */
const LAYOUT_ITERATIONS = 500;
/** Higher than ForceAtlas2's default so labels of neighbouring thinkers do not collide. */
const SCALING_RATIO = 12;
/** Starting x spreads thinkers by date so the layout begins roughly chronological. */
const YEARS_PER_UNIT = 10;
/** Starting y comes from the ID, so it is deterministic but not correlated with anything. */
const INITIAL_Y_SPREAD = 50;
const POSITION_DECIMALS = 2;

/**
 * Returns a position for every thinker. Deterministic: the same thinkers and edges
 * always produce the same positions. Relations involving schools are ignored,
 * because schools are not drawn as nodes.
 */
export function computeLayout(
  thinkers: Pick<Thinker, 'id' | 'born' | 'floruit' | 'died'>[],
  edges: Pick<GraphEdge, 'source' | 'target'>[],
): Record<string, Position> {
  const graph = new Graph({ type: 'undirected' });
  for (const thinker of thinkers) {
    graph.addNode(thinker.id, initialPosition(thinker));
  }
  for (const { source, target } of edges) {
    if (graph.hasNode(source) && graph.hasNode(target)) graph.mergeEdge(source, target);
  }
  if (graph.size > 0) {
    forceAtlas2.assign(graph, {
      iterations: LAYOUT_ITERATIONS,
      settings: { ...forceAtlas2.inferSettings(graph), scalingRatio: SCALING_RATIO },
    });
  }

  const positions: Record<string, Position> = {};
  graph.forEachNode((id, { x, y }) => {
    positions[id] = { x: round(x), y: round(y) };
  });
  return positions;
}

function initialPosition(thinker: Pick<Thinker, 'id' | 'born' | 'floruit' | 'died'>): Position {
  const year = thinker.born?.year ?? thinker.floruit?.year ?? thinker.died?.year ?? 0;
  return {
    x: year / YEARS_PER_UNIT,
    y: (hashToUnitInterval(thinker.id) - 0.5) * 2 * INITIAL_Y_SPREAD,
  };
}

/** FNV-1a hash of the string, scaled to [0, 1). */
function hashToUnitInterval(text: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) / 2 ** 32;
}

function round(value: number): number {
  const factor = 10 ** POSITION_DECIMALS;
  return Math.round(value * factor) / factor;
}
