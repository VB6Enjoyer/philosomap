import { Fragment } from 'react';
import type { GraphIndex } from '../data/graphIndex.ts';
import { EntityLink } from '../details/EntityLink.tsx';
import { usePalette } from '../display/useDisplay.ts';
import type { EntityKind } from '../route.ts';
import { describeStep, type PathStep } from './path.ts';
import { SearchBox } from './SearchBox.tsx';

interface PathPanelProps {
  index: GraphIndex;
  fromId: string | null;
  toId: string | null;
  onChangeEnds: (fromId: string | null, toId: string | null) => void;
  /** null when there is no chain, undefined until both ends are picked. */
  path: PathStep[] | null | undefined;
  narrowed: boolean;
}

const THINKERS_ONLY: readonly EntityKind[] = ['thinker'];

/** Picks two thinkers and lists the shortest chain of relations between them. */
export function PathPanel({ index, fromId, toId, onChangeEnds, path, narrowed }: PathPanelProps) {
  return (
    <section className="panel path-panel" aria-label="Path finder">
      <div className="path-ends">
        <PathEnd
          index={index}
          label="From"
          id={fromId}
          onPick={(id) => onChangeEnds(id, toId)}
          onClear={() => onChangeEnds(null, toId)}
        />
        <PathEnd
          index={index}
          label="To"
          id={toId}
          onPick={(id) => onChangeEnds(fromId, id)}
          onClear={() => onChangeEnds(fromId, null)}
        />
      </div>
      {fromId && toId && (
        <button type="button" className="text-button" onClick={() => onChangeEnds(toId, fromId)}>
          Swap
        </button>
      )}
      <PathResult index={index} path={path} narrowed={narrowed} />
    </section>
  );
}

function PathEnd({
  index,
  label,
  id,
  onPick,
  onClear,
}: {
  index: GraphIndex;
  label: string;
  id: string | null;
  onPick: (id: string) => void;
  onClear: () => void;
}) {
  const name = id ? index.thinkers.get(id)?.name : undefined;
  return (
    <div className="path-end">
      <span className="path-end-label">{label}</span>
      {name ? (
        <span className="path-end-picked">
          {name}
          <button
            type="button"
            className="text-button"
            onClick={onClear}
            aria-label={`Clear ${label}`}
          >
            ×
          </button>
        </span>
      ) : (
        <SearchBox
          index={index}
          label={`${label} thinker`}
          placeholder="Thinker…"
          kinds={THINKERS_ONLY}
          onPick={(result) => onPick(result.id)}
        />
      )}
    </div>
  );
}

function PathResult({
  index,
  path,
  narrowed,
}: {
  index: GraphIndex;
  path: PathStep[] | null | undefined;
  narrowed: boolean;
}) {
  const palette = usePalette();
  if (path === undefined) {
    return <p className="panel-hint">Pick two thinkers to see how they are connected.</p>;
  }
  if (path === null) {
    return (
      <p className="panel-hint" role="status">
        No chain of relations connects them{narrowed ? ' with the current filters or focus' : ''}.
      </p>
    );
  }
  if (path.length === 0) return <p className="panel-hint">That is the same thinker.</p>;
  const first = path[0] as PathStep;
  return (
    <ol className="path-steps" role="status" aria-label={`${path.length} steps`}>
      <li>
        <EntityLink index={index} id={first.from} />
      </li>
      {path.map((step) => (
        <Fragment key={step.edge.id}>
          <li className="path-relation">
            <span
              className="relation-swatch"
              style={{ backgroundColor: palette.relations[step.edge.type] }}
            />
            {describeStep(step)}
            <span className="confidence">{step.edge.confidence}</span>
          </li>
          <li>
            <EntityLink index={index} id={step.to} />
          </li>
        </Fragment>
      ))}
    </ol>
  );
}
