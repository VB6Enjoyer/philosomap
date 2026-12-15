/**
 * Creates a draft thinker file from a Wikidata item.
 *
 * Usage: npm run import -- <Q-id> [--id <slug>] [--era <era-id>] [--tier <1-4>] [--force]
 *   --id     file name and ID; defaults to the English name, e.g. zeno-of-citium
 *   --era    era ID; defaults to the era of the thinker born nearest in time
 *   --tier   1 (canonical) … 4 (minor); defaults to 3
 *   --force  import even if a thinker with the same name already exists
 *
 * Writes data/thinkers/<id>.yaml with `status: draft`. Never overwrites a file.
 * Exits with status 1 on bad arguments, a duplicate or a network failure.
 */
import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { format } from 'prettier';
import { idSchema, type Thinker } from '../src/data/schema.ts';
import { normalizeForSearch } from '../src/explore/search.ts';
import { loadDataset } from './data/load.ts';
import { fetchEntity } from './wikidata/client.ts';
import { buildDraft, guessEra, renderDraft, slugify } from './wikidata/draft.ts';
import {
  firstString,
  historicalDate,
  itemIds,
  label,
  PROPERTY,
  type WikidataEntity,
} from './wikidata/entity.ts';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const DEFAULT_TIER = 3;
/** Names of people outside the dataset cost one request each; past this many, only IDs are listed. */
const MAX_NAME_LOOKUPS = 20;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    id: { type: 'string' },
    era: { type: 'string' },
    tier: { type: 'string' },
    force: { type: 'boolean', default: false },
  },
});

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

async function main(): Promise<void> {
  const itemId = positionals[0];
  if (!itemId || !/^Q\d+$/.test(itemId)) {
    throw new Error(
      'Usage: npm run import -- <Q-id> [--id <slug>] [--era <era-id>] [--tier <1-4>]',
    );
  }
  const tier = values.tier === undefined ? DEFAULT_TIER : Number(values.tier);
  if (!Number.isInteger(tier) || tier < 1 || tier > 4)
    throw new Error('--tier must be 1, 2, 3 or 4.');

  const { dataset, problems } = await loadDataset(DATA_DIR);
  if (problems.length > 0)
    throw new Error('data/ has invalid files; run npm run check:data first.');
  const already = dataset.thinkers.find((thinker) => thinker.wikidata === itemId);
  if (already) throw new Error(`${itemId} is already in the dataset as "${already.id}".`);

  console.log(`Fetching ${itemId} from Wikidata…`);
  const entity = await fetchEntity(itemId);
  const name = label(entity);
  if (!name) throw new Error(`${itemId} has no English label.`);
  if (!values.force) refuseLookalike(name, itemId, dataset.thinkers);

  const id = values.id ?? slugify(name);
  if (!idSchema.safeParse(id).success) throw new Error(`"${id}" is not a valid ID; pass --id.`);
  const file = path.join(DATA_DIR, 'thinkers', `${id}.yaml`);
  if (existsSync(file))
    throw new Error(`${path.relative(ROOT_DIR, file)} already exists; pass another --id.`);

  const era = values.era ?? guessEra(datesOf(entity), dataset.thinkers);
  if (!era) throw new Error('Could not guess the era (no dates); pass --era.');
  if (!dataset.eras.some((known) => known.id === era)) throw new Error(`Unknown era "${era}".`);

  const thinkerIdsByItem = new Map(
    dataset.thinkers.flatMap((thinker) =>
      thinker.wikidata ? [[thinker.wikidata, thinker.id]] : [],
    ),
  );
  const draft = buildDraft({
    entity,
    id,
    era,
    tier,
    birthplace: await fetchBirthplace(entity),
    thinkerIdsByItem,
    itemLabels: await fetchNames(peopleOutsideDataset(entity, thinkerIdsByItem)),
    importedOn: new Date().toISOString().slice(0, 10),
  });
  const yaml = await format(renderDraft(draft), { parser: 'yaml', filepath: file });
  await writeFile(file, yaml, { flag: 'wx' });

  console.log(
    `Wrote ${path.relative(ROOT_DIR, file)} (draft, era ${era}${values.era ? '' : ', guessed'}).`,
  );
  console.log('Review it with the checklist in CONTRIBUTING.md, then remove `status: draft`.');
  const image = firstString(entity, PROPERTY.image);
  if (image)
    console.log(`Wikidata has a portrait (File:${image}); run: npm run fetch:image -- ${id}`);
}

/** Stops the import when an existing thinker already goes by this name. */
function refuseLookalike(name: string, itemId: string, thinkers: readonly Thinker[]): void {
  const wanted = normalizeForSearch(name);
  const twin = thinkers.find((thinker) =>
    [thinker.name, ...thinker.alt_names].some((known) => normalizeForSearch(known) === wanted),
  );
  if (!twin) return;
  throw new Error(
    `"${twin.id}" is already called "${name}". If it is the same person, add ` +
      `\`wikidata: ${itemId}\` to data/thinkers/${twin.id}.yaml instead; otherwise pass --force.`,
  );
}

function datesOf(entity: WikidataEntity) {
  return {
    born: historicalDate(entity, PROPERTY.dateOfBirth),
    died: historicalDate(entity, PROPERTY.dateOfDeath),
    floruit: historicalDate(entity, PROPERTY.floruit),
  };
}

async function fetchBirthplace(entity: WikidataEntity) {
  const placeId = itemIds(entity, PROPERTY.placeOfBirth)[0];
  if (!placeId) return undefined;
  const place = await fetchEntity(placeId);
  const placeName = label(place);
  if (!placeName) return undefined;
  const countryId = itemIds(place, PROPERTY.country)[0];
  const country = countryId ? label(await fetchEntity(countryId)) : undefined;
  return { name: placeName, ...(country && { country }) };
}

function peopleOutsideDataset(
  entity: WikidataEntity,
  known: ReadonlyMap<string, string>,
): string[] {
  const people = [PROPERTY.studentOf, PROPERTY.influencedBy, PROPERTY.student].flatMap((property) =>
    itemIds(entity, property),
  );
  return [...new Set(people)].filter((person) => !known.has(person));
}

/** English names of items, one request at a time, as Wikimedia asks. */
async function fetchNames(itemIdsToName: readonly string[]): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  for (const item of itemIdsToName.slice(0, MAX_NAME_LOOKUPS)) {
    const name = label(await fetchEntity(item));
    if (name) names.set(item, name);
  }
  return names;
}
