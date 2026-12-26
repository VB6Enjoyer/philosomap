/**
 * Schemas for the hand-written YAML files under `data/` and for the compiled
 * `graph.json` the app loads. See CONTRIBUTING.md for how to fill them in.
 */
import { z } from 'zod';
import {
  CONCEPT_ROLES,
  CONFIDENCE_LEVELS,
  FIELDS,
  ID_PATTERN,
  NOBEL_PRIZES,
  RELATION_TYPES,
  SYMMETRIC_RELATION_TYPES,
  THINKER_KINDS,
} from './vocabulary.ts';
import { isImageLicense, type ImageLicense } from './imageLicense.ts';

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
  CONCEPT_ROLES,
  CONFIDENCE_LEVELS,
  DIRECTED_RELATION_TYPES,
  FIELDS,
  ID_PATTERN,
  NOBEL_PRIZES,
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

/** Someone opened the cited passage and found that it supports the note. */
export const checkSchema = z.strictObject({
  /** The name of the person who checked it, or `AI_CHECKER` in vocabulary.ts. */
  by: nonEmptyText,
  on: z.iso.date(),
});

/** A source: its reference alone until it is checked, then with the check. */
export const citationSchema = z.union(
  [nonEmptyText, z.strictObject({ text: nonEmptyText, checked: checkSchema })],
  { error: 'must be a reference, or `text` with `checked: { by: name, on: YYYY-MM-DD }`' },
);

export const relationSchema = z.strictObject({
  type: z.enum(RELATION_TYPES),
  /** ID of a thinker or a school. */
  target: idSchema,
  confidence: z.enum(CONFIDENCE_LEVELS),
  note: nonEmptyText,
  sources: z.array(citationSchema).min(1),
});

export const imageSchema = z.strictObject({
  /** File name inside `data/images/`. */
  file: z.string().regex(/^[a-z0-9-]+\.(webp|jpg|png)$/, 'must be a slug with .webp, .jpg or .png'),
  /** The file's page on Commons. Only https, since the drawer and the pages link to it. */
  source: z.url({ protocol: /^https$/ }),
  /** `public-domain`, `cc0`, or a CC BY or CC BY-SA code such as `cc-by-sa-4.0`. */
  license: z.custom<ImageLicense>(
    (value) => typeof value === 'string' && isImageLicense(value),
    'must be public-domain, cc0, or a CC BY or CC BY-SA licence code such as cc-by-sa-4.0',
  ),
  credit: nonEmptyText,
});

/**
 * Nobel Prizes won, and those a thinker was nominated for but never won. The
 * nominations come from the Nobel archive, which stays sealed for 50 years.
 */
export const nobelRecordSchema = z
  .strictObject({
    won: z
      .array(z.strictObject({ prize: z.enum(NOBEL_PRIZES), year: z.number().int().min(1901) }))
      .default([]),
    nominated: z.array(z.enum(NOBEL_PRIZES)).default([]),
  })
  .refine(({ won, nominated }) => won.length + nominated.length > 0, 'must name a prize')
  .refine(
    ({ won, nominated }) => !won.some(({ prize }) => nominated.includes(prize)),
    'a prize that was won must not be listed under `nominated` too',
  );

export const thinkerSchema = z
  .strictObject({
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
    /**
     * The country, as it is today, of a thinker whose country of birth isn't known:
     * their nationality or, before there were nations, where they lived and worked.
     */
    country: nonEmptyText.optional(),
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
    nobel: nobelRecordSchema.optional(),
    image: imageSchema.optional(),
    relations: z.array(relationSchema).default([]),
  })
  .refine(({ origin, country }) => !(origin?.modern_country && country), {
    path: ['country'],
    message: 'must be left out when `origin.modern_country` is known',
  });

export const schoolSchema = z.strictObject({
  id: idSchema,
  name: nonEmptyText,
  eras: z.array(idSchema).min(1),
  summary: nonEmptyText,
  relations: z.array(relationSchema).default([]),
});

/** A thinker's part in a concept, sourced like a relation between thinkers. */
export const conceptLinkSchema = z.strictObject({
  thinker: idSchema,
  role: z.enum(CONCEPT_ROLES),
  confidence: z.enum(CONFIDENCE_LEVELS),
  note: nonEmptyText,
  sources: z.array(citationSchema).min(1),
});

/** An idea that thinkers originated, developed or criticized, such as natural law. */
export const conceptSchema = z.strictObject({
  id: idSchema,
  name: nonEmptyText,
  alt_names: z.array(nonEmptyText).default([]),
  fields: z.array(z.enum(FIELDS)).default([]),
  summary: nonEmptyText,
  thinkers: z.array(conceptLinkSchema).min(1),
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
export type NobelPrize = (typeof NOBEL_PRIZES)[number];
export type NobelRecord = z.infer<typeof nobelRecordSchema>;
export type Field = (typeof FIELDS)[number];
export type Relation = z.infer<typeof relationSchema>;
export type Check = z.infer<typeof checkSchema>;
export type Citation = z.infer<typeof citationSchema>;
export type Thinker = z.infer<typeof thinkerSchema>;
/** Who made a portrait, under what terms, and where it comes from. */
export type PortraitSource = Omit<z.infer<typeof imageSchema>, 'file'>;
export type School = z.infer<typeof schoolSchema>;
export type ConceptRole = (typeof CONCEPT_ROLES)[number];
export type Concept = z.infer<typeof conceptSchema>;
export type Era = z.infer<typeof eraSchema>;
export type TourStep = z.infer<typeof tourStepSchema>;
export type Tour = z.infer<typeof tourSchema>;

/** Everything read from `data/`, after each file passed its schema. */
export interface Dataset {
  eras: Era[];
  thinkers: Thinker[];
  schools: School[];
  concepts: Concept[];
  tours: Tour[];
}

/** What only the details drawer shows of a thinker: compiled into `details.json`. */
export type ThinkerText = Pick<Thinker, 'summary' | 'key_ideas' | 'works'> & {
  /** Set for exactly the thinkers with a portrait. */
  portrait?: PortraitSource;
};
/** What only the details drawer shows of a school. */
export type SchoolText = Pick<School, 'summary'>;
/** What only the details drawer shows of a relation, or of a thinker's link to a concept. */
export type RelationText = Pick<Relation, 'note' | 'sources'>;
/** What only the details drawer shows of a concept. */
export type ConceptText = Pick<Concept, 'summary'>;

/** A thinker as the map needs them: no relations, no drawer text and nothing only our scripts use. */
export type MapThinker = Omit<Thinker, 'relations' | 'wikidata' | 'image' | keyof ThinkerText> & {
  /** The portrait's file; its credit is in `ThinkerText`. */
  image?: Pick<NonNullable<Thinker['image']>, 'file'>;
};
export type MapSchool = Omit<School, 'relations' | keyof SchoolText>;
export type MapConcept = Omit<Concept, 'thinkers' | keyof ConceptText>;

/** A thinker's link to a concept, lifted out of the concept's file. */
export interface ConceptLink {
  /** `concept:<concept>:<thinker>`, apart from the relations' IDs. */
  id: string;
  concept: string;
  thinker: string;
  role: ConceptRole;
  confidence: Confidence;
}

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
  concepts: MapConcept[];
  /** Kept apart from `edges`: the path finder, focus and lineage follow only relations between people. */
  conceptLinks: ConceptLink[];
  /** Network position of every thinker and concept, computed at build time. */
  positions: Record<string, Position>;
  /**
   * Screen pixels per position unit at which the network is made to be seen; the
   * map measures its zoom from this to know which tiers to draw (see
   * src/data/layout.ts, NetworkLayout).
   */
  layoutScale: number;
  /** Guided tours, kept here rather than in `Details` so a link to one opens at once. */
  tours: Tour[];
  /** What was wrong with the parts the build set aside; absent when nothing was. */
  problems?: DataProblem[];
}

/** A fault in the data files, told to whoever opens the browser's console. */
export interface DataProblem {
  /** The file, or the ID of the entry, the fault is in. */
  where: string;
  message: string;
}

/** The compiled `public/details.json`: the drawer's text, by thinker, school, concept and link ID. */
export interface Details {
  thinkers: Record<string, ThinkerText>;
  schools: Record<string, SchoolText>;
  edges: Record<string, RelationText>;
  concepts: Record<string, ConceptText>;
  conceptLinks: Record<string, RelationText>;
}

export function isSymmetricRelation(type: RelationType): boolean {
  return (SYMMETRIC_RELATION_TYPES as readonly RelationType[]).includes(type);
}

export function isDraft(thinker: Pick<Thinker, 'status'>): boolean {
  return thinker.status === 'draft';
}
