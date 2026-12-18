import { describe, expect, it } from 'vitest';
import type { GraphEdge } from '../data/schema.ts';
import { bornBy, latestBorn, positionOf, SLIDER_STEPS, yearAt } from './yearSlider.ts';

const RANGE = { first: -600, last: 1950 };

function influenced(source: string, target: string): GraphEdge {
  return {
    id: `${source}-${target}`,
    source,
    target,
    type: 'influenced_by',
    confidence: 'documented',
    symmetric: false,
  };
}

describe('bornBy', () => {
  const visible = {
    thinkers: new Set(['plato', 'kant', 'undated']),
    edges: [influenced('kant', 'plato')],
  };
  const birthYears = new Map<string, number | undefined>([
    ['plato', -428],
    ['kant', 1724],
    ['undated', undefined],
  ]);

  it('keeps the thinkers born by the year', () => {
    expect(bornBy(visible, birthYears, 1000).thinkers).toEqual(new Set(['plato', 'undated']));
  });

  it('keeps a thinker born in the year itself', () => {
    expect(bornBy(visible, birthYears, 1724).thinkers.has('kant')).toBe(true);
  });

  it('keeps a relation once both thinkers are born', () => {
    expect(bornBy(visible, birthYears, 1724).edges).toHaveLength(1);
  });

  it('leaves out a relation to a thinker not yet born', () => {
    expect(bornBy(visible, birthYears, 1000).edges).toEqual([]);
  });
});

describe('the year slider', () => {
  it('starts at the first year', () => {
    expect(yearAt(0, RANGE)).toBe(RANGE.first);
  });

  it('ends at the last year', () => {
    expect(yearAt(SLIDER_STEPS, RANGE)).toBe(RANGE.last);
  });

  it('finds the position of a year it shows', () => {
    expect(yearAt(positionOf(1650, RANGE), RANGE)).toBe(1650);
  });

  it('gives recent centuries more room than ancient ones, like the timeline', () => {
    // Half the slider covers more than half the years: the ancient ones, quickly.
    expect(yearAt(SLIDER_STEPS / 2, RANGE)).toBeGreaterThan((RANGE.first + RANGE.last) / 2);
  });
});

describe('latestBorn', () => {
  const birthYears = new Map<string, number | undefined>([
    ['thales', -624],
    ['plato', -428],
    ['aristotle', -384],
    ['undated', undefined],
  ]);

  it('picks the thinkers born last, sorted by ID', () => {
    const thinkers = new Set(['thales', 'aristotle', 'plato']);

    expect(latestBorn(thinkers, birthYears, 2)).toEqual(['aristotle', 'plato']);
  });

  it('skips thinkers with no dates', () => {
    expect(latestBorn(new Set(['undated', 'thales']), birthYears, 2)).toEqual(['thales']);
  });
});
