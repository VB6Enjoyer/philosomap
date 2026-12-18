/** Builders for valid records, so each test states only the fields it cares about. */
import {
  conceptSchema,
  schoolSchema,
  thinkerSchema,
  tourSchema,
  type Concept,
  type Dataset,
  type Relation,
  type School,
  type Thinker,
  type Tour,
} from '../schema.ts';

export function makeThinker(id: string, overrides: Partial<Thinker> = {}): Thinker {
  return thinkerSchema.parse({
    id,
    name: id,
    kind: 'philosopher',
    tier: 1,
    eras: ['classical-greek'],
    summary: `Summary of ${id}.`,
    ...overrides,
  });
}

export function makeSchool(id: string, overrides: Partial<School> = {}): School {
  return schoolSchema.parse({
    id,
    name: id,
    eras: ['classical-greek'],
    summary: `Summary of ${id}.`,
    ...overrides,
  });
}

export function makeRelation(
  type: Relation['type'],
  target: string,
  overrides: Partial<Relation> = {},
): Relation {
  return {
    type,
    target,
    confidence: 'documented',
    note: 'A note.',
    sources: ['A source'],
    ...overrides,
  };
}

/** A concept with one link per thinker named, each `developed` unless overridden. */
export function makeConcept(
  id: string,
  thinkers: readonly string[],
  overrides: Partial<Concept> = {},
): Concept {
  return conceptSchema.parse({
    id,
    name: id,
    summary: `Summary of ${id}.`,
    thinkers: thinkers.map((thinker) => ({
      thinker,
      role: 'developed',
      confidence: 'documented',
      note: 'A note.',
      sources: ['A source'],
    })),
    ...overrides,
  });
}

export function makeTour(id: string, overrides: Partial<Tour> = {}): Tour {
  return tourSchema.parse({
    id,
    title: id,
    summary: `Summary of ${id}.`,
    steps: [
      { thinker: 'socrates', text: 'Socrates.' },
      { thinker: 'plato', text: 'Plato.' },
    ],
    ...overrides,
  });
}

export function makeDataset(overrides: Partial<Dataset> = {}): Dataset {
  return {
    eras: [{ id: 'classical-greek', name: 'Classical Greek' }],
    thinkers: [],
    schools: [],
    concepts: [],
    tours: [],
    ...overrides,
  };
}
