import { describe, expect, it } from 'vitest';
import { tierShownAtZoom } from '../data/nodeSize.ts';
import { hiddenByZoom, maxTierShown, SPARSE_MAP_SIZE } from './levelOfDetail.ts';

const CROWDED = SPARSE_MAP_SIZE + 1;

describe('maxTierShown', () => {
  it('shows only canonical and major thinkers at the zoom where major ones appear', () => {
    expect(maxTierShown(tierShownAtZoom(2), CROWDED)).toBe(2);
  });

  it('adds tier 3 as the camera zooms in, then tier 4', () => {
    expect(maxTierShown(tierShownAtZoom(3), CROWDED)).toBe(3);
    expect(maxTierShown(tierShownAtZoom(4), CROWDED)).toBe(4);
  });

  it('shows only canonical thinkers further out, as on a phone fitting the whole map', () => {
    expect(maxTierShown(tierShownAtZoom(2) * 2, CROWDED)).toBe(1);
  });

  it('keeps canonical thinkers drawn however far out the map is', () => {
    expect(maxTierShown(50, CROWDED)).toBe(1);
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

  it('keeps those always shown, whatever their tier', () => {
    expect([...hiddenByZoom(thinkers, 1, new Set(['eudoxus']))]).toEqual(['speusippus']);
  });

  it('hides nobody when every tier is shown', () => {
    expect(hiddenByZoom(thinkers, 4).size).toBe(0);
  });
});
