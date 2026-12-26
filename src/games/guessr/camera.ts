/** Which part of the world a map of it shows, and where on it things are. */
import type { Coordinates } from '../../data/schema.ts';

/** What is on the map: every birthplace is well within it, and the empty poles are not. */
export const WORLD = { west: -180, east: 180, south: -58, north: 80 };
const WORLD_WIDTH = WORLD.east - WORLD.west;

export const MAX_ZOOM = 16;
/** Two points are shown together with this much of the map free around them. */
const FIT_SHARE = 0.6;
const MAX_FIT_ZOOM = 6;

export interface Camera {
  centre: Coordinates;
  /** 1 shows the whole world. */
  zoom: number;
  /** Width of the map on the page to its height; a tall one has room left above and below the whole world. */
  ratio: number;
}

export function wholeWorld(ratio: number): Camera {
  return within({ centre: { lat: 0, lon: 0 }, zoom: 1, ratio });
}

/** A spot on the map as shares of its width and height, from the top left. */
export interface Spot {
  x: number;
  y: number;
}

/** The degrees in view. */
export function viewOf({ centre, zoom, ratio }: Camera) {
  const width = WORLD_WIDTH / zoom;
  const height = width / ratio;
  return { west: centre.lon - width / 2, north: centre.lat + height / 2, width, height };
}

export function spotOf({ lat, lon }: Coordinates, camera: Camera): Spot {
  const { west, north, width, height } = viewOf(camera);
  return { x: (lon - west) / width, y: (north - lat) / height };
}

export function coordinatesAt({ x, y }: Spot, camera: Camera): Coordinates {
  const { west, north, width, height } = viewOf(camera);
  return { lat: north - y * height, lon: west + x * width };
}

/** Zooms by a factor, keeping what is at `spot` where it is. */
export function zoomAt(camera: Camera, factor: number, spot: Spot = { x: 0.5, y: 0.5 }): Camera {
  const zoom = clamp(camera.zoom * factor, 1, MAX_ZOOM);
  const held = coordinatesAt(spot, camera);
  const { width, height } = viewOf({ ...camera, zoom });
  const centre = {
    lat: held.lat + (spot.y - 0.5) * height,
    lon: held.lon - (spot.x - 0.5) * width,
  };
  return within({ ...camera, centre, zoom });
}

/** Moves what is on the map by shares of its width and height. */
export function pan(camera: Camera, by: Spot): Camera {
  const { width, height } = viewOf(camera);
  const { lat, lon } = camera.centre;
  return within({ ...camera, centre: { lat: lat + by.y * height, lon: lon - by.x * width } });
}

/** Moves the least needed to bring a point into view. */
export function reveal(camera: Camera, point: Coordinates): Camera {
  const { x, y } = spotOf(point, camera);
  return pan(camera, { x: clamp(x, 0, 1) - x, y: clamp(y, 0, 1) - y });
}

/** The closest look at two points together. */
export function fitting(one: Coordinates, other: Coordinates, ratio: number): Camera {
  const lonShare = Math.abs(one.lon - other.lon) / WORLD_WIDTH;
  const latShare = (Math.abs(one.lat - other.lat) * ratio) / WORLD_WIDTH;
  const zoom = clamp(FIT_SHARE / Math.max(lonShare, latShare), 1, MAX_FIT_ZOOM);
  const centre = { lat: (one.lat + other.lat) / 2, lon: (one.lon + other.lon) / 2 };
  return within({ centre, zoom, ratio });
}

/** Keeps a point on the map. */
export function onMap({ lat, lon }: Coordinates): Coordinates {
  return { lat: clamp(lat, WORLD.south, WORLD.north), lon: clamp(lon, WORLD.west, WORLD.east) };
}

/** The camera moved so that nothing past the edges of the world shows. */
function within(camera: Camera): Camera {
  const { width, height } = viewOf(camera);
  const { lat, lon } = camera.centre;
  return {
    ...camera,
    centre: {
      lat: middleWithin(lat, WORLD.south, WORLD.north, height),
      lon: middleWithin(lon, WORLD.west, WORLD.east, width),
    },
  };
}

/** A middle from which `length` stays between the ends, or the middle of them if it is longer. */
function middleWithin(middle: number, from: number, to: number, length: number): number {
  if (length >= to - from) return (from + to) / 2;
  return clamp(middle, from + length / 2, to - length / 2);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
