import { describe, expect, it } from 'vitest';
import type { GraphEdge } from '../data/schema.ts';
import type { Lineage } from '../explore/lineage.ts';
import { lineageLayout, MAX_PER_ROW } from './lineageLayout.ts';

function learned(learner: string, teacher: string): GraphEdge {
  return {
    id: `${learner}-${teacher}`,
    source: learner,
    target: teacher,
    type: 'studied_under',
    confidence: 'documented',
    symmetric: false,
  };
}

function lineageOf(generations: Record<string, number>, edges: GraphEdge[] = []): Lineage {
  const map = new Map(Object.entries(generations));
  return { generations: map, thinkers: new Set(map.keys()), edges };
}

const NO_DATES = () => undefined;

describe('lineageLayout', () => {
  it('puts the thinker at the centre', () => {
    expect(lineageLayout(lineageOf({ plato: 0 }), NO_DATES).plato).toEqual({ x: 0, y: 0 });
  });

  it('draws those they learned from above and those who learned from them below', () => {
    const positions = lineageLayout(lineageOf({ plato: 0, socrates: -1, aristotle: 1 }), NO_DATES);

    expect(positions.socrates!.y).toBeGreaterThan(0);
    expect(positions.aristotle!.y).toBeLessThan(0);
  });

  it('draws each generation farther away than the one before', () => {
    const positions = lineageLayout(
      lineageOf({ plato: 0, aristotle: 1, theophrastus: 2 }),
      NO_DATES,
    );

    expect(positions.theophrastus!.y).toBeLessThan(positions.aristotle!.y);
  });

  it('centres each generation on the thinker', () => {
    const positions = lineageLayout(lineageOf({ plato: 0, a: 1, b: 1, c: 1 }), NO_DATES);

    expect(positions.a!.x + positions.b!.x + positions.c!.x).toBeCloseTo(0);
  });

  it('wraps a generation wider than a row onto more rows', () => {
    const students = Object.fromEntries(
      Array.from({ length: 2 * MAX_PER_ROW + 1 }, (_, index) => [`s${index}`, 1]),
    );
    const positions = lineageLayout(lineageOf({ plato: 0, ...students }), NO_DATES);
    const studentPositions = Object.keys(students).map((id) => positions[id]!);

    expect(new Set(studentPositions.map(({ y }) => y)).size).toBe(3);
    expect(new Set(studentPositions.map(({ x }) => x)).size).toBeLessThanOrEqual(MAX_PER_ROW);
  });

  it('orders a generation by birth, then each next one by whom they connect to', () => {
    const lineage = lineageOf(
      { t: 0, early: -1, late: -1, teacherOfLate: -2, teacherOfEarly: -2 },
      [
        learned('t', 'early'),
        learned('t', 'late'),
        learned('late', 'teacherOfLate'),
        learned('early', 'teacherOfEarly'),
      ],
    );
    const born: Record<string, number> = {
      early: -400,
      late: -300,
      teacherOfLate: -500,
      teacherOfEarly: -450,
    };
    const positions = lineageLayout(lineage, (id) => born[id]);

    expect(positions.early!.x).toBeLessThan(positions.late!.x);
    expect(positions.teacherOfEarly!.x).toBeLessThan(positions.teacherOfLate!.x);
  });
});
