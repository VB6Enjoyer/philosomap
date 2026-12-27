import { describe, expect, it } from 'vitest';
import { compileGraph } from '../data/compile.ts';
import { makeConcept, makeDataset, makeRelation, makeThinker } from '../data/testing/factories.ts';
import { shownConcepts } from './concepts.ts';
import {
  areConnectionsCrowded,
  conceptsWithoutConnections,
  withoutConnections,
} from './connections.ts';
import { applyFilters, NO_FILTERS } from './filters.ts';
import { shortestPath } from './path.ts';

// socrates <- plato <- aristotle, and xenophon <- socrates
const graph = compileGraph(
  makeDataset({
    thinkers: [
      makeThinker('socrates'),
      makeThinker('xenophon', { relations: [makeRelation('studied_under', 'socrates')] }),
      makeThinker('plato', { relations: [makeRelation('studied_under', 'socrates')] }),
      makeThinker('aristotle', { relations: [makeRelation('studied_under', 'plato')] }),
    ],
    concepts: [makeConcept('forms', ['plato', 'aristotle'])],
  }),
);
const everything = applyFilters(graph, NO_FILTERS);
const pairs = (edges: readonly { source: string; target: string }[]) =>
  edges.map(({ source, target }) => `${source}>${target}`).sort();

describe('areConnectionsCrowded', () => {
  it('leaves out the relations of a full timeline', () => {
    expect(areConnectionsCrowded('timeline', 20_000)).toBe(true);
  });

  it('keeps those of a timeline filtered down to a few', () => {
    expect(areConnectionsCrowded('timeline', 40)).toBe(false);
  });

  it('keeps those of the other layouts, however many', () => {
    expect(areConnectionsCrowded('constellation', 20_000)).toBe(false);
  });
});

describe('withoutConnections', () => {
  it('keeps every thinker but no relation when nothing is selected', () => {
    const shown = withoutConnections(everything, null, null);
    expect(shown.thinkers).toEqual(everything.thinkers);
    expect(shown.edges).toEqual([]);
  });

  it("keeps the selected thinker's relations, both ways", () => {
    expect(pairs(withoutConnections(everything, 'plato', null).edges)).toEqual([
      'aristotle>plato',
      'plato>socrates',
    ]);
  });

  it('keeps the relations of a traced path', () => {
    const path = shortestPath(everything.edges, 'xenophon', 'plato');
    expect(pairs(withoutConnections(everything, null, path).edges)).toEqual([
      'plato>socrates',
      'xenophon>socrates',
    ]);
  });
});

describe('conceptsWithoutConnections', () => {
  const overlay = shownConcepts(graph.conceptLinks, everything.thinkers, null);

  it('keeps every concept but no link when nothing is selected', () => {
    const shown = conceptsWithoutConnections(overlay, null);
    expect([...shown.concepts]).toEqual(['forms']);
    expect(shown.links).toEqual([]);
  });

  it('keeps the links of the selected thinker', () => {
    expect(conceptsWithoutConnections(overlay, 'plato').links.map((link) => link.thinker)).toEqual([
      'plato',
    ]);
  });

  it('keeps every link of the selected concept', () => {
    expect(conceptsWithoutConnections(overlay, 'forms').links).toHaveLength(2);
  });
});
