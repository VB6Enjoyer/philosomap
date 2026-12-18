import { describe, expect, it } from 'vitest';
import type { GraphEdge, RelationType } from '../data/schema.ts';
import { lineage } from './lineage.ts';

function edge(source: string, type: RelationType, target: string): GraphEdge {
  return {
    id: `${source}-${type}-${target}`,
    source,
    target,
    type,
    confidence: 'documented',
    symmetric: type === 'collaborated' || type === 'debated',
  };
}

const EDGES = [
  edge('plato', 'studied_under', 'socrates'),
  edge('socrates', 'influenced_by', 'parmenides'),
  edge('aristotle', 'studied_under', 'plato'),
  edge('theophrastus', 'studied_under', 'aristotle'),
  edge('aristotle', 'critiqued', 'plato'),
  edge('plato', 'debated', 'protagoras'),
];
const ALL = {
  thinkers: new Set(['parmenides', 'socrates', 'plato', 'aristotle', 'theophrastus', 'protagoras']),
  edges: EDGES,
};

describe('lineage', () => {
  it('places teachers and influences before the thinker and students after', () => {
    expect(lineage(ALL, 'plato', 2).generations).toEqual(
      new Map([
        ['plato', 0],
        ['socrates', -1],
        ['parmenides', -2],
        ['aristotle', 1],
        ['theophrastus', 2],
      ]),
    );
  });

  it('stops after the given number of generations', () => {
    expect([...lineage(ALL, 'plato', 1).thinkers].sort()).toEqual([
      'aristotle',
      'plato',
      'socrates',
    ]);
  });

  it('keeps only the teaching and influence relations among those shown', () => {
    expect(
      lineage(ALL, 'plato', 1)
        .edges.map(({ id }) => id)
        .sort(),
    ).toEqual(['aristotle-studied_under-plato', 'plato-studied_under-socrates']);
  });

  it('follows only relations that are shown', () => {
    const withoutSocrates = { ...ALL, edges: EDGES.filter(({ target }) => target !== 'socrates') };

    expect([...lineage(withoutSocrates, 'plato', 3).thinkers]).not.toContain('parmenides');
  });

  it('puts a thinker who is both ancestor and descendant among the ancestors', () => {
    const mutual = {
      thinkers: new Set(['marx', 'engels']),
      edges: [edge('marx', 'influenced_by', 'engels'), edge('engels', 'influenced_by', 'marx')],
    };

    expect(lineage(mutual, 'marx', 2).generations.get('engels')).toBe(-1);
  });
});
