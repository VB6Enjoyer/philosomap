/**
 * Reading where a place is from its Wikidata item, and checking that an item
 * is the place a thinker's file names, so the geography layout gets the right
 * coordinates. Wikidata's data is CC0.
 */
import { z } from 'zod';
import type { Coordinates } from '../../src/data/schema.ts';
import { aliases, bestStatements, label, PROPERTY, type WikidataEntity } from './entity.ts';

const EARTH = 'http://www.wikidata.org/entity/Q2';
/** Two decimals of a degree is about a kilometre: enough to tell neighbouring towns apart. */
const DECIMALS = 2;

const globeCoordinateSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  globe: z.string(),
});

/** The coordinates of a place on Earth, or undefined when Wikidata has none. */
export function placeCoordinates(place: WikidataEntity): Coordinates | undefined {
  for (const statement of bestStatements(place, PROPERTY.coordinates)) {
    const parsed = globeCoordinateSchema.safeParse(statement.mainsnak.datavalue?.value);
    if (!parsed.success || parsed.data.globe !== EARTH) continue;
    return { lat: round(parsed.data.latitude), lon: round(parsed.data.longitude) };
  }
  return undefined;
}

/**
 * Whether the item is the place called `name`: its label or an alias is the
 * name, ignoring case and accents. Either may add a qualifier after a comma or
 * in brackets, as in "Stagira (ancient city)" or "Qufu, state of Lu", and a
 * Chinese county or district counts as the town it is named after.
 */
export function namesPlace(place: WikidataEntity, name: string): boolean {
  const wanted = normalize(withoutQualifier(name));
  const names = [label(place), ...aliases(place)].filter((text) => text !== undefined);
  return names.some((text) => normalize(withoutQualifier(text)) === wanted);
}

function withoutQualifier(name: string): string {
  const [main = name] = name.split(/\s*[,(]/);
  return main.replace(/\s+(County|District)$/, '');
}

function normalize(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

function round(degrees: number): number {
  const factor = 10 ** DECIMALS;
  return Math.round(degrees * factor) / factor;
}
