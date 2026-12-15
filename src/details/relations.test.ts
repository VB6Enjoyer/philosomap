import { describe, expect, it } from 'vitest';
import type { GraphEdge } from '../data/schema.ts';
import { groupRelations } from './relations.ts';

function edge(source: string, type: GraphEdge['type'], target: string): GraphEdge {
  return {
    id: `${source}:${type}:${target}`,
    source,
    target,
    type,
    symmetric: type === 'collaborated' || type === 'debated',
    confidence: 'documented',
    note: 'A note.',
    sources: ['A source'],
  };
}

const edges = [
  edge('plato', 'studied_under', 'socrates'),
  edge('aristotle', 'studied_under', 'plato'),
  edge('aristotle', 'critiqued', 'plato'),
  edge('plato', 'critiqued', 'protagoras'),
  edge('marx', 'collaborated', 'engels'),
];

function summarize(entityId: string) {
  return groupRelations(edges, entityId).map((group) => [
    group.label,
    group.entries.map((entry) => entry.otherId),
  ]);
}

describe('groupRelations', () => {
  it('describes each relation from the point of view of the given thinker', () => {
    expect(summarize('plato')).toEqual([
      ['Studied under', ['socrates']],
      ['Taught', ['aristotle']],
      ['Critiqued', ['protagoras']],
      ['Criticized by', ['aristotle']],
    ]);
  });

  it('lists a symmetric relation the same way from both ends', () => {
    expect(summarize('marx')).toEqual([['Collaborated with', ['engels']]]);
    expect(summarize('engels')).toEqual([['Collaborated with', ['marx']]]);
  });

  it('returns no groups for a thinker without relations', () => {
    expect(summarize('thales')).toEqual([]);
  });
});
