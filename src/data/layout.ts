/**
 * Build-time layout for the map: ForceAtlas2 over thinkers and the relations
 * between them, so the browser loads finished positions instead of computing them
 * (and the map looks the same on every visit).
 *
 * Traditions with no links to each other (Greece, China, India) are laid out one
 * at a time and then placed side by side. Laid out together, the largest group
 * pushes the smaller ones outward against ForceAtlas2's gravity, crushing them.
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
/** Space between separate groups, as a share of the largest group's height. */
const GROUP_GAP_RATIO = 0.15;
/** Keeps a gap between groups even when the largest is a single thinker. */
const MIN_GROUP_GAP = 20;

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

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

  const groups = connectedGroups(graph).map((ids) => layOutGroup(graph, ids));
  const positions: Record<string, Position> = {};
  for (const [id, { x, y }] of Object.entries(packGroups(groups))) {
    positions[id] = { x: round(x), y: round(y) };
  }
  return positions;
}

/** Groups of thinkers linked by relations, largest first; ties go to the smallest ID. */
function connectedGroups(graph: Graph): string[][] {
  const seen = new Set<string>();
  const groups: string[][] = [];
  graph.forEachNode((start) => {
    if (seen.has(start)) return;
    const group: string[] = [];
    const queue = [start];
    seen.add(start);
    while (queue.length > 0) {
      const id = queue.shift() as string;
      group.push(id);
      graph.forEachNeighbor(id, (neighbour) => {
        if (seen.has(neighbour)) return;
        seen.add(neighbour);
        queue.push(neighbour);
      });
    }
    groups.push(group.sort());
  });
  return groups.sort(
    (first, second) =>
      second.length - first.length || (first[0] as string).localeCompare(second[0] as string),
  );
}

/** Runs ForceAtlas2 on one group alone and returns its members' positions. */
function layOutGroup(graph: Graph, ids: string[]): Record<string, Position> {
  const members = new Set(ids);
  const group = graph.copy();
  for (const id of graph.nodes()) {
    if (!members.has(id)) group.dropNode(id);
  }
  if (group.size > 0) {
    forceAtlas2.assign(group, {
      iterations: LAYOUT_ITERATIONS,
      settings: { ...forceAtlas2.inferSettings(group), scalingRatio: SCALING_RATIO },
    });
  }
  const positions: Record<string, Position> = {};
  group.forEachNode((id, { x, y }) => {
    positions[id] = { x, y };
  });
  return positions;
}

/**
 * Moves the groups so they do not overlap: the first (largest) on the left, the
 * others in columns to its right, each column no taller than the first group.
 */
function packGroups(groups: Record<string, Position>[]): Record<string, Position> {
  const boxes = groups.map(boundingBox);
  const main = boxes[0];
  if (!main) return {};
  const gap = Math.max(main.height * GROUP_GAP_RATIO, MIN_GROUP_GAP);

  const packed: Record<string, Position> = {};
  let columnLeft = main.left + main.width + gap;
  let columnTop = main.top;
  let columnWidth = 0;
  groups.forEach((group, index) => {
    const box = boxes[index] as Box;
    let target = { left: box.left, top: box.top };
    if (index > 0) {
      const columnIsFull = columnTop > main.top && columnTop + box.height > main.top + main.height;
      if (columnIsFull) {
        columnLeft += columnWidth + gap;
        columnTop = main.top;
        columnWidth = 0;
      }
      target = { left: columnLeft, top: columnTop };
      columnTop += box.height + gap;
      columnWidth = Math.max(columnWidth, box.width);
    }
    for (const [id, { x, y }] of Object.entries(group)) {
      packed[id] = { x: x - box.left + target.left, y: y - box.top + target.top };
    }
  });
  return packed;
}

function boundingBox(positions: Record<string, Position>): Box {
  const xs = Object.values(positions).map(({ x }) => x);
  const ys = Object.values(positions).map(({ y }) => y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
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
