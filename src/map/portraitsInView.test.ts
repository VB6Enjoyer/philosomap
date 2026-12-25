import { describe, expect, it } from 'vitest';
import { portraitsInView } from './portraitsInView.ts';

const VIEWPORT = { width: 1000, height: 600 };

function node(id: string, x: number, y: number, tier = 1) {
  return { id, x, y, tier, radius: 20 };
}

describe('portraitsInView', () => {
  it('includes nodes inside the viewport', () => {
    expect(portraitsInView([node('plato', 500, 300)], VIEWPORT)).toEqual(['plato']);
  });

  it('includes nodes just outside, so a short drag finds them ready', () => {
    expect(portraitsInView([node('plato', -100, 300)], VIEWPORT)).toEqual(['plato']);
  });

  it('leaves out nodes far outside on every side', () => {
    const outside = [
      node('left', -900, 300),
      node('right', 1900, 300),
      node('above', 500, -900),
      node('below', 500, 1500),
    ];

    expect(portraitsInView(outside, VIEWPORT)).toEqual([]);
  });

  it('puts the most important thinkers first', () => {
    const nodes = [
      node('minor', 10, 10, 4),
      node('canonical', 20, 20, 1),
      node('major', 30, 30, 2),
    ];

    expect(portraitsInView(nodes, VIEWPORT)).toEqual(['canonical', 'major', 'minor']);
  });
});
