import type { GraphIndex } from '../data/graphIndex.ts';
import { thinkerPagePath } from '../textPages.ts';
import type { ResultRow, ResultSection } from './result.ts';
import { ThinkerFace } from './ThinkerFace.tsx';

type ResultRowsProps = Pick<ResultSection, 'rows' | 'isRoute'> & { index: GraphIndex };

export function ResultRows({ index, rows, isRoute }: ResultRowsProps) {
  return (
    <ol className="result-rows">
      {rows.map((row, position) => (
        // The same thinker can be passed twice on a route.
        <Row key={position} index={index} row={row} isRoute={isRoute} />
      ))}
    </ol>
  );
}

function Row({ index, row, isRoute }: { index: GraphIndex; row: ResultRow; isRoute: boolean }) {
  const thinkers = row.thinkerIds.flatMap((id) => index.thinkers.get(id) ?? []);
  const named = thinkers.find(({ name }) => name === row.name);
  const note = row.note && (
    <span className={`games-note mark-${row.mark ?? 'none'}`}>{row.note}</span>
  );
  return (
    <li>
      <span className="faces">
        {thinkers.map((thinker) => (
          <ThinkerFace key={thinker.id} index={index} thinker={thinker} />
        ))}
      </span>
      <span>
        {/* In a route the note leads from the thinker above to this one. */}
        {isRoute && note}
        {named ? (
          // Beside the result, which would be gone on coming back to it.
          <a href={thinkerPagePath(named.id)} target="_blank" rel="noreferrer">
            {row.name}
          </a>
        ) : (
          row.name
        )}
        {row.secret && <strong>{row.secret}</strong>}
        {!isRoute && note}
      </span>
    </li>
  );
}
