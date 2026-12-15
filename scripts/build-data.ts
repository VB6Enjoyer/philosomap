/**
 * Validates the YAML files under data/ and compiles them into public/graph.json.
 *
 * Usage: node scripts/build-data.ts [--check]
 *   --check  validate only; do not write graph.json (used in CI)
 *
 * Exits with status 1 if any file is invalid or the dataset is inconsistent.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { compileGraph } from '../src/data/compile.ts';
import { checkIntegrity } from '../src/data/integrity.ts';
import { isDraft } from '../src/data/schema.ts';
import { loadDataset } from './data/load.ts';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const OUTPUT_FILE = path.join(ROOT_DIR, 'public', 'graph.json');

const checkOnly = process.argv.includes('--check');

const { dataset, problems } = await loadDataset(DATA_DIR);
for (const problem of problems) {
  console.error(`error  data/${problem.file}: ${problem.message}`);
}

const issues = checkIntegrity(dataset);
for (const issue of issues) {
  console.error(`${issue.level.padEnd(7)}${issue.entity}: ${issue.message}`);
}

const errorCount = problems.length + issues.filter((issue) => issue.level === 'error').length;
if (errorCount > 0) {
  console.error(`\n${errorCount} error(s); graph.json was not written.`);
  process.exit(1);
}

const drafts = dataset.thinkers.filter(isDraft).map((thinker) => thinker.id);
if (drafts.length > 0) {
  console.log(`${drafts.length} draft(s) awaiting review, left off the map: ${drafts.join(', ')}.`);
}

const graph = compileGraph(dataset);
const summary = `${graph.thinkers.length} thinkers, ${graph.schools.length} schools, ${graph.edges.length} relations`;
if (checkOnly) {
  console.log(`Data is valid: ${summary}.`);
} else {
  await mkdir(path.dirname(OUTPUT_FILE), { recursive: true });
  await writeFile(OUTPUT_FILE, `${JSON.stringify(graph, null, 2)}\n`);
  console.log(`Wrote ${path.relative(ROOT_DIR, OUTPUT_FILE)}: ${summary}.`);
}
