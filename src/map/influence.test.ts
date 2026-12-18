import { describe, expect, it } from 'vitest';
import type { GraphEdge, RelationType } from '../data/schema.ts';
import {
  influenceCounts,
  influenceSizes,
  MAX_INFLUENCE_SIZE,
  MIN_INFLUENCE_SIZE,
} from './influence.ts';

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

describe('influenceCounts', () => {
  it('credits a teacher with their student', () => {
    expect(influenceCounts([edge('plato', 'studied_under', 'socrates')])).toEqual(
      new Map([['socrates', 1]]),
    );
  });

  it('credits an influence with the thinker it influenced', () => {
    expect(influenceCounts([edge('kant', 'influenced_by', 'hume')])).toEqual(
      new Map([['hume', 1]]),
    );
  });

  it('counts a thinker who both studied under and was influenced by someone once', () => {
    const edges = [
      edge('plato', 'studied_under', 'socrates'),
      edge('plato', 'influenced_by', 'socrates'),
    ];

    expect(influenceCounts(edges).get('socrates')).toBe(1);
  });

  it('gives no credit for critiques, collaborations or debates', () => {
    const edges = [
      edge('aristotle', 'critiqued', 'plato'),
      edge('marx', 'collaborated', 'engels'),
      edge('hobbes', 'debated', 'descartes'),
    ];

    expect(influenceCounts(edges)).toEqual(new Map());
  });
});

describe('influenceSizes', () => {
  const edges = [
    edge('plato', 'studied_under', 'socrates'),
    edge('xenophon', 'studied_under', 'socrates'),
    edge('antisthenes', 'studied_under', 'socrates'),
    edge('antisthenes', 'studied_under', 'gorgias'),
  ];

  it('draws the most influential thinker shown largest', () => {
    expect(influenceSizes(['socrates', 'gorgias', 'plato'], edges).socrates).toBe(
      MAX_INFLUENCE_SIZE,
    );
  });

  it('draws a thinker who influenced no one shown smallest', () => {
    expect(influenceSizes(['socrates', 'gorgias', 'plato'], edges).plato).toBe(MIN_INFLUENCE_SIZE);
  });

  it('scales the extra radius with the square root of influence', () => {
    const sizes = influenceSizes(['socrates', 'gorgias'], edges);
    const areaShare = (size: number) =>
      (size - MIN_INFLUENCE_SIZE) ** 2 / (MAX_INFLUENCE_SIZE - MIN_INFLUENCE_SIZE) ** 2;

    expect(areaShare(sizes.gorgias!)).toBeCloseTo(1 / 3);
  });

  it('draws everyone smallest when the relations shown carry no influence', () => {
    const critiques = [edge('aristotle', 'critiqued', 'plato')];

    expect(influenceSizes(['aristotle', 'plato'], critiques)).toEqual({
      aristotle: MIN_INFLUENCE_SIZE,
      plato: MIN_INFLUENCE_SIZE,
    });
  });
});
