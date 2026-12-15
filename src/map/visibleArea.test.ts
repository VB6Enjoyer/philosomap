import { describe, expect, it } from 'vitest';
import { inset, visibleArea } from './visibleArea.ts';

const container = { left: 0, top: 0, width: 1000, height: 800 };

describe('visibleArea', () => {
  it('is the whole container when nothing covers it', () => {
    expect(visibleArea(container, [null])).toEqual(container);
  });

  it('is the strip left of a panel docked on the right', () => {
    const drawer = { left: 600, top: 0, width: 400, height: 800 };

    expect(visibleArea(container, [drawer])).toEqual({ left: 0, top: 0, width: 600, height: 800 });
  });

  it('is the strip above a bottom sheet', () => {
    const sheet = { left: 0, top: 300, width: 1000, height: 500 };

    expect(visibleArea(container, [sheet])).toEqual({ left: 0, top: 0, width: 1000, height: 300 });
  });

  it('keeps the space below short controls in the top left corner', () => {
    const controls = { left: 20, top: 16, width: 350, height: 170 };

    expect(visibleArea(container, [controls])).toEqual({
      left: 0,
      top: 186,
      width: 1000,
      height: 614,
    });
  });

  it('keeps the space right of tall controls', () => {
    const controls = { left: 20, top: 16, width: 350, height: 500 };

    expect(visibleArea(container, [controls])).toEqual({
      left: 370,
      top: 0,
      width: 630,
      height: 800,
    });
  });

  it('applies each panel in turn', () => {
    const drawer = { left: 600, top: 0, width: 400, height: 800 };
    const controls = { left: 20, top: 16, width: 350, height: 170 };

    expect(visibleArea(container, [drawer, controls])).toEqual({
      left: 0,
      top: 186,
      width: 600,
      height: 614,
    });
  });

  it('reads panels whose sizes are getters, as DOMRect does', () => {
    class GetterRect {
      get left() {
        return 600;
      }
      get top() {
        return 0;
      }
      get width() {
        return 400;
      }
      get height() {
        return 800;
      }
    }

    expect(visibleArea(container, [new GetterRect()])).toEqual({
      left: 0,
      top: 0,
      width: 600,
      height: 800,
    });
  });

  it('ignores a panel outside the area', () => {
    const offscreen = { left: 1200, top: 0, width: 100, height: 100 };

    expect(visibleArea(container, [offscreen])).toEqual(container);
  });

  it('measures panels from the container’s corner when the container is offset', () => {
    const offset = { left: 50, top: 20, width: 1000, height: 800 };
    const drawer = { left: 650, top: 20, width: 400, height: 800 };

    expect(visibleArea(offset, [drawer])).toEqual({ left: 0, top: 0, width: 600, height: 800 });
  });
});

describe('inset', () => {
  it('shrinks a rectangle by its margins', () => {
    expect(inset(container, { top: 100, right: 10, bottom: 20, left: 30 })).toEqual({
      left: 30,
      top: 100,
      width: 960,
      height: 680,
    });
  });

  it('never returns a negative size', () => {
    const small = { left: 0, top: 0, width: 50, height: 50 };

    expect(inset(small, { top: 40, right: 40, bottom: 40, left: 40 })).toEqual({
      left: 40,
      top: 40,
      width: 0,
      height: 0,
    });
  });
});
