import { useMemo, useState } from 'react';
import type { GraphIndex } from '../../data/graphIndex.ts';
import type { Details } from '../../data/schema.ts';
import { SearchBox } from '../../explore/SearchBox.tsx';
import type { EntityKind } from '../../route.ts';
import { challengeHash, type Challenge } from '../challenge.ts';
import { seededRandom } from '../random.ts';
import { RelationNotes } from '../RelationNotes.tsx';
import { countOf, type GameResult } from '../result.ts';
import { Rounds, rightOrNot } from '../Rounds.tsx';
import { ThinkerCard } from '../ThinkerCard.tsx';
import { ThinkerFace } from '../ThinkerFace.tsx';
import {
  CHOICE_POINTS,
  maxQuizPoints,
  pickQuiz,
  quizPoints,
  type QuizAnswer,
  type QuizQuestion,
} from './quiz.ts';
import { quizResult, rightAnswerTo } from './quizResult.ts';

const THINKERS_ONLY: readonly EntityKind[] = ['thinker'];
/** How many other right answers are named after a question. */
const MAX_OTHERS_NAMED = 5;
const NAME_LIST = new Intl.ListFormat('en');

interface QuizGameProps {
  world: GraphIndex;
  details: Details;
  challenge: Challenge;
  onFinish: (result: GameResult) => void;
}

export function QuizGame({ world, details, challenge, onFinish }: QuizGameProps) {
  const questions = useMemo(
    () => pickQuiz(world, details.thinkers, seededRandom(challengeHash(challenge))),
    [world, details, challenge],
  );
  return (
    <Rounds<QuizQuestion, QuizAnswer>
      questions={questions}
      noun="Question"
      pointsOf={quizPoints}
      ask={(question, onAnswer) => <Asked world={world} question={question} onAnswer={onAnswer} />}
      verdict={(question, answer) => rightOrNot(quizPoints(question, answer))}
      nameOf={({ id }) => (id === null ? null : (world.thinkers.get(id)?.name ?? null))}
      review={(question, answer) => (
        <Review world={world} details={details} question={question} answer={answer} />
      )}
      onFinish={(answers) => onFinish(quizResult(world, questions, answers))}
    />
  );
}

function Prompt({ prompt, about }: QuizQuestion) {
  return (
    <>
      <p className="quiz-prompt">{prompt}</p>
      {about && <blockquote className="quiz-about">{about}</blockquote>}
    </>
  );
}

interface AskedProps {
  world: GraphIndex;
  question: QuizQuestion;
  onAnswer: (answer: QuizAnswer) => void;
}

function Asked({ world, question, onAnswer }: AskedProps) {
  const [hasChoices, setHasChoices] = useState(!question.isTyped);
  return (
    <>
      <Prompt {...question} />
      {hasChoices ? (
        <Choices
          world={world}
          ids={question.choiceIds}
          onPick={(id) => onAnswer({ id, hadChoices: true })}
        />
      ) : (
        <>
          <SearchBox
            index={world}
            label="Your answer"
            placeholder="Type a name…"
            kinds={THINKERS_ONLY}
            onPick={({ id }) => onAnswer({ id, hadChoices: false })}
          />
          <p className="games-note">
            You have one try, for {countOf(maxQuizPoints(question), 'point')}.
          </p>
          <div className="game-actions">
            <button type="button" className="game-button" onClick={() => setHasChoices(true)}>
              Show me choices, for {countOf(CHOICE_POINTS, 'point')}
            </button>
          </div>
        </>
      )}
      {hasChoices && (
        <div className="game-actions">
          <button
            type="button"
            className="game-button"
            onClick={() => onAnswer({ id: null, hadChoices: true })}
          >
            I don’t know
          </button>
        </div>
      )}
    </>
  );
}

interface ChoicesProps {
  world: GraphIndex;
  ids: readonly string[];
  onPick: (id: string) => void;
}

function Choices({ world, ids, onPick }: ChoicesProps) {
  return (
    <ul className="choices">
      {ids.map((id) => {
        const thinker = world.thinkers.get(id)!;
        return (
          <li key={id}>
            <button type="button" onClick={() => onPick(id)}>
              <ThinkerFace index={world} thinker={thinker} />
              {thinker.name}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

interface ReviewProps {
  world: GraphIndex;
  details: Details;
  question: QuizQuestion;
  answer: QuizAnswer;
}

function Review({ world, details, question, answer }: ReviewProps) {
  const shownId = rightAnswerTo(question, answer);
  const thinker = world.thinkers.get(shownId)!;
  const others = [...question.rightIds]
    .flatMap((id) => (id === shownId ? [] : (world.thinkers.get(id) ?? [])))
    .sort((left, right) => left.tier - right.tier)
    .slice(0, MAX_OTHERS_NAMED);
  return (
    <>
      <Prompt {...question} />
      <ThinkerCard world={world} thinker={thinker} />
      {question.subjectId ? (
        <RelationNotes world={world} texts={details.edges} ids={[shownId, question.subjectId]} />
      ) : (
        <p>{details.thinkers[shownId]?.summary}</p>
      )}
      {others.length > 0 && (
        <p className="games-note">
          {NAME_LIST.format(others.map(({ name }) => name))} would have been right too.
        </p>
      )}
    </>
  );
}
