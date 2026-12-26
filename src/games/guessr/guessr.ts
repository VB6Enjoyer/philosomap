/** PhilosoGuessr: point at where a thinker was born, given only a name and a face. */
import type { GraphIndex } from '../../data/graphIndex.ts';
import type { Coordinates } from '../../data/schema.ts';
import { shuffled, type Random } from '../random.ts';

export const ROUNDS = 10;
export const MAX_POINTS = 100;
/** Pins this near earn all the points: at the scale of the world, a pin is about as wide. */
export const FULL_POINTS_KM = 150;
/** Past that, every so many kilometres leave about a third of the points. */
const DECAY_KM = 2000;
const EARTH_RADIUS_KM = 6371;

export interface Birthplace {
  thinkerId: string;
  coordinates: Coordinates;
  /** As the thinker's file has it, such as "Königsberg". */
  place: string;
  country?: string;
}

/** Thinkers with a face and a known birthplace, no two of them born in the same spot. */
export function pickBirthplaces({ graph }: GraphIndex, random: Random): Birthplace[] {
  const picked = new Map<string, Birthplace>();
  for (const { id, kind, image, origin } of shuffled(graph.thinkers, random)) {
    if (picked.size === ROUNDS) break;
    // Bands are formed, not born.
    if (!image || kind === 'band' || !origin?.coordinates) continue;
    const { coordinates, place, modern_country: country } = origin;
    const spot = `${coordinates.lat},${coordinates.lon}`;
    if (picked.has(spot)) continue;
    picked.set(spot, { thinkerId: id, coordinates, place, ...(country && { country }) });
  }
  return [...picked.values()];
}

/** The way along the globe between two points (haversine formula). */
export function distanceKm(from: Coordinates, to: Coordinates): number {
  const [latFrom, latTo] = [radians(from.lat), radians(to.lat)];
  const half = (angle: number) => Math.sin(angle / 2) ** 2;
  const chord =
    half(latTo - latFrom) + Math.cos(latFrom) * Math.cos(latTo) * half(radians(to.lon - from.lon));
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(chord)));
}

export function guessPoints({ coordinates }: Birthplace, pin: Coordinates): number {
  const beyond = Math.max(0, distanceKm(coordinates, pin) - FULL_POINTS_KM);
  return Math.round(MAX_POINTS * Math.exp(-beyond / DECAY_KM));
}

function radians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

const KM_FORMAT = new Intl.NumberFormat('en', { maximumFractionDigits: 0 });

/** "1,234 km". */
export function formatKm(km: number): string {
  return `${KM_FORMAT.format(km)} km`;
}

/** "48° north, 2° east". */
export function formatCoordinates({ lat, lon }: Coordinates): string {
  const [north, east] = [Math.round(lat), Math.round(lon)];
  return `${Math.abs(north)}° ${north < 0 ? 'south' : 'north'}, ${Math.abs(east)}° ${
    east < 0 ? 'west' : 'east'
  }`;
}
