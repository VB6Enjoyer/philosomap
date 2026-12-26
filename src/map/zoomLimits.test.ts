import { describe, expect, it } from 'vitest';
import { zoomLimits } from './zoomLimits.ts';

const WHOLE_MAP = 1;

describe('zoomLimits', () => {
  it('lets a group stretch over the whole map, however large the map has grown', () => {
    expect(zoomLimits(0.3).max).toBeGreaterThanOrEqual(WHOLE_MAP);
    expect(zoomLimits(1).max).toBeGreaterThanOrEqual(WHOLE_MAP);
  });

  it('goes closer on a larger map, whose thinkers are further apart on the same screen', () => {
    expect(zoomLimits(0.3).single).toBeLessThan(zoomLimits(1).single);
    expect(zoomLimits(0.3).min).toBeLessThan(zoomLimits(1).min);
  });
});
