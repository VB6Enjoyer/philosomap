import { describe, expect, it } from 'vitest';
import { compileGraph } from '../data/compile.ts';
import { makeDataset, makeRelation, makeThinker } from '../data/testing/factories.ts';
import { applyFilters, countActiveFilters, NO_FILTERS } from './filters.ts';

const graph = compileGraph(
  makeDataset({
    eras: [
      { id: 'classical-greek', name: 'Classical Greek' },
      { id: 'hellenistic', name: 'Hellenistic' },
    ],
    thinkers: [
      makeThinker('socrates', { fields: ['ethics'] }),
      makeThinker('plato', {
        fields: ['metaphysics', 'ethics'],
        relations: [makeRelation('studied_under', 'socrates')],
      }),
      makeThinker('euclid', {
        kind: 'mathematician',
        eras: ['hellenistic'],
        relations: [makeRelation('influenced_by', 'plato', { confidence: 'traditional' })],
      }),
      makeThinker('diogenes', {
        eras: ['hellenistic'],
        relations: [makeRelation('critiqued', 'plato', { confidence: 'contested' })],
      }),
    ],
  }),
);

const visibleIds = (filters: Partial<typeof NO_FILTERS>) => {
  const visible = applyFilters(graph, { ...NO_FILTERS, ...filters });
  return {
    thinkers: [...visible.thinkers].sort(),
    edges: visible.edges.map((edge) => `${edge.source}>${edge.target}`).sort(),
  };
};

describe('applyFilters', () => {
  it('shows everything when no filter is set', () => {
    expect(visibleIds({})).toEqual({
      thinkers: ['diogenes', 'euclid', 'plato', 'socrates'],
      edges: ['diogenes>plato', 'euclid>plato', 'plato>socrates'],
    });
  });

  it('keeps thinkers with any of the chosen values in a category', () => {
    expect(visibleIds({ fields: new Set(['metaphysics', 'ethics']) }).thinkers).toEqual([
      'plato',
      'socrates',
    ]);
  });

  it('requires every category to match', () => {
    expect(
      visibleIds({ eras: new Set(['hellenistic']), kinds: new Set(['mathematician']) }).thinkers,
    ).toEqual(['euclid']);
  });

  it('drops relations whose other end is hidden', () => {
    expect(visibleIds({ eras: new Set(['classical-greek']) }).edges).toEqual(['plato>socrates']);
  });

  it('keeps only the chosen relation types', () => {
    expect(visibleIds({ relationTypes: new Set(['critiqued']) }).edges).toEqual(['diogenes>plato']);
  });

  it('drops contested relations when asked for uncontested ones', () => {
    expect(visibleIds({ minimumCertainty: 'uncontested' }).edges).toEqual([
      'euclid>plato',
      'plato>socrates',
    ]);
  });

  it('keeps only documented relations when asked to', () => {
    expect(visibleIds({ minimumCertainty: 'documented' }).edges).toEqual(['plato>socrates']);
  });

  it('keeps thinkers whose relations were all filtered out', () => {
    expect(visibleIds({ minimumCertainty: 'documented' }).thinkers).toContain('diogenes');
  });
});

describe('countActiveFilters', () => {
  it('counts each category that narrows the map', () => {
    expect(countActiveFilters(NO_FILTERS)).toBe(0);
    expect(
      countActiveFilters({ ...NO_FILTERS, eras: new Set(['x']), minimumCertainty: 'documented' }),
    ).toBe(2);
  });
});
