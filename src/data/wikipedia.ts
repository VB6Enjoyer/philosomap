/** Telling a Wikipedia article from the other works a claim can cite. */
import { citationText } from './citation.ts';
import type { Citation } from './schema.ts';

/** `Wikipedia, Plato`, `Wikipedia (German), Adolf Bastian` or `German Wikipedia, Hans Neisser`. */
const WIKIPEDIA_SOURCE = /^(\p{L}+ )?Wikipedia\b/u;

export function isWikipedia(source: string): boolean {
  return WIKIPEDIA_SOURCE.test(source);
}

/** Whether a claim with these sources has nothing better to rest on. */
export function restsOnWikipedia(sources: readonly Citation[]): boolean {
  return sources.map(citationText).every(isWikipedia);
}
