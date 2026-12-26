import { describe, expect, it } from 'vitest';
import {
  MAX_ZOOM,
  WORLD,
  coordinatesAt,
  fitting,
  onMap,
  pan,
  reveal,
  spotOf,
  viewOf,
  wholeWorld,
  zoomAt,
} from './camera.ts';

const RATIO = 2.2;
const WORLD_VIEW = wholeWorld(RATIO);
const PARIS = { lat: 48.86, lon: 2.35 };
const TOKYO = { lat: 35.68, lon: 139.69 };

const isInView = ({ x, y }: { x: number; y: number }) => x >= 0 && x <= 1 && y >= 0 && y <= 1;

describe('the camera of the world map', () => {
  it('shows the whole width of the world at first, on a wide page and on a narrow one', () => {
    for (const ratio of [RATIO, 1.15]) {
      expect(viewOf(wholeWorld(ratio))).toMatchObject({ west: WORLD.west, width: 360 });
    }
  });

  it('finds the coordinates at a spot and the spot of coordinates', () => {
    const camera = zoomAt(WORLD_VIEW, 3, { x: 0.7, y: 0.3 });
    const there = coordinatesAt(spotOf(PARIS, camera), camera);
    expect(there.lat).toBeCloseTo(PARIS.lat);
    expect(there.lon).toBeCloseTo(PARIS.lon);
  });

  it('keeps what is under the pointer in place while zooming', () => {
    const spot = spotOf(PARIS, WORLD_VIEW);
    const zoomed = spotOf(PARIS, zoomAt(WORLD_VIEW, 4, spot));
    expect(zoomed.x).toBeCloseTo(spot.x);
    expect(zoomed.y).toBeCloseTo(spot.y);
  });

  it('does not zoom out past the world or in without end', () => {
    expect(zoomAt(WORLD_VIEW, 0.5).zoom).toBe(1);
    expect(zoomAt(WORLD_VIEW, 1000).zoom).toBe(MAX_ZOOM);
  });

  it('stops at the edges of the world', () => {
    const { west, north } = viewOf(pan(zoomAt(WORLD_VIEW, 4), { x: 50, y: 50 }));
    expect(west).toBeCloseTo(WORLD.west);
    expect(north).toBeCloseTo(WORLD.north);
  });

  it('follows a pin that moves out of view', () => {
    const camera = zoomAt(WORLD_VIEW, 8, spotOf(PARIS, WORLD_VIEW));
    expect(isInView(spotOf(TOKYO, camera))).toBe(false);
    const { x, y } = spotOf(TOKYO, reveal(camera, TOKYO));
    expect(x).toBeCloseTo(1);
    expect(y).toBeGreaterThanOrEqual(0);
  });

  it('opens on both the pin and the birthplace, even when they are the same spot', () => {
    for (const other of [TOKYO, PARIS]) {
      const camera = fitting(PARIS, other, RATIO);
      expect(isInView(spotOf(PARIS, camera)) && isInView(spotOf(other, camera))).toBe(true);
      expect(camera.zoom).toBeGreaterThan(1);
    }
  });

  it('keeps pins on the map', () => {
    expect(onMap({ lat: 95, lon: -200 })).toEqual({ lat: WORLD.north, lon: WORLD.west });
  });
});
