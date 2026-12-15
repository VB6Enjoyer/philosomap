/**
 * Schemas for the hand-written YAML files under `data/` and for the compiled
 * `graph.json` the app loads. See CONTRIBUTING.md for how to fill them in.
 */
import { z } from 'zod';

/** Lowercase, hyphen-separated slug, e.g. `zeno-of-elea`. Also the file name. */
export const idSchema = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'must be a lowercase, hyphen-separated slug');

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

export const THINKER_KINDS = [
  'philosopher',
  'mathematician',
  'scientist',
  'economist',
  'writer',
  'psychologist',
  'theologian',
  'statesman',
] as const;

export const FIELDS = [
  'metaphysics',
  'epistemology',
  'logic',
  'ethics',
  'politics',
  'aesthetics',
  'rhetoric',
  'natural-philosophy',
  'philosophy-of-mind',
  'philosophy-of-religion',
  'philosophy-of-science',
  'philosophy-of-language',
  'mathematics',
  'economics',
  'law',
  'psychology',
  'literature',
  'history',
] as const;

/** Relations drawn with an arrow, from the acting thinker to the target. */
export const DIRECTED_RELATION_TYPES = ['studied_under', 'influenced_by', 'critiqued'] as const;
/** Relations with no direction; recorded once, on either side. */
export const SYMMETRIC_RELATION_TYPES = ['collaborated', 'debated'] as const;
export const RELATION_TYPES = [...DIRECTED_RELATION_TYPES, ...SYMMETRIC_RELATION_TYPES] as const;

export const CONFIDENCE_LEVELS = ['documented', 'traditional', 'scholarly', 'contested'] as const;

/** Only material free of copyright claims may enter the dataset. */
export const IMAGE_LICENSES = ['public-domain', 'cc0'] as const;

const nonEmptyText = z.string().trim().min(1);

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
  source: z.url(),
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

export type HistoricalDate = z.infer<typeof historicalDateSchema>;
export type RelationType = (typeof RELATION_TYPES)[number];
export type Confidence = (typeof CONFIDENCE_LEVELS)[number];
export type ThinkerKind = (typeof THINKER_KINDS)[number];
export type Field = (typeof FIELDS)[number];
export type Relation = z.infer<typeof relationSchema>;
export type Thinker = z.infer<typeof thinkerSchema>;
export type School = z.infer<typeof schoolSchema>;
export type Era = z.infer<typeof eraSchema>;

/** Everything read from `data/`, after each file passed its schema. */
export interface Dataset {
  eras: Era[];
  thinkers: Thinker[];
  schools: School[];
}

/** A relation lifted out of its file, with the ID of the entity that recorded it. */
export interface GraphEdge extends Relation {
  id: string;
  source: string;
  symmetric: boolean;
}

export interface Position {
  x: number;
  y: number;
}

/** The compiled `public/graph.json`. Nodes carry no relations; edges hold them all. */
export interface Graph {
  eras: Era[];
  thinkers: Omit<Thinker, 'relations'>[];
  schools: Omit<School, 'relations'>[];
  edges: GraphEdge[];
  /** Map position of every thinker, computed at build time. */
  positions: Record<string, Position>;
}

export function isSymmetricRelation(type: RelationType): boolean {
  return (SYMMETRIC_RELATION_TYPES as readonly RelationType[]).includes(type);
}

export function isDraft(thinker: Pick<Thinker, 'status'>): boolean {
  return thinker.status === 'draft';
}
