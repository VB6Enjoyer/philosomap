/** What the dataset's relations rest on, for the Stats and About pages. */
import type { Confidence, Details, Graph } from '../../src/data/schema.ts';

const WIKIPEDIA = 'Wikipedia';
/** `Wikipedia, Plato`, `Wikipedia (German), Adolf Bastian` or `German Wikipedia, Hans Neisser`. */
const WIKIPEDIA_SOURCE = /^(\p{L}+ )?Wikipedia\b/u;

export function isWikipedia(source: string): boolean {
  return WIKIPEDIA_SOURCE.test(source);
}

/** Who or what a source is by: `Aristotle` for `Aristotle, Metaphysics I.6`. */
export function sourceAuthor(source: string): string {
  return isWikipedia(source) ? WIKIPEDIA : source.split(/,|\s\(/)[0]!.trim();
}

/** How many relations rest on Wikipedia alone, of all or of those with one confidence level. */
export function restingOnWikipedia(
  { edges }: Graph,
  details: Details,
  confidence?: Confidence,
): { count: number; total: number } {
  const judged = edges.filter((edge) => !confidence || edge.confidence === confidence);
  const resting = judged.filter(({ id }) => details.edges[id]!.sources.every(isWikipedia));
  return { count: resting.length, total: judged.length };
}
