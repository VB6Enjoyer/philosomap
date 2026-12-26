import { useMemo, useState } from 'react';
import type { GraphIndex } from '../../data/graphIndex.ts';
import type { Details } from '../../data/schema.ts';
import { SearchBox } from '../../explore/SearchBox.tsx';
import { formatLifespan } from '../../format/dates.ts';
import type { EntityKind } from '../../route.ts';
import { challengeHash, type Challenge } from '../challenge.ts';
import { PageHeading } from '../PageHeading.tsx';
import { seededRandom } from '../random.ts';
import { countOf, type GameResult } from '../result.ts';
import { ThinkerFace } from '../ThinkerFace.tsx';
import {
  NEW_RIDDLE,
  guess,
  nextClue,
  pickRiddles,
  riddlePoints,
  type Riddle,
  type RiddleState,
} from './whoAmI.ts';
import { whoAmIResult } from './whoAmIResult.ts';

const THINKERS_ONLY: readonly EntityKind[] = ['thinker'];

interface WhoAmIGameProps {
  world: GraphIndex;
  texts: Details['thinkers'];
  challenge: Challenge;
  onFinish: (result: GameResult) => void;
}

export function WhoAmIGame({ world, texts, challenge, onFinish }: WhoAmIGameProps) {
  const riddles = useMemo(
    () => pickRiddles(world, texts, seededRandom(challengeHash(challenge))),
    [world, texts, challenge],
  );
  /** Rounds played, the last of which may still be on. */
  const [rounds, setRounds] = useState<readonly RiddleState[]>([NEW_RIDDLE]);
  const number = rounds.length;
  const riddle = riddles[number - 1];
  const round = rounds[number - 1];
  if (!riddle || !round) return <p>There are not enough thinkers to guess here.</p>;

  const points = rounds.reduce((sum, each, index) => sum + riddlePoints(each, riddles[index]!), 0);
  const change = (next: RiddleState) => {
    const changed = rounds.with(-1, next);
    setRounds(changed);
    // The result has the last answer too, and this way it is saved at once.
    if (next.outcome !== 'guessing' && number === riddles.length) {
      onFinish(whoAmIResult(world, riddles, changed));
    }
  };

  return (
    <section>
      <PageHeading level={2} takesFocus={number > 1}>
        Thinker {number} of {riddles.length}
      </PageHeading>
      <p className="games-note">{countOf(points, 'point')} so far</p>
      <Clues riddle={riddle} shown={round.shown} />
      {round.outcome === 'guessing' ? (
        <Guessing key={number} world={world} riddle={riddle} round={round} onChange={change} />
      ) : (
        <Answer
          world={world}
          texts={texts}
          riddle={riddle}
          round={round}
          onNext={() => setRounds([...rounds, NEW_RIDDLE])}
        />
      )}
    </section>
  );
}

function Clues({ riddle, shown }: { riddle: Riddle; shown: number }) {
  return (
    // Read out as each clue is added.
    <dl className="clues" aria-live="polite">
      {riddle.clues.slice(0, shown).map(({ label, text }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{text}</dd>
        </div>
      ))}
    </dl>
  );
}

interface GuessingProps {
  world: GraphIndex;
  riddle: Riddle;
  round: RiddleState;
  onChange: (next: RiddleState) => void;
}

function Guessing({ world, riddle, round, onChange }: GuessingProps) {
  const worth = riddlePoints({ ...round, outcome: 'found' }, riddle);
  const isLastClue = round.shown === riddle.clues.length;
  const wrongNames = round.wrongIds.map((id) => world.thinkers.get(id)?.name);
  return (
    <>
      <p>
        Who am I? A right answer now is worth <strong>{countOf(worth, 'point')}</strong>.
      </p>
      <SearchBox
        index={world}
        label="Your guess"
        placeholder="Type a name…"
        kinds={THINKERS_ONLY}
        onPick={({ id }) => onChange(guess(round, riddle, id))}
      />
      <p role="status">{wrongNames.length > 0 && `Not ${wrongNames.join(', nor ')}.`}</p>
      <div className="game-actions">
        <button
          type="button"
          className="game-button"
          onClick={() => onChange(nextClue(round, riddle))}
        >
          {isLastClue ? 'Give up on this one' : 'Another clue'}
        </button>
      </div>
      <p className="games-note">A wrong guess brings out another clue.</p>
    </>
  );
}

interface AnswerProps {
  world: GraphIndex;
  texts: Details['thinkers'];
  riddle: Riddle;
  round: RiddleState;
  onNext: () => void;
}

function Answer({ world, texts, riddle, round, onNext }: AnswerProps) {
  const thinker = world.thinkers.get(riddle.thinkerId)!;
  const points = countOf(riddlePoints(round, riddle), 'point');
  return (
    <div className="answer">
      <ThinkerFace index={world} thinker={thinker} isLarge />
      <div>
        <PageHeading level={2} takesFocus>
          {round.outcome === 'found' ? `Yes, ${thinker.name}: ${points}` : `It was ${thinker.name}`}
        </PageHeading>
        <p className="games-note">{formatLifespan(thinker)}</p>
        <p>{texts[thinker.id]?.summary}</p>
        <button type="button" className="game-button game-button-main" onClick={onNext}>
          Next thinker
        </button>
      </div>
    </div>
  );
}
