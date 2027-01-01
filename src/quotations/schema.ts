/**
 * What one file of `quotations/works/` may hold: passages of one work, shown as
 * the evidence for connections that cite it. They are kept out of `data/`, which
 * is released under CC0, because the words are not ours to release; and one file
 * holds all there is of a work, so that it can be taken down by deleting it.
 */
import { z } from 'zod';
import { countWords } from './words.ts';

/**
 * Our own limits for works in copyright. No law gives a number: quotation has to
 * be short and serve a purpose, so these keep to what shows that a claim is made.
 */
export const MAX_WORDS_PER_PASSAGE = 50;
export const MAX_WORDS_PER_WORK = 300;

const nonEmptyText = z.string().trim().min(1);

export const passageSchema = z.strictObject({
  /** IDs of the relations it is evidence for, e.g. `plato:studied_under:socrates`. */
  relations: z.array(nonEmptyText).min(1),
  /** Where it is in the work, written as in the citation: `III.46`, `59b`, `322`. */
  place: nonEmptyText,
  /** Copied from the text as it stands; `[…]` marks what is left out. */
  text: nonEmptyText,
  /** In English; left out when `text` is. */
  translation: nonEmptyText.optional(),
  /** Whose the translation is, when it is not by the translator of the work. */
  translator: nonEmptyText.optional(),
  /** Where the passage can be read in context. */
  link: z.url({ protocol: /^https$/ }).optional(),
});

export const quotedWorkSchema = z
  .strictObject({
    id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'must be a lowercase slug'),
    /** How citations of the work begin, up to the place. */
    work: nonEmptyText,
    rights: z.enum(['public-domain', 'copyrighted']),
    /** Language of the passages as an ISO 639 code: `grc`, `la`, `es`. */
    language: z.string().regex(/^[a-z]{2,3}$/, 'must be an ISO 639 code such as grc'),
    /** The edition the text was copied from, when `work` does not name it. */
    edition: nonEmptyText.optional(),
    /** Whose the translations are: a published translator, or `AI_CHECKER` for our own. */
    translator: nonEmptyText.optional(),
    passages: z.array(passageSchema).min(1),
  })
  .refine(
    (work) =>
      work.passages.every(
        ({ translation, translator }) => !translation || translator || work.translator,
      ),
    { path: ['translator'], message: 'must be named when a passage has a translation' },
  )
  .refine(
    ({ rights, passages }) =>
      rights === 'public-domain' ||
      passages.every(({ text }) => countWords(text) <= MAX_WORDS_PER_PASSAGE),
    {
      path: ['passages'],
      message: `must have at most ${MAX_WORDS_PER_PASSAGE} words each in a copyrighted work`,
    },
  )
  .refine(
    ({ rights, passages }) =>
      rights === 'public-domain' ||
      passages.reduce((total, { text }) => total + countWords(text), 0) <= MAX_WORDS_PER_WORK,
    {
      path: ['passages'],
      message: `must have at most ${MAX_WORDS_PER_WORK} words in all in a copyrighted work`,
    },
  );

export type Passage = z.infer<typeof passageSchema>;
export type QuotedWork = z.infer<typeof quotedWorkSchema>;
