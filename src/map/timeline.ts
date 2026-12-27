/**
 * Timeline layout: x is when a thinker lived, y groups them into one lane per
 * school. Computed in the browser because it is cheap and depends on nothing
 * but the dataset.
 */
import type { Graph, Position } from '../data/schema.ts';

type ThinkerRecord = Graph['thinkers'][number];

export interface TimelineLane {
  /** School ID, or UNAFFILIATED_LANE and an era ID, e.g. `unaffiliated:hellenistic`. */
  id: string;
  label: string;
  /** Vertical centre of the lane, in graph coordinates. */
  y: number;
  /** x of the lane's earliest thinker, where its label ends. */
  startX: number;
}

export interface TimelineLayout {
  positions: Record<string, Position>;
  lanes: TimelineLane[];
  /** Earliest and latest year placed, for drawing the axis. */
  yearRange: { first: number; last: number };
  /**
   * Thinkers of the era that began last, sorted by ID. The whole timeline is too
   * long to read at once, so the camera opens on them. Those in lanes that began
   * in an earlier era are left out, so the view lands on the block of lanes the
   * era started instead of the gap between them and older lanes.
   */
  openingIds: string[];
}

export const UNAFFILIATED_LANE = 'unaffiliated';
/** The band of concepts above the lanes of thinkers. */
export const CONCEPT_LANE = 'concepts';

/**
 * x = -X_SCALE × ln(REFERENCE_YEAR − year): every year gets less room the
 * further back it is, so sparse antiquity does not take up most of the axis.
 * Around 400 BCE one year is about one unit wide; around 1900, about twelve.
 */
const REFERENCE_YEAR = 2100;
const X_SCALE = 2500;

/**
 * The zoom the timeline opens at, in screen pixels per layout unit. The whole
 * span is far too long to read on one screen, so rows and labels are sized for
 * this zoom, and the camera opens there instead of fitting everything.
 */
export const OPENING_PIXELS_PER_UNIT = 0.7;

/**
 * Room a thinker takes along x: the node, then its label to the right. A thinker
 * who would start inside someone else's room goes on another row of the lane.
 */
const NODE_ROOM = 40;
const LABEL_ROOM_PER_CHARACTER = 11;
const ROW_HEIGHT = 40;
const LANE_GAP = 24;

/** Typical age at a thinker's floruit and death, to estimate a birth year. */
const AGE_AT_FLORUIT = 40;
const AGE_AT_DEATH = 65;

export function yearToX(year: number): number {
  return -X_SCALE * Math.log(REFERENCE_YEAR - year);
}

/** The year at x; the inverse of yearToX. */
export function xToYear(x: number): number {
  return REFERENCE_YEAR - Math.exp(-x / X_SCALE);
}

/** Birth year, or an estimate from the floruit or death; undefined with no dates at all. */
export function estimatedBirthYear(
  thinker: Pick<ThinkerRecord, 'born' | 'floruit' | 'died'>,
): number | undefined {
  if (thinker.born) return thinker.born.year;
  if (thinker.floruit) return thinker.floruit.year - AGE_AT_FLORUIT;
  if (thinker.died) return thinker.died.year - AGE_AT_DEATH;
  return undefined;
}

/**
 * Lays thinkers out by estimated birth year, one lane per school. Lanes are
 * grouped by the era of their earliest member, in the order eras are listed, so
 * traditions with no links between them (Greece, China, India) are not
 * interleaved; within an era they follow the birth of their first member.
 * Thinkers with no school share a lane per era. A thinker in several schools
 * goes in the lane of the first one listed. Thinkers with no dates at all get
 * the average year of their lane, or of everyone.
 */
export function timelineLayout(graph: Graph): TimelineLayout {
  const schoolNames = new Map(graph.schools.map((school) => [school.id, school.name]));
  const knownYears = graph.thinkers.flatMap((thinker) => estimatedBirthYear(thinker) ?? []);
  const overallAverage = average(knownYears) ?? 0;

  const eraOrder = new Map(graph.eras.map((era, index) => [era.id, index]));
  const eraIndex = (thinker: Graph['thinkers'][number]) =>
    eraOrder.get(thinker.eras[0] ?? '') ?? eraOrder.size;

  const lanes = groupBy(graph.thinkers, laneIdOf);
  const placedLanes = [...lanes].map(([laneId, members]) => {
    const laneAverage =
      average(members.flatMap((thinker) => estimatedBirthYear(thinker) ?? [])) ?? overallAverage;
    const years = members.map((thinker) => ({
      id: thinker.id,
      year: estimatedBirthYear(thinker) ?? laneAverage,
      room: NODE_ROOM + LABEL_ROOM_PER_CHARACTER * thinker.name.length,
    }));
    const firstYear = Math.min(...years.map(({ year }) => year));
    const earliest = members[years.findIndex(({ year }) => year === firstYear)];
    const era = earliest ? eraIndex(earliest) : eraOrder.size;
    return { laneId, years, firstYear, era, rows: packRows(years) };
  });
  placedLanes.sort(
    (left, right) =>
      left.era - right.era ||
      left.firstYear - right.firstYear ||
      left.laneId.localeCompare(right.laneId),
  );

  const positions: Record<string, Position> = {};
  const timelineLanes: TimelineLane[] = [];
  let top = 0;
  for (const { laneId, years, firstYear, rows } of placedLanes) {
    const rowCount = Math.max(...rows.values()) + 1;
    for (const { id, year } of years) {
      // Sigma draws larger y higher up, so lanes go downwards from 0.
      positions[id] = { x: round(yearToX(year)), y: -(top + (rows.get(id) ?? 0) * ROW_HEIGHT) };
    }
    timelineLanes.push({
      id: laneId,
      label: schoolNames.get(laneId) ?? 'No school',
      y: -(top + ((rowCount - 1) * ROW_HEIGHT) / 2),
      startX: round(yearToX(firstYear)),
    });
    top += rowCount * ROW_HEIGHT + LANE_GAP;
  }

  const allYears = placedLanes.flatMap(({ years }) => years.map(({ year }) => year));
  const laneEras = new Map(placedLanes.map(({ laneId, era }) => [laneId, era]));
  const latest = latestEraMembers(graph.thinkers, overallAverage);
  const inNewLanes = latest.filter(
    (thinker) => laneEras.get(laneIdOf(thinker)) === eraIndex(thinker),
  );
  return {
    positions,
    lanes: timelineLanes,
    yearRange: { first: Math.min(...allYears), last: Math.max(...allYears) },
    openingIds: (inNewLanes.length > 0 ? inNewLanes : latest).map((thinker) => thinker.id).sort(),
  };
}

/**
 * Places concepts in a band above the lanes of thinkers, each at the year it
 * arose, on as many rows as keep their names apart.
 */
export function conceptBand(concepts: readonly { id: string; name: string; year: number }[]): {
  positions: Record<string, Position>;
  lane: TimelineLane | null;
} {
  if (concepts.length === 0) return { positions: {}, lane: null };
  const rows = packRows(
    concepts.map(({ id, name, year }) => ({
      id,
      year,
      room: NODE_ROOM + LABEL_ROOM_PER_CHARACTER * name.length,
    })),
  );
  // The lanes of thinkers start at 0 and go down; the band starts a lane gap above.
  const rowY = (row: number) => LANE_GAP + (row + 1) * ROW_HEIGHT;
  const positions: Record<string, Position> = {};
  for (const { id, year } of concepts) {
    positions[id] = { x: round(yearToX(year)), y: rowY(rows.get(id) ?? 0) };
  }
  const rowCount = Math.max(...rows.values()) + 1;
  return {
    positions,
    lane: {
      id: CONCEPT_LANE,
      label: 'Concepts',
      y: (rowY(0) + rowY(rowCount - 1)) / 2,
      startX: round(yearToX(Math.min(...concepts.map(({ year }) => year)))),
    },
  };
}

/** The lane a thinker goes in: their first school, or the no-school lane of their first era. */
function laneIdOf(thinker: ThinkerRecord): string {
  return thinker.schools[0] ?? `${UNAFFILIATED_LANE}:${thinker.eras[0] ?? ''}`;
}

/** Thinkers of the era whose earliest member was born last. */
function latestEraMembers(
  thinkers: readonly ThinkerRecord[],
  fallbackYear: number,
): ThinkerRecord[] {
  const eras = groupBy(thinkers, (thinker) => thinker.eras[0] ?? '');
  let latest: { start: number; members: ThinkerRecord[] } | undefined;
  for (const members of eras.values()) {
    const start = Math.min(
      ...members.map((thinker) => estimatedBirthYear(thinker) ?? fallbackYear),
    );
    if (!latest || start > latest.start) latest = { start, members };
  }
  return latest?.members ?? [];
}

/**
 * Whole centuries from just before `first` to just after `last`, skipping the missing
 * year 0 and those from REFERENCE_YEAR on, which have no place on the axis.
 */
export function centuryTicks(first: number, last: number): number[] {
  const ticks: number[] = [];
  for (let century = Math.floor(first / 100); century <= Math.ceil(last / 100); century++) {
    const year = century === 0 ? 1 : century * 100;
    if (year < REFERENCE_YEAR) ticks.push(year);
  }
  return ticks;
}

/**
 * The ticks to draw when some lie too close together on screen, as where the
 * axis compresses antiquity. Rounder years win: millennia (with 1 CE, which
 * stands for the year zero), then half-millennia, then centuries; among equals,
 * the earlier year.
 *
 * @param ticks Years with their x on screen, in pixels.
 * @param minGap Least distance, in pixels, between two kept ticks.
 * @returns The kept years, in the order of `ticks`.
 */
export function spacedTicks(
  ticks: readonly { year: number; x: number }[],
  minGap: number,
): number[] {
  const byRoundness = [...ticks].sort(
    (left, right) => roundness(left.year) - roundness(right.year) || left.year - right.year,
  );
  const kept: { year: number; x: number }[] = [];
  for (const tick of byRoundness) {
    if (kept.every((other) => Math.abs(other.x - tick.x) >= minGap)) kept.push(tick);
  }
  const keptYears = new Set(kept.map((tick) => tick.year));
  return ticks.filter((tick) => keptYears.has(tick.year)).map((tick) => tick.year);
}

/** 0 for the roundest years; higher numbers give way to lower ones. */
function roundness(year: number): number {
  if (year === 1 || year % 1000 === 0) return 0;
  return year % 500 === 0 ? 1 : 2;
}

/** Row index per thinker: each goes in the first row where it starts after the last one's room. */
function packRows(years: { id: string; year: number; room: number }[]): Map<string, number> {
  const rowEnds: number[] = [];
  const rows = new Map<string, number>();
  const sorted = [...years].sort(
    (left, right) => left.year - right.year || left.id.localeCompare(right.id),
  );
  for (const { id, year, room } of sorted) {
    const x = yearToX(year);
    let row = rowEnds.findIndex((end) => x >= end);
    if (row === -1) row = rowEnds.length;
    rowEnds[row] = x + room;
    rows.set(id, row);
  }
  return rows;
}

function groupBy<Item>(items: readonly Item[], keyOf: (item: Item) => string): Map<string, Item[]> {
  const groups = new Map<string, Item[]>();
  for (const item of items) {
    const key = keyOf(item);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return groups;
}

function average(values: number[]): number | undefined {
  return values.length === 0
    ? undefined
    : values.reduce((sum, value) => sum + value, 0) / values.length;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
