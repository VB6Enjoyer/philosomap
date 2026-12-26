import { useEffect, useSyncExternalStore } from 'react';
import type { DetailsState } from '../details/useDetails.ts';
import type { NamedEntry } from '../namedEntry.ts';
import { reader } from './listen.ts';
import { listenLabel, type Reader } from './reader.ts';
import { spokenPieces, type SpokenEntry } from './spokenText.ts';

interface ListenButtonProps {
  entry: NamedEntry;
  details: DetailsState;
}

/** Reads an entry's summary and key ideas aloud; absent where the browser cannot, or before they load. */
export function ListenButton({ entry, details }: ListenButtonProps) {
  const spoken = spokenEntry(entry, details);
  return reader && spoken ? <Listen reader={reader} id={entry.id} spoken={spoken} /> : null;
}

function Listen({ reader, id, spoken }: { reader: Reader; id: string; spoken: SpokenEntry }) {
  const state = useSyncExternalStore(reader.subscribe, reader.current);
  // Stops when another entry opens, or the drawer closes.
  useEffect(() => reader.stop, [reader, id]);
  return (
    <button
      type="button"
      className="link-button"
      onClick={() => reader.toggle(id, spokenPieces(spoken))}
    >
      {listenLabel(state, id)}
    </button>
  );
}

function spokenEntry({ kind, id, name }: NamedEntry, details: DetailsState): SpokenEntry | null {
  if (details.status !== 'loaded') return null;
  const { thinkers, schools, concepts } = details.details;
  if (kind === 'thinker') {
    const text = thinkers[id];
    return text ? { name, summary: text.summary, keyIdeas: text.key_ideas } : null;
  }
  const text = kind === 'school' ? schools[id] : concepts[id];
  return text ? { name, summary: text.summary, keyIdeas: [] } : null;
}
