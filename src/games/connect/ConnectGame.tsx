import { useMemo, useState } from 'react';
import type { GraphIndex } from '../../data/graphIndex.ts';
import type { MapThinker } from '../../data/schema.ts';
import { normalizeForSearch } from '../../explore/words.ts';
import { formatLifespan } from '../../format/dates.ts';
import { challengeHash, type Challenge } from '../challenge.ts';
import { PageHeading } from '../PageHeading.tsx';
import { seededRandom } from '../random.ts';
import { countOf, type GameResult } from '../result.ts';
import { ThinkerFace } from '../ThinkerFace.tsx';
import {
  connectionsOf,
  hasArrived,
  pickPair,
  startConnect,
  stepBack,
  stepTo,
  type ConnectState,
  type Pair,
} from './connect.ts';
import { connectResult } from './connectResult.ts';

/** With more connections than this, a box to look among them saves a long scroll. */
const MIN_CONNECTIONS_TO_FILTER = 12;

interface ConnectGameProps {
  world: GraphIndex;
  challenge: Challenge;
  onFinish: (result: GameResult) => void;
}

export function ConnectGame({ world, challenge, onFinish }: ConnectGameProps) {
  const pair = useMemo(
    () => pickPair(world, challenge.difficulty, seededRandom(challengeHash(challenge))),
    [world, challenge],
  );
  if (!pair)
    return <p>No two thinkers here are far enough apart. Please try another difficulty.</p>;
  return <Route world={world} pair={pair} onFinish={onFinish} />;
}

function Route({ world, pair, onFinish }: Omit<ConnectGameProps, 'challenge'> & { pair: Pair }) {
  const [state, setState] = useState<ConnectState>(() => startConnect(pair));
  const move = (next: ConnectState) => {
    setState(next);
    if (hasArrived(next, pair)) onFinish(connectResult(world, next, pair));
  };
  const start = world.thinkers.get(pair.startId)!;
  const goal = world.thinkers.get(pair.goalId)!;
  const here = world.thinkers.get(state.route.at(-1)!)!;

  return (
    <>
      <div className="connect-ends">
        <EndCard world={world} label="From" thinker={start} />
        <EndCard world={world} label="To" thinker={goal} />
      </div>
      <div className="game-bar">
        <p>
          {state.route.map((id, index) => (
            <span key={id}>
              {index > 0 && ' → '}
              {world.thinkers.get(id)?.name}
            </span>
          ))}{' '}
          → … → <strong>{goal.name}</strong>
        </p>
        <p className="games-note">{countOf(state.steps, 'step')} so far</p>
      </div>
      <Connections
        // A new list, which starts from its heading and with nothing typed.
        key={`${state.steps}/${here.id}`}
        world={world}
        here={here}
        isFirst={state.steps === 0}
        onPick={(id) => move(stepTo(state, id))}
      />
      <div className="game-actions">
        <button
          type="button"
          className="game-button"
          disabled={state.route.length < 2}
          onClick={() => move(stepBack(state))}
        >
          Go back a step
        </button>
        <button
          type="button"
          className="game-button"
          onClick={() => onFinish(connectResult(world, state, pair))}
        >
          Give up
        </button>
      </div>
      <p className="games-note">Going back counts as a step too.</p>
    </>
  );
}

function EndCard({
  world,
  label,
  thinker,
}: {
  world: GraphIndex;
  label: string;
  thinker: MapThinker;
}) {
  const eras = thinker.eras.map((id) => world.eras.get(id)?.name).filter(Boolean);
  return (
    <div className="connect-end">
      <ThinkerFace index={world} thinker={thinker} isLarge />
      <div>
        <span className="games-note">{label}</span>
        <strong>{thinker.name}</strong>
        <span className="games-note">{formatLifespan(thinker)}</span>
        <span className="games-note">{eras.join(', ')}</span>
      </div>
    </div>
  );
}

interface ConnectionsProps {
  world: GraphIndex;
  here: MapThinker;
  isFirst: boolean;
  onPick: (id: string) => void;
}

/** Everyone the player can go to from where they are. */
function Connections({ world, here, isFirst, onPick }: ConnectionsProps) {
  const [query, setQuery] = useState('');
  const all = useMemo(() => connectionsOf(world, here.id), [world, here]);
  const wanted = normalizeForSearch(query);
  const shown = all.filter(({ name }) => normalizeForSearch(name).includes(wanted));
  return (
    <section>
      <PageHeading level={2} takesFocus={!isFirst}>
        You are at {here.name}
      </PageHeading>
      <p>Whom do you go to next? {here.name}…</p>
      {all.length > MIN_CONNECTIONS_TO_FILTER && (
        <input
          type="search"
          className="connect-filter"
          aria-label={`Look among the ${all.length} connections of ${here.name}`}
          placeholder={`Look among ${all.length}…`}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      )}
      <ul className="connect-choices">
        {shown.map(({ id, name, relation }) => {
          const thinker = world.thinkers.get(id)!;
          return (
            <li key={id}>
              <button type="button" onClick={() => onPick(id)}>
                <ThinkerFace index={world} thinker={thinker} />
                <span>
                  <span className="games-note">{relation}</span> <strong>{name}</strong>{' '}
                  <span className="games-note">{formatLifespan(thinker)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {shown.length === 0 && <p role="status">No one here has that name.</p>}
    </section>
  );
}
