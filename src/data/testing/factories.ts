/** Builders for valid records, so each test states only the fields it cares about. */
import {
  schoolSchema,
  thinkerSchema,
  type Dataset,
  type Relation,
  type School,
  type Thinker,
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

export function makeDataset(overrides: Partial<Dataset> = {}): Dataset {
  return {
    eras: [{ id: 'classical-greek', name: 'Classical Greek' }],
    thinkers: [],
    schools: [],
    ...overrides,
  };
}
