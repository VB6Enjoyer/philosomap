/** Works out the figures and rankings of the Stats page from the compiled graph. */
import { countryOf } from '../../src/data/country.ts';
import type { Graph, GraphEdge, MapThinker, RelationType } from '../../src/data/schema.ts';

/** Something counted, such as a thinker's ID or a city, and how many times. */
export interface Tally {
  key: string;
  count: number;
}

/** Counts each key, the most frequent first and equals in alphabetical order. */
export function tally(keys: Iterable<string | undefined>): Tally[] {
  const counts = new Map<string, number>();
  for (const key of keys) if (key !== undefined) counts.set(key, (counts.get(key) ?? 0) + 1);
  return [...counts]
    .map(([key, count]) => ({ key, count }))
    .sort(
      (left, right) =>
        // A fixed locale, so the generated page is the same on every machine.
        right.count - left.count || left.key.localeCompare(right.key, 'en'),
    );
}

/** The relations between two people, leaving out those of schools. */
export function relationsBetweenPeople(graph: Graph): GraphEdge[] {
  const people = new Set(graph.thinkers.map(({ id }) => id));
  return graph.edges.filter(({ source, target }) => people.has(source) && people.has(target));
}

/**
 * How many relations of a type each thinker has on one side: `source` is who
 * studied, was influenced or criticized; `target`, whom they learned from or
 * criticized. Types without a direction count on both.
 */
export function tallySide(
  edges: readonly GraphEdge[],
  type: RelationType,
  side: 'source' | 'target',
): Tally[] {
  return tally(
    edges
      .filter((edge) => edge.type === type)
      .flatMap((edge) => (edge.symmetric ? [edge.source, edge.target] : [edge[side]])),
  );
}

/** Pairs with a relation of `first` and one of `second` from the same thinker to the same other. */
export function tallyBothWays(
  edges: readonly GraphEdge[],
  first: RelationType,
  second: RelationType,
): Tally[] {
  const pairs = new Set(
    edges.filter(({ type }) => type === first).map(({ source, target }) => `${source} ${target}`),
  );
  return tally(
    edges
      .filter(({ type, source, target }) => type === second && pairs.has(`${source} ${target}`))
      .map(({ source }) => source),
  );
}

/** Each pair of thinkers who criticized each other, once. */
export function mutualCritics(edges: readonly GraphEdge[]): [string, string][] {
  const criticisms = new Set(
    edges
      .filter(({ type }) => type === 'critiqued')
      .map(({ source, target }) => `${source} ${target}`),
  );
  return [...criticisms]
    .map((pair) => pair.split(' ') as [string, string])
    .filter(([critic, target]) => critic < target && criticisms.has(`${target} ${critic}`));
}

/** Years from one year to a later one, minding that no year zero lies between BCE and CE. */
export function yearsBetween(from: number, to: number): number {
  return to - from - (from < 0 && to > 0 ? 1 : 0);
}

/** Age at death in years, give or take one; undefined unless both years are known exactly. */
export function ageAtDeath({ kind, born, died }: MapThinker): number | undefined {
  if (kind === 'band' || !born || !died || born.circa || died.circa) return undefined;
  return yearsBetween(born.year, died.year);
}

/** The century a year falls in: 1 for years 1 to 100, -1 for 100 to 1 BCE. */
export function centuryOf(year: number): number {
  return Math.sign(year) * Math.ceil(Math.abs(year) / 100);
}

/** An influence across time: how many years lie between one's death and the other's birth. */
export interface Reach {
  from: string;
  to: string;
  years: number;
}

/** Relations of a type to someone who died before the other was born, the longest gap first. */
export function reachAcrossTime(graph: Graph, type: RelationType): Reach[] {
  const thinkers = new Map(graph.thinkers.map((thinker) => [thinker.id, thinker]));
  return relationsBetweenPeople(graph)
    .filter((edge) => edge.type === type)
    .flatMap(({ source, target }) => {
      const died = (thinkers.get(target)?.died ?? thinkers.get(target)?.floruit)?.year;
      const born = (thinkers.get(source)?.born ?? thinkers.get(source)?.floruit)?.year;
      if (died === undefined || born === undefined || died >= born) return [];
      return [{ from: target, to: source, years: yearsBetween(died, born) }];
    })
    .sort((left, right) => right.years - left.years || left.to.localeCompare(right.to, 'en'));
}

/**
 * The longest line of teachers and students, first teacher to last student.
 * Should a line loop back on itself, the loop is not followed.
 */
export function longestTeachingLine(edges: readonly GraphEdge[]): string[] {
  const students = new Map<string, string[]>();
  for (const { type, source, target } of edges) {
    if (type === 'studied_under') students.set(target, [...(students.get(target) ?? []), source]);
  }
  const lines = new Map<string, string[]>();
  const open = new Set<string>();
  const lineFrom = (teacher: string): string[] => {
    const known = lines.get(teacher);
    if (known) return known;
    open.add(teacher);
    let longest: string[] = [];
    for (const student of students.get(teacher) ?? []) {
      if (open.has(student)) continue;
      const line = lineFrom(student);
      if (line.length > longest.length) longest = line;
    }
    open.delete(teacher);
    const line = [teacher, ...longest];
    lines.set(teacher, line);
    return line;
  };
  let longest: string[] = [];
  for (const teacher of students.keys()) {
    const line = lineFrom(teacher);
    if (line.length > longest.length) longest = line;
  }
  return longest;
}

/** How many steps along relations lead from one thinker to every other that can be reached. */
export function stepsFrom(edges: readonly GraphEdge[], start: string): Map<string, number> {
  const neighbours = new Map<string, string[]>();
  for (const { source, target } of edges) {
    neighbours.set(source, [...(neighbours.get(source) ?? []), target]);
    neighbours.set(target, [...(neighbours.get(target) ?? []), source]);
  }
  const steps = new Map([[start, 0]]);
  // A Map visits entries added while it is being walked, so it doubles as the queue.
  for (const [id, distance] of steps) {
    for (const next of neighbours.get(id) ?? []) {
      if (!steps.has(next)) steps.set(next, distance + 1);
    }
  }
  return steps;
}

/** A birthplace under its most used name, and the thinkers born there. */
export interface Birthplace {
  name: string;
  thinkers: string[];
}

/** How far apart, in degrees, two places of one name can be and still be one city. */
const SAME_CITY_DEGREES = 0.5;

/**
 * Birthplaces, those where most were born first. The data names and locates one
 * city in several ways, so places count as one when they share a spot on the map
 * (Edo and Tokyo) or a name nearby; Salem in Oregon is not Salem in Massachusetts.
 */
export function birthplaces(thinkers: readonly MapThinker[]): Birthplace[] {
  let groups: { origins: Origin[]; thinkers: string[] }[] = [];
  for (const { id, origin } of thinkers) {
    if (!origin) continue;
    const isHere = ({ origins }: { origins: Origin[] }) =>
      origins.some((known) => isSamePlace(known, origin));
    // More than one match means that this place shows them to be the same city.
    const matches = groups.filter(isHere);
    const [group = { origins: [], thinkers: [] }, ...others] = matches;
    group.origins.push(origin, ...others.flatMap(({ origins }) => origins));
    group.thinkers.push(id, ...others.flatMap(({ thinkers: born }) => born));
    if (matches.length === 0) groups.push(group);
    if (others.length > 0) groups = groups.filter((known) => !others.includes(known));
  }
  return groups
    .map(({ origins, thinkers: born }) => ({
      name: tally(origins.map(({ place }) => shortPlaceName(place)))[0]!.key,
      thinkers: born,
    }))
    .sort(
      (left, right) =>
        right.thinkers.length - left.thinkers.length || left.name.localeCompare(right.name, 'en'),
    );
}

type Origin = NonNullable<MapThinker['origin']>;

function isSamePlace(left: Origin, right: Origin): boolean {
  const shareName = () => shortPlaceName(left.place) === shortPlaceName(right.place);
  if (!left.coordinates || !right.coordinates) {
    return left.modern_country === right.modern_country && shareName();
  }
  const degreesApart = Math.max(
    Math.abs(left.coordinates.lat - right.coordinates.lat),
    Math.abs(left.coordinates.lon - right.coordinates.lon),
  );
  return degreesApart === 0 || (degreesApart <= SAME_CITY_DEGREES && shareName());
}

/** `Qufu` for `Qufu, state of Lu`. */
function shortPlaceName(place: string): string {
  return place.split(/\s*[,(]/)[0]!;
}

/** How often one group is tied to another, such as critics of one school to another's thinkers. */
export interface PairTally {
  from: string;
  to: string;
  count: number;
}

/**
 * Counts ties by the groups at their two ends, most first. Someone in several
 * groups counts for each, so a tie can count for several pairs.
 *
 * @param ties pairs of thinker IDs, each from the one who acts to the other.
 * @param groupsOf the groups, such as schools or a country, a thinker belongs to.
 */
export function tallyBetweenGroups(
  ties: readonly (readonly [string, string])[],
  groupsOf: (id: string) => readonly string[],
): PairTally[] {
  const SEPARATOR = '\n';
  const pairs = ties.flatMap(([from, to]) =>
    groupsOf(from).flatMap((group) => groupsOf(to).map((other) => group + SEPARATOR + other)),
  );
  return tally(pairs).map(({ key, count }) => {
    const [from = '', to = ''] = key.split(SEPARATOR);
    return { from, to, count };
  });
}

/** Influences as pairs from the one who influenced to the one influenced. */
export function influences(edges: readonly GraphEdge[]): [string, string][] {
  return edges
    .filter(({ type }) => type === 'influenced_by')
    .map(({ source, target }) => [target, source]);
}

/** Criticisms as pairs from the critic to the criticized. */
export function criticisms(edges: readonly GraphEdge[]): [string, string][] {
  return edges
    .filter(({ type }) => type === 'critiqued')
    .map(({ source, target }) => [source, target]);
}

/**
 * Pairs of thinkers by how many different relations they have, most first; a
 * relation recorded in both directions, such as mutual criticism, counts twice.
 */
export function relationsPerPair(edges: readonly GraphEdge[]): PairTally[] {
  const SEPARATOR = '\n';
  return tally(edges.map(({ source, target }) => [source, target].sort().join(SEPARATOR))).map(
    ({ key, count }) => {
      const [from = '', to = ''] = key.split(SEPARATOR);
      return { from, to, count };
    },
  );
}

/**
 * The year in which most thinkers were alive, among those whose birth and death
 * are both known; the first such year when several tie.
 */
export function mostAliveYear(
  thinkers: readonly MapThinker[],
): { year: number; count: number } | undefined {
  const changes = new Map<number, number>();
  const change = (year: number, by: number) => changes.set(year, (changes.get(year) ?? 0) + by);
  for (const { kind, born, died } of thinkers) {
    if (kind === 'band' || !born || !died) continue;
    change(born.year, 1);
    change(died.year + 1, -1);
  }
  let alive = 0;
  let most: { year: number; count: number } | undefined;
  for (const [year, by] of [...changes].sort(([left], [right]) => left - right)) {
    alive += by;
    if (alive > (most?.count ?? 0)) most = { year, count: alive };
  }
  return most;
}

/** How many different countries the people each thinker influenced were from. */
export function countriesInfluenced(graph: Graph): Tally[] {
  const countries = new Map(
    graph.thinkers.map((thinker) => [thinker.id, countryOf(thinker)] as const),
  );
  const reached = new Map<string, Set<string>>();
  for (const [from, to] of influences(relationsBetweenPeople(graph))) {
    const country = countries.get(to);
    if (country) reached.set(from, (reached.get(from) ?? new Set()).add(country));
  }
  return tally([...reached].flatMap(([id, nations]) => [...nations].map(() => id)));
}

/** A country's thinkers in numbers. */
export interface Nation {
  name: string;
  thinkers: number;
  /** IDs of those with the most connections: several when they tie, none when nobody has any. */
  mostConnected: string[];
  /** How many connections each of `mostConnected` has. */
  connections: number;
}

/** Every country with a thinker, those with the most first, given each thinker's connections. */
export function nations(thinkers: readonly MapThinker[], connections: readonly Tally[]): Nation[] {
  const connectionsOf = new Map(connections.map(({ key, count }) => [key, count]));
  const people = new Map<string, string[]>();
  for (const thinker of thinkers) {
    const country = countryOf(thinker);
    if (country) people.set(country, [...(people.get(country) ?? []), thinker.id]);
  }
  return tally(thinkers.map(countryOf)).map(({ key: name, count }) => {
    const own = people.get(name)!;
    const most = Math.max(...own.map((id) => connectionsOf.get(id) ?? 0));
    return {
      name,
      thinkers: count,
      mostConnected: most > 0 ? own.filter((id) => connectionsOf.get(id) === most) : [],
      connections: most,
    };
  });
}
