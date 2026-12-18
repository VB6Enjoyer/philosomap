import { describe, expect, it } from 'vitest';
import { LEGEND_GAP_PX, MIN_LEGEND_HEIGHT_PX, legendMaxHeight } from './legendFit.ts';

describe('legendMaxHeight', () => {
  it('is the room between the controls and the legend’s bottom edge, less a gap', () => {
    expect(legendMaxHeight(250, 884)).toBe(884 - 250 - LEGEND_GAP_PX);
  });

  it('rounds down, so the legend never reaches the controls', () => {
    expect(legendMaxHeight(250.6, 884)).toBe(Math.floor(884 - 250.6 - LEGEND_GAP_PX));
  });

  it('is null when there is no room for a useful legend, so it is hidden', () => {
    expect(legendMaxHeight(884 - LEGEND_GAP_PX - MIN_LEGEND_HEIGHT_PX + 1, 884)).toBeNull();
  });

  it('is null when the controls reach below the legend’s bottom edge', () => {
    expect(legendMaxHeight(900, 884)).toBeNull();
  });

  it('allows a legend of exactly the minimum height', () => {
    expect(legendMaxHeight(884 - LEGEND_GAP_PX - MIN_LEGEND_HEIGHT_PX, 884)).toBe(
      MIN_LEGEND_HEIGHT_PX,
    );
  });
});
