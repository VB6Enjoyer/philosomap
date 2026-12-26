import { useEffect, useMemo, useRef, useState } from 'react';
import type { GraphIndex } from '../../data/graphIndex.ts';
import { challengeHash, type Challenge } from '../challenge.ts';
import { seededRandom } from '../random.ts';
import { countOf, type GameResult } from '../result.ts';
import { Rounds } from '../Rounds.tsx';
import { nameBook, whoIsNamed, type NameBook } from './names.ts';
import {
  SECONDS_PER_ROUND,
  pickTopics,
  quickFirePoints,
  type QuickFireAnswer,
  type Topic,
} from './quickFire.ts';
import { quickFireResult } from './quickFireResult.ts';
import { useCountdown } from './useCountdown.ts';

/** How many of those left out are told after a round. */
const MAX_LEFT_OUT = 10;
/** When a screen reader says how long there is left. */
const SECONDS_ANNOUNCED = 10;
const NAME_LIST = new Intl.ListFormat('en');

interface QuickFireGameProps {
  /** The thinkers of the difficulty, who decide what is asked. */
  world: GraphIndex;
  /** Everyone on the map, all of whom count. */
  index: GraphIndex;
  challenge: Challenge;
  onFinish: (result: GameResult) => void;
}

export function QuickFireGame({ world, index, challenge, onFinish }: QuickFireGameProps) {
  const topics = useMemo(
    () => pickTopics(world, index, seededRandom(challengeHash(challenge))),
    [world, index, challenge],
  );
  const book = useMemo(() => nameBook(index.graph.thinkers), [index]);
  return (
    <Rounds<Topic, QuickFireAnswer>
      questions={topics}
      noun="Round"
      pointsOf={(_topic, answer) => quickFirePoints(answer)}
      ask={(topic, onAnswer) => (
        <Round index={index} book={book} topic={topic} onAnswer={onAnswer} />
      )}
      verdict={(_topic, answer) =>
        `${answer.namedIds.length} named: ${countOf(quickFirePoints(answer), 'point')}`
      }
      review={(topic, answer) => <Review index={index} topic={topic} answer={answer} />}
      onFinish={(answers) => onFinish(quickFireResult(index, topics, answers))}
    />
  );
}

interface RoundProps {
  index: GraphIndex;
  book: NameBook;
  topic: Topic;
  onAnswer: (answer: QuickFireAnswer) => void;
}

/** Keeps the topic to itself until the player is ready, so that no one thinks ahead of the clock. */
function Round(props: RoundProps) {
  const [hasClock, setHasClock] = useState<boolean | null>(null);
  if (hasClock !== null) return <Naming {...props} hasClock={hasClock} />;
  return (
    <>
      <p>
        You have {SECONDS_PER_ROUND} seconds from when you see the topic. Type a name and press
        Enter. A surname is enough, and a small slip in the spelling is fine.
      </p>
      <div className="game-actions">
        <button
          type="button"
          className="game-button game-button-main"
          onClick={() => setHasClock(true)}
        >
          Start the clock
        </button>
        <button type="button" className="game-button" onClick={() => setHasClock(false)}>
          Play without a clock
        </button>
      </div>
      <p className="games-note">Without a clock, the score is not kept.</p>
    </>
  );
}

function Naming({ index, book, topic, hasClock, onAnswer }: RoundProps & { hasClock: boolean }) {
  const [namedIds, setNamedIds] = useState<readonly string[]>([]);
  const [message, setMessage] = useState('');
  const [typed, setTyped] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const secondsLeft = useCountdown(SECONDS_PER_ROUND, hasClock);
  useEffect(() => input.current?.focus(), []);
  useEffect(() => {
    if (secondsLeft === 0) onAnswer({ namedIds, hadClock: hasClock });
  }, [secondsLeft, namedIds, hasClock, onAnswer]);

  const submit = () => {
    if (!typed.trim()) return;
    setTyped('');
    // With those already named, or a surname typed again would name each namesake in turn.
    const wanted = new Set(topic.ids);
    const id = whoIsNamed(book, typed, wanted);
    const name = id && index.thinkers.get(id)?.name;
    if (!id || !name) {
      setMessage(`The map has no one called “${typed.trim()}”.`);
    } else if (namedIds.includes(id)) {
      setMessage(`You have already named ${name}.`);
    } else if (wanted.has(id)) {
      setNamedIds([...namedIds, id]);
      setMessage(`${name} counts.`);
    } else {
      setMessage(`${name} is not one of them on the map.`);
    }
  };

  return (
    <>
      <p className="quiz-prompt" id="quick-fire-topic">
        {topic.title}
      </p>
      {secondsLeft !== null && (
        <div className="countdown" role="timer" aria-label="Time left">
          <span>{countOf(secondsLeft, 'second')}</span>
          <span
            className="countdown-bar"
            style={{ width: `${(100 * secondsLeft) / SECONDS_PER_ROUND}%` }}
          />
        </div>
      )}
      <form
        className="quick-fire-form"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <input
          ref={input}
          type="text"
          className="games-input"
          aria-label="Name a thinker"
          aria-describedby="quick-fire-topic"
          placeholder="Name a thinker…"
          // The browser would suggest, or correct, what is to be remembered.
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="send"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
        />
        <button type="submit" className="game-button">
          Add
        </button>
      </form>
      <p role="status" className="quick-fire-message">
        {message}
      </p>
      <p role="status" className="visually-hidden">
        {secondsLeft !== null &&
          secondsLeft <= SECONDS_ANNOUNCED &&
          `${SECONDS_ANNOUNCED} seconds left`}
      </p>
      <ol className="named" aria-label="Named so far">
        {namedIds.map((id) => (
          <li key={id}>{index.thinkers.get(id)?.name}</li>
        ))}
      </ol>
      <div className="game-actions">
        <button
          type="button"
          className="game-button"
          onClick={() => onAnswer({ namedIds, hadClock: hasClock })}
        >
          That’s all I know
        </button>
      </div>
    </>
  );
}

interface ReviewProps {
  index: GraphIndex;
  topic: Topic;
  answer: QuickFireAnswer;
}

function Review({ index, topic, answer: { namedIds } }: ReviewProps) {
  const namesOf = (ids: readonly string[]) =>
    NAME_LIST.format(ids.map((id) => index.thinkers.get(id)?.name ?? id));
  const leftOut = topic.ids.filter((id) => !namedIds.includes(id)).slice(0, MAX_LEFT_OUT);
  return (
    <>
      <p className="quiz-prompt">{topic.title}</p>
      {namedIds.length > 0 && <p>You named {namesOf(namedIds)}.</p>}
      {leftOut.length > 0 && (
        <p>
          Of the {countOf(topic.ids.length, 'thinker')} on the map who count, you could also have
          named {namesOf(leftOut)}.
        </p>
      )}
    </>
  );
}
