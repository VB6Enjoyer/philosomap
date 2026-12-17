/**
 * The time slider: the map as it stood in a given year, with thinkers appearing
 * at their (estimated) birth. The slider uses the timeline's compressed scale,
 * so sparse antiquity passes quickly and crowded recent centuries slowly.
 */
import { xToYear, yearToX } from '../map/timeline.ts';
import type { Visible } from './filters.ts';

/** Positions on the slider, from the first year (0) to the last. */
export const SLIDER_STEPS = 1000;

export interface YearRange {
  first: number;
  last: number;
}

/**
 * `visible` without the thinkers born after `year`, and their relations.
 * Thinkers with no dates at all are kept, since no year rules them out.
 */
export function bornBy(
  visible: Visible,
  birthYears: ReadonlyMap<string, number | undefined>,
  year: number,
): Visible {
  const thinkers = new Set(
    [...visible.thinkers].filter((id) => (birthYears.get(id) ?? Number.NEGATIVE_INFINITY) <= year),
  );
  const edges = visible.edges.filter(
    ({ source, target }) => thinkers.has(source) && thinkers.has(target),
  );
  return { thinkers, edges };
}

/**
 * The `count` dated thinkers among `thinkerIds` born last, sorted by ID: where
 * the timeline looks while the slider moves through the years.
 */
export function latestBorn(
  thinkerIds: Iterable<string>,
  birthYears: ReadonlyMap<string, number | undefined>,
  count: number,
): string[] {
  return [...thinkerIds]
    .flatMap((id) => {
      const year = birthYears.get(id);
      return year === undefined ? [] : [{ id, year }];
    })
    .sort((left, right) => right.year - left.year || left.id.localeCompare(right.id))
    .slice(0, count)
    .map(({ id }) => id)
    .sort();
}

/** The year at a slider position, rounded to a whole year. */
export function yearAt(position: number, range: YearRange): number {
  const start = yearToX(range.first);
  const end = yearToX(range.last);
  const x = start + ((end - start) * position) / SLIDER_STEPS;
  return Math.round(xToYear(x));
}

/** The slider position of `year`; the inverse of yearAt. */
export function positionOf(year: number, range: YearRange): number {
  const start = yearToX(range.first);
  const end = yearToX(range.last);
  return ((yearToX(year) - start) / (end - start)) * SLIDER_STEPS;
}
