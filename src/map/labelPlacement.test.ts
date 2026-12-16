import { describe, expect, it } from 'vitest';
import { placeLabels, type Box } from './labelPlacement.ts';

function box(left: number, top: number, width = 100, height = 20): Box {
  return { left, top, right: left + width, bottom: top + height };
}

describe('placeLabels', () => {
  it('places every label when none overlap', () => {
    const placed = placeLabels([
      { id: 'plato', box: box(0, 0) },
      { id: 'aristotle', box: box(0, 40) },
      { id: 'zeno', box: box(200, 0) },
    ]);
    expect([...placed].sort()).toEqual(['aristotle', 'plato', 'zeno']);
  });

  it('drops a label that would overlap one placed before it', () => {
    const placed = placeLabels([
      { id: 'plato', box: box(0, 0) },
      { id: 'speusippus', box: box(50, 10) },
    ]);
    expect([...placed]).toEqual(['plato']);
  });

  it('keeps labels that only touch', () => {
    const placed = placeLabels([
      { id: 'plato', box: box(0, 0) },
      { id: 'aristotle', box: box(100, 0) },
    ]);
    expect(placed.size).toBe(2);
  });

  it('keeps the gap between labels when asked to', () => {
    const placed = placeLabels(
      [
        { id: 'plato', box: box(0, 0) },
        { id: 'aristotle', box: box(104, 0) },
      ],
      { gap: 8 },
    );
    expect([...placed]).toEqual(['plato']);
  });

  it('treats obstacles as space no label may take', () => {
    const placed = placeLabels([{ id: 'plato', box: box(0, 0) }], {
      obstacles: [box(90, 5, 30, 5)],
    });
    expect(placed.size).toBe(0);
  });

  it('finds overlaps between boxes far larger than the grid cells', () => {
    const placed = placeLabels([
      { id: 'wide', box: box(0, 0, 2000, 20) },
      { id: 'inside', box: box(1500, 5, 10, 10) },
    ]);
    expect([...placed]).toEqual(['wide']);
  });
});
