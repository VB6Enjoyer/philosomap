/**
 * Lists thinkers whose optional metadata (Wikidata ID, portrait, native name,
 * origin and its coordinates, dates, key ideas) has not been filled in yet, and
 * those with no relation to or from anyone.
 *
 * Usage: node scripts/report-missing.ts [field]
 *   field  only list thinkers missing this field, e.g. `wikidata` or `image`
 *
 * Exits with status 1 if data/ has invalid files or the field is unknown.
 */
import path from 'node:path';
import { findMissingMetadata, METADATA_CHECKS, type MetadataField } from '../src/data/missing.ts';
import { loadDataset } from './data/load.ts';

const DATA_DIR = path.resolve(import.meta.dirname, '..', 'data');
const FIELDS = Object.keys(METADATA_CHECKS);

const requestedField = process.argv[2];
if (requestedField !== undefined && !FIELDS.includes(requestedField)) {
  console.error(`Unknown field "${requestedField}". Use one of: ${FIELDS.join(', ')}.`);
  process.exit(1);
}

const { dataset, problems } = await loadDataset(DATA_DIR);
if (problems.length > 0) {
  console.error(`data/ has ${problems.length} invalid file(s); run npm run check:data first.`);
  process.exit(1);
}

const entries = findMissingMetadata(dataset.thinkers)
  .map((entry) => ({
    ...entry,
    missing: entry.missing.filter((field) => !requestedField || field === requestedField),
  }))
  .filter((entry) => entry.missing.length > 0);

if (entries.length === 0) {
  console.log('Nothing missing.');
  process.exit(0);
}

const idWidth = Math.max(...entries.map((entry) => entry.id.length));
for (const entry of entries) {
  console.log(`${entry.id.padEnd(idWidth)}  ${entry.missing.join(', ')}`);
}

const counts = new Map<MetadataField, number>();
for (const field of entries.flatMap((entry) => entry.missing)) {
  counts.set(field, (counts.get(field) ?? 0) + 1);
}
const totals = [...counts].map(([field, count]) => `${field} ${count}`).join(', ');
console.log(
  `\n${entries.length} of ${dataset.thinkers.length} thinkers are missing something: ${totals}.`,
);
