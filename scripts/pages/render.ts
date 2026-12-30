/**
 * Static HTML pages: one per thinker, school and concept, an index of them all and
 * an About page. They carry the drawer's text as plain HTML, so screen readers,
 * search engines and link previews can read it without running the map. Each
 * page links to the same thinker, school or concept on the map.
 *
 * Every piece of data goes through `escapeMarkup`; the About text is ours and is
 * inserted as written, but for its figures (see about.ts).
 */
import {
  groupConceptLinks,
  groupThinkerConcepts,
  type ConceptLinkGroup,
} from '../../src/details/conceptLinks.ts';
import { licenseLabel, licenseUrl, type ImageLicense } from '../../src/data/imageLicense.ts';
import { groupRelations } from '../../src/details/relations.ts';
import { sourcingOf } from '../../src/details/sourcing.ts';
import { checkMark, citationText } from '../../src/data/citation.ts';
import type { Citation, Confidence, Details, Graph, MapThinker } from '../../src/data/schema.ts';
import type { Quotation, Quotations } from '../../src/quotations/compile.ts';
import {
  CONTEXT_LINK_LABEL,
  SHOW_PASSAGE_LABEL,
  creditOf,
  passageId,
} from '../../src/quotations/show.ts';
import { formatCount } from '../../src/format/count.ts';
import { formatDate, formatLifespan } from '../../src/format/dates.ts';
import { kindLabel } from '../../src/format/kind.ts';
import { nativeLanguage } from '../../src/format/nativeLanguage.ts';
import { formatNobel } from '../../src/format/nobel.ts';
import { CONFIDENCE_STYLES } from '../../src/map/theme.ts';
import { REPORT_TITLES, type ReportKind } from '../../src/report/report.ts';
import { toHash, type EntityKind } from '../../src/route.ts';
import {
  ABOUT_PAGE_PATH,
  GREEK_TEACHERS_PAGE_PATH,
  GAMES_PAGE_PATH,
  INDEX_PAGE_PATH,
  STATS_PAGE_PATH,
  conceptPagePath,
  schoolPagePath,
  thinkerPagePath,
} from '../../src/textPages.ts';
import { escapeMarkup } from '../markup.ts';
import { fillFigures } from './about.ts';
import { lookupOf } from './lookup.ts';

export interface Site {
  graph: Graph;
  details: Details;
  quotations: Quotations;
  /** Where the site is served, e.g. `https://example.org`: link previews need full addresses. */
  origin: string;
}

const SITE_NAME = 'Philosomap';
const MAP_DESCRIPTION =
  'An interactive map of human thought: who taught, influenced and criticized whom, from the Presocratics to today, with sources for every link.';
const ABOUT_DESCRIPTION =
  'The purpose, long-term goals and scope of Philosomap, how its thinkers, relations and sources are chosen, its known limits, and how to use and cite its data.';

/** Where `build:previews` writes each page's link-preview image. */
export function thinkerPreviewPath(id: string): string {
  return `/previews/thinkers/${id}.png`;
}

export function schoolPreviewPath(id: string): string {
  return `/previews/schools/${id}.png`;
}

export function conceptPreviewPath(id: string): string {
  return `/previews/concepts/${id}.png`;
}

/** Where `build:previews` writes the preview image of the map and of the pages about the whole site. */
export const SITE_PREVIEW_PATH = '/previews/site.png';

/**
 * The address pages give for that image. It changes with the counts the image
 * shows, because chat apps and social networks keep the copy they first
 * fetched from an address.
 */
export function sitePreviewImage({ thinkers, edges }: Graph): string {
  return `${SITE_PREVIEW_PATH}?v=${thinkers.length}-${edges.length}`;
}

/** The site's icon, in `public/`: the .ico for browsers without SVG icons, the PNG for iOS home screens. */
export const ICON_TAGS = `<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">`;

/** The All thinkers page's script, in `public/`. */
const INDEX_SCRIPT_PATH = '/thinkers-index.js';

/** Applies the reader's display options; `build:data` writes it to `public/` (scripts/browserScripts.ts). */
export const DISPLAY_SCRIPT_PATH = '/display-options.js';

/** Makes the buttons on these pages work (src/pageTools.ts); built like the one above. */
export const PAGE_TOOLS_SCRIPT_PATH = '/page-tools.js';

/** The page of one thinker: everything the drawer shows, with links to related pages. */
export function renderThinkerPage(site: Site, id: string): string {
  const { graph, details } = site;
  const thinker = lookupOf(graph).thinkers.get(id);
  const text = details.thinkers[id];
  if (!thinker || !text) throw new Error(`No thinker "${id}" to write a page for`);
  const lifespan = formatLifespan(thinker);
  const eraNames = thinker.eras.map((era) => lookupOf(graph).eras.get(era)?.name ?? era);

  const facts = [
    thinker.origin &&
      fact(
        'Origin',
        escapeMarkup(
          thinker.origin.place +
            (thinker.origin.modern_country ? ` (today ${thinker.origin.modern_country})` : ''),
        ),
      ),
    thinker.country && fact('Country', escapeMarkup(thinker.country)),
    fact('Era', escapeMarkup(eraNames.join(', '))),
    thinker.schools.length > 0 &&
      fact(
        thinker.schools.length > 1 ? 'Schools' : 'School',
        thinker.schools.map((school) => entityLink(graph, school)).join(', '),
      ),
    thinker.kind !== 'philosopher' && fact('Known as', escapeMarkup(kindLabel(thinker.kind))),
    thinker.nobel && fact('Nobel Prize', escapeMarkup(formatNobel(thinker.nobel))),
    thinker.fields.length > 0 &&
      fact(
        'Fields',
        escapeMarkup(thinker.fields.map((field) => field.replaceAll('-', ' ')).join(', ')),
      ),
  ].filter(Boolean);

  const keyIdeas =
    text.key_ideas.length > 0
      ? section(
          'Key ideas',
          `<dl class="ideas">${text.key_ideas
            .map(
              (idea) => `<dt>${escapeMarkup(idea.title)}</dt><dd>${escapeMarkup(idea.text)}</dd>`,
            )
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
                `<li><cite>${escapeMarkup(work.title)}</cite>${work.date ? ` (${escapeMarkup(formatDate(work.date))})` : ''}</li>`,
            )
            .join('')}</ul>`,
        )
      : '';
  const portrait =
    thinker.image && text.portrait
      ? `<figure class="portrait"><img src="/images/${escapeMarkup(thinker.image.file)}" alt="Portrait of ${escapeMarkup(thinker.name)}" width="160" loading="lazy"><figcaption>${escapeMarkup(text.portrait.credit)}, ${licenseMarkup(text.portrait.license)} (<a href="${escapeMarkup(text.portrait.source)}">source</a>)</figcaption></figure>`
      : '';

  return layout(site, {
    path: thinkerPagePath(id),
    image: thinkerPreviewPath(id),
    title: lifespan ? `${thinker.name} (${lifespan})` : thinker.name,
    description: text.summary,
    type: 'article',
    main: `<article>
${portrait}<h1>${escapeMarkup(thinker.name)}</h1>
${thinker.native_name ? `${nativeName(thinker, thinker.native_name)}\n` : ''}${lifespan ? `<p class="lifespan">${escapeMarkup(lifespan)}</p>\n` : ''}${mapLink('thinker', thinker.id, thinker.name)}
${entryActions('thinker', thinker.id, thinker.name)}
<dl class="facts">${facts.join('')}</dl>
<p class="summary">${escapeMarkup(text.summary)}</p>
${sourcingNote(site, 'thinker', thinker.id, thinker.name)}${keyIdeas}${works}${relations(site, id)}${conceptLinks(site, 'Concepts', groupThinkerConcepts(lookupOf(graph).conceptLinks.get(id) ?? [], id))}</article>`,
  });
}

function nativeName(thinker: MapThinker, name: string): string {
  const language = nativeLanguage(thinker);
  return `<p class="native-name"${language ? ` lang="${language}"` : ''}>${escapeMarkup(name)}</p>`;
}

/** The page of one school: its summary, members and relations. */
export function renderSchoolPage(site: Site, id: string): string {
  const { graph, details } = site;
  const school = lookupOf(graph).schools.get(id);
  const text = details.schools[id];
  if (!school || !text) throw new Error(`No school "${id}" to write a page for`);
  const eraNames = school.eras.map((era) => lookupOf(graph).eras.get(era)?.name ?? era);
  const members = graph.thinkers.filter((thinker) => thinker.schools.includes(id));

  return layout(site, {
    path: schoolPagePath(id),
    image: schoolPreviewPath(id),
    title: school.name,
    description: text.summary,
    type: 'article',
    main: `<article>
<p class="eyebrow">School</p>
<h1>${escapeMarkup(school.name)}</h1>
<p class="lifespan">${escapeMarkup(eraNames.join(', '))}</p>
${mapLink('school', school.id, school.name)}
${entryActions('school', school.id, school.name)}
<p class="summary">${escapeMarkup(text.summary)}</p>
${sourcingNote(site, 'school', school.id, school.name)}${members.length > 0 ? section('Members', `<ul class="columns">${members.map((member) => `<li>${entityLink(graph, member.id)}</li>`).join('')}</ul>`) : ''}${relations(site, id)}</article>`,
  });
}

/** The page of one concept: its summary and the thinkers linked to it, grouped by role. */
export function renderConceptPage(site: Site, id: string): string {
  const { graph, details } = site;
  const concept = lookupOf(graph).concepts.get(id);
  const text = details.concepts[id];
  if (!concept || !text) throw new Error(`No concept "${id}" to write a page for`);

  return layout(site, {
    path: conceptPagePath(id),
    image: conceptPreviewPath(id),
    title: concept.name,
    description: text.summary,
    type: 'article',
    main: `<article>
<p class="eyebrow">Concept</p>
<h1>${escapeMarkup(concept.name)}</h1>
${concept.alt_names.length > 0 ? `<p class="native-name">Also ${escapeMarkup(concept.alt_names.join(', '))}</p>\n` : ''}${mapLink('concept', concept.id, concept.name)}
${entryActions('concept', concept.id, concept.name)}
<p class="summary">${escapeMarkup(text.summary)}</p>
${sourcingNote(site, 'concept', concept.id, concept.name)}${conceptLinks(site, 'Thinkers', groupConceptLinks(lookupOf(graph).conceptLinks.get(id) ?? [], id))}</article>`,
  });
}

/** Every thinker by era, from the earliest born, then every school and concept. src/pageTools.ts fills in the reader's favorites and what they viewed last. */
export function renderIndexPage(site: Site): string {
  const { graph } = site;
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
  const concepts = [...graph.concepts].sort((left, right) => compareNames(left.name, right.name));

  const sections: IndexSection[] = [
    ...eras.map(({ era, thinkers }) => ({
      id: `era-${era.id}`,
      title: era.name,
      items: thinkers.map((thinker) => {
        const lifespan = formatLifespan(thinker);
        return `${entityLink(graph, thinker.id)}${lifespan ? ` <span class="lifespan">${escapeMarkup(lifespan)}</span>` : ''}`;
      }),
    })),
    { id: 'schools', title: 'Schools', items: schools.map(({ id }) => entityLink(graph, id)) },
    { id: 'concepts', title: 'Concepts', items: concepts.map(({ id }) => entityLink(graph, id)) },
  ].filter(({ items }) => items.length > 0);

  return layout(site, {
    path: INDEX_PAGE_PATH,
    image: sitePreviewImage(site.graph),
    title: 'All thinkers',
    description: `The ${formatCount(graph.thinkers.length)} thinkers and ${graph.schools.length} schools on Philosomap, a map of who taught, influenced and criticized whom.`,
    type: 'website',
    bodyClass: 'index-page',
    main: `<h1>All thinkers</h1>
<p>The ${formatCount(graph.thinkers.length)} thinkers and ${graph.schools.length} schools on the <a href="/">map</a>, by era, from the earliest born.</p>
<section data-favorites hidden><h2>Your favorites</h2><ul class="columns"></ul></section>
<section data-recent hidden><h2>Recently viewed</h2><ul class="columns"></ul><p><button type="button" class="link-button" data-clear-recent>Clear this list</button></p></section>
<div class="index-layout">
<nav class="section-links" aria-label="Sections"><ul>${sections
      .map(({ id, title }) => `<li><a href="#${id}">${escapeMarkup(title)}</a></li>`)
      .join('')}</ul></nav>
<div>
<p class="section-tools" hidden><button type="button" data-open-all>Expand all</button><button type="button" data-close-all>Collapse all</button></p>
${sections.map(collapsibleSection).join('\n')}
</div>
</div>
<script type="module" src="${INDEX_SCRIPT_PATH}"></script>`,
  });
}

export function renderGreekTeachersPage(site: Site, studyHtml: string): string {
  return layout(site, {
    path: GREEK_TEACHERS_PAGE_PATH,
    image: sitePreviewImage(site.graph),
    title: 'Who says who taught whom?',
    description:
      'How many teacher–student ties among the early Greek philosophers rest on Diogenes Laërtius alone: an example of research with Philosomap.',
    type: 'article',
    main: studyHtml,
  });
}

/** Vercel serves this file for an address where there is no page. */
export const NOT_FOUND_FILE = '404.html';

export function renderNotFoundPage(site: Site): string {
  return layout(site, {
    path: `/${NOT_FOUND_FILE}`,
    image: sitePreviewImage(site.graph),
    title: 'Page not found',
    description: 'There is no page at this address on Philosomap.',
    type: 'website',
    main: `<h1>Page not found</h1>
<p>There is no page at this address. The entry may have been renamed, or the link may be cut short.</p>
<p>Look for it among <a href="${INDEX_PAGE_PATH}">all thinkers, schools and concepts</a>, or <a href="/">open the map</a>.</p>`,
  });
}

/** One foldable list on the All thinkers page. */
interface IndexSection {
  /** Its anchor on the page. */
  id: string;
  title: string;
  /** Each entry's markup. */
  items: string[];
}

/** Starts folded, so the whole page can be taken in at a glance; opens without the page's script. */
function collapsibleSection({ id, title, items }: IndexSection): string {
  return `<details class="index-section" id="${id}"><summary><h2>${escapeMarkup(title)}</h2> <span class="section-count">${items.length}</span></summary><ul class="columns">${items.map((item) => `<li>${item}</li>`).join('')}</ul></details>`;
}

/** The About page, around text written as HTML in `pages/about.html`. */
export function renderAboutPage(site: Site, aboutHtml: string): string {
  return layout(site, {
    path: ABOUT_PAGE_PATH,
    image: sitePreviewImage(site.graph),
    title: 'About',
    description: ABOUT_DESCRIPTION,
    type: 'website',
    main: fillFigures(aboutHtml, site),
  });
}

function relations({ graph, details, quotations }: Site, id: string): string {
  const groups = groupRelations(lookupOf(graph).edges.get(id) ?? [], id);
  if (groups.length === 0) return '';
  return section(
    'Relations',
    groups
      .map(
        (group) =>
          `<h3>${escapeMarkup(group.label)}</h3><ul class="relations">${group.entries
            .map(({ otherId, edge }) => {
              const text = details.edges[edge.id];
              return `<li>${entityLink(graph, otherId)} ${confidenceTag(edge.confidence)}${
                text
                  ? `<p>${escapeMarkup(text.note)}</p>${citations(edge.id, text.sources, quotations[edge.id])}`
                  : ''
              }</li>`;
            })
            .join('')}</ul>`,
      )
      .join(''),
  );
}

/** A connection's sources, each with whether it was compared with the text; see src/details/CitationList.tsx. */
function citations(
  linkId: string,
  sources: readonly Citation[],
  passages: Quotations[string] = {},
): string {
  const items = sources.map((source, index) => {
    const { status, label } = checkMark(source);
    const text = citationText(source);
    const quoted = passages[text];
    const citation = quoted
      ? quotedCitation(passageId(linkId, index), text, quoted)
      : `<cite>${escapeMarkup(text)}</cite>`;
    return `<li>${citation} <span class="check check-${status}">${escapeMarkup(label)}</span></li>`;
  });
  return `<ul class="citations">${items.join('')}</ul>`;
}

/** A citation that opens the passages it refers to; see src/quotations/QuotedCitation.tsx. */
function quotedCitation(id: string, citation: string, passages: readonly Quotation[]): string {
  const target = escapeMarkup(id);
  const source = escapeMarkup(citation);
  return `<button type="button" class="passage-button" popovertarget="${target}"><cite>${source}</cite><span class="passage-mark" aria-hidden="true">❞</span><span class="visually-hidden">, ${SHOW_PASSAGE_LABEL}</span></button><div id="${target}" popover class="passage" role="group" aria-label="${source}"><p class="passage-source">${source}</p>${passages.map(passageText).join('')}</div>`;
}

function passageText(passage: Quotation): string {
  const { text, translation, language, place, link } = passage;
  const original = `<blockquote lang="${escapeMarkup(language)}"${translation ? ' class="passage-original"' : ''}>${escapeMarkup(text)}</blockquote>`;
  const caption = [
    ...[place, creditOf(passage)].filter(Boolean).map(escapeMarkup),
    ...(link ? [`<a href="${escapeMarkup(link)}">${CONTEXT_LINK_LABEL}</a>`] : []),
  ].join(' · ');
  return `<figure>${translation ? `<blockquote>${escapeMarkup(translation)}</blockquote>` : ''}${original}<figcaption>${caption}</figcaption></figure>`;
}

/** How sure a link is; the hidden part is for screen readers, since the word alone would run on from the name. */
function confidenceTag(confidence: Confidence): string {
  return `<span class="confidence"><span class="visually-hidden">, certainty: </span>${CONFIDENCE_STYLES[confidence].label}</span>`;
}

function conceptLinks(
  { graph, details }: Site,
  heading: string,
  groups: ConceptLinkGroup[],
): string {
  if (groups.length === 0) return '';
  return section(
    heading,
    groups
      .map(
        (group) =>
          `<h3>${escapeMarkup(group.label)}</h3><ul class="relations">${group.entries
            .map(({ otherId, link }) => {
              const text = details.conceptLinks[link.id];
              return `<li>${entityLink(graph, otherId)} ${confidenceTag(link.confidence)}${
                text ? `<p>${escapeMarkup(text.note)}</p>${citations(link.id, text.sources)}` : ''
              }</li>`;
            })
            .join('')}</ul>`,
      )
      .join(''),
  );
}

export function layout(
  { origin }: Site,
  {
    path: pagePath,
    image,
    title,
    description,
    type,
    bodyClass,
    main,
  }: {
    /** The page's own path, e.g. `/thinkers/plato/`. */
    path: string;
    /** Path of its link-preview image. */
    image: string;
    title: string;
    description: string;
    type: 'article' | 'website';
    /** For a page laid out unlike the others. */
    bodyClass?: string;
    main: string;
  },
): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeMarkup(`${title} · ${SITE_NAME}`)}</title>
${previewTags({ origin, path: pagePath, image, title, description, type })}
${ICON_TAGS}
<script src="${DISPLAY_SCRIPT_PATH}"></script>
<script defer src="${PAGE_TOOLS_SCRIPT_PATH}"></script>
<link rel="stylesheet" href="/display.css">
<link rel="stylesheet" href="/pages.css">
</head>
<body${bodyClass ? ` class="${bodyClass}"` : ''}>
${siteHeader(pagePath)}
<main id="content" tabindex="-1">
${main}
</main>
</body>
</html>
`;
}

/** What stands atop the page at `currentPath`. */
export function siteHeader(currentPath: string): string {
  return `<a class="skip-link" href="#content">Skip to content</a>
<header class="site-header"><a class="site-name" href="/">${SITE_NAME}</a>${siteNav(currentPath)}</header>`;
}

const NAV_LINKS = [
  { path: INDEX_PAGE_PATH, label: 'All thinkers' },
  { path: STATS_PAGE_PATH, label: 'Stats' },
  { path: GAMES_PAGE_PATH, label: 'Games' },
  { path: ABOUT_PAGE_PATH, label: 'About' },
];

/** The links atop every page. The buttons open dialogs, and stay hidden without their scripts. */
function siteNav(currentPath: string): string {
  const links = NAV_LINKS.map(
    ({ path, label }) =>
      `<a href="${path}"${path === currentPath ? ' aria-current="page"' : ''}>${label}</a>`,
  );
  return `<nav aria-label="Site">${links.join('')}<button type="button" class="link-button" data-display-options aria-haspopup="dialog" hidden>Accessibility</button><button type="button" class="link-button" data-report="bug" aria-haspopup="dialog" data-needs-script hidden>Report a bug</button></nav>`;
}

interface PreviewInfo {
  origin: string;
  path: string;
  image: string;
  title: string;
  description: string;
  type: 'article' | 'website';
}

/** What search results and link previews show for a page: description, Open Graph and canonical tags. */
function previewTags({
  origin,
  path: pagePath,
  image,
  title,
  description,
  type,
}: PreviewInfo): string {
  const safeDescription = escapeMarkup(description);
  const url = escapeMarkup(origin + pagePath);
  return `<meta name="description" content="${safeDescription}">
<meta property="og:site_name" content="${SITE_NAME}">
<meta property="og:title" content="${escapeMarkup(title)}">
<meta property="og:description" content="${safeDescription}">
<meta property="og:type" content="${type}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${escapeMarkup(origin + image)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${url}">`;
}

/** The same tags for the map itself, added to its index.html by vite.config.ts. */
export function mapPreviewTags(origin: string, graph: Graph): string {
  return previewTags({
    origin,
    path: '/',
    image: sitePreviewImage(graph),
    title: SITE_NAME,
    description: MAP_DESCRIPTION,
    type: 'website',
  });
}

/** The same tags for the games, added to games/index.html by vite.config.ts. */
export function gamesPreviewTags(origin: string, graph: Graph): string {
  return previewTags({
    origin,
    path: GAMES_PAGE_PATH,
    image: sitePreviewImage(graph),
    title: 'Games',
    description:
      'Connect two thinkers, guess who they are from a few clues, put them in order, pin their birthplaces on a map or take a quiz, with a new challenge every day.',
    type: 'website',
  });
}

export function section(heading: string, body: string): string {
  return `<section><h2>${escapeMarkup(heading)}</h2>${body}</section>\n`;
}

function fact(term: string, html: string): string {
  return `<dt>${term}</dt><dd>${html}</dd>`;
}

/** What a reader can do with an entry. The buttons need src/pageTools.ts, so they are hidden until it runs. */
function entryActions(kind: EntityKind, id: string, name: string): string {
  const button = (report: ReportKind) =>
    `<button type="button" class="link-button" data-report="${report}" aria-haspopup="dialog">${REPORT_TITLES[report]}</button>`;
  return `<div class="entry-actions" data-entry="${kind}/${id}" data-entry-name="${escapeMarkup(name)}" data-needs-script hidden><button type="button" class="favorite-button" data-favorite aria-pressed="false">Favorite</button><button type="button" class="link-button" data-listen hidden>Listen</button><button type="button" class="link-button" data-cite aria-haspopup="dialog">Cite</button>${button('addition')}${button('problem')}</div>`;
}

/** What the entry's connections rest on; see src/details/SourcingNote.tsx. */
function sourcingNote(
  { graph, details }: Site,
  kind: EntityKind,
  id: string,
  name: string,
): string {
  const { edges, conceptLinks } = lookupOf(graph);
  const sourcing = sourcingOf(id, edges.get(id) ?? [], conceptLinks.get(id) ?? [], details);
  if (!sourcing) return '';
  const improve =
    sourcing.share < 1
      ? ' <button type="button" class="link-button" data-report="addition" aria-haspopup="dialog" data-needs-script hidden>Suggest a better source</button>'
      : '';
  return `<p class="sourcing" data-entry="${kind}/${id}" data-entry-name="${escapeMarkup(name)}"><span class="sourcing-share" aria-hidden="true"><span style="width:${Math.round(sourcing.share * 100)}%"></span></span>${escapeMarkup(sourcing.text)}${improve}<br>${escapeMarkup(sourcing.checks)} <button type="button" class="link-button" data-report="check" aria-haspopup="dialog" data-needs-script hidden>${REPORT_TITLES.check}</button> · <a href="${ABOUT_PAGE_PATH}#criteria-checked">What this means</a></p>\n`;
}

function mapLink(kind: EntityKind, id: string, name: string): string {
  return `<p><a class="map-link" href="/${toHash({ kind, id })}">See ${escapeMarkup(name)} on the map</a></p>`;
}

/** A link to a thinker's, school's or concept's page; plain text if the ID is unknown. */
export function entityLink(graph: Graph, id: string): string {
  const thinker = lookupOf(graph).thinkers.get(id);
  if (thinker) return `<a href="${thinkerPagePath(id)}">${escapeMarkup(thinker.name)}</a>`;
  const school = lookupOf(graph).schools.get(id);
  if (school) return `<a href="${schoolPagePath(id)}">${escapeMarkup(school.name)}</a>`;
  const concept = lookupOf(graph).concepts.get(id);
  if (concept) return `<a href="${conceptPagePath(id)}">${escapeMarkup(concept.name)}</a>`;
  return escapeMarkup(id);
}

/** The year a thinker is listed by: birth, else floruit, else death. */
function sortYear(thinker: MapThinker): number {
  return (thinker.born ?? thinker.floruit ?? thinker.died)?.year ?? Number.POSITIVE_INFINITY;
}

function compareNames(left: string, right: string): number {
  // A fixed locale, so the generated pages are the same on every machine.
  return left.localeCompare(right, 'en');
}

/** A portrait's licence as credits name it, linked to its deed when it has one. */
function licenseMarkup(license: ImageLicense): string {
  const label = escapeMarkup(licenseLabel(license));
  const deed = licenseUrl(license);
  return deed ? `<a href="${escapeMarkup(deed)}" rel="license">${label}</a>` : label;
}
