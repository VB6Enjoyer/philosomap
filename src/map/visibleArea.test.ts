import { describe, expect, it } from 'vitest';
import { visibleCenter } from './visibleCenter.ts';

const container = { left: 0, top: 0, width: 1000, height: 800 };

describe('visibleCenter', () => {
  it('is the middle of the container when nothing covers it', () => {
    expect(visibleCenter(container, null)).toEqual({ x: 500, y: 400 });
  });

  it('is the middle of the area left of a panel docked on the right', () => {
    const drawer = { left: 600, top: 0, width: 400, height: 800 };

    expect(visibleCenter(container, drawer)).toEqual({ x: 300, y: 400 });
  });

  it('is the middle of the area above a bottom sheet', () => {
    const sheet = { left: 0, top: 300, width: 1000, height: 500 };

    expect(visibleCenter(container, sheet)).toEqual({ x: 500, y: 150 });
  });

  it('falls back to the middle for an overlay that fits neither shape', () => {
    const popup = { left: 100, top: 100, width: 200, height: 200 };

    expect(visibleCenter(container, popup)).toEqual({ x: 500, y: 400 });
  });
});
