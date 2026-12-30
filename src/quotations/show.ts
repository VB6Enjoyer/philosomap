/** What the drawer and the text pages say about a quoted passage, each in its own markup. */
import { AI_CHECKER } from '../data/vocabulary.ts';
import type { Quotation } from './compile.ts';

/** Announced after the citation, whose text is the button; sighted readers see a quotation mark. */
export const SHOW_PASSAGE_LABEL = 'show the passage';
export const CONTEXT_LINK_LABEL = 'Read in context';

/** The `id` that ties a citation's button to its passages; a page shows each relation once. */
export function passageId(relationId: string, citationIndex: number): string {
  return `passage-${relationId}-${citationIndex}`;
}

/** Whose words these are: the edition, the translator and whether the work is in copyright. */
export function creditOf({ edition, translator, copyrighted }: Quotation): string {
  const translation = translator === AI_CHECKER ? 'ours, by AI' : translator;
  const credits =
    edition && edition === translation
      ? [`Text and translation: ${edition}`]
      : [
          ...(edition ? [`Text: ${edition}`] : []),
          ...(translation ? [`Translation: ${translation}`] : []),
        ];
  return [...credits, ...(copyrighted ? ['In copyright, quoted as evidence'] : [])].join(' · ');
}
