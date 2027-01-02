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

/**
 * Whether a place is named in the rest of a citation, on its own or within a range:
 * II.6 is not in "II.60" nor in "VII.6", and 483b is in "482c–527e".
 */
function namesPlace(rest: string, place: string): boolean {
  return (
    rest.split(/[^\p{L}\p{N}.:]+/u).includes(place) ||
    [...rest.matchAll(RANGE)].some(([, start = '', end = '']) => isWithin(place, start, end))
  );
}

const RANGE = /([\p{L}\p{N}.:]+)–([\p{L}\p{N}.:]+)/gu;

/** A place such as VIII.54 or 482c, taken apart so that two of them can be compared. */
interface PlaceParts {
  /** What the number counts within, such as "VIII."; empty for a page of Plato. */
  division: string;
  number: number;
  /** The part of a page, "a" to "e" in Plato and to "f" in Plutarch; empty for the whole page. */
  letter: string;
}

const PLACE = /^(?<division>.*?)(?<number>\d+)(?<letter>[a-f]?)$/;
const PAGE_PART = /^[a-f]$/;

function partsOf(place: string): PlaceParts | undefined {
  const groups = PLACE.exec(place)?.groups;
  if (!groups) return undefined;
  return {
    division: groups['division'] ?? '',
    number: Number(groups['number']),
    letter: groups['letter'] ?? '',
  };
}

/** The end of a range, which leaves out what it shares with the start: "568a–c", "VIII.54–56". */
function endOf(end: string, start: PlaceParts): PlaceParts | undefined {
  if (PAGE_PART.test(end)) return { ...start, letter: end };
  const parts = partsOf(end);
  return parts && { ...parts, division: parts.division || start.division };
}

function isWithin(place: string, start: string, end: string): boolean {
  const placeParts = partsOf(place);
  const startParts = partsOf(start);
  const endParts = startParts && endOf(end, startParts);
  if (!placeParts || !startParts || !endParts) return false;
  const sameDivision =
    placeParts.division === startParts.division && placeParts.division === endParts.division;
  return sameDivision && !isBefore(placeParts, startParts) && !isAfter(placeParts, endParts);
}

function isBefore(place: PlaceParts, start: PlaceParts): boolean {
  return (
    place.number < start.number || (place.number === start.number && place.letter < start.letter)
  );
}

function isAfter(place: PlaceParts, end: PlaceParts): boolean {
  if (place.number !== end.number) return place.number > end.number;
  // A range that ends with a whole page takes in every part of that page.
  return end.letter !== '' && place.letter > end.letter;
}

function quotationOf(
  { rights, language, translator: translatorOfWork, edition }: QuotedWork,
  { place, text, translation, translator = translatorOfWork, link }: Passage,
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
