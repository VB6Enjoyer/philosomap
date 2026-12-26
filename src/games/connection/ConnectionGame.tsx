import { useMemo } from 'react';
import type { GraphIndex } from '../../data/graphIndex.ts';
import type { Details } from '../../data/schema.ts';
import { shortestPath } from '../../explore/path.ts';
import { challengeHash, type Challenge } from '../challenge.ts';
import { seededRandom } from '../random.ts';
import { RelationNotes } from '../RelationNotes.tsx';
import type { GameResult } from '../result.ts';
import { Rounds, rightOrNot } from '../Rounds.tsx';
import { ThinkerCard } from '../ThinkerCard.tsx';
import {
  CONNECTION_KINDS,
  CONNECTION_LABELS,
  connectionPoints,
  pickConnections,
  type ConnectionKind,
  type ConnectionRound,
} from './connection.ts';
import { connectionResult } from './connectionResult.ts';

interface ConnectionGameProps {
  world: GraphIndex;
  texts: Details['edges'];
  challenge: Challenge;
  onFinish: (result: GameResult) => void;
}

export function ConnectionGame({ world, texts, challenge, onFinish }: ConnectionGameProps) {
  const rounds = useMemo(
    () => pickConnections(world, seededRandom(challengeHash(challenge))),
    [world, challenge],
  );
  return (
    <Rounds<ConnectionRound, ConnectionKind>
      questions={rounds}
      noun="Pair"
      pointsOf={connectionPoints}
      ask={(round, onAnswer) => <Pair world={world} round={round} onAnswer={onAnswer} />}
      verdict={(round, answer) => rightOrNot(connectionPoints(round, answer))}
      nameOf={(answer) => CONNECTION_LABELS[answer]}
      review={({ ids, kinds }) => (
        <>
          <Faces world={world} ids={ids} />
          {kinds.includes('none') ? (
            <Unconnected world={world} ids={ids} />
          ) : (
            <RelationNotes world={world} texts={texts} ids={ids} />
          )}
        </>
      )}
      onFinish={(answers) => onFinish(connectionResult(world, rounds, answers))}
    />
  );
}

interface PairProps {
  world: GraphIndex;
  round: ConnectionRound;
  onAnswer: (answer: ConnectionKind) => void;
}

function Pair({ world, round, onAnswer }: PairProps) {
  return (
    <>
      <Faces world={world} ids={round.ids} />
      <p>What did they have to do with each other?</p>
      <ul className="choices">
        {CONNECTION_KINDS.map((kind) => (
          <li key={kind}>
            <button type="button" onClick={() => onAnswer(kind)}>
              {CONNECTION_LABELS[kind]}
            </button>
          </li>
        ))}
      </ul>
      <p className="games-note">Where there is more than one connection, any of them is right.</p>
    </>
  );
}

function Faces({ world, ids }: { world: GraphIndex; ids: ConnectionRound['ids'] }) {
  return (
    <div className="thinker-cards">
      {ids.map((id) => (
        <ThinkerCard key={id} world={world} thinker={world.thinkers.get(id)!} />
      ))}
    </div>
  );
}

/** The way from one to the other, since nothing links them directly. */
function Unconnected({
  world,
  ids: [from, to],
}: {
  world: GraphIndex;
  ids: ConnectionRound['ids'];
}) {
  const route = shortestPath(world.graph.edges, from, to) ?? [];
  const names = [from, ...route.map((step) => step.to)].map((id) => world.thinkers.get(id)?.name);
  return (
    <>
      <p>
        <strong>The map records no connection between them.</strong>
      </p>
      {route.length > 0 && <p>The shortest way from one to the other: {names.join(' → ')}.</p>}
    </>
  );
}
