import { checkMark, citationText } from '../data/citation.ts';
import type { Citation } from '../data/schema.ts';
import type { Quotations } from '../quotations/compile.ts';
import { QuotedCitation } from '../quotations/QuotedCitation.tsx';
import { passageId } from '../quotations/show.ts';

interface CitationListProps {
  /** ID of the connection the citations are for. */
  linkId: string;
  citations: readonly Citation[];
  /** The passages quoted for this connection, by citation. */
  passages?: Quotations[string];
}

/** The sources of one connection, each with whether it was compared with the text. */
export function CitationList({ linkId, citations, passages = {} }: CitationListProps) {
  return (
    <ul className="citations">
      {citations.map((citation, index) => {
        const { status, label } = checkMark(citation);
        const text = citationText(citation);
        const quoted = passages[text];
        return (
          <li key={text}>
            {quoted ? (
              <QuotedCitation id={passageId(linkId, index)} citation={text} passages={quoted} />
            ) : (
              <cite>{text}</cite>
            )}{' '}
            <span className={`check check-${status}`}>{label}</span>
          </li>
        );
      })}
    </ul>
  );
}
