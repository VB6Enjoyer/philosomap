/**
 * Draws the image link previews show for every thinker, school and concept page, and one
 * for the site, into public/previews/, from the graph.json and details.json that
 * `npm run build:data` wrote. Part of `npm run build`; the dev server does not
 * need the images, and neither do branch deployments on Vercel (previews/needed.ts).
 *
 * Usage: node scripts/build-previews.ts
 */
import { copyFile, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import type { Details, Graph } from '../src/data/schema.ts';
import {
  SITE_PREVIEW_PATH,
  conceptPreviewPath,
  schoolPreviewPath,
  thinkerPreviewPath,
} from './pages/render.ts';
import {
  conceptCard,
  schoolCard,
  siteCard,
  thinkerCard,
  type PreviewCard,
} from './previews/card.ts';
import { drawCards } from './previews/drawCards.ts';
import { needsPreviewImages } from './previews/needed.ts';

const PUBLIC_DIR = path.resolve(import.meta.dirname, '..', 'public');
const PREVIEWS_DIR = path.join(PUBLIC_DIR, 'previews');

if (!needsPreviewImages()) {
  console.log('Drew no preview images: pages use those of the live site.');
  process.exit();
}

const site = {
  graph: JSON.parse(await readFile(path.join(PUBLIC_DIR, 'graph.json'), 'utf8')) as Graph,
  details: JSON.parse(await readFile(path.join(PUBLIC_DIR, 'details.json'), 'utf8')) as Details,
};

const cards: [string, PreviewCard][] = [
  [SITE_PREVIEW_PATH, siteCard(site)],
  ...site.graph.thinkers.map(({ id }): [string, PreviewCard] => [
    thinkerPreviewPath(id),
    thinkerCard(site, id),
  ]),
  ...site.graph.schools.map(({ id }): [string, PreviewCard] => [
    schoolPreviewPath(id),
    schoolCard(site, id),
  ]),
  ...site.graph.concepts.map(({ id }): [string, PreviewCard] => [
    conceptPreviewPath(id),
    conceptCard(site, id),
  ]),
];

await rm(PREVIEWS_DIR, { recursive: true, force: true });
const failures = await drawCards(
  cards.map(([urlPath, card]) => ({ file: path.join(PUBLIC_DIR, urlPath), card })),
);
const siteImage = path.join(PUBLIC_DIR, SITE_PREVIEW_PATH);
for (const { file, message } of failures) {
  console.error(`error  ${path.relative(PUBLIC_DIR, file)}: ${message}`);
  if (file === siteImage) process.exit(1);
  // The page names this image already; the site's own stands in for it.
  await copyFile(siteImage, file);
}
console.log(
  `Wrote ${cards.length} preview images to ${path.relative(process.cwd(), PREVIEWS_DIR)}.`,
);
