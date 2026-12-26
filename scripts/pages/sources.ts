/** What the dataset's relations rest on, for the Stats and About pages. */
import type { Citation, Confidence, Details, Graph } from '../../src/data/schema.ts';
import { isWikipedia, restsOnWikipedia } from '../../src/data/wikipedia.ts';

const WIKIPEDIA = 'Wikipedia';
/** Who or what a source is by: `Aristotle` for `Aristotle, Metaphysics I.6`. */
export function sourceAuthor(source: string): string {
  return isWikipedia(source) ? WIKIPEDIA : source.split(/,|\s\(/)[0]!.trim();
}

/** Every citation of the relations; those of the links to concepts are not counted. */
export function relationCitations({ edges }: Details): Citation[] {
  return Object.values(edges).flatMap(({ sources }) => sources);
}

/** How many relations rest on Wikipedia alone, of all or of those with one confidence level. */
export function restingOnWikipedia(
  { edges }: Graph,
  details: Details,
  confidence?: Confidence,
): { count: number; total: number } {
  const judged = edges.filter((edge) => !confidence || edge.confidence === confidence);
  const resting = judged.filter(({ id }) => restsOnWikipedia(details.edges[id]!.sources));
  return { count: resting.length, total: judged.length };
}
