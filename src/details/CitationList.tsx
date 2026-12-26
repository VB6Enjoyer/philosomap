import { checkMark, citationText } from '../data/citation.ts';
import type { Citation } from '../data/schema.ts';

/** The sources of one connection, each with whether it was compared with the text. */
export function CitationList({ citations }: { citations: readonly Citation[] }) {
  return (
    <ul className="citations">
      {citations.map((citation) => {
        const { status, label } = checkMark(citation);
        const text = citationText(citation);
        return (
          <li key={text}>
            <cite>{text}</cite> <span className={`check check-${status}`}>{label}</span>
          </li>
        );
      })}
    </ul>
  );
}
