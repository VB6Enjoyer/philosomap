/**
 * Checks the YAML files under data/ and compiles them into public/graph.json
 * (what the map needs) and public/details.json (the drawer's text), and those under
 * quotations/ into public/quotations.json (the passages behind citations), writes a static
 * page per thinker and school with an index and an About page (scripts/pages/), builds the pages' plain scripts (scripts/browserScripts.ts) and
 * copies the portraits that published thinkers use from data/images/ to public/images/.
 *
 * Usage: node scripts/build-data.ts [--check]
 *   --check  validate only; write nothing (used in CI)
 *
 * Faulty parts are set aside (src/data/quarantine.ts) and the site is built from the
 * rest; the app lists them in the browser's console. Exits with status 1 when too much
 * is faulty for that, so that the site published before stays up. With --check, any
 * error does, so that none goes unseen in CI.
 */
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { compileDetails, compileGraph } from '../src/data/compile.ts';
import { checkIntegrity } from '../src/data/integrity.ts';
import { isTooMuchSetAside, quarantine } from '../src/data/quarantine.ts';
import { isDraft, type DataProblem, type Dataset, type Graph } from '../src/data/schema.ts';
import { SMALL_IMAGES_FOLDER } from '../src/map/portrait.ts';
import { compileQuotations } from '../src/quotations/compile.ts';
import { loadDataset } from './data/load.ts';
import { loadQuotedWorks } from './data/loadQuotations.ts';
import { buildDisplayScript, buildPageToolsScript } from './browserScripts.ts';
import { DISPLAY_SCRIPT_PATH, PAGE_TOOLS_SCRIPT_PATH } from './pages/render.ts';
import { siteOrigin } from './pages/siteOrigin.ts';
import { writePages } from './pages/write.ts';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const OUTPUT_FILE = path.join(PUBLIC_DIR, 'graph.json');
const DETAILS_FILE = path.join(PUBLIC_DIR, 'details.json');
const QUOTATIONS_DIR = path.join(ROOT_DIR, 'quotations');
const QUOTATIONS_FILE = path.join(PUBLIC_DIR, 'quotations.json');
const ABOUT_FILE = path.join(ROOT_DIR, 'pages', 'about.html');
const GREEK_TEACHERS_FILE = path.join(ROOT_DIR, 'pages', 'studies', 'greek-teachers.html');
const IMAGES_DIR = path.join(DATA_DIR, 'images');
const OUTPUT_IMAGES_DIR = path.join(PUBLIC_DIR, 'images');

const checkOnly = process.argv.includes('--check');

const loaded = await loadDataset(DATA_DIR);
const { dataset, issues } = quarantine(loaded.dataset);
const details = compileDetails(dataset);
const quoted = await loadQuotedWorks(QUOTATIONS_DIR);
const { quotations, problems: quotationProblems } = compileQuotations(quoted.works, details.edges);
const problems: DataProblem[] = [
  ...loaded.problems.map(({ file, message }) => ({ where: `data/${file}`, message })),
  ...issues.map(({ entity, message }) => ({ where: entity, message })),
  ...quoted.problems.map(({ file, message }) => ({ where: `quotations/${file}`, message })),
  ...quotationProblems.map(({ work, message }) => ({ where: work, message })),
];
for (const { where, message } of problems) console.error(`error  ${where}: ${message}`);
for (const { entity, message } of checkIntegrity(dataset)) {
  console.error(`warning ${entity}: ${message}`);
}

if (problems.length > 0) {
  if (checkOnly) {
    console.error(`\n${problems.length} error(s).`);
    process.exit(1);
  }
  const keptEntries = countEntries(dataset);
  if (isTooMuchSetAside(keptEntries, loaded.fileCount)) {
    console.error(
      `\nOnly ${keptEntries} of ${loaded.fileCount} entries are sound; nothing was written.`,
    );
    process.exit(1);
  }
  console.error(`\n${problems.length} error(s); the parts at fault are left out of the site.`);
}

const drafts = dataset.thinkers.filter(isDraft).map((thinker) => thinker.id);
if (drafts.length > 0) {
  console.log(`${drafts.length} draft(s) awaiting review, left off the map: ${drafts.join(', ')}.`);
}

const graph: Graph = { ...compileGraph(dataset), ...(problems.length > 0 && { problems }) };
const summary = `${graph.thinkers.length} thinkers, ${graph.schools.length} schools, ${graph.edges.length} relations, ${graph.concepts.length} concepts, ${graph.tours.length} tours`;
if (checkOnly) {
  console.log(`Data is valid: ${summary}.`);
} else {
  await mkdir(path.dirname(OUTPUT_FILE), { recursive: true });
  await writeFile(OUTPUT_FILE, `${JSON.stringify(graph)}\n`);
  console.log(`Wrote ${path.relative(ROOT_DIR, OUTPUT_FILE)}: ${summary}.`);
  await writeFile(DETAILS_FILE, `${JSON.stringify(details)}\n`);
  await writeFile(QUOTATIONS_FILE, `${JSON.stringify(quotations)}\n`);
  console.log(
    `Wrote ${path.relative(ROOT_DIR, DETAILS_FILE)} and ${path.relative(ROOT_DIR, QUOTATIONS_FILE)}.`,
  );
  const pageCount = await writePages(
    { graph, details, quotations, origin: siteOrigin() },
    PUBLIC_DIR,
    {
      about: await readFile(ABOUT_FILE, 'utf8'),
      greekTeachers: await readFile(GREEK_TEACHERS_FILE, 'utf8'),
    },
  );
  console.log(`Wrote ${pageCount} static pages under ${path.relative(ROOT_DIR, PUBLIC_DIR)}.`);
  const displayScript = path.join(PUBLIC_DIR, DISPLAY_SCRIPT_PATH);
  await buildDisplayScript(displayScript);
  const pageToolsScript = path.join(PUBLIC_DIR, PAGE_TOOLS_SCRIPT_PATH);
  await buildPageToolsScript(pageToolsScript);
  console.log(
    `Wrote ${path.relative(ROOT_DIR, displayScript)} and ${path.relative(ROOT_DIR, pageToolsScript)}.`,
  );
  const imageCount = await copyImages(graph.thinkers);
  console.log(`Copied ${imageCount} portrait(s) to ${path.relative(ROOT_DIR, OUTPUT_IMAGES_DIR)}.`);
}

/**
 * Replaces public/images/ with the portraits of the thinkers on the map, full
 * size and the small copies the map draws; drafts' stay out.
 */
async function copyImages(thinkers: Graph['thinkers']): Promise<number> {
  await rm(OUTPUT_IMAGES_DIR, { recursive: true, force: true });
  await mkdir(path.join(OUTPUT_IMAGES_DIR, SMALL_IMAGES_FOLDER), { recursive: true });
  const portraits = thinkers.flatMap((thinker) => (thinker.image ? [thinker.image.file] : []));
  const files = portraits.flatMap((file) => [file, `${SMALL_IMAGES_FOLDER}/${file}`]);
  await Promise.all(
    files.map((file) => copyFile(path.join(IMAGES_DIR, file), path.join(OUTPUT_IMAGES_DIR, file))),
  );
  return portraits.length;
}

function countEntries({ thinkers, schools, concepts, tours }: Dataset): number {
  return thinkers.length + schools.length + concepts.length + tours.length;
}
