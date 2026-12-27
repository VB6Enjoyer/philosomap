/**
 * The images link previews show for each page: the thinker's initials in their
 * era colour beside their name, dates and summary. Drawn as SVG here and
 * turned into PNG by `render.ts`, since link previews do not show SVG.
 */
import type { Site } from '../pages/render.ts';
import type { ConceptRole } from '../../src/data/schema.ts';

/** What a card is drawn from; cards need no address. */
type SiteData = Pick<Site, 'graph' | 'details'>;
import { escapeMarkup } from '../markup.ts';
import { formatCount } from '../../src/format/count.ts';
import { formatLifespan } from '../../src/format/dates.ts';
import { initials } from '../../src/map/avatar.ts';
import { BACKGROUND_COLOR, CONCEPT_COLOR, LABEL_COLOR, eraColor } from '../../src/map/theme.ts';

export interface PreviewCard {
  title: string;
  subtitle?: string;
  meta: string;
  text: string;
  /** Initials shown in the disc. */
  badge: string;
  color: string;
}

/** The size Open Graph and Twitter's large card expect. */
export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;
/** The family name of the font files `render.ts` loads. */
export const CARD_FONT_FAMILY = 'Noto Serif';

const MUTED_COLOR = '#9aa0aa';
const ACCENT_COLOR = '#e0b84f';
const DISC = { x: 230, y: 300, radius: 150 };
const TEXT_LEFT = 440;
/**
 * Characters per line, from Noto Serif's average glyph width at each size so
 * lines stay inside the 700 px right of the disc. resvg does not wrap text.
 */
const TITLE = { size: 62, lineHeight: 72, charsPerLine: 19, maxLines: 3 };
const SUBTITLE = { size: 32, lineHeight: 46 };
const META = { size: 26, lineHeight: 40 };
const BODY = { size: 27, lineHeight: 38, charsPerLine: 46, maxLines: 4 };
const FOOTER_BASELINE = 580;
/** Thinkers named on a concept card; more would overflow its one meta line. */
const MAX_CARD_THINKERS = 2;
/** Roles named on a concept card: those behind the idea, not its critics or later adopters. */
const CARD_ROLES: ReadonlySet<ConceptRole> = new Set(['originated', 'developed']);

export function thinkerCard({ graph, details }: SiteData, id: string): PreviewCard {
  const thinker = graph.thinkers.find((candidate) => candidate.id === id);
  const text = details.thinkers[id];
  if (!thinker || !text) throw new Error(`No thinker "${id}" to draw a card for`);
  const eraIndex = graph.eras.findIndex((era) => era.id === thinker.eras[0]);
  const eraName = graph.eras[eraIndex]?.name ?? thinker.eras[0] ?? '';
  const schoolNames = thinker.schools.map(
    (school) => graph.schools.find((known) => known.id === school)?.name ?? school,
  );
  return {
    title: thinker.name,
    subtitle: formatLifespan(thinker),
    meta: [eraName, ...schoolNames].join(' · '),
    text: text.summary,
    badge: initials(thinker.name),
    color: eraColor(Math.max(eraIndex, 0)),
  };
}

export function schoolCard({ graph, details }: SiteData, id: string): PreviewCard {
  const school = graph.schools.find((candidate) => candidate.id === id);
  const text = details.schools[id];
  if (!school || !text) throw new Error(`No school "${id}" to draw a card for`);
  const eraIndex = graph.eras.findIndex((era) => era.id === school.eras[0]);
  const eraNames = school.eras.map(
    (era) => graph.eras.find((known) => known.id === era)?.name ?? era,
  );
  return {
    title: school.name,
    meta: ['School', ...eraNames].join(' · '),
    text: text.summary,
    badge: initials(school.name),
    color: eraColor(Math.max(eraIndex, 0)),
  };
}

export function conceptCard({ graph, details }: SiteData, id: string): PreviewCard {
  const concept = graph.concepts.find((candidate) => candidate.id === id);
  const text = details.concepts[id];
  if (!concept || !text) throw new Error(`No concept "${id}" to draw a card for`);
  const thinkerNames = graph.conceptLinks
    .filter((link) => link.concept === id && CARD_ROLES.has(link.role))
    .slice(0, MAX_CARD_THINKERS)
    .map(
      (link) => graph.thinkers.find((thinker) => thinker.id === link.thinker)?.name ?? link.thinker,
    );
  return {
    title: concept.name,
    meta: ['Concept', ...thinkerNames].join(' · '),
    text: text.summary,
    badge: initials(concept.name),
    color: CONCEPT_COLOR,
  };
}

/** Counts on the site's card are rounded down to this, so a copy kept elsewhere stays true as the map grows. */
const COUNT_STEP = 100;

function roundedCount(count: number): string {
  if (count < COUNT_STEP) return String(count);
  return `${formatCount(Math.floor(count / COUNT_STEP) * COUNT_STEP)}+`;
}

/** The card for the map itself, the index and the About page. */
export function siteCard({ graph }: SiteData): PreviewCard {
  return {
    title: 'Philosomap',
    subtitle: 'A map of human thought',
    meta: 'Who taught, influenced and criticized whom',
    text: `${roundedCount(graph.thinkers.length)} thinkers and ${roundedCount(graph.edges.length)} relations, from the Presocratics to today, with notes and sources for every link.`,
    badge: 'Φ',
    color: eraColor(1),
  };
}

export function cardSvg(card: PreviewCard): string {
  const lines: string[] = [];
  let baseline = 0;
  const add = (text: string, style: { size: number }, fill: string, weight = 'normal') => {
    lines.push(
      `<text x="${TEXT_LEFT}" y="${baseline}" font-size="${style.size}" font-weight="${weight}" fill="${fill}">${escapeMarkup(text)}</text>`,
    );
  };

  const titleLines = wrapLines(card.title, TITLE.charsPerLine, TITLE.maxLines);
  // A name on a third line takes one of the summary's, so the text stays clear of the footer.
  const bodyLines = wrapLines(
    card.text,
    BODY.charsPerLine,
    BODY.maxLines - Math.max(0, titleLines.length - 2),
  );
  const blockHeight =
    titleLines.length * TITLE.lineHeight +
    (card.subtitle ? SUBTITLE.lineHeight : 0) +
    META.lineHeight +
    16 +
    bodyLines.length * BODY.lineHeight;
  // Centre the text block on the disc, keeping it clear of the footer.
  baseline = Math.max(70, DISC.y - blockHeight / 2) + TITLE.size * 0.8;

  for (const line of titleLines) {
    add(line, TITLE, LABEL_COLOR, 'bold');
    baseline += TITLE.lineHeight;
  }
  baseline += 4;
  if (card.subtitle) {
    add(card.subtitle, SUBTITLE, MUTED_COLOR);
    baseline += SUBTITLE.lineHeight;
  }
  add(card.meta, META, ACCENT_COLOR);
  baseline += META.lineHeight + 16;
  for (const line of bodyLines) {
    add(line, BODY, LABEL_COLOR);
    baseline += BODY.lineHeight;
  }

  const badgeSize = card.badge.length > 1 ? 112 : 136;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}" font-family="${CARD_FONT_FAMILY}">
<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="${BACKGROUND_COLOR}"/>
<rect width="12" height="${CARD_HEIGHT}" fill="${escapeMarkup(card.color)}"/>
<circle cx="${DISC.x}" cy="${DISC.y}" r="${DISC.radius}" fill="${escapeMarkup(card.color)}"/>
<text x="${DISC.x}" y="${DISC.y}" dy="0.35em" text-anchor="middle" font-size="${badgeSize}" fill="#ffffff">${escapeMarkup(card.badge)}</text>
${lines.join('\n')}
<text x="${TEXT_LEFT}" y="${FOOTER_BASELINE}" font-size="28" fill="${MUTED_COLOR}">Philosomap</text>
</svg>
`;
}

/**
 * Breaks text at spaces into at most `maxLines` lines of at most `maxChars`
 * characters. When it does not fit, the last line ends with an ellipsis.
 */
export function wrapLines(text: string, maxChars: number, maxLines: number): string[] {
  const lines: string[] = [];
  let current = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = current ? `${current} ${word}` : word;
    if (Array.from(candidate).length <= maxChars) {
      current = candidate;
      continue;
    }
    if (current) lines.push(current);
    current = word;
    if (lines.length === maxLines) break;
  }
  if (lines.length < maxLines && current) {
    lines.push(current);
    current = '';
  }
  const truncated = current !== '' || lines.some((line) => Array.from(line).length > maxChars);
  const kept = lines.slice(0, maxLines).map((line) => fitLine(line, maxChars));
  if (truncated && kept.length > 0) {
    const last = kept.length - 1;
    kept[last] = `${fitLine(kept[last] ?? '', maxChars - 1).replace(/[\s.,;:]+$/, '')}…`;
  }
  return kept;
}

function fitLine(line: string, maxChars: number): string {
  const characters = Array.from(line);
  return characters.length <= maxChars ? line : characters.slice(0, maxChars).join('');
}
