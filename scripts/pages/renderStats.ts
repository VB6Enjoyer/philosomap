/** The Stats page: counts and records of what the map holds, from the plain to the oddly specific. */
import { citationText, countChecks } from '../../src/data/citation.ts';
import { countryOf } from '../../src/data/country.ts';
import type { Graph, GraphEdge, RelationType } from '../../src/data/schema.ts';
import { formatCount } from '../../src/format/count.ts';
import { kindLabel } from '../../src/format/kind.ts';
import { CONFIDENCE_STYLES } from '../../src/map/theme.ts';
import { STATS_PAGE_PATH } from '../../src/textPages.ts';
import { escapeMarkup } from '../markup.ts';
import { familyName, givenName, hasFamilyNameFirst } from './names.ts';
import { entityLink, layout, section, sitePreviewImage, type Site } from './render.ts';
import { relationCitations, restingOnWikipedia, sourceAuthor } from './sources.ts';
import {
  ageAtDeath,
  birthplaces,
  centuryOf,
  countriesInfluenced,
  criticisms,
  influences,
  longestTeachingLine,
  mostAliveYear,
  mutualCritics,
  nations,
  reachAcrossTime,
  relationsBetweenPeople,
  relationsPerPair,
  stepsFrom,
  tally,
  tallyBetweenGroups,
  tallyBothWays,
  tallySide,
  type PairTally,
  type Tally,
} from './stats.ts';
import {
  entityRanking,
  figure,
  figureGrid,
  nationTable,
  pairRanking,
  plural,
  rankingList,
  shareFigure,
  textRanking,
  type Figure,
  type Ranking,
} from './statsBlocks.ts';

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

const NATIONS_NOTE =
  '<p>How many thinkers each country has, and which of them has the most connections. Thinkers count where they were born, in the country the place belongs to today, even if it has changed hands since or they made their name elsewhere; those whose birthplace is unknown count by nationality.</p>';

const RELATION_NAMES: Record<RelationType, string> = {
  influenced_by: 'Influence',
  critiqued: 'Criticism',
  collaborated: 'Collaboration',
  studied_under: 'Teaching',
  debated: 'Debate',
};

export function renderStatsPage(site: Site): string {
  const { graph } = site;
  const relations = relationsBetweenPeople(graph);
  return layout(site, {
    path: STATS_PAGE_PATH,
    image: sitePreviewImage(graph),
    title: 'Stats',
    description: `Who taught, influenced and criticized the most, the commonest names, the cities with the most thinkers and other figures from Philosomap’s ${formatCount(graph.thinkers.length)} thinkers.`,
    type: 'website',
    main: `<h1>Stats</h1>
<p>Figures from the <a href="/">map</a>, from the plain to the oddly specific, just for the sake of it. They count what has been entered so far, so they say as much about the map as about history.</p>
${section('The big numbers', figureGrid(bigNumbers(site)))}${section('Connections by type', figureGrid(connectionTypes(graph)))}${section('Connections by certainty', figureGrid(connectionCertainty(graph)))}${section('Sources', figureGrid(sourceNumbers(site)) + rankingList(sourceRecords(site)))}${section('The network', figureGrid(networkNumbers(graph, relations)))}${section('Records', rankingList(connectionRecords(graph, relations)))}${section('Names', rankingList(nameRecords(graph)))}${section('Places', rankingList(placeRecords(graph, relations)))}${section('Nations', NATIONS_NOTE + nationTable(graph, nations(graph.thinkers, connectionTally(relations))))}${section('Times and lives', rankingList(timeRecords(graph)))}${section('Schools and ideas', rankingList(ideaRecords(graph, relations)))}${section('Oddly specific', rankingList(oddRecords(graph, relations)) + figureGrid(oddNumbers(graph, relations)) + teachingLine(graph, relations))}`,
  });
}

function bigNumbers({ graph }: Site): Figure[] {
  const { thinkers } = graph;
  return [
    figure('Thinkers', thinkers.length),
    figure('Schools', graph.schools.length),
    figure('Concepts', graph.concepts.length),
    figure('Connections', graph.edges.length),
    figure('Eras', graph.eras.length),
    figure('Countries, as they are today', tally(thinkers.map(countryOf)).length),
    figure('Birthplaces', birthplaces(thinkers).length),
    figure('Portraits', thinkers.filter(({ image }) => image).length),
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

function sourceNumbers({ graph, details }: Site): Figure[] {
  const texts = Object.values(details.edges);
  const wikipedia = restingOnWikipedia(graph, details);
  const citations = relationCitations(details);
  const checks = countChecks(citations);
  return [
    figure('Citations', citations.length),
    figure('Different sources cited', new Set(citations.map(citationText)).size),
    shareFigure(
      'Connections with two sources or more',
      texts.filter(({ sources }) => sources.length > 1).length,
      texts.length,
    ),
    shareFigure('Connections resting on Wikipedia alone', wikipedia.count, wikipedia.total),
    shareFigure('Citations checked against the text by a person', checks.person, citations.length),
    shareFigure('Citations checked against the text by AI', checks.ai, citations.length),
  ];
}

function sourceRecords({ details }: Site): Ranking[] {
  const authors = Object.values(details.edges).flatMap(({ sources }) =>
    sources.map((source) => sourceAuthor(citationText(source))),
  );
  return [
    {
      ...textRanking('Most cited author or reference work', tally(authors), 'citation'),
      note: 'Wikipedia stands in where a better source has yet to be found; the About page says more.',
    },
  ];
}

function networkNumbers(graph: Graph, relations: GraphEdge[]): Figure[] {
  const { thinkers } = graph;
  const counts = new Map(connectionTally(relations).map(({ key, count }) => [key, count]));
  const perThinker = thinkers.map(({ id }) => counts.get(id) ?? 0);
  const abroad = tallyBetweenGroups(influences(relations), countriesOf(graph));
  const located = sum(abroad.map(({ count }) => count));
  const crossing = sum(abroad.filter(({ from, to }) => from !== to).map(({ count }) => count));
  const cityOf = new Map(
    birthplaces(thinkers).flatMap((city) => city.thinkers.map((id) => [id, city] as const)),
  );
  const fromOneCity = relations.filter(
    ({ source, target }) => cityOf.has(source) && cityOf.get(source) === cityOf.get(target),
  );
  if (perThinker.length === 0) return [];
  return [
    figure('Average connections per thinker', (sum(perThinker) / perThinker.length).toFixed(1)),
    figure('Median connections per thinker', median(perThinker)),
    shareFigure('Influences that crossed a border', crossing, located),
    shareFigure('Connections between natives of one city', fromOneCity.length, relations.length),
  ];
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

function placeRecords(graph: Graph, relations: GraphEdge[]): Ranking[] {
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
      ...textRanking('Nation with the most thinkers', tally(thinkers.map(countryOf)), 'thinker'),
      note: 'By the country the birthplace is part of today, or by nationality where the birthplace is unknown.',
    },
    pairRanking(
      'Nation that influenced another the most',
      tallyBetweenGroups(influences(relations), countriesOf(graph)).filter(isBetweenTwo),
      'on',
      'influence',
      escapeMarkup,
    ),
    entityRanking(
      graph,
      'Influenced people from the most nations',
      countriesInfluenced(graph),
      'nation',
    ),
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

function ideaRecords(graph: Graph, relations: GraphEdge[]): Ranking[] {
  const { thinkers, conceptLinks } = graph;
  const schoolsOf = new Map(thinkers.map(({ id, schools }) => [id, schools]));
  const schoolCriticisms = tallyBetweenGroups(
    criticisms(relations),
    (id) => schoolsOf.get(id) ?? [],
  );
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
    entityRanking(
      graph,
      'Most criticized concept',
      tally(conceptLinks.filter(({ role }) => role === 'critiqued').map(({ concept }) => concept)),
      'critic',
    ),
    pairRanking(
      'School that criticized another the most',
      schoolCriticisms.filter(isBetweenTwo),
      'on',
      'criticism',
      (id) => entityLink(graph, id),
    ),
    entityRanking(
      graph,
      'School that quarrelled with itself the most',
      schoolCriticisms
        .filter((pair) => !isBetweenTwo(pair))
        .map(({ from, count }) => ({ key: from, count })),
      'criticism',
    ),
    pairRanking(
      'Era that influenced another the most',
      tallyBetweenGroups(influences(relations), firstEraNameOf(graph)).filter(isBetweenTwo),
      'on',
      'influence',
      escapeMarkup,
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
      'More critics than people they influenced',
      criticSurplus(relations),
      'more critic',
    ),
    pairRanking(
      'Most tangled relationship',
      relationsPerPair(relations),
      'with',
      'kind of connection',
      (id) => entityLink(graph, id),
      'kinds of connection',
    ),
    entityRanking(
      graph,
      'Worked in the most fields',
      graph.thinkers
        .map(({ id, fields }) => ({ key: id, count: fields.length }))
        .sort((left, right) => right.count - left.count),
      'field',
    ),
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
  const crowded = mostAliveYear(thinkers);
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
    ...(crowded
      ? [figure(`Most thinkers alive at once, in ${yearLabel(crowded.year)}`, crowded.count)]
      : []),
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

/** Thinkers by how many more people criticized than were influenced by them. */
function criticSurplus(relations: GraphEdge[]): Tally[] {
  const influenced = new Map(
    tallySide(relations, 'influenced_by', 'target').map(({ key, count }) => [key, count]),
  );
  return tallySide(relations, 'critiqued', 'target')
    .map(({ key, count }) => ({ key, count: count - (influenced.get(key) ?? 0) }))
    .filter(({ count }) => count > 0)
    .sort((left, right) => right.count - left.count);
}

function countriesOf({ thinkers }: Graph): (id: string) => string[] {
  const countries = new Map(thinkers.map((thinker) => [thinker.id, countryOf(thinker)]));
  return (id) => {
    const country = countries.get(id);
    return country ? [country] : [];
  };
}

/** The name of the era a thinker began in, as the only item of a list. */
function firstEraNameOf({ thinkers, eras }: Graph): (id: string) => string[] {
  const names = new Map(eras.map(({ id, name }) => [id, name]));
  const eraOf = new Map(thinkers.map(({ id, eras: own }) => [id, names.get(own[0]!) ?? own[0]!]));
  return (id) => [eraOf.get(id)!];
}

function isBetweenTwo({ from, to }: PairTally): boolean {
  return from !== to;
}

/** How many relations each thinker has, of any type and on either side. */
function connectionTally(relations: GraphEdge[]): Tally[] {
  return tally(relations.flatMap(({ source, target }) => [source, target]));
}

function median(numbers: readonly number[]): number {
  const ordered = [...numbers].sort((left, right) => left - right);
  const middle = Math.floor(ordered.length / 2);
  return ordered.length % 2 === 1
    ? ordered[middle]!
    : (ordered[middle - 1]! + ordered[middle]!) / 2;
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
