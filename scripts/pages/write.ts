/** Writes the static pages that `render.ts` builds into the folder the site is served from. */
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  ABOUT_PAGE_PATH,
  GREEK_TEACHERS_PAGE_PATH,
  INDEX_PAGE_PATH,
  STATS_PAGE_PATH,
  conceptPagePath,
  schoolPagePath,
  thinkerPagePath,
} from '../../src/textPages.ts';
import {
  NOT_FOUND_FILE,
  renderAboutPage,
  renderConceptPage,
  renderGreekTeachersPage,
  renderIndexPage,
  renderNotFoundPage,
  renderSchoolPage,
  renderThinkerPage,
  type Site,
} from './render.ts';
import { renderStatsPage } from './renderStats.ts';

/** Top-level folders the pages live in; each is replaced as a whole, so removed entries vanish. */
const PAGE_FOLDERS = ['thinkers', 'schools', 'concepts', 'stats', 'about', 'studies'];

/** The hand-written text of pages, as HTML. */
export interface PageTexts {
  about: string;
  greekTeachers: string;
}

/** @returns how many pages were written. */
export async function writePages(site: Site, publicDir: string, texts: PageTexts): Promise<number> {
  await Promise.all(
    PAGE_FOLDERS.map((folder) =>
      rm(path.join(publicDir, folder), { recursive: true, force: true }),
    ),
  );
  const pages: [string, string][] = [
    [INDEX_PAGE_PATH, renderIndexPage(site)],
    [STATS_PAGE_PATH, renderStatsPage(site)],
    [ABOUT_PAGE_PATH, renderAboutPage(site, texts.about)],
    [GREEK_TEACHERS_PAGE_PATH, renderGreekTeachersPage(site, texts.greekTeachers)],
    ...site.graph.thinkers.map(({ id }): [string, string] => [
      thinkerPagePath(id),
      renderThinkerPage(site, id),
    ]),
    ...site.graph.schools.map(({ id }): [string, string] => [
      schoolPagePath(id),
      renderSchoolPage(site, id),
    ]),
    ...site.graph.concepts.map(({ id }): [string, string] => [
      conceptPagePath(id),
      renderConceptPage(site, id),
    ]),
  ];
  await writeFile(path.join(publicDir, NOT_FOUND_FILE), renderNotFoundPage(site));
  await Promise.all(
    pages.map(async ([urlPath, html]) => {
      const folder = path.join(publicDir, urlPath);
      await mkdir(folder, { recursive: true });
      await writeFile(path.join(folder, 'index.html'), html);
    }),
  );
  return pages.length;
}
