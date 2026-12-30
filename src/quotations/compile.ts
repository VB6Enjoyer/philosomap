/**
 * Pairs each quoted passage with the citation it is evidence for, for
 * `public/quotations.json`. A passage that no longer matches a citation is
 * reported and left out, so none is shown beside a claim it was not chosen for.
 */
import { citationText } from '../data/citation.ts';
import type { Citation, Details } from '../data/schema.ts';
import type { Passage, QuotedWork } from './schema.ts';

/** A passage as it is shown, with all there is to say about where it comes from. */
export interface Quotation {
  place: string;
  text: string;
  language: string;
  copyrighted: boolean;
  translation?: string;
  translator?: string;
  edition?: string;
  link?: string;
}

/** The passages of each relation, by relation ID and then by the text of the citation. */
export type Quotations = Record<string, Record<string, Quotation[]>>;

export interface QuotationProblem {
  /** ID of the work, which is the name of its file. */
  work: string;
  message: string;
}

export interface CompiledQuotations {
  quotations: Quotations;
  problems: QuotationProblem[];
}

export function compileQuotations(
  works: readonly QuotedWork[],
  relations: Details['edges'],
): CompiledQuotations {
  const quotations: Quotations = {};
  const problems: QuotationProblem[] = [];
  const seenWorks = new Set<string>();
  for (const work of works) {
    // The limit on how much of a work is quoted is checked file by file.
    if (seenWorks.has(work.work)) {
      problems.push({ work: work.id, message: `"${work.work}" already has a file` });
      continue;
    }
    seenWorks.add(work.work);
    for (const passage of work.passages) {
      for (const relationId of passage.relations) {
        const citation = findCitation(work, passage, relations[relationId]?.sources ?? []);
        if (citation === undefined) {
          problems.push({
            work: work.id,
            message: `relation "${relationId}" has no citation of "${work.work}" at ${passage.place}`,
          });
          continue;
        }
        const ofRelation = (quotations[relationId] ??= {});
        (ofRelation[citation] ??= []).push(quotationOf(work, passage));
      }
    }
  }
  return { quotations, problems };
}

function findCitation(
  { work }: QuotedWork,
  { place }: Passage,
  sources: readonly Citation[],
): string | undefined {
  return sources
    .map(citationText)
    .find((text) => text.startsWith(work) && namesPlace(text.slice(work.length), place));
}

/** Whether a place stands on its own in the rest of a citation: II.6 is not in "II.60" nor in "VII.6". */
function namesPlace(rest: string, place: string): boolean {
  return rest.split(/[^\p{L}\p{N}.:]+/u).includes(place);
}

function quotationOf(
  { rights, language, translator, edition }: QuotedWork,
  { place, text, translation, link }: Passage,
): Quotation {
  return {
    place,
    text,
    language,
    copyrighted: rights === 'copyrighted',
    ...(translation && { translation, translator }),
    ...(edition && { edition }),
    ...(link && { link }),
  };
}
