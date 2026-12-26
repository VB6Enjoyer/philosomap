import { Fragment } from 'react';
import type { GraphIndex } from '../data/graphIndex.ts';
import { EntityLink } from '../details/EntityLink.tsx';
import { usePalette } from '../display/useDisplay.ts';
import { describeStep, type PathStep } from './path.ts';
import { ThinkerPicker } from './ThinkerPicker.tsx';

interface PathPanelProps {
  index: GraphIndex;
  fromId: string | null;
  toId: string | null;
  onChangeEnds: (fromId: string | null, toId: string | null) => void;
  /** null when there is no chain, undefined until both ends are picked. */
  path: PathStep[] | null | undefined;
  narrowed: boolean;
}

/** Picks two thinkers and lists the shortest chain of relations between them. */
export function PathPanel({ index, fromId, toId, onChangeEnds, path, narrowed }: PathPanelProps) {
  return (
    <section className="panel path-panel" aria-label="Path finder">
      <div className="path-ends">
        <ThinkerPicker
          index={index}
          label="From"
          id={fromId}
          onPick={(id) => onChangeEnds(id, toId)}
          onClear={() => onChangeEnds(null, toId)}
        />
        <ThinkerPicker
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
