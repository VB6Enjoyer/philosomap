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
  message: 2000,
  page: 500,
  browser: 300,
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

/** Like `text`, but keeping line breaks, at most one blank line at a time. */
function paragraphs(max: number) {
  return z
    .string()
    .transform((value) =>
      value
        .replace(/\r\n?/g, '\n')
        .replace(/[^\P{Cc}\n]+/gu, ' ')
        .replace(/\n\s*\n/g, '\n\n')
        .trim(),
    )
    .pipe(z.string().min(1, 'is required').max(max, `must be at most ${max} characters`));
}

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

export const REPORT_KINDS = ['bug', 'problem', 'addition', 'check'] as const;
export const ENTRY_KINDS = ['thinker', 'school', 'concept'] as const;

/** Something in a reader's own words, which becomes an issue rather than a change to the data. */
export const reportSchema = z.strictObject({
  suggestion: z.literal('report'),
  report: z.enum(REPORT_KINDS),
  /** The entry it is about; none for the site as a whole. */
  about: z.strictObject({ kind: z.enum(ENTRY_KINDS), id: idSchema }).optional(),
  message: paragraphs(LIMITS.message),
  /** Where and with what a bug was seen, when the reader agrees to send it. */
  seen: z.strictObject({ page: text(LIMITS.page), browser: text(LIMITS.browser) }).optional(),
  ...common,
});

export const suggestionSchema = z.union([
  relationSuggestionSchema,
  thinkerSuggestionSchema,
  reportSchema,
]);

export type RelationSuggestion = z.infer<typeof relationSuggestionSchema>;
export type ThinkerSuggestion = z.infer<typeof thinkerSuggestionSchema>;
export type Report = z.infer<typeof reportSchema>;
export type Suggestion = z.infer<typeof suggestionSchema>;
