/** Chooses which labels to draw so that none overlap, keeping the most important ones. */

/** A rectangle in screen pixels, y pointing down. */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface LabelCandidate {
  id: string;
  box: Box;
}

export interface PlacementOptions {
  /** Empty space, in pixels, kept between any two labels. */
  gap?: number;
  /** Boxes no label may overlap, placed before any label. */
  obstacles?: readonly Box[];
}

/** Side of the square cells used to look up nearby labels; about one short label wide. */
const CELL_SIZE = 64;

/**
 * Places labels greedily in the order given, so callers list the most
 * important first. A label is dropped when it would overlap one placed before
 * it or an obstacle. Boxes that only touch do not overlap.
 *
 * @returns IDs of the labels to draw.
 */
export function placeLabels(
  candidates: readonly LabelCandidate[],
  { gap = 0, obstacles = [] }: PlacementOptions = {},
): Set<string> {
  const grid = new SpatialGrid();
  for (const obstacle of obstacles) grid.add(obstacle);
  const placed = new Set<string>();
  for (const { id, box } of candidates) {
    const padded = grow(box, gap / 2);
    if (grid.overlapsAny(padded)) continue;
    grid.add(padded);
    placed.add(id);
  }
  return placed;
}

export function grow(box: Box, margin: number): Box {
  return {
    left: box.left - margin,
    top: box.top - margin,
    right: box.right + margin,
    bottom: box.bottom + margin,
  };
}

function overlaps(first: Box, second: Box): boolean {
  return (
    first.left < second.right &&
    second.left < first.right &&
    first.top < second.bottom &&
    second.top < first.bottom
  );
}

/** Boxes bucketed by the cells they cover, so a lookup only checks nearby boxes. */
export class SpatialGrid {
  private readonly cells = new Map<string, Box[]>();

  add(box: Box): void {
    for (const key of cellKeys(box)) {
      const cell = this.cells.get(key);
      if (cell) cell.push(box);
      else this.cells.set(key, [box]);
    }
  }

  overlapsAny(box: Box): boolean {
    for (const key of cellKeys(box)) {
      if (this.cells.get(key)?.some((other) => overlaps(box, other))) return true;
    }
    return false;
  }
}

function cellKeys(box: Box): string[] {
  const keys: string[] = [];
  const lastColumn = Math.floor(box.right / CELL_SIZE);
  const lastRow = Math.floor(box.bottom / CELL_SIZE);
  for (let column = Math.floor(box.left / CELL_SIZE); column <= lastColumn; column++) {
    for (let row = Math.floor(box.top / CELL_SIZE); row <= lastRow; row++) {
      keys.push(`${column}:${row}`);
    }
  }
  return keys;
}
