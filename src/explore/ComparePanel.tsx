import { useMemo, type ReactNode } from 'react';
import type { GraphIndex } from '../data/graphIndex.ts';
import type { ConceptRole, MapThinker } from '../data/schema.ts';
import { EntityLink } from '../details/EntityLink.tsx';
import type { DetailsState } from '../details/useDetails.ts';
import { formatDate, formatLifespan } from '../format/dates.ts';
import { kindLabel } from '../format/kind.ts';
import type { PathEnds } from '../view.ts';
import { compareThinkers, type Comparison } from './compare.ts';
import { describeStep } from './path.ts';
import { ThinkerPicker } from './ThinkerPicker.tsx';

const ROLE_VERBS: Record<ConceptRole, string> = {
  originated: 'originated it',
  developed: 'developed it',
  adopted: 'adopted it',
  critiqued: 'criticized it',
};

interface ComparePanelProps {
  index: GraphIndex;
  details: DetailsState;
  compared: PathEnds;
  onChange: (compared: PathEnds) => void;
  /** Opens the path finder on the two, for when nothing ties them directly. */
  onFindPath: () => void;
}

/** Sets two thinkers side by side, then lists what they share and where they part. */
export function ComparePanel({
  index,
  details,
  compared,
  onChange,
  onFindPath,
}: ComparePanelProps) {
  const { fromId, toId } = compared;
  const left = fromId ? index.thinkers.get(fromId) : undefined;
  const right = toId ? index.thinkers.get(toId) : undefined;
  return (
    <section className="panel compare-panel" aria-label="Compare two thinkers">
      <div className="path-ends">
        <ThinkerPicker
          index={index}
          label="First"
          id={fromId}
          onPick={(id) => onChange({ fromId: id, toId })}
          onClear={() => onChange({ fromId: null, toId })}
        />
        <ThinkerPicker
          index={index}
          label="Second"
          id={toId}
          onPick={(id) => onChange({ fromId, toId: id })}
          onClear={() => onChange({ fromId, toId: null })}
        />
      </div>
      {!left || !right ? (
        <p className="panel-hint">Pick two thinkers to see them side by side.</p>
      ) : left === right ? (
        <p className="panel-hint">That is the same thinker.</p>
      ) : (
        <>
          <SideBySide index={index} details={details} left={left} right={right} />
          <InCommon index={index} left={left} right={right} onFindPath={onFindPath} />
        </>
      )}
    </section>
  );
}

interface PairProps {
  index: GraphIndex;
  left: MapThinker;
  right: MapThinker;
}

function SideBySide({ index, details, left, right }: PairProps & { details: DetailsState }) {
  const texts = details.status === 'loaded' ? details.details.thinkers : {};
  const rows: { label: string; cell: (thinker: MapThinker) => ReactNode }[] = [
    { label: 'Lived', cell: formatLifespan },
    {
      label: 'From',
      cell: ({ origin, country }) =>
        origin ? [origin.place, origin.modern_country].filter(Boolean).join(', ') : country,
    },
    {
      label: 'Era',
      cell: ({ eras }) => eras.map((era) => index.eras.get(era)?.name ?? era).join(', '),
    },
    { label: 'Known as', cell: ({ kind }) => kindLabel(kind) },
    {
      label: 'Schools',
      cell: ({ schools }) => schools.length > 0 && <Names index={index} ids={schools} />,
    },
    {
      label: 'Fields',
      cell: ({ fields }) => fields.map((field) => field.replaceAll('-', ' ')).join(', '),
    },
    {
      label: 'Key ideas',
      cell: ({ id }) => <Titles titles={texts[id]?.key_ideas.map(({ title }) => title)} />,
    },
    {
      label: 'Works',
      cell: ({ id }) => (
        <Titles
          titles={texts[id]?.works.map(({ title, date }) =>
            date ? `${title} (${formatDate(date)})` : title,
          )}
        />
      ),
    },
  ];
  return (
    <table className="compare-table">
      <thead>
        <tr>
          {[left, right].map(({ id }) => (
            <th key={id} scope="col">
              <EntityLink index={index} id={id} />
            </th>
          ))}
        </tr>
      </thead>
      {rows.map(({ label, cell }) => (
        <tbody key={label}>
          <tr>
            <th colSpan={2} scope="rowgroup">
              {label}
            </th>
          </tr>
          <tr>
            {[left, right].map((thinker) => (
              <td key={thinker.id}>{cell(thinker) || '–'}</td>
            ))}
          </tr>
        </tbody>
      ))}
    </table>
  );
}

function Titles({ titles }: { titles: readonly string[] | undefined }) {
  if (!titles || titles.length === 0) return '–';
  return (
    <ul>
      {titles.map((title) => (
        <li key={title}>{title}</li>
      ))}
    </ul>
  );
}

function InCommon({ index, left, right, onFindPath }: PairProps & { onFindPath: () => void }) {
  const comparison = useMemo(() => compare(index, left.id, right.id), [index, left, right]);
  const { between, shared, divided, concepts } = comparison;
  const nameOf = (id: string) => index.thinkers.get(id)?.name ?? id;
  return (
    <div className="compare-common">
      <h2>Between them</h2>
      {between.length > 0 ? (
        <ul>
          {between.map((step) => (
            <li key={step.edge.id}>
              {left.name} {describeStep(step)} {right.name}{' '}
              <span className="compare-note">({step.edge.confidence})</span>
            </li>
          ))}
        </ul>
      ) : (
        <p>
          No direct connection.{' '}
          <button type="button" className="link-button" onClick={onFindPath}>
            Find a path between them
          </button>
        </p>
      )}
      {shared.map(({ label, ids }) => (
        <div key={label}>
          <h2>{label}</h2>
          <p>
            <Names index={index} ids={ids} />
          </p>
        </div>
      ))}
      {divided.length > 0 && (
        <>
          <h2>Divided over</h2>
          <ul>
            {divided.map(({ id, learner, critic }) => (
              <li key={id}>
                <EntityLink index={index} id={id} />
                <span className="compare-note">
                  : {nameOf(learner)} learned from them, {nameOf(critic)} criticized them
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {concepts.length > 0 && (
        <>
          <h2>Concepts</h2>
          <ul>
            {concepts.map(({ id, roles: [leftRole, rightRole] }) => (
              <li key={id}>
                <EntityLink index={index} id={id} />
                <span className="compare-note">
                  : {left.name} {ROLE_VERBS[leftRole]}, {right.name} {ROLE_VERBS[rightRole]}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/** Links to entries, separated by commas. */
function Names({ index, ids }: { index: GraphIndex; ids: readonly string[] }) {
  return ids.map((id, position) => (
    <span key={id}>
      {position > 0 && ', '}
      <EntityLink index={index} id={id} />
    </span>
  ));
}

/** The best known come first in every list. */
function compare({ graph, thinkers }: GraphIndex, leftId: string, rightId: string): Comparison {
  const tierOf = (id: string) => thinkers.get(id)?.tier ?? Number.POSITIVE_INFINITY;
  return compareThinkers(graph.edges, graph.conceptLinks, leftId, rightId, (left, right) => {
    const [leftTier, rightTier] = [tierOf(left), tierOf(right)];
    return leftTier === rightTier ? left.localeCompare(right, 'en') : leftTier - rightTier;
  });
}
