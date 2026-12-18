/**
 * What the suggestion form may send. Everything a reader types is checked here,
 * with length limits, before anything reaches GitHub.
 */
import { z } from 'zod';
import {
  CONFIDENCE_LEVELS,
  RELATION_TYPES,
  THINKER_KINDS,
  historicalDateSchema,
  idSchema,
} from '../../src/data/schema.ts';

export const LIMITS = {
  name: 120,
  note: 600,
  source: 300,
  sources: 5,
  summary: 1500,
  credit: 80,
  relations: 5,
} as const;

/** Trimmed, with runs of whitespace (line breaks included) and control characters made single spaces. */
function text(max: number) {
  return z
    .string()
    .transform((value) => value.replace(/[\s\p{Cc}]+/gu, ' ').trim())
    .pipe(z.string().min(1, 'is required').max(max, `must be at most ${max} characters`));
}

const relationFields = z.strictObject({
  type: z.enum(RELATION_TYPES),
  target: idSchema,
  confidence: z.enum(CONFIDENCE_LEVELS),
  note: text(LIMITS.note),
  sources: z.array(text(LIMITS.source)).min(1, 'needs a source').max(LIMITS.sources),
});

/** Fields every suggestion carries besides its content. */
const common = {
  /** A name or handle to thank in the pull request; optional. */
  credit: z
    .string()
    .transform((value) => value.replace(/[^\p{L}\p{N} .'_-]/gu, '').trim())
    .pipe(z.string().max(LIMITS.credit))
    .optional(),
};

export const relationSuggestionSchema = z
  .strictObject({
    suggestion: z.literal('relation'),
    /** The thinker on the recording side: the student, the one influenced, the critic. */
    thinker: idSchema,
    relation: relationFields,
    ...common,
  })
  .refine((request) => request.thinker !== request.relation.target, {
    message: 'a thinker cannot be related to themselves',
    path: ['relation', 'target'],
  });

export const thinkerSuggestionSchema = z.strictObject({
  suggestion: z.literal('thinker'),
  thinker: z.strictObject({
    name: text(LIMITS.name),
    native_name: text(LIMITS.name).optional(),
    kind: z.enum(THINKER_KINDS),
    born: historicalDateSchema.optional(),
    died: historicalDateSchema.optional(),
    era: idSchema,
    wikidata: z
      .string()
      .regex(/^Q\d+$/, 'must be a Wikidata item ID such as Q868')
      .optional(),
    summary: text(LIMITS.summary),
    /** How the new thinker relates to thinkers already on the map, from their side. */
    relations: z.array(relationFields).min(1, 'needs a relation').max(LIMITS.relations),
  }),
  ...common,
});

export const suggestionSchema = z.union([relationSuggestionSchema, thinkerSuggestionSchema]);

export type RelationSuggestion = z.infer<typeof relationSuggestionSchema>;
export type ThinkerSuggestion = z.infer<typeof thinkerSuggestionSchema>;
export type Suggestion = z.infer<typeof suggestionSchema>;
