import { describe, expect, it } from 'vitest';
import { chooseNodeLabels, type LabelledNode } from './nodeLabels.ts';

const VIEWPORT = { width: 1000, height: 800 };

function node(id: string, x: number, y: number, extra: Partial<LabelledNode> = {}): LabelledNode {
  return { id, label: id, tier: 2, x, y, radius: 12, ...extra };
}

function choose(nodes: LabelledNode[], minRadius = 0, kept: string[] = []): string[] {
  return [
    ...chooseNodeLabels(nodes, { minRadius, viewport: VIEWPORT, kept: new Set(kept) }),
  ].sort();
}

describe('chooseNodeLabels', () => {
  it('labels every node whose label has room', () => {
    expect(choose([node('plato', 100, 100), node('aristotle', 100, 200)])).toEqual([
      'aristotle',
      'plato',
    ]);
  });

  it('leaves out more labels in a larger font', () => {
    const nodes = [node('plato', 100, 100), node('aristotle', 100, 130)];
    const font = { family: 'serif', size: 40 };
    expect(chooseNodeLabels(nodes, { minRadius: 0, viewport: VIEWPORT, font }).size).toBe(1);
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

  it('labels preferred nodes first and at any size', () => {
    const nodes = [node('plato', 100, 100, { tier: 1 }), node('bion', 110, 105, { radius: 5 })];
    const preferred = new Set(['bion']);
    const chosen = chooseNodeLabels(nodes, { minRadius: 10, viewport: VIEWPORT, preferred });
    expect([...chosen]).toEqual(['bion']);
  });

  it('labels a preferred node over another node, but not over another preferred label', () => {
    const nodes = [node('bion', 100, 100), node('plato', 130, 100), node('crates', 105, 108)];
    const options = { minRadius: 0, viewport: VIEWPORT, preferred: new Set(['bion', 'crates']) };
    expect([...chooseNodeLabels(nodes, options)]).toEqual(['bion', 'plato']);
  });

  it('leaves out nodes whose label is off screen', () => {
    expect(choose([node('arcesilaus', 100, -100), node('carneades', 1200, 100)])).toEqual([]);
  });

  it('always labels a kept node, even over another node', () => {
    const nodes = [
      node('kant', 100, 100, { tier: 3, label: 'Immanuel Kant' }),
      node('hume', 140, 100, { tier: 1 }),
    ];
    expect(choose(nodes, 0, ['kant'])).toEqual(['kant']);
  });

  it('gives a contested spot to a kept node over a more important tier', () => {
    const nodes = [node('fichte', 100, 100, { tier: 3 }), node('hegel', 110, 105, { tier: 1 })];
    expect(choose(nodes, 0, ['fichte'])).toEqual(['fichte']);
  });

  it('leaves out a label under an obstacle, such as a panel over the map', () => {
    const panel = { left: 0, top: 0, right: 300, bottom: 150 };
    const labels = chooseNodeLabels([node('hegel', 100, 100), node('fichte', 100, 300)], {
      minRadius: 0,
      viewport: VIEWPORT,
      obstacles: [panel],
    });
    expect([...labels]).toEqual(['fichte']);
  });

  it('keeps a kept label even under an obstacle', () => {
    const panel = { left: 0, top: 0, right: 300, bottom: 150 };
    const labels = chooseNodeLabels([node('kant', 100, 100)], {
      minRadius: 0,
      viewport: VIEWPORT,
      obstacles: [panel],
      kept: new Set(['kant']),
    });
    expect([...labels]).toEqual(['kant']);
  });
});
