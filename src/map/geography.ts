/**
 * The geography layout: every thinker on their birthplace, so traditions show
 * where they began and relations show how ideas travelled. Thinkers born in
 * the same place are spread around it.
 */
import type { Coordinates, MapThinker, Position } from '../data/schema.ts';
import type { Visible } from '../explore/filters.ts';

/** Map units per degree. Only the ratio to node spacing matters: sigma scales the map to the screen. */
export const UNITS_PER_DEGREE = 100;
/**
 * Gap between thinkers born in the same place, in degrees: wide enough to tell
 * them apart zoomed in on a region, narrow enough to stay on their city.
 */
const SAME_PLACE_SPACING = 0.45;
/**
 * The scale a single thinker opens at, in pixels per map unit: about a hundred
 * pixels a degree, enough to set apart the thinkers born in one city.
 */
export const OPENING_PIXELS_PER_UNIT = 100 / UNITS_PER_DEGREE;
/** Spreads points evenly round a centre, as seeds sit in a sunflower. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export interface GeographyLayout {
  positions: Record<string, Position>;
  /** Thinkers with a known birthplace; the layout shows only these. */
  placed: ReadonlySet<string>;
  /** Every birthplace, for labelling the map. */
  places: Place[];
}

/** A birthplace on the map and the thinkers born there. */
export interface Place {
  /** The place's coordinates, as a key. */
  id: string;
  /** Every name the thinkers' files give it, the most used first, e.g. `Tokyo / Edo`. */
  name: string;
  /** IDs of the thinkers born there, the most canonical first. */
  thinkers: string[];
}

/** Equirectangular: east to the right, north up (the map draws larger y higher). */
export function project({ lat, lon }: Coordinates): Position {
  return { x: lon * UNITS_PER_DEGREE, y: lat * UNITS_PER_DEGREE };
}

/**
 * Places each thinker on their birthplace. Those sharing one are spread on a
 * spiral round it, the most canonical in the middle. Thinkers without a known
 * birthplace are hidden by the layout but still need a position: they are
 * parked in the middle of the others, where the camera fitting the whole map
 * does not count them as stretching it.
 */
export function geographyLayout(thinkers: readonly MapThinker[]): GeographyLayout {
  const byPlace = new Map<string, MapThinker[]>();
  for (const thinker of thinkers) {
    const coordinates = thinker.origin?.coordinates;
    if (!coordinates) continue;
    const key = `${coordinates.lat},${coordinates.lon}`;
    byPlace.set(key, [...(byPlace.get(key) ?? []), thinker]);
  }

  const positions: Record<string, Position> = {};
  const places: Place[] = [];
  for (const [id, born] of byPlace) {
    const centre = project(born[0]!.origin!.coordinates!);
    const ordered = [...born].sort(byImportance);
    ordered.forEach((thinker, index) => {
      positions[thinker.id] = spiralPoint(centre, index);
    });
    places.push({
      id,
      name: placeName(born.map((thinker) => thinker.origin!.place)),
      thinkers: ordered.map((thinker) => thinker.id),
    });
  }

  const placed = new Set(Object.keys(positions));
  const parking = middle(Object.values(positions));
  for (const thinker of thinkers) positions[thinker.id] ??= parking;
  return { positions, placed, places };
}

/**
 * The places where a shown thinker was born, with only the shown thinkers,
 * those where more were born first: the order in which their labels claim room.
 */
export function shownPlaces(places: readonly Place[], shown: ReadonlySet<string>): Place[] {
  return places
    .map((place) => ({ ...place, thinkers: place.thinkers.filter((id) => shown.has(id)) }))
    .filter((place) => place.thinkers.length > 0)
    .sort((left, right) => right.thinkers.length - left.thinkers.length);
}

/** `visible` without the thinkers the geography layout cannot place, and their relations. */
export function placedOnly(visible: Visible, placed: ReadonlySet<string>): Visible {
  const thinkers = new Set([...visible.thinkers].filter((id) => placed.has(id)));
  const edges = visible.edges.filter(
    ({ source, target }) => thinkers.has(source) && thinkers.has(target),
  );
  return { thinkers, edges };
}

/**
 * SVG path data, in map units, for land outlines given as flat
 * `[lon, lat, lon, lat, …]` rings.
 */
export function landPath(rings: readonly (readonly number[])[]): string {
  return rings.map((ring) => `${linePath(ring)}Z`).join('');
}

/** The same for one line that is left open, such as a border. */
export function linePath(line: readonly number[]): string {
  const points: string[] = [];
  for (let index = 0; index + 1 < line.length; index += 2) {
    const { x, y } = project({ lon: line[index]!, lat: line[index + 1]! });
    // Whole map units are far finer than a pixel at any zoom, and keep the path short.
    points.push(`${Math.round(x)} ${Math.round(y)}`);
  }
  return `M${points.join('L')}`;
}

/**
 * A label for one spot from the names its thinkers' files give it: short, so
 * `Qufu, state of Lu` becomes `Qufu`, and every name it went by, the most used first.
 */
function placeName(names: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const name of names) {
    const [short = name] = name.split(/\s*[,(]/);
    counts.set(short, (counts.get(short) ?? 0) + 1);
  }
  return [...counts]
    .sort(
      ([leftName, left], [rightName, right]) => right - left || leftName.localeCompare(rightName),
    )
    .map(([name]) => name)
    .join(' / ');
}

function byImportance(left: MapThinker, right: MapThinker): number {
  return left.tier - right.tier || (left.id < right.id ? -1 : left.id > right.id ? 1 : 0);
}

function spiralPoint(centre: Position, index: number): Position {
  const radius = SAME_PLACE_SPACING * UNITS_PER_DEGREE * Math.sqrt(index);
  const angle = index * GOLDEN_ANGLE;
  return { x: centre.x + radius * Math.cos(angle), y: centre.y + radius * Math.sin(angle) };
}

function middle(points: readonly Position[]): Position {
  if (points.length === 0) return { x: 0, y: 0 };
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  return {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
  };
}
