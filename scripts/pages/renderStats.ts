/** The Stats page: counts and records of what the map holds, from the plain to the oddly specific. */
import type { Graph, GraphEdge, RelationType } from '../../src/data/schema.ts';
import { kindLabel } from '../../src/format/kind.ts';
import { CONFIDENCE_STYLES } from '../../src/map/theme.ts';
import { STATS_PAGE_PATH } from '../../src/textPages.ts';
import { escapeMarkup } from '../markup.ts';
import { familyName, givenName, hasFamilyNameFirst } from './names.ts';
import { entityLink, layout, section, SITE_PREVIEW_PATH, type Site } from './render.ts';
import {
  ageAtDeath,
  birthplaces,
  centuryOf,
  longestTeachingLine,
  mutualCritics,
  reachAcrossTime,
  relationsBetweenPeople,
  stepsFrom,
  tally,
  tallyBothWays,
  tallySide,
  type Tally,
} from './stats.ts';

const TOP_COUNT = 10;
/** More joint winners than this are only counted, not all named. */
const MAX_WINNERS_NAMED = 3;
const LONG_DEAD_YEARS = 1000;
/** John as other languages write it, in names spelled as the data spells them. */
const JOHNS: ReadonlySet<string> = new Set([
  'Giovanni',
  'Hans',
  'Ian',
  'Ivan',
  'Jan',
  'Jean',
  'Johan',
  'Johann',
  'Johannes',
  'John',
  'Juan',
  'Seán',
  'Sean',
  'Yahya',
]);

const RELATION_NAMES: Record<RelationType, string> = {
  influenced_by: 'Influence',
  critiqued: 'Criticism',
  collaborated: 'Collaboration',
  studied_under: 'Teaching',
  debated: 'Debate',
};

interface Figure {
  label: string;
  value: string;
}

/** One place in a ranking. */
interface Entry {
  /** Written only for the few entries shown: finding a page's name walks the whole graph. */
  markup: () => string;
  /** What it is ranked by; equal values share a place. */
  value: number;
  /** The value in words, such as `17 students`. */
  detail: string;
}

/** A question with its answer and the runners-up, best first. */
interface Ranking {
  question: string;
  note?: string;
  entries: Entry[];
}

export function renderStatsPage(site: Site): string {
  const { graph } = site;
  const relations = relationsBetweenPeople(graph);
  return layout(site, {
    path: STATS_PAGE_PATH,
    image: SITE_PREVIEW_PATH,
    title: 'Stats',
    description: `Who taught, influenced and criticized the most, the commonest names, the cities with the most thinkers and other figures from Philosomap’s ${formatCount(graph.thinkers.length)} thinkers.`,
    type: 'website',
    main: `<h1>Stats</h1>
<p>Figures from the <a href="/">map</a>, from the plain to the oddly specific, just for the sake of it. They count what has been entered so far, so they say as much about the map as about history.</p>
${section('The big numbers', figureGrid(bigNumbers(site)))}${section('Connections by type', figureGrid(connectionTypes(graph)))}${section('Connections by certainty', figureGrid(connectionCertainty(graph)))}${section('Records', rankingList(connectionRecords(graph, relations)))}${section('Names', rankingList(nameRecords(graph)))}${section('Places', rankingList(placeRecords(graph)))}${section('Times and lives', rankingList(timeRecords(graph)))}${section('Schools and ideas', rankingList(ideaRecords(graph)))}${section('Oddly specific', rankingList(oddRecords(graph, relations)) + figureGrid(oddNumbers(graph, relations)) + teachingLine(graph, relations))}`,
  });
}

function bigNumbers({ graph, details }: Site): Figure[] {
  const { thinkers } = graph;
  const sources = Object.values(details.edges).flatMap((edge) => edge.sources);
  const countries = thinkers.map(({ origin }) => origin?.modern_country);
  return [
    figure('Thinkers', thinkers.length),
    figure('Schools', graph.schools.length),
    figure('Concepts', graph.concepts.length),
    figure('Connections', graph.edges.length),
    figure('Eras', graph.eras.length),
    figure('Countries of birth, as they are today', tally(countries).length),
    figure('Birthplaces', birthplaces(thinkers).length),
    figure('Portraits', thinkers.filter(({ image }) => image).length),
    figure('Different sources cited', new Set(sources).size),
  ];
}

function connectionTypes({ edges }: Graph): Figure[] {
  return tally(edges.map(({ type }) => type)).map(({ key, count }) =>
    shareFigure(RELATION_NAMES[key as RelationType], count, edges.length),
  );
}

function connectionCertainty({ edges }: Graph): Figure[] {
  return tally(edges.map(({ confidence }) => CONFIDENCE_STYLES[confidence].label)).map(
    ({ key, count }) => shareFigure(key, count, edges.length),
  );
}

function connectionRecords(graph: Graph, relations: GraphEdge[]): Ranking[] {
  const side = (
    question: string,
    type: RelationType,
    end: 'source' | 'target',
    noun: string,
    nouns = `${noun}s`,
  ) => entityRanking(graph, question, tallySide(relations, type, end), noun, nouns);
  return [
    entityRanking(graph, 'Most connections overall', connectionTally(relations), 'connection'),
    side('Most teachers', 'studied_under', 'source', 'teacher'),
    side('Taught the most people', 'studied_under', 'target', 'student'),
    side('Influenced the most people', 'influenced_by', 'target', 'person', 'people'),
    side('Most influences', 'influenced_by', 'source', 'influence'),
    side('Most collaborations', 'collaborated', 'source', 'collaboration'),
    side('Most debates', 'debated', 'source', 'debate'),
    side('Most critics', 'critiqued', 'target', 'critic'),
    side('Criticized the most people', 'critiqued', 'source', 'person', 'people'),
  ];
}

function nameRecords(graph: Graph): Ranking[] {
  const { thinkers } = graph;
  const given = thinkers.map(givenName);
  const elsewhere = thinkers.filter((thinker) => !hasFamilyNameFirst(thinker));
  const lengths = thinkers.map((thinker) => ({ thinker, length: [...thinker.name].length }));
  return [
    {
      ...textRanking('Most common first name', tally(given), 'person', 'people'),
      note: 'Leaves out East Asian names, where given names seldom repeat.',
    },
    {
      ...textRanking('Most common surname', tally(thinkers.map(familyName)), 'person', 'people'),
      note: 'As spelled here, so names that only look alike in our letters count as one. Leaves out Japanese names, which appear in either order.',
    },
    textRanking(
      'Most common surname outside China, Korea and Vietnam',
      tally(elsewhere.map(familyName)),
      'person',
      'people',
    ),
    textRanking(
      'Most common spelling of John',
      tally(given.filter((name) => name !== undefined && JOHNS.has(name))),
      'person',
      'people',
    ),
    textRanking(
      'Most common first letter',
      tally(thinkers.map(({ name }) => name.normalize('NFD')[0]!.toUpperCase())),
      'name',
    ),
    {
      question: 'Longest name',
      entries: lengths
        .sort((left, right) => right.length - left.length)
        .map(({ thinker, length }) => ({
          markup: () => entityLink(graph, thinker.id),
          value: length,
          detail: `${length} characters`,
        })),
    },
  ];
}

function placeRecords(graph: Graph): Ranking[] {
  const { thinkers } = graph;
  const located = thinkers
    .flatMap(({ id, origin }) =>
      origin?.coordinates ? [{ id, place: origin.place, latitude: origin.coordinates.lat }] : [],
    )
    .sort((left, right) => right.latitude - left.latitude);
  const byLatitude = (question: string, ordered: typeof located): Ranking => ({
    question,
    entries: ordered.map(({ id, place, latitude }) => ({
      markup: () => `${entityLink(graph, id)}, ${escapeMarkup(place)}`,
      value: latitude,
      detail: `${Math.abs(latitude).toFixed(1)}° ${latitude < 0 ? 'south' : 'north'}`,
    })),
  });
  return [
    textRanking(
      'City with the most thinkers',
      birthplaces(thinkers).map(({ name, thinkers: born }) => ({ key: name, count: born.length })),
      'thinker',
    ),
    {
      ...textRanking(
        'Nation with the most thinkers',
        tally(thinkers.map(({ origin }) => origin?.modern_country)),
        'thinker',
      ),
      note: 'By birthplace, in the country it is part of today.',
    },
    byLatitude('Born furthest north', located),
    byLatitude('Born furthest south', located.toReversed()),
  ];
}

function timeRecords(graph: Graph): Ranking[] {
  const people = graph.thinkers.filter(({ kind }) => kind !== 'band');
  const births = people.flatMap(({ born }) => born ?? []);
  const deaths = people.flatMap(({ died }) => died ?? []);
  const exactYears = (dates: typeof births) =>
    tally(dates.filter(({ circa }) => !circa).map(({ year }) => yearLabel(year)));
  const ages = people
    .flatMap((thinker) => {
      const age = ageAtDeath(thinker);
      return age === undefined ? [] : [{ key: thinker.id, count: age }];
    })
    .sort((left, right) => right.count - left.count || left.key.localeCompare(right.key, 'en'));
  return [
    textRanking(
      'Era with the most thinkers',
      tally(people.map(({ eras }) => graph.eras.find(({ id }) => id === eras[0])?.name)),
      'thinker',
    ),
    textRanking(
      'Century with the most births',
      tally(births.map(({ year }) => centuryLabel(centuryOf(year)))),
      'birth',
    ),
    textRanking('Year with the most births', exactYears(births), 'birth'),
    textRanking('Year with the most deaths', exactYears(deaths), 'death'),
    {
      ...entityRanking(graph, 'Longest life', ages, 'year'),
      note: 'By the dates tradition gives, for the earliest of them.',
    },
    entityRanking(graph, 'Shortest life', ages.toReversed(), 'year'),
  ];
}

function ideaRecords(graph: Graph): Ranking[] {
  const { thinkers, conceptLinks } = graph;
  return [
    entityRanking(
      graph,
      'School with the most thinkers',
      tally(thinkers.flatMap(({ schools }) => schools)),
      'thinker',
    ),
    entityRanking(
      graph,
      'Concept with the most thinkers',
      tally(conceptLinks.map(({ concept }) => concept)),
      'thinker',
    ),
    textRanking(
      'Most common field',
      tally(thinkers.flatMap(({ fields }) => fields.map(sentenceCase))),
      'thinker',
    ),
    textRanking(
      'Most common calling',
      tally(thinkers.map(({ kind }) => kindLabel(kind))),
      'thinker',
    ),
  ];
}

function oddRecords(graph: Graph, relations: GraphEdge[]): Ranking[] {
  const critics = new Set(tallySide(relations, 'critiqued', 'source').map(({ key }) => key));
  const reaches = reachAcrossTime(graph, 'influenced_by');
  return [
    entityRanking(
      graph,
      'Most criticized without ever criticizing anyone',
      tallySide(relations, 'critiqued', 'target').filter(({ key }) => !critics.has(key)),
      'critic',
    ),
    entityRanking(
      graph,
      'Criticized the most people who had influenced them',
      tallyBothWays(relations, 'influenced_by', 'critiqued'),
      'person',
      'people',
    ),
    entityRanking(
      graph,
      'Most critics criticized back',
      tally(mutualCritics(relations).flat()),
      'critic',
    ),
    {
      question: 'Longest wait to influence someone',
      note: 'From the death of one to the birth of the other.',
      entries: reaches.map(({ from, to, years }) => ({
        markup: () => `${entityLink(graph, from)} to ${entityLink(graph, to)}`,
        value: years,
        detail: plural(years, 'year'),
      })),
    },
    entityRanking(
      graph,
      'Most other names',
      graph.thinkers
        .map(({ id, alt_names }) => ({ key: id, count: alt_names.length }))
        .sort((left, right) => right.count - left.count),
      'other name',
    ),
  ];
}

function oddNumbers(graph: Graph, relations: GraphEdge[]): Figure[] {
  const { thinkers } = graph;
  const connections = connectionTally(relations);
  const centre = connections[0];
  const steps = centre ? [...stepsFrom(relations, centre.key).values()] : [];
  const centreName = thinkers.find(({ id }) => id === centre?.key)?.name;
  const names = new Map(thinkers.map((thinker) => [thinker.id, givenName(thinker)]));
  const ages = thinkers.flatMap((thinker) => ageAtDeath(thinker) ?? []);
  const isJohn = (id: string) => names.get(id) === 'John';
  const fromCentre = centreName
    ? [
        figure(
          `Average steps from ${centreName} to everyone else`,
          (sum(steps) / Math.max(steps.length - 1, 1)).toFixed(1),
        ),
        figure(`Most steps from ${centreName} to anyone`, Math.max(...steps)),
        figure(`Thinkers with no path to ${centreName} at all`, thinkers.length - steps.length),
      ]
    : [];
  return [
    ...fromCentre,
    figure('Pairs who criticized each other', mutualCritics(relations).length),
    figure(
      `Criticisms of someone over ${formatCount(LONG_DEAD_YEARS)} years dead`,
      reachAcrossTime(graph, 'critiqued').filter(({ years }) => years > LONG_DEAD_YEARS).length,
    ),
    figure(
      'Connections between two people called John',
      relations.filter(({ source, target }) => isJohn(source) && isJohn(target)).length,
    ),
    figure(
      'Thinkers with a single connection',
      connections.filter(({ count }) => count === 1).length,
    ),
    figure('Nobel laureates', thinkers.filter(({ nobel }) => nobel?.won.length).length),
    ...(ages.length > 0
      ? [figure('Average age at death', (sum(ages) / ages.length).toFixed(1))]
      : []),
  ];
}

function teachingLine(graph: Graph, relations: GraphEdge[]): string {
  const line = longestTeachingLine(relations);
  if (line.length === 0) return '';
  return `<h3>Longest line of teachers and students</h3><p>${plural(line.length, 'thinker')}, each the student of the one before: ${line.map((id) => entityLink(graph, id)).join(' → ')}.</p>`;
}

/** How many relations each thinker has, of any type and on either side. */
function connectionTally(relations: GraphEdge[]): Tally[] {
  return tally(relations.flatMap(({ source, target }) => [source, target]));
}

/** Ranks thinkers, schools or concepts, each linked to its page. */
function entityRanking(
  graph: Graph,
  question: string,
  tallies: Tally[],
  noun: string,
  nouns = `${noun}s`,
): Ranking {
  return {
    question,
    entries: tallies.map(({ key, count }) => ({
      markup: () => entityLink(graph, key),
      value: count,
      detail: plural(count, noun, nouns),
    })),
  };
}

/** Ranks things without a page, such as names and cities. */
function textRanking(
  question: string,
  tallies: Tally[],
  noun: string,
  nouns = `${noun}s`,
): Ranking {
  return {
    question,
    entries: tallies.map(({ key, count }) => ({
      markup: () => escapeMarkup(key),
      value: count,
      detail: plural(count, noun, nouns),
    })),
  };
}

function figureGrid(figures: Figure[]): string {
  return `<dl class="figures">${figures
    .map(({ label, value }) => `<div><dt>${escapeMarkup(label)}</dt><dd>${value}</dd></div>`)
    .join('')}</dl>`;
}

function rankingList(rankings: Ranking[]): string {
  return rankings
    .filter(({ entries }) => entries.length > 0)
    .map(rankingBlock)
    .join('');
}

function rankingBlock({ question, note, entries }: Ranking): string {
  const best = entries[0]!;
  const winners = entries.filter(({ value }) => value === best.value);
  const named = winners.slice(0, MAX_WINNERS_NAMED).map(({ markup }) => markup());
  const others = winners.length - named.length;
  const answer = [...named, ...(others > 0 ? [plural(others, 'other')] : [])].join(
    ' <span class="joint">and</span> ',
  );
  const top = entries.slice(0, TOP_COUNT);
  return `<div class="record"><h3>${escapeMarkup(question)}</h3><p class="record-answer">${answer} <span class="record-value">${best.detail}</span></p>${note ? `<p class="record-note">${escapeMarkup(note)}</p>` : ''}${
    top.length > 1
      ? `<details><summary>Top ${top.length}</summary><ol>${top
          .map(
            ({ markup, value, detail }) =>
              // Equal values share a place, as in 1, 2, 2, 4.
              `<li value="${top.findIndex((entry) => entry.value === value) + 1}">${markup()} <span class="record-value">${detail}</span></li>`,
          )
          .join('')}</ol></details>`
      : ''
  }</div>`;
}

function figure(label: string, value: number | string): Figure {
  return { label, value: typeof value === 'number' ? formatCount(value) : value };
}

function shareFigure(label: string, count: number, total: number): Figure {
  const percent = ((count / total) * 100).toFixed(1);
  return { label, value: `${formatCount(count)} <span class="share">${percent}%</span>` };
}

function plural(count: number, noun: string, nouns = `${noun}s`): string {
  return `${formatCount(count)} ${count === 1 ? noun : nouns}`;
}

function formatCount(count: number): string {
  return count.toLocaleString('en');
}

function sum(numbers: readonly number[]): number {
  return numbers.reduce((total, number) => total + number, 0);
}

/** "Philosophy of mind" for `philosophy-of-mind`. */
function sentenceCase(slug: string): string {
  return slug[0]!.toUpperCase() + slug.slice(1).replaceAll('-', ' ');
}

function yearLabel(year: number): string {
  return year < 0 ? `${-year} BCE` : String(year);
}

/** "19th century", "4th century BCE". */
function centuryLabel(century: number): string {
  const number = Math.abs(century);
  const lastTwo = number % 100;
  const suffix =
    lastTwo >= 11 && lastTwo <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[number % 10] ?? 'th');
  return `${number}${suffix} century${century < 0 ? ' BCE' : ''}`;
}
