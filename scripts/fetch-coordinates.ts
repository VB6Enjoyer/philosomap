/**
 * Records where each thinker's origin is, for the geography layout, from the
 * coordinates of their birthplace on Wikidata (CC0).
 *
 * Usage: npm run fetch:coordinates [-- <thinker-id>...] [--place <Q-id>]
 *   no IDs   every thinker with an origin but no coordinates yet
 *   --place  the Wikidata item of the place to use, for one thinker; for when
 *            their item names no birthplace, or a different one from their file
 *
 * Takes the birthplace (P19) whose name matches the file's `origin.place`, or
 * that lies within it (a district of the city, a house in the town), so a
 * thinker whose item names another place is reported and left alone rather than
 * put in the wrong one. Sets `origin.coordinates` in data/thinkers/<id>.yaml.
 * Exits with status 1 on a network or file error.
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { parse } from 'yaml';
import { thinkerSchema, type Coordinates, type Thinker } from '../src/data/schema.ts';
import { formatYaml } from './data/formatYaml.ts';
import { loadDataset } from './data/load.ts';
import { withOriginCoordinates } from './data/originCoordinates.ts';
import { fetchEntity } from './wikidata/client.ts';
import { itemIds, label, PROPERTY, type WikidataEntity } from './wikidata/entity.ts';
import { namesPlace, placeCoordinates } from './wikidata/place.ts';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const THINKERS_DIR = path.join(DATA_DIR, 'thinkers');
const USAGE = 'Usage: npm run fetch:coordinates [-- <thinker-id>...] [--place <Q-id>]';
/** How far up "located in" to look for the file's place: house, district, borough, city. */
const MAX_ENCLOSING_LEVELS = 3;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { place: { type: 'string' } },
});

/** Place items fetched so far: many thinkers share a birthplace. */
const places = new Map<string, Promise<WikidataEntity>>();

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

async function main(): Promise<void> {
  if (values.place !== undefined && positionals.length !== 1) {
    throw new Error(`--place needs exactly one thinker.\n${USAGE}`);
  }
  if (values.place !== undefined && !/^Q\d+$/.test(values.place)) {
    throw new Error(`--place must be a Wikidata item ID such as Q1524.\n${USAGE}`);
  }
  const thinkers = await thinkersToLocate(positionals);
  let recorded = 0;
  const skipped: string[] = [];
  for (const thinker of thinkers) {
    const outcome = await locate(thinker, values.place);
    if (typeof outcome === 'string') {
      skipped.push(`  ${thinker.id}: ${outcome}`);
      continue;
    }
    await record(thinker.id, outcome);
    recorded++;
    console.log(`${thinker.id}: ${thinker.origin?.place} at ${outcome.lat}, ${outcome.lon}`);
  }
  console.log(`\nRecorded coordinates for ${recorded} of ${thinkers.length} thinker(s).`);
  if (skipped.length > 0) {
    console.log(
      `Left ${skipped.length} alone; fix the origin or pass --place <Q-id>:\n${skipped.join('\n')}`,
    );
  }
}

/** The thinkers named, or every thinker with an origin but no coordinates. */
async function thinkersToLocate(ids: string[]): Promise<Thinker[]> {
  if (ids.length > 0) return Promise.all(ids.map(readThinker));
  const { dataset } = await loadDataset(DATA_DIR);
  return dataset.thinkers.filter((thinker) => thinker.origin && !thinker.origin.coordinates);
}

async function readThinker(id: string): Promise<Thinker> {
  const file = path.join(THINKERS_DIR, `${id}.yaml`);
  const parsed = thinkerSchema.safeParse(parse(await readFile(file, 'utf8').catch(() => '')));
  if (!parsed.success) throw new Error(`data/thinkers/${id}.yaml is missing or invalid.`);
  return parsed.data;
}

/** The coordinates of the thinker's origin, or why they could not be found. */
async function locate(
  thinker: Thinker,
  placeId: string | undefined,
): Promise<Coordinates | string> {
  const origin = thinker.origin;
  if (!origin) return 'no origin recorded';
  if (placeId) {
    const place = await fetchPlace(placeId);
    return (
      placeCoordinates(place) ?? `${placeId} (${label(place) ?? 'unnamed'}) has no coordinates`
    );
  }
  if (!thinker.wikidata) return 'no Wikidata ID';
  const birthplaceIds = itemIds(await fetchEntity(thinker.wikidata), PROPERTY.placeOfBirth);
  if (birthplaceIds.length === 0) return `${thinker.wikidata} names no birthplace`;
  const birthplaces = await Promise.all(birthplaceIds.map(fetchPlace));
  for (const birthplace of birthplaces) {
    const enclosing = await enclosingPlaceNamed(birthplace, origin.place);
    if (!enclosing) continue;
    // The birthplace itself is the more precise; the place it lies in will do.
    const coordinates = placeCoordinates(birthplace) ?? placeCoordinates(enclosing);
    return coordinates ?? `${enclosing.id} (${origin.place}) has no coordinates`;
  }
  const named = birthplaces.map((place) => `${label(place) ?? 'unnamed'} (${place.id})`);
  return `the file says ${origin.place}; Wikidata says ${named.join(', ')}`;
}

/** The place itself, or one it lies within, when it is called `name`. */
async function enclosingPlaceNamed(
  place: WikidataEntity,
  name: string,
  levels = MAX_ENCLOSING_LEVELS,
): Promise<WikidataEntity | undefined> {
  if (namesPlace(place, name)) return place;
  if (levels === 0) return undefined;
  for (const id of itemIds(place, PROPERTY.locatedIn)) {
    const found = await enclosingPlaceNamed(await fetchPlace(id), name, levels - 1);
    if (found) return found;
  }
  return undefined;
}

function fetchPlace(id: string): Promise<WikidataEntity> {
  let place = places.get(id);
  if (!place) {
    place = fetchEntity(id);
    places.set(id, place);
  }
  return place;
}

async function record(thinkerId: string, coordinates: Coordinates): Promise<void> {
  const file = path.join(THINKERS_DIR, `${thinkerId}.yaml`);
  const updated = withOriginCoordinates(await readFile(file, 'utf8'), coordinates);
  await writeFile(file, await formatYaml(updated, file));
}
