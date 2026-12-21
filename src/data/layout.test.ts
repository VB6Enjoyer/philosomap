import { describe, expect, it } from 'vitest';
import { computeLayout, placeConcepts } from './layout.ts';
import { CONCEPT_NODE_SIZE, FIT_AREA, nodeSize, tierShownAtZoom } from './nodeSize.ts';

const thinkers = [
  { id: 'socrates', tier: 1, born: { year: -470 } },
  { id: 'plato', tier: 1, born: { year: -428 } },
  { id: 'aristotle', tier: 1, born: { year: -384 } },
  { id: 'melissus', tier: 3, floruit: { year: -441 } },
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
      { id: 'confucius', tier: 1, born: { year: -551 } },
      { id: 'mencius', tier: 1, born: { year: -372 } },
      { id: 'xunzi', tier: 1, born: { year: -310 } },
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
      { id: 'confucius', tier: 1, born: { year: -551 } },
      { id: 'mencius', tier: 1, born: { year: -372 } },
      { id: 'xunzi', tier: 1, born: { year: -310 } },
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

  /** One teacher with many students: ForceAtlas2 alone packs the students closer than they are wide. */
  const crowdOf = (tier: number, size = 150) => {
    const ids = Array.from({ length: size }, (_, index) => `thinker-${index}`);
    const crowd = ids.map((id, index) => ({ id, tier, born: { year: -400 + index } }));
    const links = ids.slice(1).map((source) => ({ source, target: 'thinker-0' }));
    return computeLayout(crowd, links);
  };
  /** The smallest distance between two nodes, in pixels, with the whole map fitted to the screen. */
  const closestOnFittedScreen = (positions: Record<string, { x: number; y: number }>) => {
    const points = Object.values(positions);
    const xs = points.map(({ x }) => x);
    const ys = points.map(({ y }) => y);
    const unitsPerPixel = Math.max(
      (Math.max(...xs) - Math.min(...xs)) / FIT_AREA.width,
      (Math.max(...ys) - Math.min(...ys)) / FIT_AREA.height,
    );
    let closest = Infinity;
    for (const [index, first] of points.entries()) {
      for (const second of points.slice(index + 1)) {
        closest = Math.min(closest, Math.hypot(first.x - second.x, first.y - second.y));
      }
    }
    return closest / unitsPerPixel;
  };

  it('keeps nodes from overlapping when the whole map is fitted to the screen', () => {
    expect(closestOnFittedScreen(crowdOf(2))).toBeGreaterThanOrEqual(2 * nodeSize(2));
  });

  it('keeps canonical thinkers apart even where the map is fitted to a screen a third as wide', () => {
    // Drawn radii grow with the square root of the zoom, distances with the zoom itself.
    expect(closestOnFittedScreen(crowdOf(1, 40))).toBeGreaterThanOrEqual(
      2 * nodeSize(1) * Math.sqrt(tierShownAtZoom(1)),
    );
  });

  it('keeps minor thinkers apart at the zoom where they appear', () => {
    expect(closestOnFittedScreen(crowdOf(4))).toBeGreaterThanOrEqual(
      2 * nodeSize(4) * Math.sqrt(tierShownAtZoom(4)),
    );
  });
});

describe('placeConcepts', () => {
  const tiers = [
    { id: 'menger', tier: 1 },
    { id: 'hayek', tier: 1 },
    { id: 'hume', tier: 1 },
  ];
  const positions = {
    menger: { x: 0, y: 0 },
    hayek: { x: 1000, y: 0 },
    hume: { x: 500, y: 600 },
  };
  /** Layout units per pixel with the thinkers fitted to the screen, as the map opens. */
  const unitsPerPixel = Math.max(1000 / FIT_AREA.width, 600 / FIT_AREA.height);
  const pixelsBetween = (first: { x: number; y: number }, second: { x: number; y: number }) =>
    Math.hypot(first.x - second.x, first.y - second.y) / unitsPerPixel;

  it('places a concept among the thinkers linked to it', () => {
    const placed = placeConcepts(
      [{ id: 'spontaneous-order', thinkers: ['menger', 'hayek'] }],
      tiers,
      positions,
    );

    expect(placed['spontaneous-order']).toEqual({ x: 500, y: 0 });
  });

  it('keeps a concept clear of the thinker it sits on', () => {
    const placed = placeConcepts([{ id: 'catallaxy', thinkers: ['hayek'] }], tiers, positions);

    expect(pixelsBetween(placed.catallaxy!, positions.hayek)).toBeGreaterThanOrEqual(
      nodeSize(1) + CONCEPT_NODE_SIZE,
    );
    expect(pixelsBetween(placed.catallaxy!, positions.hayek)).toBeLessThan(
      3 * (nodeSize(1) + CONCEPT_NODE_SIZE),
    );
  });

  it('keeps concepts of the same thinkers clear of each other', () => {
    const placed = placeConcepts(
      [
        { id: 'catallaxy', thinkers: ['menger', 'hayek'] },
        { id: 'spontaneous-order', thinkers: ['menger', 'hayek'] },
      ],
      tiers,
      positions,
    );

    expect(pixelsBetween(placed.catallaxy!, placed['spontaneous-order']!)).toBeGreaterThanOrEqual(
      2 * CONCEPT_NODE_SIZE,
    );
  });

  it('returns the same positions for the same input', () => {
    const concepts = [{ id: 'catallaxy', thinkers: ['hayek', 'hume'] }];

    expect(placeConcepts(concepts, tiers, positions)).toEqual(
      placeConcepts(concepts, tiers, positions),
    );
  });
});
