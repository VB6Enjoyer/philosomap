import { describe, expect, it } from 'vitest';
import { BUTTON_ZOOM_IN, BUTTON_ZOOM_OUT, cameraKey } from './cameraKeys.ts';

describe('cameraKey', () => {
  it('looks further in the direction of an arrow key', () => {
    expect(cameraKey('ArrowRight')).toMatchObject({ right: expect.any(Number), down: 0, zoom: 1 });
    expect(cameraKey('ArrowUp')).toMatchObject({ right: 0, zoom: 1 });
  });

  it('undoes plus with minus', () => {
    const zoomedIn = cameraKey('+');
    const zoomedOut = cameraKey('-');
    if (typeof zoomedIn !== 'object' || typeof zoomedOut !== 'object') throw new Error('No zoom');
    expect(zoomedIn!.zoom).toBeLessThan(1);
    expect(zoomedIn!.zoom * zoomedOut!.zoom).toBeCloseTo(1);
  });

  it('shows the whole map on zero', () => {
    expect(cameraKey('0')).toBe('reset');
  });

  it('leaves other keys alone, including names every object has', () => {
    expect(cameraKey('Tab')).toBeNull();
    expect(cameraKey('toString')).toBeNull();
  });
});

describe('the zoom buttons', () => {
  it('undo each other', () => {
    expect(BUTTON_ZOOM_IN.zoom).toBeLessThan(1);
    expect(BUTTON_ZOOM_IN.zoom * BUTTON_ZOOM_OUT.zoom).toBeCloseTo(1);
  });
});
