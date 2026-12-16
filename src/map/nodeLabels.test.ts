import { describe, expect, it } from 'vitest';
import { chooseNodeLabels, type LabelledNode } from './nodeLabels.ts';

const VIEWPORT = { width: 1000, height: 800 };

function node(id: string, x: number, y: number, extra: Partial<LabelledNode> = {}): LabelledNode {
  return { id, label: id, tier: 2, x, y, radius: 12, ...extra };
}

function choose(nodes: LabelledNode[], minRadius = 0): string[] {
  return [...chooseNodeLabels(nodes, { minRadius, viewport: VIEWPORT })].sort();
}

describe('chooseNodeLabels', () => {
  it('labels every node whose label has room', () => {
    expect(choose([node('plato', 100, 100), node('aristotle', 100, 200)])).toEqual([
      'aristotle',
      'plato',
    ]);
  });

  it('gives a contested spot to the more important tier', () => {
    const nodes = [node('speusippus', 100, 100, { tier: 3 }), node('plato', 110, 105, { tier: 1 })];
    expect(choose(nodes)).toEqual(['plato']);
  });

  it('gives a contested spot to the larger node within a tier', () => {
    const nodes = [node('xenocrates', 100, 100), node('polemo', 110, 105, { radius: 20 })];
    expect(choose(nodes)).toEqual(['polemo']);
  });

  it('leaves out a label that would cover another node', () => {
    const nodes = [
      node('zeno', 100, 100, { label: 'Zeno of Citium', radius: 20 }),
      node('cleanthes', 150, 100, { tier: 3, label: 'C' }),
    ];
    expect(choose(nodes, 15)).toEqual([]);
  });

  it('leaves out nodes drawn smaller than the minimum', () => {
    expect(choose([node('crates', 100, 100, { radius: 6 })], 10)).toEqual([]);
  });

  it('leaves out nodes whose label is off screen', () => {
    expect(choose([node('arcesilaus', 100, -100), node('carneades', 1200, 100)])).toEqual([]);
  });
});
