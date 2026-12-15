import { describe, expect, it } from 'vitest';
import { computeLayout } from './layout.ts';

const thinkers = [
  { id: 'socrates', born: { year: -470 } },
  { id: 'plato', born: { year: -428 } },
  { id: 'aristotle', born: { year: -384 } },
  { id: 'melissus', floruit: { year: -441 } },
];
const edges = [
  { source: 'plato', target: 'socrates' },
  { source: 'aristotle', target: 'plato' },
];

describe('computeLayout', () => {
  it('positions every thinker at finite coordinates', () => {
    const positions = computeLayout(thinkers, edges);

    expect(Object.keys(positions).sort()).toEqual(['aristotle', 'melissus', 'plato', 'socrates']);
    for (const { x, y } of Object.values(positions)) {
      expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
    }
  });

  it('returns the same positions for the same input', () => {
    expect(computeLayout(thinkers, edges)).toEqual(computeLayout(thinkers, edges));
  });

  it('ignores edges that involve something other than a thinker', () => {
    const withSchoolEdge = [...edges, { source: 'plato', target: 'academy' }];

    expect(computeLayout(thinkers, withSchoolEdge)).toEqual(computeLayout(thinkers, edges));
  });

  it('places connected thinkers closer together than unconnected ones', () => {
    const positions = computeLayout(thinkers, edges);
    const distance = (from: string, to: string) =>
      Math.hypot(positions[from]!.x - positions[to]!.x, positions[from]!.y - positions[to]!.y);

    expect(distance('plato', 'socrates')).toBeLessThan(distance('plato', 'melissus'));
  });

  it('lays out a separate group the same as it would be alone, not squeezed by the others', () => {
    const chinese = [
      { id: 'confucius', born: { year: -551 } },
      { id: 'mencius', born: { year: -372 } },
      { id: 'xunzi', born: { year: -310 } },
    ];
    const chineseEdges = [
      { source: 'mencius', target: 'confucius' },
      { source: 'xunzi', target: 'confucius' },
    ];
    const alone = computeLayout(chinese, chineseEdges);
    const together = computeLayout([...thinkers, ...chinese], [...edges, ...chineseEdges]);
    const distance = (positions: typeof alone, from: string, to: string) =>
      Math.hypot(positions[from]!.x - positions[to]!.x, positions[from]!.y - positions[to]!.y);

    expect(distance(together, 'mencius', 'xunzi')).toBeCloseTo(
      distance(alone, 'mencius', 'xunzi'),
      1,
    );
  });

  it('lays out separate groups of thinkers side by side without overlapping', () => {
    const islands = [
      ...thinkers,
      { id: 'confucius', born: { year: -551 } },
      { id: 'mencius', born: { year: -372 } },
      { id: 'xunzi', born: { year: -310 } },
    ];
    const islandEdges = [
      ...edges,
      { source: 'mencius', target: 'confucius' },
      { source: 'xunzi', target: 'confucius' },
    ];
    const positions = computeLayout(islands, islandEdges);
    const box = (ids: string[]) => {
      const xs = ids.map((id) => positions[id]!.x);
      const ys = ids.map((id) => positions[id]!.y);
      return {
        left: Math.min(...xs),
        right: Math.max(...xs),
        top: Math.min(...ys),
        bottom: Math.max(...ys),
      };
    };
    const greek = box(['socrates', 'plato', 'aristotle']);
    const chinese = box(['confucius', 'mencius', 'xunzi']);

    const overlaps =
      greek.left <= chinese.right &&
      chinese.left <= greek.right &&
      greek.top <= chinese.bottom &&
      chinese.top <= greek.bottom;
    expect(overlaps).toBe(false);
  });

  it('handles a dataset with no relations', () => {
    expect(Object.keys(computeLayout(thinkers, []))).toHaveLength(4);
  });
});
