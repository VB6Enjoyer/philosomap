/**
 * Build-time layout for the map: ForceAtlas2 over thinkers and the relations
 * between them, so the browser loads finished positions instead of computing them
 * (and the map looks the same on every visit).
 *
 * Traditions with no links to each other (Greece, China, India) are laid out one
 * at a time and then placed side by side. Laid out together, the largest group
 * pushes the smaller ones outward against ForceAtlas2's gravity, crushing them.
 * Finally, nodes that would overlap when drawn are pushed apart, each pair as far
 * as it needs at the zoom where the map first draws both. Zoom is measured from
 * one scale, set before the push and returned with the positions, which the map
 * draws by.
 */
import Graph from 'graphology';
import forceAtlas2 from 'graphology-layout-forceatlas2';
import { CONCEPT_NODE_SIZE, fittedUnitsPerPixel, nodeSize, spacingFactor } from './nodeSize.ts';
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

/** Empty space kept between neighbouring nodes, in pixels, so each stays easy to pick. */
const NODE_MARGIN_PX = 4;
/**
 * Far more passes than the map has needed (under a thousand for 800 thinkers);
 * a dataset test fails if they ever run out with nodes still overlapping.
 */
const MAX_OVERLAP_PASSES = 5000;
/**
 * Separated pairs are left a hair further apart than needed, so rounding the
 * positions cannot leave them a hair short.
 */
const SEPARATION_SLACK = 1.001;
/**
 * How far a node may move before its listed neighbours are looked up again, as a
 * share of the most room any pair needs. Only speed depends on it: a smaller share
 * means shorter lists, made more often.
 */
const LISTED_REACH_SHARE = 0.25;

/**
 * Squared distances this many times the squared room needed are out of reach whatever
 * the rounding, which spares most pairs the slow, exact Math.hypot.
 */
const CLEARLY_APART = 1.000001;

type LayoutThinker = Pick<Thinker, 'id' | 'tier' | 'born' | 'floruit' | 'died'>;

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface NetworkLayout {
  positions: Record<string, Position>;
  /**
   * Screen pixels per layout unit at which the layout is made to be seen: at this
   * scale, and at the zooms measured from it where each tier is drawn, no two
   * thinkers drawn overlap. It is the scale at which the map, before its nodes
   * were pushed apart, fitted into FIT_AREA, so a crowded map fits a little
   * further out and shows its minor tiers a little later.
   */
  pixelsPerUnit: number;
}

/**
 * Returns a position for every thinker and the scale they were spaced for.
 * Deterministic: the same thinkers and edges always produce the same layout.
 * Relations involving schools are ignored, because schools are not drawn as nodes.
 */
export function computeLayout(
  thinkers: LayoutThinker[],
  edges: Pick<GraphEdge, 'source' | 'target'>[],
): NetworkLayout {
  const graph = new Graph({ type: 'undirected' });
  for (const thinker of thinkers) {
    graph.addNode(thinker.id, initialPosition(thinker));
  }
  for (const { source, target } of edges) {
    if (graph.hasNode(source) && graph.hasNode(target)) graph.mergeEdge(source, target);
  }

  const groups = connectedGroups(graph).map((ids) => layOutGroup(graph, ids));
  const tiers = new Map(thinkers.map((thinker) => [thinker.id, thinker.tier]));
  const packed = packGroups(groups);
  const unitsPerPixel = fittedUnitsPerPixel(Object.values(packed));
  const spread = removeOverlaps(packed, tiers, unitsPerPixel);
  const positions: Record<string, Position> = {};
  for (const [id, { x, y }] of Object.entries(spread)) {
    positions[id] = { x: round(x), y: round(y) };
  }
  return { positions, pixelsPerUnit: 1 / unitsPerPixel };
}

/**
 * Pushes apart nodes that would overlap on screen, given each node's drawn radius,
 * at the zoom where the map first draws both of them (see spacingFactor). Each
 * overlapping pair moves apart along the line between them, half the missing
 * distance each, until no pair overlaps. Deterministic: pairs are visited in ID order.
 *
 * Room is measured at a fixed `unitsPerPixel`, not against the map's size as it
 * grows: measured that way, a map dense to its edges needs more room the further
 * it spreads, and the passes never settled once the dataset passed 800 thinkers.
 */
function removeOverlaps(
  positions: Record<string, Position>,
  tiers: ReadonlyMap<string, number>,
  unitsPerPixel: number,
): Record<string, Position> {
  const ids = Object.keys(positions).sort();
  const nodes: NodeArrays = {
    x: Float64Array.from(ids, (id) => positions[id]!.x),
    y: Float64Array.from(ids, (id) => positions[id]!.y),
    tier: ids.map((id) => tiers.get(id) ?? 0),
  };
  const { x, y, tier } = nodes;
  const roomByTiers = roomNeededByTiers(tier, unitsPerPixel);

  // Hardly any of the pairs are close enough to touch, so each pass visits only those
  // listed as near. A node that strays too far for its listings to be trusted is looked
  // up again at once, so every push is the one that comparing all pairs would make. This
  // loop runs for thousands of passes and is most of the time a build takes, so it
  // allocates nothing.
  const reach = LISTED_REACH_SHARE * Math.max(0, ...roomByTiers.flat());
  let neighbours = listNeighbours(nodes, roomByTiers, reach);
  let relistedCount = 0;
  for (let pass = 0; pass < MAX_OVERLAP_PASSES; pass++) {
    // Looking a node up again never drops a pair, so the lists are made afresh now and then.
    if (relistedCount > ids.length) {
      neighbours = listNeighbours(nodes, roomByTiers, reach);
      relistedCount = 0;
    }
    let moved = false;
    for (let first = 0; first < ids.length; first++) {
      const roomByTier = roomByTiers[tier[first]!]!;
      const near = neighbours.lists[first]!;
      for (let nearIndex = 0; nearIndex < near.length; nearIndex++) {
        const second = near[nearIndex]!;
        const needed = roomByTier[tier[second]!]!;
        const dx = x[second]! - x[first]!;
        if (dx >= needed || -dx >= needed) continue;
        const dy = y[second]! - y[first]!;
        if (dy >= needed || -dy >= needed) continue;
        if (dx * dx + dy * dy > needed * needed * CLEARLY_APART) continue;
        const distance = Math.hypot(dx, dy);
        if (distance >= needed) continue;
        // Nodes on the very same spot are separated along x.
        const unitX = distance > 0 ? dx / distance : 1;
        const unitY = distance > 0 ? dy / distance : 0;
        const push = (needed * SEPARATION_SLACK - distance) / 2;
        x[first]! -= unitX * push;
        y[first]! -= unitY * push;
        x[second]! += unitX * push;
        y[second]! += unitY * push;
        moved = true;
        if (hasStrayed(second, nodes, neighbours, reach)) {
          relistNode(second, nodes, neighbours, roomByTiers, reach);
          relistedCount++;
        }
        if (hasStrayed(first, nodes, neighbours, reach)) {
          relistNode(first, nodes, neighbours, roomByTiers, reach);
          relistedCount++;
          // The list being visited may have gained nodes before this one, whose turn has passed.
          nearIndex = near.indexOf(second);
        }
      }
    }
    if (!moved) break;
  }
  return Object.fromEntries(ids.map((id, index) => [id, { x: x[index]!, y: y[index]! }]));
}

/** The nodes' places and tiers, by index: flat arrays, since they are read billions of times. */
interface NodeArrays {
  x: Float64Array;
  y: Float64Array;
  tier: readonly number[];
}

interface Neighbours {
  /** For each node, the later nodes that could come to overlap it, in order. */
  lists: number[][];
  /** Where each node was when it was last looked up. */
  listedX: Float64Array;
  listedY: Float64Array;
}

/**
 * Lists the pairs that could overlap before either node moves further than `reach`
 * from where it is now: those no further apart than the room they need plus the
 * distance both could cover towards each other.
 */
function listNeighbours(
  { x, y, tier }: NodeArrays,
  roomByTiers: readonly (readonly number[])[],
  reach: number,
): Neighbours {
  const lists = tier.map((firstTier, first) => {
    const roomByTier = roomByTiers[firstTier]!;
    const near: number[] = [];
    for (let second = first + 1; second < tier.length; second++) {
      const limit = roomByTier[tier[second]!]! + 2 * reach;
      if (Math.abs(x[second]! - x[first]!) < limit && Math.abs(y[second]! - y[first]!) < limit) {
        near.push(second);
      }
    }
    return near;
  });
  return { lists, listedX: x.slice(), listedY: y.slice() };
}

/**
 * Looks up again, from where it is now, which nodes could come to overlap one node,
 * and adds the pairs not listed yet, keeping each list in order.
 */
function relistNode(
  node: number,
  { x, y, tier }: NodeArrays,
  { lists, listedX, listedY }: Neighbours,
  roomByTiers: readonly (readonly number[])[],
  reach: number,
): void {
  const roomByTier = roomByTiers[tier[node]!]!;
  listedX[node] = x[node]!;
  listedY[node] = y[node]!;
  for (let other = 0; other < tier.length; other++) {
    if (other === node) continue;
    const limit = roomByTier[tier[other]!]! + 2 * reach;
    if (Math.abs(listedX[other]! - listedX[node]!) >= limit) continue;
    if (Math.abs(listedY[other]! - listedY[node]!) >= limit) continue;
    insertInOrder(lists[Math.min(node, other)]!, Math.max(node, other));
  }
}

/** Adds a number to an ascending list, unless it is there already. */
function insertInOrder(list: number[], value: number): void {
  let place = list.length;
  while (place > 0 && list[place - 1]! > value) place--;
  if (list[place - 1] !== value) list.splice(place, 0, value);
}

function hasStrayed(
  node: number,
  { x, y }: NodeArrays,
  { listedX, listedY }: Neighbours,
  reach: number,
): boolean {
  return Math.abs(x[node]! - listedX[node]!) > reach || Math.abs(y[node]! - listedY[node]!) > reach;
}

/** The distance two nodes must keep, in layout units, looked up as `[one tier][the other]`. */
function roomNeededByTiers(tiers: readonly number[], unitsPerPixel: number): number[][] {
  const tierCount = Math.max(0, ...tiers) + 1;
  return Array.from({ length: tierCount }, (_row, first) =>
    Array.from(
      { length: tierCount },
      (_cell, second) =>
        (nodeSize(first) + nodeSize(second) + NODE_MARGIN_PX) *
        spacingFactor(first, second) *
        unitsPerPixel,
    ),
  );
}

/**
 * Pairs of thinkers whose circles overlap at the zoom where the map first draws
 * both, measured from `pixelsPerUnit` (see NetworkLayout): the promise
 * removeOverlaps keeps, margin aside. Each pair is listed by ID, in ID order.
 */
export function overlappingPairs(
  positions: Readonly<Record<string, Position>>,
  thinkers: readonly Pick<LayoutThinker, 'id' | 'tier'>[],
  pixelsPerUnit: number,
): [string, string][] {
  const nodes = thinkers
    .filter(({ id }) => positions[id])
    .map(({ id, tier }) => ({ ...(positions[id] as Position), id, tier }))
    .sort((first, second) => first.id.localeCompare(second.id));
  const unitsPerPixel = 1 / pixelsPerUnit;
  const pairs: [string, string][] = [];
  for (const [index, first] of nodes.entries()) {
    for (const second of nodes.slice(index + 1)) {
      const needed =
        (nodeSize(first.tier) + nodeSize(second.tier)) *
        spacingFactor(first.tier, second.tier) *
        unitsPerPixel;
      if (Math.hypot(second.x - first.x, second.y - first.y) < needed) {
        pairs.push([first.id, second.id]);
      }
    }
  }
  return pairs;
}

/** Spreads candidate spots evenly round a centre, as seeds sit in a sunflower. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
/** Spots tried round a concept's centre before giving up on a clear one; far more than needed. */
const MAX_CONCEPT_SPOTS = 5000;

/**
 * Places each concept at the middle of the thinkers linked to it or, when that
 * spot would overlap a thinker or a concept placed before it, at the nearest
 * clear spot on a spiral round it. Thinkers do not move, so turning concepts on
 * leaves the map of people as it was. Room is measured at `pixelsPerUnit`, the
 * scale the thinkers were spaced for. Deterministic: concepts go in ID order.
 */
export function placeConcepts(
  concepts: readonly { id: string; thinkers: readonly string[] }[],
  thinkers: readonly Pick<LayoutThinker, 'id' | 'tier'>[],
  positions: Readonly<Record<string, Position>>,
  pixelsPerUnit: number,
): Record<string, Position> {
  const unitsPerPixel = 1 / pixelsPerUnit;
  const placed = thinkers.flatMap(({ id, tier }) => {
    const position = positions[id];
    return position ? [{ ...position, radius: nodeSize(tier) }] : [];
  });
  const isClear = (spot: Position) =>
    placed.every(
      (node) =>
        Math.hypot(node.x - spot.x, node.y - spot.y) >=
        (node.radius + CONCEPT_NODE_SIZE + NODE_MARGIN_PX) * unitsPerPixel,
    );

  const conceptPositions: Record<string, Position> = {};
  for (const concept of [...concepts].sort((left, right) => (left.id < right.id ? -1 : 1))) {
    const linked = concept.thinkers.flatMap((id) => positions[id] ?? []);
    if (linked.length === 0) continue;
    const centre = {
      x: linked.reduce((sum, { x }) => sum + x, 0) / linked.length,
      y: linked.reduce((sum, { y }) => sum + y, 0) / linked.length,
    };
    const step = (CONCEPT_NODE_SIZE + NODE_MARGIN_PX) * unitsPerPixel;
    let spot = centre;
    for (let index = 1; index < MAX_CONCEPT_SPOTS && !isClear(spot); index++) {
      const radius = step * Math.sqrt(index);
      spot = {
        x: centre.x + radius * Math.cos(index * GOLDEN_ANGLE),
        y: centre.y + radius * Math.sin(index * GOLDEN_ANGLE),
      };
    }
    conceptPositions[concept.id] = { x: round(spot.x), y: round(spot.y) };
    placed.push({ ...spot, radius: CONCEPT_NODE_SIZE });
  }
  return conceptPositions;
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

function initialPosition(thinker: LayoutThinker): Position {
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
