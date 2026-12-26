import { useMemo, useState } from 'react';
import type { GraphIndex } from '../../data/graphIndex.ts';
import { challengeHash, type Challenge } from '../challenge.ts';
import { seededRandom } from '../random.ts';
import { ResultRows } from '../ResultRows.tsx';
import { countOf, type GameResult } from '../result.ts';
import { Rounds } from '../Rounds.tsx';
import { maxOrderPoints, orderPoints, pickOrders } from './order.ts';
import { orderResult, orderRows } from './orderResult.ts';
import { SortableThinkers } from './SortableThinkers.tsx';

type Ids = readonly string[];

interface OrderGameProps {
  world: GraphIndex;
  challenge: Challenge;
  onFinish: (result: GameResult) => void;
}

export function OrderGame({ world, challenge, onFinish }: OrderGameProps) {
  const rounds = useMemo(
    () => pickOrders(world, challenge.difficulty, seededRandom(challengeHash(challenge))),
    [world, challenge],
  );
  return (
    <Rounds<Ids, Ids>
      questions={rounds}
      noun="Round"
      pointsOf={(_ids, answer) => orderPoints(world, answer)}
      ask={(ids, onAnswer) => <Sorting world={world} given={ids} onAnswer={onAnswer} />}
      verdict={(ids, answer) =>
        `${orderPoints(world, answer)} of ${countOf(maxOrderPoints(ids.length), 'point')}`
      }
      review={(_ids, answer) => (
        <>
          <p>This is the right order:</p>
          <ResultRows index={world} rows={orderRows(world, answer)} isRoute={false} />
        </>
      )}
      onFinish={(answers) => onFinish(orderResult(world, answers))}
    />
  );
}

interface SortingProps {
  world: GraphIndex;
  given: Ids;
  onAnswer: (ids: Ids) => void;
}

function Sorting({ world, given, onAnswer }: SortingProps) {
  const [ids, setIds] = useState(given);
  return (
    <>
      <p>Put them in the order they were born: drag them, or use the arrows.</p>
      <SortableThinkers world={world} ids={ids} onChange={setIds} />
      <div className="game-actions">
        <button
          type="button"
          className="game-button game-button-main"
          onClick={() => onAnswer(ids)}
        >
          Check the order
        </button>
      </div>
    </>
  );
}
