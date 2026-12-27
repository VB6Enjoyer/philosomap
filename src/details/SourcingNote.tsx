import type { GraphIndex } from '../data/graphIndex.ts';
import type { NamedEntry } from '../namedEntry.ts';
import { openReportDialog } from '../report/dialog.ts';
import { sourcingOf } from './sourcing.ts';
import type { DetailsState } from './useDetails.ts';

interface SourcingNoteProps {
  index: GraphIndex;
  entry: NamedEntry;
  details: DetailsState;
}

/** What the entry's connections rest on, with ways to improve it. */
export function SourcingNote({ index, entry, details }: SourcingNoteProps) {
  if (details.status !== 'loaded') return null;
  const { edges, conceptLinks } = index.graph;
  const sourcing = sourcingOf(entry.id, edges, conceptLinks, details.details);
  if (!sourcing) return null;
  return (
    <p className="sourcing">
      <span className="sourcing-share" aria-hidden="true">
        <span style={{ width: `${sourcing.share * 100}%` }} />
      </span>
      {sourcing.text}
      {sourcing.share < 1 && (
        <>
          {' '}
          <button
            type="button"
            className="link-button"
            aria-haspopup="dialog"
            onClick={() => openReportDialog({ kind: 'addition', entry })}
          >
            Suggest a better source
          </button>
        </>
      )}
      <br />
      {sourcing.checks}{' '}
      <button
        type="button"
        className="link-button"
        aria-haspopup="dialog"
        onClick={() => openReportDialog({ kind: 'check', entry })}
      >
        Check a citation
      </button>
      {' · '}
      <a href="/about/#criteria-checked">What this means</a>
    </p>
  );
}
