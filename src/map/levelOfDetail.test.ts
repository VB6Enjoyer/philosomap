import { describe, expect, it } from 'vitest';
import { hiddenByZoom, maxTierShown, SPARSE_MAP_SIZE } from './levelOfDetail.ts';

const CROWDED = SPARSE_MAP_SIZE + 1;

describe('maxTierShown', () => {
  it('shows only canonical and major thinkers when the whole network is in view', () => {
    expect(maxTierShown(1, CROWDED)).toBe(2);
  });

  it('adds tier 3 as the camera zooms in, then tier 4', () => {
    expect(maxTierShown(0.5, CROWDED)).toBe(3);
    expect(maxTierShown(0.2, CROWDED)).toBe(4);
  });

  it('shows every tier at any zoom when few thinkers are on the map', () => {
    expect(maxTierShown(1, SPARSE_MAP_SIZE)).toBe(4);
  });
});

describe('hiddenByZoom', () => {
  const thinkers = [
    { id: 'plato', tier: 1 },
    { id: 'speusippus', tier: 3 },
    { id: 'eudoxus', tier: 4 },
  ];

  it('hides thinkers of tiers above the one shown', () => {
    expect([...hiddenByZoom(thinkers, 3)]).toEqual(['eudoxus']);
  });

  it('hides nobody when every tier is shown', () => {
    expect(hiddenByZoom(thinkers, 4).size).toBe(0);
  });
});
