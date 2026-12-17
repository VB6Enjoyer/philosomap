/**
 * Static HTML pages: one per thinker and per school, an index of them all and
 * an About page. They carry the drawer's text as plain HTML, so screen readers,
 * search engines and link previews can read it without running the map. Each
 * page links to the same thinker or school on the map.
 *
 * Every piece of data goes through `escapeHtml`; the About text is ours and is
 * inserted as written.
 */
import { groupRelations } from '../../src/details/relations.ts';
import type { Details, Graph, MapThinker } from '../../src/data/schema.ts';
import { formatDate, formatLifespan } from '../../src/format/dates.ts';
import { CONFIDENCE_STYLES } from '../../src/map/theme.ts';
import { toHash, type EntityKind } from '../../src/route.ts';

export interface Site {
  graph: Graph;
  details: Details;
}

const SITE_NAME = 'Philosomap';
export const INDEX_PAGE_PATH = '/thinkers/';
export const ABOUT_PAGE_PATH = '/about/';
const ABOUT_DESCRIPTION =
  'What Philosomap is, how to read the map, what its confidence levels mean and where its data comes from.';

export function thinkerPagePath(id: string): string {
  return `/thinkers/${id}/`;
}

export function schoolPagePath(id: string): string {
  return `/schools/${id}/`;
}

/** The page of one thinker: everything the drawer shows, with links to related pages. */
export function renderThinkerPage({ graph, details }: Site, id: string): string {
  const thinker = graph.thinkers.find((candidate) => candidate.id === id);
  const text = details.thinkers[id];
  if (!thinker || !text) throw new Error(`No thinker "${id}" to write a page for`);
  const lifespan = formatLifespan(thinker);
  const eraNames = thinker.eras.map(
    (era) => graph.eras.find((known) => known.id === era)?.name ?? era,
  );

  const facts = [
    thinker.origin &&
      fact(
        'Origin',
        escapeHtml(
          thinker.origin.place +
            (thinker.origin.modern_country ? ` (today ${thinker.origin.modern_country})` : ''),
        ),
      ),
    fact('Era', escapeHtml(eraNames.join(', '))),
    thinker.schools.length > 0 &&
      fact(
        thinker.schools.length > 1 ? 'Schools' : 'School',
        thinker.schools.map((school) => entityLink(graph, school)).join(', '),
      ),
    thinker.kind !== 'philosopher' && fact('Known as', escapeHtml(thinker.kind)),
    thinker.fields.length > 0 &&
      fact(
        'Fields',
        escapeHtml(thinker.fields.map((field) => field.replaceAll('-', ' ')).join(', ')),
      ),
  ].filter(Boolean);

  const keyIdeas =
    text.key_ideas.length > 0
      ? section(
          'Key ideas',
          `<dl class="ideas">${text.key_ideas
            .map((idea) => `<dt>${escapeHtml(idea.title)}</dt><dd>${escapeHtml(idea.text)}</dd>`)
            .join('')}</dl>`,
        )
      : '';
  const works =
    text.works.length > 0
      ? section(
          'Works',
          `<ul>${text.works
            .map(
              (work) =>
                `<li><cite>${escapeHtml(work.title)}</cite>${work.date ? ` (${escapeHtml(formatDate(work.date))})` : ''}</li>`,
            )
            .join('')}</ul>`,
        )
      : '';
  const portrait = thinker.image
    ? `<figure class="portrait"><img src="/images/${escapeHtml(thinker.image.file)}" alt="Portrait of ${escapeHtml(thinker.name)}" width="160"><figcaption>${escapeHtml(thinker.image.credit)}, ${escapeHtml(thinker.image.license.replace('-', ' '))} (<a href="${escapeHtml(thinker.image.source)}">source</a>)</figcaption></figure>`
    : '';

  return layout({
    title: lifespan ? `${thinker.name} (${lifespan})` : thinker.name,
    description: text.summary,
    type: 'article',
    main: `<article>
${portrait}<h1>${escapeHtml(thinker.name)}</h1>
${thinker.native_name ? `<p class="native-name">${escapeHtml(thinker.native_name)}</p>\n` : ''}${lifespan ? `<p class="lifespan">${escapeHtml(lifespan)}</p>\n` : ''}${mapLink('thinker', thinker.id, thinker.name)}
<dl class="facts">${facts.join('')}</dl>
<p class="summary">${escapeHtml(text.summary)}</p>
${keyIdeas}${works}${relations({ graph, details }, id)}</article>`,
  });
}

/** The page of one school: its summary, members and relations. */
export function renderSchoolPage({ graph, details }: Site, id: string): string {
  const school = graph.schools.find((candidate) => candidate.id === id);
  const text = details.schools[id];
  if (!school || !text) throw new Error(`No school "${id}" to write a page for`);
  const eraNames = school.eras.map(
    (era) => graph.eras.find((known) => known.id === era)?.name ?? era,
  );
  const members = graph.thinkers.filter((thinker) => thinker.schools.includes(id));

  return layout({
    title: school.name,
    description: text.summary,
    type: 'article',
    main: `<article>
<p class="eyebrow">School</p>
<h1>${escapeHtml(school.name)}</h1>
<p class="lifespan">${escapeHtml(eraNames.join(', '))}</p>
${mapLink('school', school.id, school.name)}
<p class="summary">${escapeHtml(text.summary)}</p>
${members.length > 0 ? section('Members', `<ul class="columns">${members.map((member) => `<li>${entityLink(graph, member.id)}</li>`).join('')}</ul>`) : ''}${relations({ graph, details }, id)}</article>`,
  });
}

/** Every thinker by era, from the earliest born, then every school. */
export function renderIndexPage({ graph }: Site): string {
  const eras = graph.eras
    .map((era) => ({
      era,
      thinkers: graph.thinkers
        .filter((thinker) => thinker.eras[0] === era.id)
        .sort(
          (left, right) => sortYear(left) - sortYear(right) || compareNames(left.name, right.name),
        ),
    }))
    .filter(({ thinkers }) => thinkers.length > 0);
  const schools = [...graph.schools].sort((left, right) => compareNames(left.name, right.name));

  return layout({
    title: 'All thinkers',
    description: `The ${graph.thinkers.length} thinkers and ${graph.schools.length} schools on Philosomap, a map of who taught, influenced and criticized whom.`,
    type: 'website',
    main: `<h1>All thinkers</h1>
<p>The ${graph.thinkers.length} thinkers and ${graph.schools.length} schools on the <a href="/">map</a>, by era, from the earliest born.</p>
${eras
  .map(({ era, thinkers }) =>
    section(
      era.name,
      `<ul class="columns">${thinkers
        .map((thinker) => {
          const lifespan = formatLifespan(thinker);
          return `<li>${entityLink(graph, thinker.id)}${lifespan ? ` <span class="lifespan">${escapeHtml(lifespan)}</span>` : ''}</li>`;
        })
        .join('')}</ul>`,
    ),
  )
  .join(
    '',
  )}${section('Schools', `<ul class="columns">${schools.map((school) => `<li>${entityLink(graph, school.id)}</li>`).join('')}</ul>`)}`,
  });
}

/** The About page, around text written as HTML in `pages/about.html`. */
export function renderAboutPage(aboutHtml: string): string {
  return layout({
    title: 'About',
    description: ABOUT_DESCRIPTION,
    type: 'website',
    main: aboutHtml,
  });
}

function relations({ graph, details }: Site, id: string): string {
  const groups = groupRelations(graph.edges, id);
  if (groups.length === 0) return '';
  return section(
    'Relations',
    groups
      .map(
        (group) =>
          `<h3>${escapeHtml(group.label)}</h3><ul class="relations">${group.entries
            .map(({ otherId, edge }) => {
              const text = details.edges[edge.id];
              return `<li>${entityLink(graph, otherId)} <span class="confidence">${CONFIDENCE_STYLES[edge.confidence].label}</span>${
                text
                  ? `<p>${escapeHtml(text.note)}</p><p class="sources">${escapeHtml(text.sources.join('; '))}</p>`
                  : ''
              }</li>`;
            })
            .join('')}</ul>`,
      )
      .join(''),
  );
}

function layout({
  title,
  description,
  type,
  main,
}: {
  title: string;
  description: string;
  type: 'article' | 'website';
  main: string;
}): string {
  const fullTitle = escapeHtml(`${title} · ${SITE_NAME}`);
  const safeDescription = escapeHtml(description);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${fullTitle}</title>
<meta name="description" content="${safeDescription}">
<meta property="og:site_name" content="${SITE_NAME}">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${safeDescription}">
<meta property="og:type" content="${type}">
<meta name="twitter:card" content="summary">
<link rel="stylesheet" href="/pages.css">
</head>
<body>
<header class="site-header"><a class="site-name" href="/">${SITE_NAME}</a><nav><a href="${INDEX_PAGE_PATH}">All thinkers</a><a href="${ABOUT_PAGE_PATH}">About</a></nav></header>
<main>
${main}
</main>
</body>
</html>
`;
}

function section(heading: string, body: string): string {
  return `<section><h2>${escapeHtml(heading)}</h2>${body}</section>\n`;
}

function fact(term: string, html: string): string {
  return `<dt>${term}</dt><dd>${html}</dd>`;
}

function mapLink(kind: EntityKind, id: string, name: string): string {
  return `<p><a class="map-link" href="/${toHash({ kind, id })}">See ${escapeHtml(name)} on the map</a></p>`;
}

/** A link to a thinker's or school's page; plain text if the ID is unknown. */
function entityLink(graph: Graph, id: string): string {
  const thinker = graph.thinkers.find((candidate) => candidate.id === id);
  if (thinker) return `<a href="${thinkerPagePath(id)}">${escapeHtml(thinker.name)}</a>`;
  const school = graph.schools.find((candidate) => candidate.id === id);
  if (school) return `<a href="${schoolPagePath(id)}">${escapeHtml(school.name)}</a>`;
  return escapeHtml(id);
}

/** The year a thinker is listed by: birth, else floruit, else death. */
function sortYear(thinker: MapThinker): number {
  return (thinker.born ?? thinker.floruit ?? thinker.died)?.year ?? Number.POSITIVE_INFINITY;
}

function compareNames(left: string, right: string): number {
  // A fixed locale, so the generated pages are the same on every machine.
  return left.localeCompare(right, 'en');
}

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => HTML_ESCAPES[character] ?? character);
}
