/**
 * Takes the faulty parts out of a dataset, so that a mistake in one file costs
 * the map that file, or just the line at fault, and not the whole site.
 */
import { findFaults, type Fault, type FaultyPart, type Issue } from './integrity.ts';
import type { Concept, Dataset, School, Thinker, Tour } from './schema.ts';

/**
 * Largest share of the data files that may be set aside. Past it something more
 * than a slip is wrong, such as a broken `eras.yaml`, and the site is better
 * left as it was than published with a hole in it.
 */
export const MAX_SHARE_SET_ASIDE = 0.05;

/** Fewest steps a tour can be walked in, as in its schema. */
const MIN_TOUR_STEPS = 2;

export interface QuarantineResult {
  /** Free of every error `checkIntegrity` knows; warnings may remain. */
  dataset: Dataset;
  /** What was wrong with the parts taken out, causes before consequences. */
  issues: Issue[];
}

/**
 * Removes the smallest part at fault for each error. Taking an entry out leaves
 * the relations to it pointing at nothing, so it goes on until nothing is wrong.
 */
export function quarantine(dataset: Dataset): QuarantineResult {
  const issues: Issue[] = [];
  let remaining = dataset;
  for (;;) {
    const faults = [...findFaults(remaining), ...findEmptied(remaining)].filter(
      ({ issue }) => issue.level === 'error',
    );
    if (faults.length === 0) return { dataset: remaining, issues };
    issues.push(...faults.map(({ issue }) => issue));
    remaining = withoutParts(
      remaining,
      faults.flatMap(({ culprit }) => culprit ?? []),
    );
  }
}

/** Whether so much was set aside that the site should not be published. */
export function isTooMuchSetAside(keptEntries: number, fileCount: number): boolean {
  return keptEntries === 0 || 1 - keptEntries / fileCount > MAX_SHARE_SET_ASIDE;
}

/** Entries that lost the last of something they cannot be shown without. */
function findEmptied({ thinkers, schools, concepts, tours }: Dataset): Fault[] {
  const emptied = (record: Thinker | School | Concept | Tour, lacks: string): Fault => ({
    issue: { level: 'error', entity: record.id, message: `left out: it has no ${lacks} left` },
    culprit: { part: 'entry', record },
  });
  return [
    ...[...thinkers, ...schools]
      .filter(({ eras }) => eras.length === 0)
      .map((entry) => emptied(entry, 'era')),
    ...concepts
      .filter((concept) => concept.thinkers.length === 0)
      .map((concept) => emptied(concept, 'thinkers')),
    ...tours
      .filter(({ steps }) => steps.length < MIN_TOUR_STEPS)
      .map((tour) => emptied(tour, 'walk of two steps')),
  ];
}

function withoutParts(dataset: Dataset, parts: readonly FaultyPart[]): Dataset {
  const removed = new Set<object>();
  const undated = new Set<object>();
  const unknownIds = new Map<object, Set<string>>();
  for (const culprit of parts) {
    if (culprit.part === 'dates') undated.add(culprit.record);
    else if (culprit.part === 'entry' || culprit.part === 'link') removed.add(culprit.record);
    else {
      const ids = unknownIds.get(culprit.record) ?? new Set();
      unknownIds.set(culprit.record, ids.add(culprit.id));
    }
  }
  const isKept = (record: object) => !removed.has(record);
  const isKnownTo = (record: object) => (id: string) => !unknownIds.get(record)?.has(id);

  return {
    eras: dataset.eras.filter(isKept),
    thinkers: dataset.thinkers.filter(isKept).map((thinker) => {
      const { born: _born, died: _died, ...undatedThinker } = thinker;
      return {
        // Which of the two dates is wrong cannot be told, so neither is shown.
        ...(undated.has(thinker) ? undatedThinker : thinker),
        eras: thinker.eras.filter(isKnownTo(thinker)),
        schools: thinker.schools.filter(isKnownTo(thinker)),
        relations: thinker.relations.filter(isKept),
      };
    }),
    schools: dataset.schools.filter(isKept).map((school) => ({
      ...school,
      eras: school.eras.filter(isKnownTo(school)),
      relations: school.relations.filter(isKept),
    })),
    concepts: dataset.concepts
      .filter(isKept)
      .map((concept) => ({ ...concept, thinkers: concept.thinkers.filter(isKept) })),
    tours: dataset.tours
      .filter(isKept)
      .map((tour) => ({ ...tour, steps: tour.steps.filter(isKept) })),
  };
}
