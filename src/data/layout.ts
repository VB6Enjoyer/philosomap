/**
 * Build-time layout for the map: ForceAtlas2 over thinkers and the relations
 * between them, so the browser loads finished positions instead of computing them
 * (and the map looks the same on every visit).
 *
 * Traditions with no links to each other (Greece, China, India) are laid out one
 * at a time and then placed side by side. Laid out together, the largest group
 * pushes the smaller ones outward against ForceAtlas2's gravity, crushing them.
 * Finally, nodes that would overlap when drawn are pushed apart, each pair as far
 * as it needs at the zoom where the map first draws both. Concepts join in then, each
 * from the middle of its thinkers, so the crowd makes room for them. Zoom is measured from
 * one scale, set before the push and returned with the positions, which the map
 * draws by.
 */
import Graph from 'graphology';
import forceAtlas2 from 'graphology-layout-forceatlas2';
import {
  CONCEPT_NODE_SIZE,
  CONCEPT_TIER,
  fittedUnitsPerPixel,
  nodeSize,
  spacingFactor,
} from './nodeSize.ts';
import type { GraphEdge, Position, Thinker } from './schema.ts';

/** Enough for ForceAtlas2 to settle a graph of a few hundred nodes. */
const LAYOUT_ITERATIONS = 500;
/** Higher than ForceAtlas2's default so labels of neighbouring thinkers do not collide. */
const SCALING_RATIO = 12;
/**
 * How roughly ForceAtlas2 treats far-off crowds as one node; only large maps use it.
 * Twice the default halves the time and places thinkers about as well.
 */
const BARNES_HUT_THETA = 1;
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
 * The map is enlarged this much before nodes are pushed apart. A crowded middle can
 * only be pushed clear by shoving everyone round it, over thousands of passes; given
 * room from the start, linked thinkers also stay closer. Too much leaves the map wider
 * than a phone can show, which a dataset test guards against.
 */
const SPREAD_BEFORE_PUSHING = 1.3;
/** Pushes overlapping nodes further than needed, since their neighbours soon push back. */
const PUSH_STRENGTH = 1.5;
/**
 * Index = tier, with concepts at CONCEPT_TIER. The heavier of two nodes gives way
 * less. Were all as light as minor thinkers, the crowd of these would squeeze the
 * larger nodes out to the edge of the map, far from those they are linked to. More
 * weight keeps them nearer still, but takes the build many more passes.
 */
const WEIGHT_BY_TIER = [20, 5, 1, 1, 1] as const;

type LayoutThinker = Pick<Thinker, 'id' | 'tier' | 'born' | 'floruit' | 'died'>;

/** A concept to place, with the thinkers linked to it. */
export interface LayoutConcept {
  id: string;
  thinkers: readonly string[];
}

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
   * nodes drawn overlap. It is the scale at which the map, before its nodes
   * were pushed apart, fitted into FIT_AREA, so a crowded map fits a little
   * further out and shows its minor tiers a little later.
   */
  pixelsPerUnit: number;
}

/**
 * Returns a position for every thinker, and every concept linked to one, and the
 * scale they were spaced for.
 * Deterministic: the same thinkers, edges and concepts always produce the same layout.
 * Relations involving schools are ignored, because schools are not drawn as nodes.
 */
export function computeLayout(
  thinkers: LayoutThinker[],
  edges: Pick<GraphEdge, 'source' | 'target'>[],
  concepts: readonly LayoutConcept[] = [],
): NetworkLayout {
  const graph = new Graph({ type: 'undirected' });
  for (const thinker of thinkers) {
    graph.addNode(thinker.id, initialPosition(thinker));
  }
  for (const { source, target } of edges) {
    if (graph.hasNode(source) && graph.hasNode(target)) graph.mergeEdge(source, target);
  }

  const groups = connectedGroups(graph).map((ids) => layOutGroup(graph, ids));
  const tiers = new Map<string, number>(thinkers.map(({ id, tier }) => [id, tier]));
  const packed = packGroups(groups);
  const unitsPerPixel = fittedUnitsPerPixel(Object.values(packed));
  const enlarged = enlargeBeforePushing(packed);
  const conceptSpots = placeConcepts(concepts, enlarged, tiers, unitsPerPixel);
  for (const id of Object.keys(conceptSpots)) tiers.set(id, CONCEPT_TIER);
  const spaced = removeOverlaps({ ...enlarged, ...conceptSpots }, tiers, unitsPerPixel);
  const positions: Record<string, Position> = {};
  for (const [id, { x, y }] of Object.entries(spaced)) {
    positions[id] = { x: round(x), y: round(y) };
  }
  return { positions, pixelsPerUnit: 1 / unitsPerPixel };
}

/** The positions with the room SPREAD_BEFORE_PUSHING gives them. */
function enlargeBeforePushing(positions: Record<string, Position>): Record<string, Position> {
  return Object.fromEntries(
    Object.entries(positions).map(([id, { x, y }]) => [
      id,
      { x: x * SPREAD_BEFORE_PUSHING, y: y * SPREAD_BEFORE_PUSHING },
    ]),
  );
}

/**
 * Pushes apart nodes that would overlap on screen, given each node's drawn radius,
 * at the zoom where the map first draws both of them (see spacingFactor). Each
 * overlapping pair moves apart along the line between them, the heavier one less (see
 * WEIGHT_BY_TIER), until no pair overlaps. Deterministic: pairs are visited in ID order.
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
  if (ids.length === 0) return {};
  const x = Float64Array.from(ids, (id) => positions[id]!.x);
  const y = Float64Array.from(ids, (id) => positions[id]!.y);
  const tier = ids.map((id) => tiers.get(id)!);
  const weight = tier.map((nodeTier) => WEIGHT_BY_TIER[nodeTier]!);
  const roomByTiers = roomNeededByTiers(tier, unitsPerPixel);
  const mostRoomByTier = roomByTiers.map((room) => Math.max(...room));

  // This loop runs for thousands of passes and is most of the time a build takes, so it
  // compares each node only with those in the grid cells round it. A node pushed into
  // reach meanwhile is met in the next pass: the last one, where nothing moves, misses none.
  const grid = new NodeGrid(x, y, Math.min(...mostRoomByTier.filter((room) => room > 0)));
  const near: number[] = [];
  for (let pass = 0; pass < MAX_OVERLAP_PASSES; pass++) {
    let moved = false;
    for (let first = 0; first < ids.length; first++) {
      const roomByTier = roomByTiers[tier[first]!]!;
      grid.listLaterNodes(first, mostRoomByTier[tier[first]!]!, near);
      for (const second of near) {
        const needed = roomByTier[tier[second]!]!;
        const dx = x[second]! - x[first]!;
        if (dx >= needed || -dx >= needed) continue;
        const dy = y[second]! - y[first]!;
        if (dy >= needed || -dy >= needed) continue;
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance >= needed) continue;
        // Nodes on the very same spot are separated along x.
        const unitX = distance > 0 ? dx / distance : 1;
        const unitY = distance > 0 ? dy / distance : 0;
        const push = (needed * SEPARATION_SLACK - distance) * PUSH_STRENGTH;
        const firstPush = (push * weight[second]!) / (weight[first]! + weight[second]!);
        const secondPush = push - firstPush;
        x[first]! -= unitX * firstPush;
        y[first]! -= unitY * firstPush;
        x[second]! += unitX * secondPush;
        y[second]! += unitY * secondPush;
        grid.update(first);
        grid.update(second);
        moved = true;
      }
    }
    if (!moved) break;
  }
  return Object.fromEntries(ids.map((id, index) => [id, { x: x[index]!, y: y[index]! }]));
}

/** Adds a number to an ascending list. */
function insertInOrder(list: number[], value: number): void {
  let place = list.length;
  list.push(value);
  while (place > 0 && list[place - 1]! > value) {
    list[place] = list[place - 1]!;
    place--;
  }
  list[place] = value;
}

/**
 * Empty room round the grid for the map to grow into as its nodes are pushed apart, as a
 * share of its size. Nodes that still leave it are kept in the cells at the edge, which
 * costs time only: callers check distances.
 */
const GRID_MARGIN_RATIO = 0.5;

/** The cells along one axis, numbered from 0. */
class GridAxis {
  readonly cellCount: number;
  private readonly firstCell: number;
  private readonly cellSize: number;

  constructor(coordinates: Float64Array, cellSize: number) {
    const lowest = Math.min(...coordinates);
    const highest = Math.max(...coordinates);
    const margin = (highest - lowest) * GRID_MARGIN_RATIO;
    this.cellSize = cellSize;
    this.firstCell = Math.floor((lowest - margin) / cellSize);
    this.cellCount = Math.floor((highest + margin) / cellSize) - this.firstCell + 1;
  }

  cellAt(coordinate: number): number {
    const cell = Math.floor(coordinate / this.cellSize) - this.firstCell;
    return Math.min(Math.max(cell, 0), this.cellCount - 1);
  }
}

/** Nodes sorted into square cells, to find those near a node without trying them all. */
class NodeGrid {
  private readonly x: Float64Array;
  private readonly y: Float64Array;
  private readonly columns: GridAxis;
  private readonly rows: GridAxis;
  /** The nodes in each cell, column after column: much faster to read than a Map of cells. */
  private readonly cells: number[][];
  /** The index in `cells` of the cell each node is in. */
  private readonly cellOfNode: number[] = [];

  /** `x` and `y` are read again on every update, so the caller may change them in place. */
  constructor(x: Float64Array, y: Float64Array, cellSize: number) {
    this.x = x;
    this.y = y;
    this.columns = new GridAxis(x, cellSize);
    this.rows = new GridAxis(y, cellSize);
    this.cells = Array.from({ length: this.columns.cellCount * this.rows.cellCount }, () => []);
    x.forEach((_nodeX, node) => {
      const cell = this.cellHolding(node);
      this.cellOfNode.push(cell);
      this.cells[cell]!.push(node);
    });
  }

  /** Moves a node to the cell it is in now. */
  update(node: number): void {
    const cell = this.cellHolding(node);
    const oldCell = this.cellOfNode[node]!;
    if (cell === oldCell) return;
    const oldNeighbours = this.cells[oldCell]!;
    oldNeighbours.splice(oldNeighbours.indexOf(node), 1);
    this.cellOfNode[node] = cell;
    this.cells[cell]!.push(node);
  }

  /**
   * Fills `found` with the nodes after `node` in every cell within `distance` of it, in
   * order: taken cell by cell, pushes would all lean one way and drag linked nodes apart.
   */
  listLaterNodes(node: number, distance: number, found: number[]): void {
    found.length = 0;
    const lastColumn = this.columns.cellAt(this.x[node]! + distance);
    const firstRow = this.rows.cellAt(this.y[node]! - distance);
    const lastRow = this.rows.cellAt(this.y[node]! + distance);
    for (
      let column = this.columns.cellAt(this.x[node]! - distance);
      column <= lastColumn;
      column++
    ) {
      const columnStart = column * this.rows.cellCount;
      for (let row = firstRow; row <= lastRow; row++) {
        for (const other of this.cells[columnStart + row]!) {
          if (other > node) insertInOrder(found, other);
        }
      }
    }
  }

  private cellHolding(node: number): number {
    return (
      this.columns.cellAt(this.x[node]!) * this.rows.cellCount + this.rows.cellAt(this.y[node]!)
    );
  }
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
 * Pairs of nodes that overlap at the zoom where the map first draws
 * both, measured from `pixelsPerUnit` (see NetworkLayout): the promise
 * removeOverlaps keeps, margin aside. Concepts take CONCEPT_TIER. Each pair is listed by ID, in ID order.
 */
export function overlappingPairs(
  positions: Readonly<Record<string, Position>>,
  nodes: readonly { id: string; tier: number }[],
  pixelsPerUnit: number,
): [string, string][] {
  const placed = nodes
    .filter(({ id }) => positions[id])
    .map(({ id, tier }) => ({ ...(positions[id] as Position), id, tier }))
    .sort((first, second) => first.id.localeCompare(second.id));
  const unitsPerPixel = 1 / pixelsPerUnit;
  const pairs: [string, string][] = [];
  for (const [index, first] of placed.entries()) {
    for (const second of placed.slice(index + 1)) {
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

/** The tier drawn at every zoom, as concepts are. */
const CANONICAL_TIER = 1;
/** Spreads candidate spots evenly round a centre, as seeds sit in a sunflower. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
/** Spots tried round a concept's centre before giving up on a clear one; far more than needed. */
const MAX_CONCEPT_SPOTS = 5000;

/**
 * Finds each concept a spot to be spaced from: the middle of the thinkers linked to
 * it or, where that would overlap a canonical thinker or a concept placed before it,
 * the nearest clear spot on a spiral round it. "Clear" is only not touching at the
 * scale of the layout: spots with all the room a concept is to have, or clear of the
 * minor thinkers too, are found only past the edge of the map. The rest make room.
 * Deterministic: concepts go in ID order.
 */
function placeConcepts(
  concepts: readonly LayoutConcept[],
  positions: Readonly<Record<string, Position>>,
  tiers: ReadonlyMap<string, number>,
  unitsPerPixel: number,
): Record<string, Position> {
  const roomFrom = (tier: number) =>
    (nodeSize(tier) + CONCEPT_NODE_SIZE + NODE_MARGIN_PX) * unitsPerPixel;
  const placed = Object.entries(positions)
    .filter(([id]) => tiers.get(id) === CANONICAL_TIER)
    .map(([, position]) => ({ ...position, room: roomFrom(CANONICAL_TIER) }));
  const isClear = (spot: Position) =>
    placed.every((node) => Math.hypot(node.x - spot.x, node.y - spot.y) >= node.room);

  const step = (CONCEPT_NODE_SIZE + NODE_MARGIN_PX) * unitsPerPixel;
  const spots: Record<string, Position> = {};
  for (const concept of [...concepts].sort((left, right) => (left.id < right.id ? -1 : 1))) {
    const linked = concept.thinkers.flatMap((id) => positions[id] ?? []);
    if (linked.length === 0) continue;
    const centre = {
      x: linked.reduce((sum, { x }) => sum + x, 0) / linked.length,
      y: linked.reduce((sum, { y }) => sum + y, 0) / linked.length,
    };
    let spot = centre;
    for (let index = 1; index < MAX_CONCEPT_SPOTS && !isClear(spot); index++) {
      const radius = step * Math.sqrt(index);
      spot = {
        x: centre.x + radius * Math.cos(index * GOLDEN_ANGLE),
        y: centre.y + radius * Math.sin(index * GOLDEN_ANGLE),
      };
    }
    spots[concept.id] = spot;
    placed.push({ ...spot, room: roomFrom(CONCEPT_TIER) });
  }
  return spots;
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
      settings: {
        ...forceAtlas2.inferSettings(group),
        scalingRatio: SCALING_RATIO,
        barnesHutTheta: BARNES_HUT_THETA,
      },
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
