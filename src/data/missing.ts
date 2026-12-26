/**
 * Finds optional thinker metadata that has not been filled in yet, and thinkers
 * tied to no one by a relation, so they can be added by hand later. Computed from
 * the data rather than recorded in it, so the list can never go stale.
 */
import { countryOf } from './country.ts';
import type { Thinker } from './schema.ts';

/** What a check may need to know about the rest of the dataset. */
interface CheckContext {
  /** Thinkers some other thinker's relation points to. */
  targeted: ReadonlySet<string>;
}

export const METADATA_CHECKS = {
  wikidata: (thinker: Thinker) => thinker.wikidata !== undefined,
  image: (thinker: Thinker) => thinker.image !== undefined,
  native_name: (thinker: Thinker) => thinker.native_name !== undefined,
  origin: (thinker: Thinker) => thinker.origin !== undefined,
  country: (thinker: Thinker) => countryOf(thinker) !== undefined,
  // Asked of a known origin only: without one there is nothing to locate.
  coordinates: (thinker: Thinker) => !thinker.origin || thinker.origin.coordinates !== undefined,
  dates: (thinker: Thinker) =>
    thinker.born !== undefined || thinker.died !== undefined || thinker.floruit !== undefined,
  key_ideas: (thinker: Thinker) => thinker.key_ideas.length > 0,
  // Relations are recorded on the acting thinker's side, so one with none of
  // their own may still be linked from someone else's file.
  relations: (thinker: Thinker, { targeted }: CheckContext) =>
    thinker.relations.length > 0 || targeted.has(thinker.id),
  // `works` is left out on purpose: many ancient thinkers (Socrates, Thales) wrote
  // nothing, so an empty list is usually the right answer rather than a gap.
} as const;

export type MetadataField = keyof typeof METADATA_CHECKS;

export interface MissingMetadata {
  id: string;
  name: string;
  missing: MetadataField[];
}

const FIELDS = Object.keys(METADATA_CHECKS) as MetadataField[];

/** Thinkers that lack at least one optional field, sorted by ID. */
export function findMissingMetadata(thinkers: Thinker[]): MissingMetadata[] {
  const context: CheckContext = {
    targeted: new Set(thinkers.flatMap((thinker) => thinker.relations.map(({ target }) => target))),
  };
  return thinkers
    .map((thinker) => ({
      id: thinker.id,
      name: thinker.name,
      missing: FIELDS.filter((field) => !METADATA_CHECKS[field](thinker, context)),
    }))
    .filter((entry) => entry.missing.length > 0)
    .sort((left, right) => left.id.localeCompare(right.id));
}
