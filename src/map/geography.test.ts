import { describe, expect, it } from 'vitest';
import { compileGraph } from '../data/compile.ts';
import { makeDataset, makeRelation, makeThinker } from '../data/testing/factories.ts';
import type { Coordinates } from '../data/schema.ts';
import { geographyLayout, landPath, placedOnly, project, UNITS_PER_DEGREE } from './geography.ts';

function bornIn(id: string, coordinates: Coordinates | undefined, tier = 1) {
  return makeThinker(id, { tier, origin: { place: 'Somewhere', coordinates } });
}

const ATHENS = { lat: 37.98, lon: 23.73 };
const MILETUS = { lat: 37.53, lon: 27.28 };

describe('project', () => {
  it('puts east to the right and north up, the way the map draws larger y', () => {
    expect(project({ lat: 10, lon: 20 })).toEqual({
      x: 20 * UNITS_PER_DEGREE,
      y: 10 * UNITS_PER_DEGREE,
    });
  });
});

describe('geographyLayout', () => {
  it('places a thinker on their birthplace', () => {
    const { positions } = geographyLayout([bornIn('thales', MILETUS)]);

    expect(positions.thales).toEqual(project(MILETUS));
  });

  it('spreads thinkers born in the same place around it, the most canonical in the middle', () => {
    const { positions } = geographyLayout([
      bornIn('xenophon', ATHENS, 2),
      bornIn('socrates', ATHENS, 1),
      bornIn('archelaus', ATHENS, 3),
    ]);

    expect(positions.socrates).toEqual(project(ATHENS));
    expect(positions.xenophon).not.toEqual(positions.archelaus);
    for (const id of ['xenophon', 'archelaus']) {
      const offset = Math.hypot(
        positions[id]!.x - project(ATHENS).x,
        positions[id]!.y - project(ATHENS).y,
      );
      expect(offset).toBeGreaterThan(0);
      expect(offset).toBeLessThan(UNITS_PER_DEGREE);
    }
  });

  it('lists only the thinkers with a known birthplace as placed', () => {
    const layout = geographyLayout([
      bornIn('thales', MILETUS),
      bornIn('melissus', undefined),
      makeThinker('anonymous'),
    ]);

    expect(layout.placed).toEqual(new Set(['thales']));
  });

  it('parks thinkers without a birthplace among the others, so the map frames only real places', () => {
    const { positions } = geographyLayout([
      bornIn('socrates', ATHENS),
      bornIn('thales', MILETUS),
      makeThinker('anonymous'),
    ]);

    const xs = [project(ATHENS).x, project(MILETUS).x];
    expect(positions.anonymous!.x).toBeGreaterThanOrEqual(Math.min(...xs));
    expect(positions.anonymous!.x).toBeLessThanOrEqual(Math.max(...xs));
  });
});

describe('placedOnly', () => {
  it('keeps the placed thinkers and the relations between them', () => {
    const graph = compileGraph(
      makeDataset({
        thinkers: [
          makeThinker('socrates'),
          makeThinker('plato', { relations: [makeRelation('studied_under', 'socrates')] }),
          makeThinker('xenophon', { relations: [makeRelation('studied_under', 'socrates')] }),
        ],
      }),
    );
    const visible = { thinkers: new Set(['socrates', 'plato', 'xenophon']), edges: graph.edges };

    const placed = placedOnly(visible, new Set(['socrates', 'plato']));

    expect(placed.thinkers).toEqual(new Set(['socrates', 'plato']));
    expect(placed.edges.map(({ source }) => source)).toEqual(['plato']);
  });
});

describe('landPath', () => {
  it('draws each ring as a closed path in map units', () => {
    expect(landPath([[0, 0, 1, 0, 1, 1]])).toBe(
      `M0 0L${UNITS_PER_DEGREE} 0L${UNITS_PER_DEGREE} ${UNITS_PER_DEGREE}Z`,
    );
  });

  it('is empty for no land', () => {
    expect(landPath([])).toBe('');
  });
});
