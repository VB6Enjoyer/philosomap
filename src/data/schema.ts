/**
 * Schemas for the hand-written YAML files under `data/` and for the compiled
 * `graph.json` the app loads. See CONTRIBUTING.md for how to fill them in.
 */
import { z } from 'zod';
import {
  CONFIDENCE_LEVELS,
  FIELDS,
  ID_PATTERN,
  IMAGE_LICENSES,
  RELATION_TYPES,
  SYMMETRIC_RELATION_TYPES,
  THINKER_KINDS,
} from './vocabulary.ts';

/** Lowercase, hyphen-separated slug, e.g. `zeno-of-elea`. Also the file name. */
export const idSchema = z.string().regex(ID_PATTERN, 'must be a lowercase, hyphen-separated slug');

/**
 * A year in the proleptic Julian/Gregorian sense: negative is BCE and there is
 * no year zero, so 384 BCE is `-384`.
 */
export const historicalDateSchema = z.strictObject({
  year: z
    .number()
    .int()
    .refine((year) => year !== 0, 'there is no year zero; use -1 for 1 BCE'),
  circa: z.boolean().optional(),
});

export {
  CONFIDENCE_LEVELS,
  DIRECTED_RELATION_TYPES,
  FIELDS,
  ID_PATTERN,
  IMAGE_LICENSES,
  RELATION_TYPES,
  SYMMETRIC_RELATION_TYPES,
  THINKER_KINDS,
} from './vocabulary.ts';

const nonEmptyText = z.string().trim().min(1);

/** A point on Earth in decimal degrees; south and west are negative. */
export const coordinatesSchema = z.strictObject({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});

export const relationSchema = z.strictObject({
  type: z.enum(RELATION_TYPES),
  /** ID of a thinker or a school. */
  target: idSchema,
  confidence: z.enum(CONFIDENCE_LEVELS),
  note: nonEmptyText,
  sources: z.array(nonEmptyText).min(1),
});

export const imageSchema = z.strictObject({
  /** File name inside `data/images/`. */
  file: z.string().regex(/^[a-z0-9-]+\.(webp|jpg|png)$/, 'must be a slug with .webp, .jpg or .png'),
  /** The file's page on Commons. Only https, since the drawer and the pages link to it. */
  source: z.url({ protocol: /^https$/ }),
  license: z.enum(IMAGE_LICENSES),
  credit: nonEmptyText,
});

export const thinkerSchema = z.strictObject({
  id: idSchema,
  /**
   * `draft` marks a file that still needs a human review (e.g. fresh from the
   * Wikidata importer). Drafts are validated but left off the map.
   */
  status: z.literal('draft').optional(),
  name: nonEmptyText,
  native_name: nonEmptyText.optional(),
  alt_names: z.array(nonEmptyText).default([]),
  kind: z.enum(THINKER_KINDS),
  /** 1 = canonical … 4 = minor. Drives node size and zoom-level visibility. */
  tier: z.number().int().min(1).max(4),
  born: historicalDateSchema.optional(),
  died: historicalDateSchema.optional(),
  /** Peak of activity, for thinkers whose birth and death are unknown. */
  floruit: historicalDateSchema.optional(),
  origin: z
    .strictObject({
      place: nonEmptyText,
      modern_country: nonEmptyText.optional(),
      /** Where `place` is, for the geography layout: from Wikidata (CC0) or by hand. */
      coordinates: coordinatesSchema.optional(),
    })
    .optional(),
  eras: z.array(idSchema).min(1),
  schools: z.array(idSchema).default([]),
  fields: z.array(z.enum(FIELDS)).default([]),
  wikidata: z
    .string()
    .regex(/^Q\d+$/, 'must be a Wikidata item ID such as Q868')
    .optional(),
  summary: nonEmptyText,
  key_ideas: z.array(z.strictObject({ title: nonEmptyText, text: nonEmptyText })).default([]),
  works: z
    .array(z.strictObject({ title: nonEmptyText, date: historicalDateSchema.optional() }))
    .default([]),
  image: imageSchema.optional(),
  relations: z.array(relationSchema).default([]),
});

export const schoolSchema = z.strictObject({
  id: idSchema,
  name: nonEmptyText,
  eras: z.array(idSchema).min(1),
  summary: nonEmptyText,
  relations: z.array(relationSchema).default([]),
});

export const eraSchema = z.strictObject({
  id: idSchema,
  name: nonEmptyText,
});

export const erasFileSchema = z.array(eraSchema).min(1);

/** One stop on a guided tour: the thinker the map opens on, and what to say about them. */
export const tourStepSchema = z.strictObject({
  thinker: idSchema,
  text: nonEmptyText,
});

/** A guided tour: a short, narrated walk from thinker to thinker. */
export const tourSchema = z.strictObject({
  id: idSchema,
  title: nonEmptyText,
  /** One line for the list of tours. */
  summary: nonEmptyText,
  steps: z.array(tourStepSchema).min(2),
});

export type HistoricalDate = z.infer<typeof historicalDateSchema>;
export type Coordinates = z.infer<typeof coordinatesSchema>;
export type RelationType = (typeof RELATION_TYPES)[number];
export type Confidence = (typeof CONFIDENCE_LEVELS)[number];
export type ThinkerKind = (typeof THINKER_KINDS)[number];
export type Field = (typeof FIELDS)[number];
export type Relation = z.infer<typeof relationSchema>;
export type Thinker = z.infer<typeof thinkerSchema>;
export type School = z.infer<typeof schoolSchema>;
export type Era = z.infer<typeof eraSchema>;
export type TourStep = z.infer<typeof tourStepSchema>;
export type Tour = z.infer<typeof tourSchema>;

/** Everything read from `data/`, after each file passed its schema. */
export interface Dataset {
  eras: Era[];
  thinkers: Thinker[];
  schools: School[];
  tours: Tour[];
}

/** What only the details drawer shows of a thinker: compiled into `details.json`. */
export type ThinkerText = Pick<Thinker, 'summary' | 'key_ideas' | 'works'>;
/** What only the details drawer shows of a school. */
export type SchoolText = Pick<School, 'summary'>;
/** What only the details drawer shows of a relation. */
export type RelationText = Pick<Relation, 'note' | 'sources'>;

/** A thinker as the map needs them: no relations and no drawer text. */
export type MapThinker = Omit<Thinker, 'relations' | keyof ThinkerText>;
export type MapSchool = Omit<School, 'relations' | keyof SchoolText>;

/** A relation lifted out of its file, with the ID of the entity that recorded it. */
export interface GraphEdge extends Omit<Relation, keyof RelationText> {
  id: string;
  source: string;
  symmetric: boolean;
}

export interface Position {
  x: number;
  y: number;
}

/**
 * The compiled `public/graph.json`: what the map, search, filters and path
 * finder need. Nodes carry no relations; edges hold them all. The text only the
 * drawer shows is in `Details`, so the map can draw before it arrives.
 */
export interface Graph {
  eras: Era[];
  thinkers: MapThinker[];
  schools: MapSchool[];
  edges: GraphEdge[];
  /** Map position of every thinker, computed at build time. */
  positions: Record<string, Position>;
  /** Guided tours, kept here rather than in `Details` so a link to one opens at once. */
  tours: Tour[];
}

/** The compiled `public/details.json`: the drawer's text, by thinker, school and edge ID. */
export interface Details {
  thinkers: Record<string, ThinkerText>;
  schools: Record<string, SchoolText>;
  edges: Record<string, RelationText>;
}

export function isSymmetricRelation(type: RelationType): boolean {
  return (SYMMETRIC_RELATION_TYPES as readonly RelationType[]).includes(type);
}

export function isDraft(thinker: Pick<Thinker, 'status'>): boolean {
  return thinker.status === 'draft';
}
