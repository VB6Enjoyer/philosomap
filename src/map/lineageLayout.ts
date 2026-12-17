/**
 * Lineage layout: the thinker in the centre, those they learned from in bands
 * above, one band per generation, and those who learned from them in bands
 * below. Wide generations wrap onto several rows so the map stays readable.
 */
import type { Position } from '../data/schema.ts';
import type { Lineage } from '../explore/lineage.ts';

/** Most thinkers side by side in one row of a generation. */
export const MAX_PER_ROW = 10;

/**
 * Spacing in layout units. The network spans about 10,000 units, and the camera
 * fits the lineage no closer than it fits a group there, so these give circles
 * roughly a circle's width of room on screen.
 */
const COLUMN_GAP = 260;
const ROW_GAP = 200;
const GENERATION_GAP = 360;

/**
 * Positions for every thinker in `lineage`. The first generation each way is
 * ordered by birth; every later one by where those they connect to stand, so
 * lines between generations cross as little as possible.
 */
export function lineageLayout(
  lineage: Lineage,
  birthYear: (id: string) => number | undefined,
): Record<string, Position> {
  const positions: Record<string, Position> = {};
  const byGeneration = groupByGeneration(lineage.generations);
  const neighbours = neighbourMap(lineage);
  for (const id of byGeneration.get(0) ?? []) positions[id] = { x: 0, y: 0 };

  for (const direction of [-1, 1] as const) {
    // Distance from the centre to the first row of the next band.
    let offset = GENERATION_GAP;
    for (let generation = direction; byGeneration.has(generation); generation += direction) {
      const ids = byGeneration.get(generation)!;
      const ordered = order(ids, neighbours, positions, birthYear);
      const rowCount = Math.ceil(ordered.length / MAX_PER_ROW);
      const columnCount = Math.ceil(ordered.length / rowCount);
      ordered.forEach((id, index) => {
        // Column by column, so the left-to-right order survives wrapping.
        const column = Math.floor(index / rowCount);
        const row = index % rowCount;
        const distance = offset + row * ROW_GAP;
        positions[id] = {
          x: (column - (columnCount - 1) / 2) * COLUMN_GAP,
          // Sigma draws larger y higher up: ancestors (negative generations) go above.
          y: direction < 0 ? distance : -distance,
        };
      });
      offset += (rowCount - 1) * ROW_GAP + GENERATION_GAP;
    }
  }
  return positions;
}

function groupByGeneration(generations: ReadonlyMap<string, number>): Map<number, string[]> {
  const groups = new Map<number, string[]>();
  for (const [id, generation] of generations) {
    groups.set(generation, [...(groups.get(generation) ?? []), id]);
  }
  return groups;
}

function neighbourMap(lineage: Lineage): Map<string, string[]> {
  const neighbours = new Map<string, string[]>();
  const link = (from: string, to: string) =>
    neighbours.set(from, [...(neighbours.get(from) ?? []), to]);
  for (const { source, target } of lineage.edges) {
    link(source, target);
    link(target, source);
  }
  return neighbours;
}

/**
 * Sorts by the mean x of neighbours already placed (the generation nearer the
 * centre), then by birth year, then by ID so the layout is stable.
 */
function order(
  ids: readonly string[],
  neighbours: ReadonlyMap<string, readonly string[]>,
  placed: Readonly<Record<string, Position>>,
  birthYear: (id: string) => number | undefined,
): string[] {
  const key = new Map(
    ids.map((id) => {
      const xs = (neighbours.get(id) ?? []).flatMap((neighbour) => placed[neighbour]?.x ?? []);
      const meanX = xs.length > 0 ? xs.reduce((sum, x) => sum + x, 0) / xs.length : 0;
      return [id, { meanX, born: birthYear(id) ?? Number.POSITIVE_INFINITY }];
    }),
  );
  return [...ids].sort((a, b) => {
    const keyA = key.get(a)!;
    const keyB = key.get(b)!;
    return keyA.meanX - keyB.meanX || keyA.born - keyB.born || a.localeCompare(b);
  });
}
