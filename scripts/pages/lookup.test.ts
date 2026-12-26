import { describe, expect, it } from 'vitest';
import type { Graph } from '../../src/data/schema.ts';
import { lookupOf } from './lookup.ts';

const graph = {
  eras: [],
  schools: [],
  concepts: [],
  thinkers: [{ id: 'plato', name: 'Plato' }],
  edges: [
    { id: 'a', source: 'plato', target: 'socrates' },
    { id: 'b', source: 'aristotle', target: 'plato' },
    { id: 'c', source: 'aristotle', target: 'eudoxus' },
  ],
  conceptLinks: [{ id: 'd', concept: 'forms', thinker: 'plato' }],
} as unknown as Graph;

describe('lookupOf', () => {
  it('finds an entry by its ID', () => {
    expect(lookupOf(graph).thinkers.get('plato')?.name).toBe('Plato');
  });

  it('lists the relations at either end of a thinker, in the graph’s order', () => {
    expect(
      lookupOf(graph)
        .edges.get('plato')
        ?.map(({ id }) => id),
    ).toEqual(['a', 'b']);
  });

  it('lists a concept link under the concept and under the thinker', () => {
    const { conceptLinks } = lookupOf(graph);

    expect(conceptLinks.get('forms')).toEqual(conceptLinks.get('plato'));
  });

  it('keeps one lookup for each graph', () => {
    expect(lookupOf(graph)).toBe(lookupOf(graph));
    expect(lookupOf({ ...graph, thinkers: [] }).thinkers.size).toBe(0);
  });
});
