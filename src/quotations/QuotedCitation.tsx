import type { Quotation } from './compile.ts';
import { CONTEXT_LINK_LABEL, SHOW_PASSAGE_LABEL, creditOf } from './show.ts';

interface QuotedCitationProps {
  /** Unique on the page: ties the button to what it opens. */
  id: string;
  citation: string;
  passages: readonly Quotation[];
}

/** A citation that opens the passages it refers to; `quotedCitation` in scripts/pages/render.ts is its twin. */
export function QuotedCitation({ id, citation, passages }: QuotedCitationProps) {
  return (
    <>
      <button type="button" className="passage-button" popoverTarget={id}>
        <cite>{citation}</cite>
        <span className="passage-mark" aria-hidden="true">
          ❞
        </span>
        <span className="visually-hidden">, {SHOW_PASSAGE_LABEL}</span>
      </button>
      <div id={id} popover="auto" className="passage" role="group" aria-label={citation}>
        <p className="passage-source">{citation}</p>
        {passages.map((passage) => (
          <PassageText key={passage.text} passage={passage} />
        ))}
      </div>
    </>
  );
}

function PassageText({ passage }: { passage: Quotation }) {
  const { text, translation, language, place, link } = passage;
  return (
    <figure>
      {translation && <blockquote>{translation}</blockquote>}
      <blockquote lang={language} className={translation && 'passage-original'}>
        {text}
      </blockquote>
      <figcaption>
        {[place, creditOf(passage)].filter(Boolean).join(' · ')}
        {link && (
          <>
            {' · '}
            <a href={link}>{CONTEXT_LINK_LABEL}</a>
          </>
        )}
      </figcaption>
    </figure>
  );
}
