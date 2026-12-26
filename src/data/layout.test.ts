import { describe, expect, it } from 'vitest';
import { computeLayout, overlappingPairs, type NetworkLayout } from './layout.ts';
import { CONCEPT_TIER, FIT_AREA, nodeSize, tierShownAtZoom } from './nodeSize.ts';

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
    const positions = computeLayout(thinkers, edges).positions;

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
    const positions = computeLayout(thinkers, edges).positions;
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
    const alone = computeLayout(chinese, chineseEdges).positions;
    const together = computeLayout(
      [...thinkers, ...chinese],
      [...edges, ...chineseEdges],
    ).positions;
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
    const positions = computeLayout(islands, islandEdges).positions;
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
    expect(Object.keys(computeLayout(thinkers, []).positions)).toHaveLength(4);
  });

  /** One teacher with many students: ForceAtlas2 alone packs the students closer than they are wide. */
  const crowdOf = (tier: number, size = 150) => {
    const ids = Array.from({ length: size }, (_, index) => `thinker-${index}`);
    const crowd = ids.map((id, index) => ({ id, tier, born: { year: -400 + index } }));
    const links = ids.slice(1).map((source) => ({ source, target: 'thinker-0' }));
    return { crowd, layout: computeLayout(crowd, links) };
  };
  /** The smallest distance between two nodes, in pixels, at the scale the layout is made for. */
  const closestAtLayoutScale = ({ positions, pixelsPerUnit }: NetworkLayout) => {
    const points = Object.values(positions);
    let closest = Infinity;
    for (const [index, first] of points.entries()) {
      for (const second of points.slice(index + 1)) {
        closest = Math.min(closest, Math.hypot(first.x - second.x, first.y - second.y));
      }
    }
    return closest * pixelsPerUnit;
  };

  it('keeps nodes from overlapping at the scale the layout is made for', () => {
    expect(closestAtLayoutScale(crowdOf(2).layout)).toBeGreaterThanOrEqual(2 * nodeSize(2));
  });

  it('makes the layout for about the map fitted to a laptop screen', () => {
    const { layout } = crowdOf(2);
    const xs = Object.values(layout.positions).map(({ x }) => x);
    const fittedWidth = (Math.max(...xs) - Math.min(...xs)) * layout.pixelsPerUnit;

    expect(fittedWidth).toBeGreaterThan(FIT_AREA.width / 2);
    expect(fittedWidth).toBeLessThan(FIT_AREA.width * 2);
  });

  it('keeps canonical thinkers apart out to the zoom a phone opens at', () => {
    // Drawn radii grow with the square root of the zoom, distances with the zoom itself.
    expect(closestAtLayoutScale(crowdOf(1, 40).layout)).toBeGreaterThanOrEqual(
      2 * nodeSize(1) * Math.sqrt(tierShownAtZoom(1)),
    );
  });

  it('keeps minor thinkers apart at the zoom where they appear', () => {
    expect(closestAtLayoutScale(crowdOf(4).layout)).toBeGreaterThanOrEqual(
      2 * nodeSize(4) * Math.sqrt(tierShownAtZoom(4)),
    );
  });

  it('separates a crowd too dense to fit the screen it was laid out for', () => {
    // Measuring room against the map's own size as it spread, these never settled.
    const { crowd, layout } = crowdOf(1, 150);

    expect(overlappingPairs(layout.positions, crowd, layout.pixelsPerUnit)).toEqual([]);
  });
});

describe('computeLayout with concepts', () => {
  /** A canonical teacher among so many minor students that their circles fill the map. */
  const students = Array.from({ length: 400 }, (_, index) => ({
    id: `student-${index}`,
    tier: 4,
    born: { year: -400 + index },
  }));
  const school = [{ id: 'teacher', tier: 1, born: { year: -420 } }, ...students];
  const lessons = students.map(({ id }) => ({ source: id, target: 'teacher' }));
  const distanceBetween = (
    positions: NetworkLayout['positions'],
    first: string,
    second: string,
  ): number =>
    Math.hypot(
      positions[first]!.x - positions[second]!.x,
      positions[first]!.y - positions[second]!.y,
    );

  it('places a concept near the thinkers linked to it, not past the edge of a full map', () => {
    const { positions } = computeLayout(school, lessons, [{ id: 'virtue', thinkers: ['teacher'] }]);
    const farthest = Math.max(
      ...students.map(({ id }) => distanceBetween(positions, id, 'teacher')),
    );

    expect(distanceBetween(positions, 'virtue', 'teacher')).toBeLessThan(farthest / 2);
  });

  it('keeps a canonical thinker in the middle of a crowd of students', () => {
    const { positions } = computeLayout(school, lessons);
    const middle = (axis: 'x' | 'y') =>
      students.reduce((sum, { id }) => sum + positions[id]![axis], 0) / students.length;
    const teacher = positions.teacher!;
    const farthest = Math.max(
      ...students.map(({ id }) => distanceBetween(positions, id, 'teacher')),
    );

    expect(Math.hypot(teacher.x - middle('x'), teacher.y - middle('y'))).toBeLessThan(farthest / 4);
  });

  it('keeps concepts clear of the thinkers and of each other', () => {
    const concepts = Array.from({ length: 12 }, (_, index) => ({
      id: `concept-${index}`,
      thinkers: ['teacher', 'student-1'],
    }));
    const { positions, pixelsPerUnit } = computeLayout(school, lessons, concepts);
    const nodes = [...school, ...concepts.map(({ id }) => ({ id, tier: CONCEPT_TIER }))];

    expect(Object.keys(positions)).toHaveLength(nodes.length);
    expect(overlappingPairs(positions, nodes, pixelsPerUnit)).toEqual([]);
  });

  it('leaves out a concept linked to nobody on the map', () => {
    const { positions } = computeLayout(school, lessons, [{ id: 'virtue', thinkers: ['nobody'] }]);

    expect(positions).not.toHaveProperty('virtue');
  });

  it('returns the same positions for the same input', () => {
    const concepts = [{ id: 'virtue', thinkers: ['teacher', 'student-3'] }];

    expect(computeLayout(school, lessons, concepts)).toEqual(
      computeLayout(school, lessons, concepts),
    );
  });
});
