import { describe, expect, it } from 'vitest';
import { compileGraph } from '../data/compile.ts';
import { makeDataset, makeRelation, makeThinker } from '../data/testing/factories.ts';
import { applyFilters, NO_FILTERS } from './filters.ts';
import { neighbourhood } from './neighbourhood.ts';

// socrates <- plato <- aristotle <- theophrastus, and xenophon <- socrates
const graph = compileGraph(
  makeDataset({
    thinkers: [
      makeThinker('socrates'),
      makeThinker('xenophon', { relations: [makeRelation('studied_under', 'socrates')] }),
      makeThinker('plato', { relations: [makeRelation('studied_under', 'socrates')] }),
      makeThinker('aristotle', { relations: [makeRelation('studied_under', 'plato')] }),
      makeThinker('theophrastus', { relations: [makeRelation('studied_under', 'aristotle')] }),
    ],
  }),
);
const everything = applyFilters(graph, NO_FILTERS);

describe('neighbourhood', () => {
  it('keeps only the thinker at depth 0', () => {
    expect([...neighbourhood(everything, 'plato', 0).thinkers]).toEqual(['plato']);
  });

  it('follows relations in both directions', () => {
    expect([...neighbourhood(everything, 'plato', 1).thinkers].sort()).toEqual([
      'aristotle',
      'plato',
      'socrates',
    ]);
  });

  it('reaches further with each step', () => {
    expect([...neighbourhood(everything, 'plato', 2).thinkers].sort()).toEqual([
      'aristotle',
      'plato',
      'socrates',
      'theophrastus',
      'xenophon',
    ]);
  });

  it('keeps only relations among the reached thinkers', () => {
    const edges = neighbourhood(everything, 'theophrastus', 1).edges;
    expect(edges.map((edge) => edge.source)).toEqual(['theophrastus']);
  });

  it('does not walk relations hidden by filters', () => {
    const withoutPlato = {
      ...everything,
      edges: everything.edges.filter((edge) => edge.source !== 'plato'),
    };
    expect([...neighbourhood(withoutPlato, 'aristotle', 3).thinkers].sort()).toEqual([
      'aristotle',
      'plato',
      'theophrastus',
    ]);
  });
});
