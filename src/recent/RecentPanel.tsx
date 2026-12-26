import { useSyncExternalStore } from 'react';
import type { GraphIndex } from '../data/graphIndex.ts';
import { EntityLink } from '../details/EntityLink.tsx';
import { findEntry } from '../namedEntry.ts';
import { recent } from './recent.ts';

/** The entries the reader opened last, to go back to one. */
export function RecentPanel({ index }: { index: GraphIndex }) {
  const { ids } = useSyncExternalStore(recent.subscribe, recent.current);
  const known = ids.filter((id) => findEntry(index, id));
  if (known.length === 0) {
    return (
      <section className="panel" aria-label="Recently viewed">
        <p className="panel-hint">
          Nothing yet. The thinkers, schools and concepts you open are listed here, in this browser
          only.
        </p>
      </section>
    );
  }
  return (
    <section className="panel" aria-label="Recently viewed">
      <p className="panel-status">
        The last {known.length} you opened
        <button type="button" className="text-button" onClick={recent.clear}>
          Clear
        </button>
      </p>
      <ol className="entry-list">
        {known.map((id) => (
          <li key={id}>
            <EntityLink index={index} id={id} />
          </li>
        ))}
      </ol>
      <p className="panel-hint">Remembered in this browser only.</p>
    </section>
  );
}
