/**
 * Thinkers' works and key ideas, made ready to search. They arrive with the
 * drawer's text, after the map, so the search finds names alone until then.
 */
import type { Details } from '../data/schema.ts';
import { normalizeForSearch, splitWords } from './words.ts';

export type FoundIn = 'work' | 'idea';

/** The work or key idea a thinker was found by. */
export interface FoundText {
  in: FoundIn;
  title: string;
}

interface SearchableText {
  found: FoundText;
  /** Words of the title, each after a space, so a word's start can be looked for. */
  title: string;
  /** The same for what is said about an idea; empty for a work. */
  body: string;
}

/** Each thinker's works and key ideas, by the thinker's ID. */
export type TextIndex = ReadonlyMap<string, readonly SearchableText[]>;

/** How well a work or idea matched; lower is better. */
export const TEXT_MATCH = { title: 0, titleStart: 1, inTitle: 2, inBody: 3 } as const;
export type TextMatch = (typeof TEXT_MATCH)[keyof typeof TEXT_MATCH];

/** Shorter queries start a word of nearly every thinker's works. */
const MIN_QUERY_CHARS = 3;
/** "The Republic" and "Republic" are the same title. */
const LEADING_ARTICLE = /^ (the|a|an) (?=.)/;

export function indexTexts(thinkers: Details['thinkers']): TextIndex {
  return new Map(
    Object.entries(thinkers).map(([id, { works, key_ideas }]) => [
      id,
      [
        ...works.map(({ title }) => searchable({ in: 'work', title }, '')),
        ...key_ideas.map(({ title, text }) => searchable({ in: 'idea', title }, text)),
      ],
    ]),
  );
}

export interface TextQuery {
  phrase: string;
  words: string[];
}

/** `query` ready for `bestText`, or null when it is too short to look for in works and ideas. */
export function textQuery(query: string): TextQuery | null {
  const phrase = asPhrase(query);
  if (phrase.trim().length < MIN_QUERY_CHARS) return null;
  return { phrase, words: splitWords(phrase).map((word) => ` ${word}`) };
}

/** The work or idea among `texts` that matches the query best, or null when none does. */
export function bestText(
  texts: readonly SearchableText[],
  { phrase, words }: TextQuery,
): { found: FoundText; match: TextMatch } | null {
  let best: { found: FoundText; match: TextMatch } | null = null;
  for (const text of texts) {
    const match = matchText(text, phrase, words);
    if (match !== null && (!best || match < best.match)) best = { found: text.found, match };
  }
  return best;
}

function matchText(
  { title, body }: SearchableText,
  phrase: string,
  words: readonly string[],
): TextMatch | null {
  if (title === phrase) return TEXT_MATCH.title;
  if (title.startsWith(phrase)) return TEXT_MATCH.titleStart;
  if (words.every((word) => title.includes(word))) return TEXT_MATCH.inTitle;
  return body.includes(phrase) ? TEXT_MATCH.inBody : null;
}

function searchable(found: FoundText, body: string): SearchableText {
  return { found, title: asPhrase(found.title), body: spacedWords(body) };
}

function asPhrase(text: string): string {
  return spacedWords(text).replace(LEADING_ARTICLE, ' ');
}

function spacedWords(text: string): string {
  return splitWords(normalizeForSearch(text))
    .map((word) => ` ${word}`)
    .join('');
}
